import { verifyG3Schema } from "./verify-g3-schema";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync,writeFileSync,existsSync,unlinkSync,rmSync,lstatSync } from "node:fs";
import { resolve,sep } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { spawn,spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { createServer as httpServer,request as httpRequest } from "node:http";
import { symmetricEncrypt } from "better-auth/crypto";
import sharp from "sharp";
import { prisma } from "../src/lib/prisma";
import { auth } from "../src/lib/auth";
import { readBusiness,writeBusiness,previewOffer } from "../src/lib/admin-business";
import { saveCms,uploadCms,removeCmsImage,readCms,publicCms,cmsImage,reconcileContentAsset } from "../src/lib/admin-cms";
import { S3Client,PutObjectCommand,GetObjectCommand } from "@aws-sdk/client-s3";
const {Client}=createRequire(import.meta.url)("pg");
const target=new URL(process.env.DATABASE_URL!),run=process.env.INVENTORY_TEST_RUN!,database=process.env.INVENTORY_TEST_DATABASE!;
assert.equal(target.hostname,"127.0.0.1");assert.notEqual(target.port,"55432");assert.equal(target.pathname,`/receive_verify_${run.replaceAll("-","")}`);assert.equal(target.pathname,`/${database}`);
const admin=new Client({connectionString:process.env.INVENTORY_TEST_ADMIN_URL}),monitor=new Client({connectionString:process.env.INVENTORY_TEST_ADMIN_URL});
const original=auth.api.getSession,transaction=prisma.$transaction;let signedIn=true,current="identity",actorId:string,userId:string,sessionId:string,categoryId:string,roleId:string;
const results:{name:string;elapsedMs:number}[]=[];const headers=new Headers({origin:String(auth.options.baseURL),"sec-fetch-site":"same-origin"});
let png:Buffer;
async function verify(){
 await seed();const make=(id=randomUUID(),version="0",extra:Record<string,string>={})=>{const f=new FormData();for(const [k,v]of Object.entries({id,version,kind:"story",slug:"test-"+id,title:"TEST content",subtitle:"",body:"TEST approved editorial",ctaLabel:"Shop",ctaUrl:"/products",seoTitle:"",seoDescription:"",visible:"true",state:"draft",order:"0",products:"",categories:"",table:"",...extra}))f.set(k,v);return f;};
 const version=async(id:string)=>(await prisma.contentEntry.findUniqueOrThrow({where:{id}})).version.toString();
 const upload=async(id:string,key=randomUUID(),rev?:string)=>{const f=new FormData();f.set("entryId",id);f.set("version",rev??await version(id));f.set("idempotencyKey",key);f.set("file",new File([new Uint8Array(png)],"TEST.png",{type:"image/png"}));return uploadCms(headers,f);};
 const hero=randomUUID(),page=randomUUID(),guide=randomUUID();
 await check("homepage draft persistence and draft privacy",async()=>{assert((await saveCms(headers,make(hero,"0",{kind:"hero",slug:"homepage-hero",title:"TEST hero"}))).ok);assert.equal((await readCms(headers,["hero"])).entries[0].title,"TEST hero");assert.equal((await publicCms("hero")).length,0);assert(!(await saveCms(headers,make(hero,"1",{kind:"hero",slug:"homepage-hero",state:"published"}))).ok);});
 const key=randomUUID();
 await check("real content image verification, idempotency and private ownership",async()=>{assert((await upload(hero,key,"1")).ok);assert((await upload(hero,key,"1")).ok);assert.equal(await prisma.contentAsset.count({where:{entryId:hero}}),1);const a=await prisma.contentAsset.findFirstOrThrow({where:{entryId:hero}});assert.equal(a.state,"ready");assert(a.objectKey.startsWith("content/"+hero+"/"));assert.equal((await cmsImage(new Request("http://localhost"),a.id,false)).status,404);assert.equal((await cmsImage(new Request("http://localhost"),a.id,true)).status,200);signedIn=false;assert.equal((await cmsImage(new Request("http://localhost"),a.id,true)).status,404);signedIn=true;});
 await check("hero publish/unpublish and sanitized read-only projections",async()=>{assert((await saveCms(headers,make(hero,await version(hero),{kind:"hero",slug:"homepage-hero",state:"published"}))).ok);const r=await publicCms("hero");assert.equal(r.length,1);for(const text of ["objectKey","storedHash","actorId","fingerprint"])assert(!JSON.stringify(r).includes(text));assert((await saveCms(headers,make(hero,await version(hero),{kind:"hero",slug:"homepage-hero",state:"draft"}))).ok);assert.equal((await publicCms("hero")).length,0);});
 await check("banner ordering and reference integrity",async()=>{const ids=[randomUUID(),randomUUID()];for(const [i,id]of ids.entries()){assert((await saveCms(headers,make(id,"0",{kind:"banner",order:String(2-i)}))).ok);assert((await upload(id)).ok);assert((await saveCms(headers,make(id,await version(id),{kind:"banner",order:String(2-i),state:"published",categories:categoryId}))).ok);}const rows=await publicCms("banner");assert.equal(rows[0].slug,"test-"+ids[1]);assert(!(await saveCms(headers,make(randomUUID(),"0",{products:randomUUID()}))).ok);await admin.query("UPDATE categories SET active=false WHERE id=$1",[categoryId]);assert.equal((await publicCms("banner"))[0].categories.length,0);await admin.query("UPDATE categories SET active=true WHERE id=$1",[categoryId]);const asset=await prisma.contentAsset.findFirstOrThrow({where:{entryId:hero}});await assert.rejects(prisma.contentEntry.update({where:{id:ids[0]},data:{coverId:asset.id}}));});
 await check("concurrent editors, HTML/URL validation and page publication",async()=>{assert((await saveCms(headers,make(page,"0",{kind:"page",slug:"test-about"}))).ok);const rev=await version(page);const rows=await Promise.all([saveCms(headers,make(page,rev,{kind:"page",slug:"test-about",body:"TEST first"})),saveCms(headers,make(page,rev,{kind:"page",slug:"test-about",body:"TEST second"}))]);assert.equal(rows.filter(x=>x.ok).length,1);for(const extra of [{body:"<script>bad</script>"},{ctaUrl:"https://evil.invalid"}] as Record<string,string>[])assert(!(await saveCms(headers,make(page,await version(page),{kind:"page",slug:"test-about",...extra}))).ok);assert((await saveCms(headers,make(page,await version(page),{kind:"page",slug:"test-about",state:"published"}))).ok);assert.equal((await publicCms("page","test-about")).length,1);});
 await check("structured size guide persistence and measurement rejection",async()=>{const table=JSON.stringify({unit:"cm",columns:["Chest"],rows:[{size:"M",values:["100"]}],description:"TEST approved measurements"});assert((await saveCms(headers,make(guide,"0",{kind:"size-guide",slug:"test-size",table,categories:categoryId,state:"published"}))).ok);assert.equal((await publicCms("size-guide"))[0].measurements!==null,true);assert(!(await saveCms(headers,make(guide,"1",{kind:"size-guide",slug:"test-size",table:table.replace('"cm"','"px"'),categories:categoryId}))).ok);});
 await check("CMS role/MFA/origin rejection leaves entries and audits unchanged",async()=>{const before=await prisma.auditLog.count();await admin.query("UPDATE admin_users SET role_id=(SELECT id FROM admin_roles WHERE name='ORDER_MANAGER') WHERE id=$1",[actorId]);assert(!(await saveCms(headers,make())).ok);await admin.query("UPDATE admin_users SET role_id=(SELECT id FROM admin_roles WHERE name='MARKETING_MANAGER') WHERE id=$1",[actorId]);assert((await readCms(headers,["page"])).available);await admin.query("UPDATE admin_users SET role_id=$1 WHERE id=$2",[roleId,actorId]);assert(!(await saveCms(new Headers({origin:"https://evil.invalid"}),make())).ok);await admin.query("UPDATE auth_sessions SET mfa_verified_at=NULL WHERE id=$1",[sessionId]);assert(!(await saveCms(headers,make())).ok);await admin.query("UPDATE auth_sessions SET mfa_verified_at=clock_timestamp() WHERE id=$1",[sessionId]);assert.equal(await prisma.auditLog.count(),before);});
 await check("content audit failure rolls back entry and references",async()=>{const before=await prisma.contentEntry.count();await admin.query("CREATE FUNCTION test_cms_audit_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'TEST failure'; END $$; CREATE TRIGGER test_cms_audit_fail BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION test_cms_audit_fail()");try{assert(!(await saveCms(headers,make())).ok);assert.equal(await prisma.contentEntry.count(),before);}finally{await admin.query("DROP TRIGGER test_cms_audit_fail ON audit_logs; DROP FUNCTION test_cms_audit_fail()");}});
 await check("retired content assets reconcile late object writes with claim fencing",async()=>{const a=await prisma.contentAsset.findFirstOrThrow({where:{entryId:hero}});const f=new FormData();f.set("entryId",hero);f.set("version",await version(hero));assert((await removeCmsImage(headers,f)).ok);const claim=randomUUID();await admin.query("UPDATE content_assets SET delete_after=clock_timestamp()-interval '1 hour',claim_id=$2,reconcile_after=clock_timestamp()+interval '1 minute' WHERE id=$1",[a.id,claim]);await reconcileContentAsset(hero,a.id,claim);const s3=new S3Client({endpoint:process.env.MEDIA_S3_ENDPOINT,region:process.env.MEDIA_S3_REGION,credentials:{accessKeyId:process.env.MEDIA_S3_ACCESS_KEY!,secretAccessKey:process.env.MEDIA_S3_SECRET_KEY!},forcePathStyle:true});try{await s3.send(new PutObjectCommand({Bucket:process.env.MEDIA_S3_BUCKET,Key:a.objectKey,Body:png,ContentType:"image/webp"}));await reconcileContentAsset(hero,a.id,claim);await assert.rejects(s3.send(new GetObjectCommand({Bucket:process.env.MEDIA_S3_BUCKET,Key:a.objectKey})));assert.equal((await prisma.contentAsset.findUniqueOrThrow({where:{id:a.id}})).state,"deleted");}finally{s3.destroy();}});
 await check("D1 settings/offers remain usable after CMS migration",async()=>{const s=(await readBusiness(headers,"settings")).settings!;const f=new FormData();for(const [k,v]of Object.entries({version:s.version,threshold:"5000",lowStock:"5",consentVisible:"false",consentNotice:"TEST notice"}))f.set(k,v);assert((await writeBusiness(headers,"settings",f)).ok);assert.equal((await readBusiness(headers,"settings")).settings?.free_shipping_threshold_minor,"500000");assert.equal(previewOffer(BigInt(10000),"percentage",BigInt(1000)),BigInt(1000));});
 assert.equal(prisma.$transaction,transaction);
 await check("failed upload remains invisible and same-key retry recovers; corrupt storage is not served",async()=>{const entry=randomUUID(),key=randomUUID();assert((await saveCms(headers,make(entry))).ok);const old=process.env.MEDIA_S3_SECRET_KEY;process.env.MEDIA_S3_SECRET_KEY="incorrect-disposable-secret";try{assert(!(await upload(entry,key,"1")).ok);}finally{process.env.MEDIA_S3_SECRET_KEY=old;}assert.equal((await prisma.contentEntry.findUniqueOrThrow({where:{id:entry}})).coverId,null);assert((await upload(entry,key,"1")).ok);const a=await prisma.contentAsset.findFirstOrThrow({where:{entryId:entry}});const s3=new S3Client({endpoint:process.env.MEDIA_S3_ENDPOINT,region:process.env.MEDIA_S3_REGION,credentials:{accessKeyId:process.env.MEDIA_S3_ACCESS_KEY!,secretAccessKey:process.env.MEDIA_S3_SECRET_KEY!},forcePathStyle:true});try{const r=await s3.send(new GetObjectCommand({Bucket:process.env.MEDIA_S3_BUCKET,Key:a.objectKey}));const bytes=await r.Body!.transformToByteArray();await s3.send(new PutObjectCommand({Bucket:process.env.MEDIA_S3_BUCKET,Key:a.objectKey,Body:"corrupt",ContentType:"image/webp"}));assert.equal((await cmsImage(new Request("http://localhost"),a.id,true)).status,404);await s3.send(new PutObjectCommand({Bucket:process.env.MEDIA_S3_BUCKET,Key:a.objectKey,Body:bytes,ContentType:"image/webp"}));assert.equal((await cmsImage(new Request("http://localhost"),a.id,true)).status,200);}finally{s3.destroy();}});
 await check("actual CMS worker process interruption and restart recovery",async()=>{
  const id=randomUUID();assert((await saveCms(headers,make(id))).ok);assert((await upload(id)).ok);
  const ready=await prisma.contentAsset.findFirstOrThrow({where:{state:"ready",entryId:{not:id},covers:{some:{}}}});
  const retired=await prisma.contentAsset.findFirstOrThrow({where:{entryId:id}});assert.notEqual(ready.id,retired.id);
  assert((await removeCmsImage(headers,(()=>{const f=new FormData();f.set("entryId",id);f.set("version","2");return f;})())).ok);
  await admin.query("UPDATE content_assets SET delete_after=clock_timestamp()-interval '1 second',reconcile_after='epoch' WHERE id=$1",[retired.id]);
  const endpoint=new URL(process.env.MEDIA_S3_ENDPOINT!);let deleted!:()=>void;
  const barrier=new Promise<void>(r=>{deleted=r;});let stalled=false;
  const proxy=httpServer((req,res)=>{const upstream=httpRequest({hostname:endpoint.hostname,port:endpoint.port,path:req.url,method:req.method,headers:req.headers},reply=>{const chunks:Buffer[]=[];reply.on("data",c=>chunks.push(Buffer.from(c)));reply.on("end",()=>{if(req.method==="DELETE"&&req.url?.includes(retired.objectKey)&&reply.statusCode!<300){stalled=true;deleted();return;}res.writeHead(reply.statusCode??502,reply.headers);res.end(Buffer.concat(chunks));});});upstream.on("error",()=>{res.statusCode=502;res.end();});req.pipe(upstream);});
  await new Promise<void>(r=>proxy.listen(0,"127.0.0.1",r));const address=proxy.address();assert(address&&typeof address==="object");
  const launch=(storage:string)=>spawn(process.execPath,["--conditions=react-server","--import","tsx","scripts/reconcile-content.ts"],{env:{...process.env,MEDIA_S3_ENDPOINT:storage},windowsHide:true,stdio:"ignore"});
  const first=launch(`http://127.0.0.1:${address.port}`);const ended=new Promise<number|null>(r=>first.once("exit",r));
  try{await Promise.race([barrier,delay(15000).then(()=>{throw new Error("worker deletion barrier timed out");})]);assert(stalled);
   const claimed=await prisma.contentAsset.findUniqueOrThrow({where:{id:retired.id}});assert.equal(claimed.state,"delete_pending");assert(claimed.claimId);assert(claimed.reconcileAfter>new Date());
   const s3=new S3Client({endpoint:process.env.MEDIA_S3_ENDPOINT,region:process.env.MEDIA_S3_REGION,credentials:{accessKeyId:process.env.MEDIA_S3_ACCESS_KEY!,secretAccessKey:process.env.MEDIA_S3_SECRET_KEY!},forcePathStyle:true});try{await assert.rejects(s3.send(new GetObjectCommand({Bucket:process.env.MEDIA_S3_BUCKET,Key:retired.objectKey})));}finally{s3.destroy();}
   assert(first.kill("SIGKILL"));await ended;
   assert.equal((await prisma.contentAsset.findUniqueOrThrow({where:{id:retired.id}})).state,"delete_pending");
   // Disposable-only lease expiry: the production claim transition is reproduced without waiting a minute. Integrity triggers stay enabled.
   await admin.query("UPDATE content_assets SET reconcile_after=clock_timestamp()-interval '1 second' WHERE id=$1",[retired.id]);
   const second=launch(process.env.MEDIA_S3_ENDPOINT!);assert.equal(await new Promise<number|null>(r=>second.once("exit",r)),0);
   const recovered=await prisma.contentAsset.findUniqueOrThrow({where:{id:retired.id}});assert.equal(recovered.state,"deleted");assert.notEqual(recovered.claimId,claimed.claimId);
   assert.equal((await prisma.contentAsset.findUniqueOrThrow({where:{id:ready.id}})).state,"ready");assert.equal((await cmsImage(new Request("http://localhost"),ready.id,true)).status,200);
   await admin.query("UPDATE content_assets SET reconcile_after=clock_timestamp()-interval '1 second' WHERE id=$1",[retired.id]);
   const third=launch(process.env.MEDIA_S3_ENDPOINT!);assert.equal(await new Promise<number|null>(r=>third.once("exit",r)),0);assert.equal((await prisma.contentAsset.findUniqueOrThrow({where:{id:retired.id}})).state,"deleted");
  }finally{if(first.exitCode===null&&!first.killed){first.kill("SIGKILL");await ended;}proxy.closeAllConnections();await new Promise<void>(r=>proxy.close(()=>r()));}
 });
 await check("batched references preserve order, publication rules, paging and bounded reads",async()=>{
  const second=randomUUID(),draft=await fixture();
  await admin.query("INSERT INTO categories(id,name,slug) VALUES($1,'TEST second',$2)",[second,"test-"+second]);
  const ids=[second,categoryId];
  const draftStory=randomUUID();
  assert((await saveCms(headers,make(draftStory,"0",{products:draft.id,categories:ids.join(",")}))).ok);
  assert(!(await saveCms(headers,make(draftStory,"1",{products:draft.id,state:"published"}))).ok);
  for(let i=0;i<51;i++){
   const categories=(i%2?[...ids].reverse():ids).join(",");
   assert((await saveCms(headers,make(randomUUID(),"0",{categories,order:String(i),state:"published"}))).ok);
  }
  const page1=await readCms(headers,["story"]);
  assert.equal(page1.entries.length,20);
  assert(page1.nextCursor);
  const page2=await readCms(headers,["story"],page1.nextCursor);
  assert.equal(new Set([...page1.entries,...page2.entries].map(x=>x.id)).size,40);
  // Observe the real pg driver and forward each call unchanged.
  const originalQuery=Client.prototype.query;
  let queries=0;
  Client.prototype.query=function(...args:unknown[]){
   const sql=typeof args[0]==="string"?args[0]:(args[0] as {text:string}).text;
   if(/^SELECT /i.test(sql))queries++;
   return originalQuery.apply(this,args);
  };
  try{
   const stories=await publicCms("story");
   assert.equal(stories.length,50);
   assert(queries>0&&queries<=8);
   for(const [i,row] of stories.entries()){
    assert.deepEqual(row.categories.map(c=>c.id),i%2?[...ids].reverse():ids);
    assert.equal(row.products.length,0);
   }
  }finally{Client.prototype.query=originalQuery;}
  await admin.query("UPDATE categories SET active=false WHERE id=$1",[second]);
  assert((await publicCms("story")).every(row=>row.categories.length===1&&row.categories[0].id===categoryId));
 });
 await check("CMS migration recreation and rollback preserve content and assets",async()=>{const snapshot=async()=>{const rows=[];for(const t of ["content_entries","content_assets","content_references"])rows.push((await admin.query("SELECT md5(coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text)::text,'[]')) hash FROM "+t+" t")).rows[0].hash);return rows;};const before=await snapshot();await admin.query("BEGIN");try{await admin.query("DROP TABLE content_entries,content_assets,content_references CASCADE; DROP FUNCTION guard_content_asset(),guard_content_cover()");await admin.query(readFileSync("prisma/migrations/20261030010000_add_content_cms/migration.sql","utf8").replace(/^BEGIN;\s*/,"").replace(/COMMIT;\s*$/,""));}finally{await admin.query("ROLLBACK");}assert.deepEqual(await snapshot(),before);});
 if(process.env.CMS_BROWSER==="1")await check("real CMS password/TOTP browser acceptance",browserFixture);
 return {status:"PASSED",cases:results};
}
async function check(name:string,run:()=>Promise<void>){current=name;const started=Date.now();await run();results.push({name,elapsedMs:Date.now()-started});console.log(`PASS: ${name}`);}
async function fixture(){const id=randomUUID(),variantId=randomUUID();await admin.query("INSERT INTO products(id,category_id,name,slug,description) VALUES($1,$2,'TEST media product',$3,'TEST disposable')",[id,categoryId,`test-${id}`]);await admin.query("INSERT INTO product_variants(id,product_id,sku,size_code,size_label,color_code,color_label,price_minor) VALUES($1,$2,$3,'large','Large','gold','Gold',1000)",[variantId,id,`TEST-${variantId.toUpperCase()}`]);return {id,variantId};}
async function seed(){await admin.connect();await monitor.connect();const row=(await admin.query("SELECT current_database() db,current_setting('server_version_num') version")).rows[0];assert.equal(row.db,database);assert.equal(row.version,"180006");
 if(process.env.G3_SCHEMA_VERIFY==="1")await verifyG3Schema(admin);
 else assert.equal((await admin.query("SELECT count(*)::int n FROM _prisma_migrations")).rows[0].n,9);
 userId=randomUUID();actorId=randomUUID();sessionId=randomUUID();categoryId=randomUUID();const now=new Date(),token=randomUUID(),expiresAt=new Date(Date.now()+3600000);roleId=(await admin.query("SELECT id FROM admin_roles WHERE name='OWNER'")).rows[0].id;
 await admin.query('INSERT INTO auth_users(id,name,email,"twoFactorEnabled","updatedAt") VALUES($1,\'TEST media operator\',$2,true,$3)',[userId,`${userId}@example.invalid`,now]);await admin.query("INSERT INTO admin_users(id,user_id,role_id,active) VALUES($1,$2,$3,true)",[actorId,userId,roleId]);await admin.query('INSERT INTO auth_sessions(id,"userId",token,"createdAt","updatedAt","expiresAt",mfa_verified_at) VALUES($1,$2,$3,$4,$4,$5,$4)',[sessionId,userId,token,now,expiresAt]);await admin.query('INSERT INTO auth_two_factors(id,secret,"backupCodes","userId",verified) VALUES($1,\'TEST ONLY\',\'[]\',$2,true)',[randomUUID(),userId]);
 Reflect.set(auth.api,"getSession",async(args:{query:unknown})=>{assert.deepEqual(args.query,{disableCookieCache:true,disableRefresh:true});return signedIn?{user:{id:userId},session:{id:sessionId,userId,token,createdAt:now,expiresAt}}:null;});await admin.query("INSERT INTO categories(id,name,slug) VALUES($1,'TEST media category',$2)",[categoryId,`test-${run}`]);png=await sharp({create:{width:40,height:30,channels:4,background:"#235634"}}).png().toBuffer();}

async function browserFixture(){const browserProduct=await fixture(),email=`${randomUUID()}@example.invalid`,password=`TEST-${randomUUID()}-Aa!`,secret=randomUUID().replaceAll("-",""),id=randomUUID(),context=await auth.$context;
 await admin.query('INSERT INTO auth_users(id,name,email,"twoFactorEnabled","updatedAt") VALUES($1,\'TEST media browser operator\',$2,true,clock_timestamp())',[id,email]);await admin.query('INSERT INTO auth_accounts(id,"accountId","providerId","userId",password,"updatedAt") VALUES($1,$2,\'credential\',$2,$3,clock_timestamp())',[randomUUID(),id,await context.password.hash(password)]);await admin.query("INSERT INTO admin_users(user_id,role_id,active) VALUES($1,$2,true)",[id,roleId]);await admin.query('INSERT INTO auth_two_factors(id,secret,"backupCodes","userId",verified) VALUES($1,$2,$3,$4,true)',[randomUUID(),await symmetricEncrypt({key:context.secretConfig,data:secret}),await symmetricEncrypt({key:context.secretConfig,data:"[]"}),id]);await admin.query("GRANT INSERT,UPDATE,DELETE ON auth_sessions,auth_verifications,auth_two_factors,auth_users,auth_accounts TO receiving_runtime");
 const server=createServer();await new Promise<void>(r=>server.listen(0,"127.0.0.1",r));const address=server.address();assert(address&&typeof address==="object");const port=address.port;await new Promise<void>(r=>server.close(()=>r()));const origin=`http://127.0.0.1:${port}`,generated=readFileSync("next-env.d.ts"),config=readFileSync("tsconfig.json");const child=spawn(process.execPath,[resolve("scripts/inventory-test-server.mjs"),String(port)],{env:{...process.env,AAFIYAT_INVENTORY_TEST_RUN:run,BETTER_AUTH_URL:origin,NODE_ENV:"development",NEXT_TELEMETRY_DISABLED:"1"},windowsHide:true,stdio:"ignore"});const ready=process.env.INVENTORY_TEST_RESULTS+".browser-ready.json",finished=process.env.INVENTORY_TEST_RESULTS+".browser-finished.json",imageFile=process.env.INVENTORY_TEST_RESULTS+".fixture.png";
 try{let booted=false;for(let i=0;i<35;i++){try{if((await fetch(origin+"/admin/login",{signal:AbortSignal.timeout(5000)})).ok){booted=true;break;}}catch{}await delay(500);}assert(booted);writeFileSync(imageFile,png);writeFileSync(ready,JSON.stringify({origin,email,password,secret,userId:id,productId:browserProduct.id,variantId:browserProduct.variantId,categoryId,imageFile,finished}),{mode:0o600});console.log(`BROWSER_READY ${ready}`);for(let i=0;i<2400&&!existsSync(finished);i++)await delay(500);assert(existsSync(finished));const e=JSON.parse(readFileSync(finished,"utf8"));assert.equal(e.status,"PASSED");assert((await admin.query('SELECT 1 FROM auth_sessions WHERE "userId"=$1 AND mfa_verified_at IS NOT NULL',[id])).rowCount>0);
 }finally{if(child.pid)spawnSync("taskkill",["/PID",String(child.pid),"/T","/F"],{windowsHide:true,stdio:"ignore"});for(const f of [ready,imageFile])if(existsSync(f))unlinkSync(f);writeFileSync("next-env.d.ts",generated);writeFileSync("tsconfig.json",config);const output=resolve(`.local/inventory-a1-build-${run}`);assert(output.startsWith(resolve(".local")+sep));if(existsSync(output)){assert(!lstatSync(output).isSymbolicLink());rmSync(output,{recursive:true,force:true,maxRetries:3,retryDelay:300});}}
}


verify().then(e=>writeFileSync(process.env.INVENTORY_TEST_RESULTS!,JSON.stringify(e,null,2))).catch(e=>{writeFileSync(process.env.INVENTORY_TEST_RESULTS!,JSON.stringify({status:"FAILED",failedAt:current,name:e?.name,code:e?.code,assertion:e instanceof assert.AssertionError?{message:e.message,stack:e.stack}:undefined,cases:results},null,2));console.error("FAIL: "+current+" "+e?.name+" "+(e?.code??""));process.exitCode=1;}).finally(async()=>{Reflect.set(auth.api,"getSession",original);await prisma.$disconnect();await admin.end();await monitor.end();});
