import { catalogueChoices } from "../src/lib/catalogue-choices";
import { createDraftProduct, getDraftEditor, updateDraftProduct } from "../src/lib/admin-product-drafts";
import { saveDraftVariant } from "../src/lib/admin-product-variants";
import { verifyG3Schema } from "./verify-g3-schema";
import assert from "node:assert/strict";
import { randomUUID,createHmac } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync,writeFileSync,existsSync,unlinkSync,rmSync,lstatSync } from "node:fs";
import { resolve,sep } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { spawn,spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { symmetricEncrypt } from "better-auth/crypto";
import { prisma } from "../src/lib/prisma";
import { auth } from "../src/lib/auth";
import { changeStaff,readStaff,readAudit } from "../src/lib/admin-governance";
import { readStaffPage } from "../src/lib/admin-invitations";
import { requireAdminPermission, requireAdminEntry, AdminAuthorizationError } from "../src/lib/admin-authorization";
import { readBusiness,writeBusiness } from "../src/lib/admin-business";
import { readCms,saveCms } from "../src/lib/admin-cms";
const {Client}=createRequire(import.meta.url)("pg");
const url=new URL(process.env.DATABASE_URL!),run=process.env.INVENTORY_TEST_RUN!,database=process.env.INVENTORY_TEST_DATABASE!;
assert.equal(url.hostname,"127.0.0.1");assert.notEqual(url.port,"55432");assert.equal(url.pathname,`/receive_verify_${run.replaceAll("-","")}`);assert.equal(url.pathname,`/${database}`);
const admin=new Client({connectionString:process.env.INVENTORY_TEST_ADMIN_URL}),monitor=new Client({connectionString:process.env.INVENTORY_TEST_ADMIN_URL});
const results:{name:string;elapsedMs:number}[]=[];let current="preflight",ownerRole:string;
const origin=String(auth.options.baseURL);type Jar=Map<string,string>;
function headers(jar:Jar){return new Headers({origin,"sec-fetch-site":"same-origin",cookie:[...jar].map(([k,v])=>k+"="+v).join("; ")});}
async function request(jar:Jar,path:string,body?:unknown){const h=headers(jar);if(body)h.set("content-type","application/json");for(let tries=0;tries<4;tries++){const r=await auth.handler(new Request(origin+"/api/auth"+path,{method:body?"POST":"GET",headers:h,...(body?{body:JSON.stringify(body)}:{})}));if(r.status===429){await delay(10100);continue;}for(const cookie of r.headers.getSetCookie()){const pair=cookie.split(";",1)[0],i=pair.indexOf("=");jar.set(pair.slice(0,i),pair.slice(i+1));}return {status:r.status,body:await r.json()};}throw new Error("Rate-limit retries exhausted");}
function totp(secret:string){const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));const h=createHmac("sha1",Buffer.from(secret)).update(counter).digest(),o=h[h.length-1]&15;return ((h.readUInt32BE(o)&0x7fffffff)%1000000).toString().padStart(6,"0");}
async function identity(role:string,name="TEST Governance operator"){
 const id=randomUUID(),email=id+"@example.invalid",password="TEST-"+randomUUID()+"-Aa!",secret=randomUUID().replaceAll("-",""),context=await auth.$context;
 await admin.query('INSERT INTO auth_users(id,name,email,"twoFactorEnabled","updatedAt") VALUES($1,$2,$3,true,clock_timestamp())',[id,name,email]);await admin.query('INSERT INTO auth_accounts(id,"accountId","providerId","userId",password,"updatedAt") VALUES($1,$2,\'credential\',$2,$3,clock_timestamp())',[randomUUID(),id,await context.password.hash(password)]);
 const member=(await admin.query("INSERT INTO admin_users(user_id,role_id,active) SELECT $1,id,true FROM admin_roles WHERE name=$2 RETURNING id",[id,role])).rows[0].id;
 await admin.query('INSERT INTO auth_two_factors(id,secret,"backupCodes","userId",verified) VALUES($1,$2,$3,$4,true)',[randomUUID(),await symmetricEncrypt({key:context.secretConfig,data:secret}),await symmetricEncrypt({key:context.secretConfig,data:"[]"}),id]);return {id,member,email,password,secret};
}
async function login(who:Awaited<ReturnType<typeof identity>>){const jar:Jar=new Map();const first=await request(jar,"/sign-in/email",{email:who.email,password:who.password});assert.equal(first.status,200);assert(first.body.twoFactorRedirect);assert.equal((await request(jar,"/two-factor/verify-totp",{code:totp(who.secret)})).status,200);return jar;}
async function check(name:string,f:()=>Promise<void>){current=name;const now=Date.now();await f();results.push({name,elapsedMs:Date.now()-now});console.log("PASS: "+name);}
async function verify(){await admin.connect();await monitor.connect();assert.equal((await admin.query("SELECT current_database() db")).rows[0].db,database);if(process.env.G3_SCHEMA_VERIFY==="1")await verifyG3Schema(admin);else assert.equal((await admin.query("SELECT count(*)::int n FROM _prisma_migrations")).rows[0].n,13);ownerRole=(await admin.query("SELECT id FROM admin_roles WHERE name='OWNER'")).rows[0].id;
 const owner=await identity("OWNER"),staff=await identity("PRODUCT_MANAGER"),secondOwner=await identity("OWNER");const ownerJar=await login(owner);let staffJar=await login(staff);const h=headers(ownerJar);
 const revision=async(id:string)=>(await prisma.adminUser.findUniqueOrThrow({where:{id}})).governanceVersion.toString();
 const form=async(id=staff.member,operation="role",role="MARKETING_MANAGER",rev?:string)=>{const f=new FormData();for(const [k,v]of Object.entries({id,version:rev??await revision(id),operation,role,confirm:"CONFIRM"}))f.set(k,v);return f;};
 await check("real password/TOTP login, directory privacy, search and permissions",async()=>{assert.equal((await requireAdminPermission("admins:manage",h)).adminUserId,owner.member);const r=await readStaff(h,{q:staff.email});assert.equal(r.rows.length,1);assert.equal(r.rows[0].id,staff.member);for(const k of ["secret","password","backupCodes","token","authorizationNotBefore"])assert(!JSON.stringify(r.rows).includes(k));await assert.rejects(readStaff(headers(staffJar),{}));});
 await check("combined staff reads isolate simultaneous principals and reject revoked sessions",async()=>{
  const candidate=await identity("ORDER_MANAGER"), session=headers(await login(candidate));
  const [page,entry]=await Promise.all([readStaffPage(h,{}),requireAdminEntry(session),
   assert.rejects(readStaffPage(session,{}),AdminAuthorizationError),
   assert.rejects(readStaffPage(new Headers(),{}),AdminAuthorizationError)]);
  assert.equal(page.viewerId,owner.member);
  assert.equal(page.invitations.rows.length,0);
  assert.equal(entry.adminUserId,candidate.member);
  const revoke=await form(candidate.member,"revoke");
  const [result]=await Promise.all([changeStaff(h,revoke),requireAdminEntry(session).then(
   user=>assert.equal(user.adminUserId,candidate.member),error=>assert(error instanceof AdminAuthorizationError))]);
  assert(result.ok);
  await assert.rejects(requireAdminEntry(session),AdminAuthorizationError);
  const history=await readAudit(h,{actor:owner.member,entity:candidate.member,action:"admin.revoke"});
  assert.equal(history.rows.length,1);
  assert.equal(history.rows[0].actor_id,owner.member);
 });
 await check("role mutation persists, revokes old session, requires fresh login",async()=>{assert((await changeStaff(h,await form())).ok);assert.equal((await prisma.adminUser.findUniqueOrThrow({where:{id:staff.member},include:{role:true}})).role.name,"MARKETING_MANAGER");assert.equal(await prisma.session.count({where:{userId:staff.id}}),0);await assert.rejects(requireAdminPermission("catalog:read",headers(staffJar)));await delay(5);staffJar=await login(staff);await requireAdminPermission("content:manage",headers(staffJar));await assert.rejects(requireAdminPermission("settings:manage",headers(staffJar)));});
 await check("old password challenge cannot cross governance boundary",async()=>{const pending:Jar=new Map();assert.equal((await request(pending,"/sign-in/email",{email:staff.email,password:staff.password})).status,200);assert((await changeStaff(h,await form(staff.member,"role","ORDER_MANAGER"))).ok);assert.notEqual((await request(pending,"/two-factor/verify-totp",{code:totp(staff.secret)})).status,200);await assert.rejects(requireAdminPermission("orders:read",headers(pending)));await delay(5);staffJar=await login(staff);await requireAdminPermission("orders:read",headers(staffJar));});
 await check("deactivation and reactivation revoke sessions without resurrecting cookies",async()=>{const old=staffJar;const retained=await prisma.session.findFirstOrThrow({where:{userId:staff.id}});assert((await changeStaff(h,await form(staff.member,"deactivate"))).ok);await assert.rejects(requireAdminPermission("orders:read",headers(old)));assert((await changeStaff(h,await form(staff.member,"activate"))).ok);await assert.rejects(requireAdminPermission("orders:read",headers(old)));await prisma.session.create({data:retained});await assert.rejects(requireAdminPermission("orders:read",headers(old)));assert(await prisma.session.findUnique({where:{id:retained.id}}));await prisma.session.delete({where:{id:retained.id}});await delay(5);staffJar=await login(staff);await requireAdminPermission("orders:read",headers(staffJar));});
 await check("concurrent same-version changes have one winner",async()=>{const v=await revision(staff.member);const r=await Promise.all([changeStaff(h,await form(staff.member,"role","PRODUCT_MANAGER",v)),changeStaff(h,await form(staff.member,"role","MARKETING_MANAGER",v))]);assert.equal(r.filter(x=>x.ok).length,1);assert(r.find(x=>!x.ok)?.message.includes("changed"));});
 await check("self protection, Owner protection and promotion rejection",async()=>{const n=await prisma.auditLog.count();for(const op of ["role","deactivate","revoke"])assert(!(await changeStaff(h,await form(owner.member,op))).ok);assert(!(await changeStaff(h,await form(secondOwner.member,"role"))).ok);const f=await form();f.set("role","OWNER");assert(!(await changeStaff(h,f)).ok);assert.equal(await prisma.auditLog.count(),n);assert((await changeStaff(h,await form(secondOwner.member,"deactivate"))).ok);assert.equal(await prisma.adminUser.count({where:{active:true,disabledAt:null,role:{name:"OWNER"}}}),1);assert(!(await changeStaff(h,await form(owner.member,"deactivate"))).ok);assert(!(await changeStaff(h,await form(secondOwner.member,"activate"))).ok);});
 await check("activation requires verified MFA enrollment",async()=>{assert((await changeStaff(h,await form(staff.member,"deactivate"))).ok);await admin.query('UPDATE auth_users SET "twoFactorEnabled"=false WHERE id=$1',[staff.id]);assert(!(await changeStaff(h,await form(staff.member,"activate"))).ok);await admin.query('UPDATE auth_users SET "twoFactorEnabled"=true WHERE id=$1',[staff.id]);assert((await changeStaff(h,await form(staff.member,"activate"))).ok);});
 await check("role, anonymous, MFA, origin and duplicate field rejection are atomic",async()=>{const n=await prisma.auditLog.count(),v=await revision(staff.member);for(const role of ["MARKETING_MANAGER","ORDER_MANAGER","PRODUCT_MANAGER"]){const who=await identity(role);const jar=await login(who);assert(!(await changeStaff(headers(jar),await form())).ok);await assert.rejects(readAudit(headers(jar),{}));}assert(!(await changeStaff(new Headers({origin}),await form())).ok);const evil=headers(ownerJar);evil.set("origin","https://evil.invalid");assert(!(await changeStaff(evil,await form())).ok);const f=await form();f.append("id",staff.member);assert(!(await changeStaff(h,f)).ok);const session=await auth.api.getSession({headers:h,query:{disableCookieCache:true,disableRefresh:true}});for(const proof of [null,new Date(Date.now()-13*3600000)]){await admin.query("UPDATE auth_sessions SET mfa_verified_at=$1 WHERE id=$2",[proof,session!.session.id]);assert(!(await changeStaff(h,await form())).ok);}await admin.query("UPDATE auth_sessions SET mfa_verified_at=clock_timestamp() WHERE id=$1",[session!.session.id]);assert.equal(await prisma.auditLog.count(),n);assert.equal(await revision(staff.member),v);});
 await check("audit insertion failure rolls back role, cutoff and session deletion",async()=>{await delay(5);staffJar=await login(staff);const before=await prisma.adminUser.findUniqueOrThrow({where:{id:staff.member}}),sessions=await prisma.session.count({where:{userId:staff.id}});await admin.query("CREATE FUNCTION test_governance_audit_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'TEST audit failure'; END $$; CREATE TRIGGER test_governance_audit_fail BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION test_governance_audit_fail()");try{assert(!(await changeStaff(h,await form(staff.member,"revoke"))).ok);assert.deepEqual(await prisma.adminUser.findUniqueOrThrow({where:{id:staff.member}}),before);assert.equal(await prisma.session.count({where:{userId:staff.id}}),sessions);}finally{await admin.query("DROP TRIGGER test_governance_audit_fail ON audit_logs;DROP FUNCTION test_governance_audit_fail()");}});
 await check("bounded directory and exact-microsecond audit pagination",async()=>{for(let i=0;i<22;i++){const u=randomUUID();await admin.query('INSERT INTO auth_users(id,name,email,"updatedAt") VALUES($1,\'TEST directory fixture\',$2,clock_timestamp())',[u,u+"@example.invalid"]);await admin.query("INSERT INTO admin_users(user_id,role_id,active) SELECT $1,id,false FROM admin_roles WHERE name='ORDER_MANAGER'",[u]);assert((await changeStaff(h,await form(staff.member,"revoke"))).ok);}const first=await readStaff(h,{});assert.equal(first.rows.length,20);assert(first.nextCursor);const next=await readStaff(h,{cursor:first.nextCursor});assert(next.rows.length>0);assert(!next.rows.some(r=>first.rows.some(f=>f.id===r.id)));const audit=await readAudit(h,{});assert.equal(audit.rows.length,20);assert(audit.nextCursor);const older=await readAudit(h,{cursor:audit.nextCursor});assert(older.rows.length>0);assert(!older.rows.some(r=>audit.rows.some(f=>f.id===r.id)));await assert.rejects(readAudit(h,{cursor:"bad"}));});
 await check("identical audit timestamps use descending UUID ties across filtered pages",async()=>{
  const entity=randomUUID();
  await admin.query("INSERT INTO audit_logs(actor_id,action,entity_id,summary,created_at) SELECT $1,'admin.revoke',$2,'{}',statement_timestamp() FROM generate_series(1,23)",[owner.member,entity]);
  const filters={actor:owner.member,action:"admin.revoke",entity};
  const page=await readAudit(h,filters);
  assert(page.nextCursor);
  const next=await readAudit(h,{...filters,cursor:page.nextCursor});
  assert.equal(next.nextCursor,null);
  const ids=[...page.rows,...next.rows].map(row=>row.id);
  assert.equal(new Set(ids).size,23);
  assert.deepEqual(ids,[...ids].sort().reverse());
 });
 await check("explicit session revocation and append-only audit retrieval",async()=>{assert((await changeStaff(h,await form(staff.member,"revoke"))).ok);assert.equal(await prisma.session.count({where:{userId:staff.id}}),0);const r=await readAudit(h,{action:"admin.revoke",entity:staff.member});assert.equal(r.rows.length,20);assert.equal(r.rows[0].actor_id,owner.member);for(const sql of ["UPDATE audit_logs SET entity_id='bad'","DELETE FROM audit_logs","TRUNCATE audit_logs"])await assert.rejects(admin.query(sql));});
 await check("governance migration recreation/rollback and existing modules",async()=>{const before=await prisma.adminUser.findMany({orderBy:{id:"asc"}});await admin.query("BEGIN");try{await admin.query("ALTER TABLE admin_users DROP COLUMN governance_version,DROP COLUMN authorization_not_before;DROP INDEX audit_logs_action_created_at_id_idx;DROP INDEX admin_users_active_role_id_id_idx");await admin.query(readFileSync("prisma/migrations/20261030020000_add_admin_governance/migration.sql","utf8").replace(/^BEGIN;\s*/,"").replace(/COMMIT;\s*$/,""));}finally{await admin.query("ROLLBACK");}assert.deepEqual(await prisma.adminUser.findMany({orderBy:{id:"asc"}}),before);const business=await readBusiness(h,"settings");assert(business.available);assert((await readCms(h,["page"])).available);const settings=new FormData();for(const [k,v]of Object.entries({version:business.settings!.version,threshold:"5000.01",lowStock:"",consentVisible:"false",consentNotice:""}))settings.set(k,v);assert((await writeBusiness(h,"settings",settings)).ok);const offer=new FormData();for(const [k,v]of Object.entries({id:randomUUID(),version:"0",name:"TEST E1 offer",coupon:"",kind:"fixed",value:"10.00",startsAt:"2026-10-30T00:00:00.000Z",endsAt:"2026-12-31T00:00:00.000Z",active:"false"}))offer.set(k,v);assert((await writeBusiness(h,"offers",offer)).ok);const content=new FormData();for(const [k,v]of Object.entries({id:randomUUID(),version:"0",kind:"story",slug:"test-e1-story",title:"TEST E1 story",subtitle:"",body:"TEST isolated",ctaLabel:"",ctaUrl:"",seoTitle:"",seoDescription:"",visible:"false",state:"draft",order:"0",products:"",categories:"",table:""}))content.set(k,v);assert((await saveCms(h,content)).ok);for(const action of ["settings.update","offer.create","content.save"])assert.equal((await readAudit(h,{action})).rows.length,1);});
 if(process.env.G3_SCHEMA_VERIFY==="1")await check("bounded catalogue choices and atomic actor-attributed changes",async()=>{
  const manager=await identity("PRODUCT_MANAGER");
  const pm=headers(await login(manager));
  const reader=headers(await login(await identity("MARKETING_MANAGER")));
  await admin.query("INSERT INTO categories(name,slug,sort_order,active) SELECT 'Duplicate','selector-'||i,i,i<>101 FROM generate_series(1,110)i");
  const list=async(kind:"draft"|"products"|"variant",productId?:string)=>{
    const seen:string[]=[];
    let cursor="";
    do {
      const page=await catalogueChoices(kind==="products"?reader:pm,kind,"",cursor,productId);
      assert(page.choices.length<=25);
      seen.push(...page.choices.map(choice=>choice.id));
      assert.equal(new Set(seen).size,seen.length);
      cursor=page.next;
    }while(cursor);
    return seen;
  };
  const categories=await list("draft");
  assert.equal(categories.length,110);
  for(const n of [99,100,101,110]){
    const match=await catalogueChoices(h,"draft","selector-"+n,"");
    assert.equal(match.choices[0].id,categories[n-1]);
  }
  assert.equal((await catalogueChoices(reader,"categories","selector-101","")).choices.length,0);
  assert.equal((await catalogueChoices(reader,"filter","selector-101","")).choices.length,1);
  await assert.rejects(catalogueChoices(reader,"draft","",""));
  await assert.rejects(catalogueChoices(pm,"products","",""));
  await assert.rejects(catalogueChoices(new Headers(),"filter","",""));
  await assert.rejects(catalogueChoices(h,"draft","","invalid"));
  const values={name:"Private test",categoryId:categories[100],slug:"choice-draft",description:"Never record this text",seoTitle:"",seoDescription:""};
  await assert.rejects(createDraftProduct(reader,values));
  const saved=await createDraftProduct(pm,values);
  assert(saved.ok);
  const id=saved.productId;
  const editor=await getDraftEditor(pm,id);
  assert(editor.categories.some(c=>c.id===values.categoryId&&!c.active));
  const same=await updateDraftProduct(pm,id,saved.version,values);
  assert(same.ok);
  assert.equal(await prisma.auditLog.count({where:{entityId:id}}),1);
  const race=await Promise.all(["One","Two"].map(name=>updateDraftProduct(pm,id,same.version,{...values,name})));
  assert.equal(race.filter(x=>x.ok).length,1);
  const events=await readAudit(h,{entity:id,action:"product.update"});
  assert.equal(events.rows.length,1);
  assert.equal(events.rows[0].actor_id,manager.member);
  assert.deepEqual(events.rows[0].summary,{changed:["name"]});
  await assert.rejects(readAudit(pm,{entity:id}));
  const v={sku:"SELECT-ONE",sizeCode:"l",sizeLabel:"Large",colorCode:"red",colorLabel:"Red",price:"1.01"};
  const variant=await saveDraftVariant(pm,id,null,null,v);
  assert(variant.ok);
  const update=await saveDraftVariant(h,id,variant.variantId,variant.version,{...v,price:"1.02"});
  assert(update.ok);
  assert((await saveDraftVariant(h,id,variant.variantId,update.version,{...v,price:"1.02"})).ok);
  assert.equal(await prisma.auditLog.count({where:{entityId:variant.variantId}}),2);
  const price=await readAudit(h,{entity:variant.variantId,action:"variant.update"});
  assert.deepEqual(price.rows[0].summary,{productId:id,changed:["priceMinor"],fromPriceMinor:"101",toPriceMinor:"102"});
  const before=await prisma.product.findUniqueOrThrow({where:{id}});
  const revision=(await getDraftEditor(pm,id)).product!.version;
  await admin.query("CREATE FUNCTION reject_catalogue_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'fixture failure'; END $$; CREATE TRIGGER reject_catalogue BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION reject_catalogue_audit()");
  try {
    assert(!(await updateDraftProduct(pm,id,revision,{...values,name:"Rollback"})).ok);
    assert(!(await saveDraftVariant(pm,id,null,null,{...v,sku:"ROLLBACK",sizeCode:"s"})).ok);
    assert.deepEqual(await prisma.product.findUniqueOrThrow({where:{id}}),before);
    assert.equal(await prisma.productVariant.count({where:{productId:id}}),1);
  }finally{await admin.query("DROP TRIGGER reject_catalogue ON audit_logs; DROP FUNCTION reject_catalogue_audit()");}
  await admin.query("INSERT INTO product_variants(product_id,sku,size_code,size_label,color_code,color_label,price_minor) SELECT $1,'PAGE-'||i,'s'||i,'Size','red','Red',1 FROM generate_series(1,210)i",[id]);
  const variants=await list("variant",id);
  assert.equal(variants.length,211);
  assert.equal((await catalogueChoices(pm,"variant","page-210","",id)).choices.length,1);
  await assert.rejects(catalogueChoices(reader,"variant","","",id));
  await admin.query("INSERT INTO products(name,slug,category_id,description) SELECT 'CMS duplicate','eligible-'||i,$1,'Test' FROM generate_series(1,110)i",[categories[0]]);
  await admin.query("INSERT INTO product_variants(product_id,sku,size_code,size_label,color_code,color_label,price_minor,active) SELECT id,upper(slug),'s','Size','red','Red',1,true FROM products WHERE slug LIKE 'eligible-%'");
  await admin.query("WITH src AS (SELECT id product,gen_random_uuid() asset FROM products WHERE slug LIKE 'eligible-%') INSERT INTO media_assets(id,product_id,actor_admin_id,object_key,byte_size,width,height,stored_hash,request_fingerprint,idempotency_key,state,ready_at) SELECT asset,product,$1,'products/'||product||'/'||asset||'.webp',1,1,1,repeat('a',64),repeat('b',64),gen_random_uuid(),'ready',now() FROM src",[manager.member]);
  await admin.query("INSERT INTO product_media(product_id,asset_id,alt_text,sort_order,is_cover) SELECT product_id,id,'Test',0,true FROM media_assets");
  await admin.query("UPDATE products SET lifecycle='active' WHERE slug LIKE 'eligible-%'");
  const products=await list("products");
  assert.equal(products.length,110);
  const last=await prisma.product.findUniqueOrThrow({where:{id:products[109]}});
  assert((await catalogueChoices(reader,"products",last.slug,"")).choices.some(x=>x.id===last.id));
  const form=new FormData();
  for(const [key,value] of Object.entries({id:randomUUID(),version:"0",kind:"story",slug:"ordered-choice",title:"Test",subtitle:"",body:"",ctaLabel:"",ctaUrl:"",seoTitle:"",seoDescription:"",visible:"false",state:"draft",order:"0",products:[last.id,products[0]].join(","),categories:categories[109],table:""}))form.set(key,value);
  assert((await saveCms(reader,form)).ok);
  const story=(await readCms(reader,["story"])).entries.find(e=>e.slug==="ordered-choice");
  assert.deepEqual(story?.references.map(x=>x.productId??x.categoryId),[last.id,products[0],categories[109]]);
  form.set("version","1");form.set("state","published");form.set("categories",categories[100]);
  assert(!(await saveCms(reader,form)).ok);
 });
 if(process.env.GOVERNANCE_BROWSER==="1")await check("actual password/TOTP governance browser acceptance",browserFixture);
 return {status:"PASSED",cases:results};
}
async function browserFixture(){const email=`${randomUUID()}@example.invalid`,password=`TEST-${randomUUID()}-Aa!`,secret=randomUUID().replaceAll("-",""),id=randomUUID(),context=await auth.$context;
 await admin.query('INSERT INTO auth_users(id,name,email,"twoFactorEnabled","updatedAt") VALUES($1,\'TEST media browser operator\',$2,true,clock_timestamp())',[id,email]);await admin.query('INSERT INTO auth_accounts(id,"accountId","providerId","userId",password,"updatedAt") VALUES($1,$2,\'credential\',$2,$3,clock_timestamp())',[randomUUID(),id,await context.password.hash(password)]);await admin.query("INSERT INTO admin_users(user_id,role_id,active) VALUES($1,$2,true)",[id,ownerRole]);await admin.query('INSERT INTO auth_two_factors(id,secret,"backupCodes","userId",verified) VALUES($1,$2,$3,$4,true)',[randomUUID(),await symmetricEncrypt({key:context.secretConfig,data:secret}),await symmetricEncrypt({key:context.secretConfig,data:"[]"}),id]);await admin.query("GRANT INSERT,UPDATE,DELETE ON auth_sessions,auth_verifications,auth_two_factors,auth_users,auth_accounts TO receiving_runtime");
 const staff=await identity("PRODUCT_MANAGER","TEST Browser staff");
 const server=createServer();await new Promise<void>(r=>server.listen(0,"127.0.0.1",r));const address=server.address();assert(address&&typeof address==="object");const port=address.port;await new Promise<void>(r=>server.close(()=>r()));const origin=`http://127.0.0.1:${port}`,generated=readFileSync("next-env.d.ts"),config=readFileSync("tsconfig.json");const child=spawn(process.execPath,[resolve("scripts/inventory-test-server.mjs"),String(port)],{env:{...process.env,AAFIYAT_INVENTORY_TEST_RUN:run,BETTER_AUTH_URL:origin,NODE_ENV:"development",NEXT_TELEMETRY_DISABLED:"1"},windowsHide:true,stdio:"ignore"});const ready=process.env.INVENTORY_TEST_RESULTS+".browser-ready.json",finished=process.env.INVENTORY_TEST_RESULTS+".browser-finished.json",imageFile=process.env.INVENTORY_TEST_RESULTS+".fixture.png";
 try{let booted=false;for(let i=0;i<35;i++){try{if((await fetch(origin+"/admin/login",{signal:AbortSignal.timeout(5000)})).ok){booted=true;break;}}catch{}await delay(500);}assert(booted);writeFileSync(ready,JSON.stringify({origin,email,password,secret,userId:id,staff,finished}),{mode:0o600});console.log(`BROWSER_READY ${ready}`);for(let i=0;i<2400&&!existsSync(finished);i++)await delay(500);assert(existsSync(finished));const e=JSON.parse(readFileSync(finished,"utf8"));assert.equal(e.status,"PASSED");assert((await admin.query('SELECT 1 FROM auth_sessions WHERE "userId"=$1 AND mfa_verified_at IS NOT NULL',[id])).rowCount>0);
 }finally{if(child.pid)spawnSync("taskkill",["/PID",String(child.pid),"/T","/F"],{windowsHide:true,stdio:"ignore"});for(const f of [ready,imageFile])if(existsSync(f))unlinkSync(f);writeFileSync("next-env.d.ts",generated);writeFileSync("tsconfig.json",config);const output=resolve(`.local/inventory-a1-build-${run}`);assert(output.startsWith(resolve(".local")+sep));if(existsSync(output)){assert(!lstatSync(output).isSymbolicLink());rmSync(output,{recursive:true,force:true,maxRetries:3,retryDelay:300});}}
}

verify().then(e=>writeFileSync(process.env.INVENTORY_TEST_RESULTS!,JSON.stringify(e,null,2))).catch(e=>{writeFileSync(process.env.INVENTORY_TEST_RESULTS!,JSON.stringify({status:"FAILED",failedAt:current,name:e?.name,code:e?.code,assertion:e instanceof assert.AssertionError?e.message:undefined,cases:results},null,2));console.error("FAIL: "+current+" "+e?.name);process.exitCode=1;}).finally(async()=>{await prisma.$disconnect();await admin.end();await monitor.end();});
