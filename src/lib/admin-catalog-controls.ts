import { visibleCategorySql } from "@/lib/category-visibility";
import "server-only";
import { auditCatalogue, changedFields } from "./catalogue-audit";
import { randomUUID } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requireAdminPermission } from "@/lib/admin-authorization";
import { getAdminDashboard } from "@/lib/admin-dashboard";
import { hasAdminPermission } from "@/lib/admin-permissions";
import { CatalogControlError,strictFields,identifier,revision,normalized,reject,decodeImage,digest,objectKey } from "./media-validation";
import { storeVerified,deleteObject,storageConfigured } from "./media-storage";

export type CatalogResult={ok:true;message:string;productId?:string}|{ok:false;code:string;message:string};
type Tx=Prisma.TransactionClient;
const options={maxWait:5000,timeout:15000};
async function transaction<T>(run:(tx:Tx)=>Promise<T>){return prisma.$transaction(async tx=>{await tx.$executeRaw`SET LOCAL lock_timeout='2s'`;await tx.$executeRaw`SET LOCAL statement_timeout='5s'`;return run(tx);},options);}
async function writer(headers:Headers){const base=auth.options.baseURL;if(typeof base!=="string"||headers.get("origin")!==new URL(base).origin||headers.get("sec-fetch-site")==="cross-site")reject("ACCESS_DENIED","Catalogue access denied.");try{return await requireAdminPermission("catalog:write",headers);}catch{reject("ACCESS_DENIED","Catalogue access denied.");}}
async function parent(tx:Tx,id:string,expected?:string){const [p]=await tx.$queryRaw<{id:string;lifecycle:string;categoryId:string;version:string}[]>`SELECT id,lifecycle,category_id AS "categoryId",to_char(updated_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS version FROM products WHERE id=${id}::uuid FOR UPDATE`;if(!p)reject("NOT_FOUND","Product unavailable.");if(expected&&p.version!==expected)reject("CONFLICT","This product changed. Reload before starting a new operation.");return p;}
async function advance(tx:Tx,id:string){await tx.$executeRaw`UPDATE products SET updated_at=GREATEST(clock_timestamp(),updated_at+interval '1 microsecond') WHERE id=${id}::uuid`;}
function editable(lifecycle:string){if(!["draft","active","discontinued"].includes(lifecycle))reject("INELIGIBLE","Archived products cannot be changed.");}
async function eligibility(tx:Tx,p:{id:string;categoryId:string},locks=false){
 const categories=locks?await tx.$queryRaw<{active:boolean}[]>`SELECT ${visibleCategorySql} AS active FROM categories c WHERE id=${p.categoryId}::uuid FOR SHARE`:await tx.$queryRaw<{active:boolean}[]>`SELECT ${visibleCategorySql} AS active FROM categories c WHERE id=${p.categoryId}::uuid`;
 const variants=await tx.$queryRaw<{id:string;active:boolean;price:bigint;currency:string;archived:boolean}[]>(Prisma.sql`SELECT id,active,price_minor AS price,currency,archived_at IS NOT NULL AS archived FROM product_variants WHERE product_id=${p.id}::uuid ORDER BY id ${locks?Prisma.sql`FOR UPDATE`:Prisma.empty}`);
 const images=await tx.$queryRaw<{id:string}[]>(Prisma.sql`SELECT a.id FROM product_media m JOIN media_assets a ON a.id=m.asset_id WHERE m.product_id=${p.id}::uuid AND a.state='ready' ORDER BY a.id ${locks?Prisma.sql`FOR SHARE OF a`:Prisma.empty}`);
 const reasons:string[]=[];if(categories[0]?.active!==true)reasons.push("An active category is required.");if(!variants.some(v=>v.active&&!v.archived&&v.currency.trim()==="BDT"&&v.price>BigInt(0)))reasons.push("An active, unarchived variant with positive BDT pricing is required.");if(!images.length)reasons.push("At least one verified ready image is required.");return reasons;
}
async function upload(headers:Headers,form:FormData,actor:string){
 const v=strictFields(form,["operation","productId","version","idempotencyKey","altText","file"]);const productId=identifier(v.productId),expected=revision(v.version),key=identifier(v.idempotencyKey),alt=normalized(v.altText,300,true);if(!storageConfigured())reject("STORAGE","Object storage is not configured. No upload has been confirmed.");const image=await decodeImage(v.file);
 const fingerprint=digest(JSON.stringify({v:1,op:"product-image",actor,productId,expected,alt,source:image.sourceHash}));
 const asset=await transaction(async tx=>{
  const p=await parent(tx,productId);editable(p.lifecycle);const existing=await tx.mediaAsset.findUnique({where:{idempotencyKey:key}});
  if(existing){if(existing.requestFingerprint!==fingerprint||existing.actorAdminId!==actor||existing.productId!==productId)reject("CONFLICT","This upload key cannot be reused for this request.");return existing;}
  if(p.version!==expected)reject("CONFLICT","The product changed. Reload before uploading.");if(await tx.productMedia.count({where:{productId}})>=20)reject("LIMIT","A product supports at most twenty images.");
  const id=randomUUID();await tx.$executeRaw`INSERT INTO media_assets(id,product_id,actor_admin_id,object_key,byte_size,width,height,stored_hash,request_fingerprint,idempotency_key) VALUES(${id}::uuid,${productId}::uuid,${actor}::uuid,${objectKey(productId,id)},${image.bytes.length},${image.width},${image.height},${image.storedHash},${fingerprint},${key}::uuid) ON CONFLICT(idempotency_key) DO NOTHING`;
  const saved=await tx.mediaAsset.findUniqueOrThrow({where:{idempotencyKey:key}});if(saved.requestFingerprint!==fingerprint||saved.actorAdminId!==actor||saved.productId!==productId)reject("CONFLICT","This upload key cannot be reused for this request.");return saved;
 });
 if(asset.readyAt)return {ok:true as const,productId,message:`Previously recorded upload receipt: ${asset.id}. Reload to view its current gallery association.`};
 if(asset.state!=="pending")reject("CONFLICT","This incomplete upload has expired. Reload and review before starting a new operation.");
 const attempt=randomUUID();
 await transaction(async tx=>{await parent(tx,productId);const count=await tx.$executeRaw`UPDATE media_assets SET upload_attempt_id=${attempt}::uuid,upload_attempt_expires_at=clock_timestamp()+interval '60 seconds' WHERE id=${asset.id}::uuid AND state='pending' AND created_at>clock_timestamp()-interval '24 hours' AND (upload_attempt_id IS NULL OR upload_attempt_expires_at<clock_timestamp())`;if(count!==1)reject("CONFLICT","An upload attempt is already active or the asset has expired.");});
 try{await storeVerified(asset.objectKey,image.bytes,image.storedHash);}catch(error){await prisma.$executeRaw`UPDATE media_assets SET upload_attempt_id=NULL,upload_attempt_expires_at=NULL WHERE id=${asset.id}::uuid AND state='pending' AND upload_attempt_id=${attempt}::uuid`;throw error;}
 // Authorization is refreshed after object I/O, before the transaction exposes an image.
 const principal=await writer(headers);if(principal.adminUserId!==actor)reject("ACCESS_DENIED","Catalogue access denied.");
 return transaction(async tx=>{const p=await parent(tx,productId);editable(p.lifecycle);const [current]=await tx.$queryRaw<{state:string;ready:boolean;valid:boolean}[]>`SELECT state,ready_at IS NOT NULL AS ready,(upload_attempt_id=${attempt}::uuid AND upload_attempt_expires_at>clock_timestamp()) AS valid FROM media_assets WHERE id=${asset.id}::uuid FOR UPDATE`;if(current.ready)return {ok:true as const,productId,message:`Recorded upload receipt: ${asset.id}.`};if(current.state!=="pending"||!current.valid||p.version!==expected)reject("CONFLICT","The product changed or the upload attempt expired. Reload before retrying.");const count=await tx.productMedia.count({where:{productId}});if(count>=20)reject("LIMIT","A product supports at most twenty images.");await tx.$executeRaw`UPDATE media_assets SET state='ready',ready_at=clock_timestamp(),upload_attempt_id=NULL,upload_attempt_expires_at=NULL WHERE id=${asset.id}::uuid`;await tx.productMedia.create({data:{productId,assetId:asset.id,altText:alt,sortOrder:count,isCover:count===0}});await advance(tx,productId);
  await auditCatalogue(tx,actor,"gallery.upload",asset.id,{productId,toOrder:count,isCover:count===0});
  return {ok:true as const,productId,message:`Image verified and recorded. Upload receipt: ${asset.id}. Reload before another operation.`};});
}
export async function mutateCatalog(headers:Headers,form:FormData):Promise<CatalogResult>{try{
 const principal=await writer(headers);const operation=form.get("operation");if(operation==="upload")return await upload(headers,form,principal.adminUserId);
 if(operation==="createCategory"||operation==="updateCategory"){
  const edit=operation==="updateCategory",v=strictFields(form,["operation",...(form.has("parentId")?["parentId"]:[]),"name","slug","active","sortOrder","seoTitle","seoDescription",...(edit?["categoryId","version"]:[])]);
  const name=normalized(v.name,120,true),slug=normalized(v.slug,100,true).toLowerCase(),seoTitle=normalized(v.seoTitle,70),seoDescription=normalized(v.seoDescription,160);if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)||!["true","false"].includes(String(v.active))||typeof v.sortOrder!=="string"||!/^\d{1,7}$/.test(v.sortOrder)||Number(v.sortOrder)>1000000)reject();const data={name,slug,active:v.active==="true",sortOrder:Number(v.sortOrder),seoTitle:seoTitle||null,seoDescription:seoDescription||null};
  const proposed = v.parentId === undefined ? undefined : v.parentId === "" ? null : identifier(v.parentId);
  await transaction(async tx=>{
  if(proposed){
    const roots=await tx.$queryRaw<{id:string}[]>`SELECT id FROM categories WHERE id=${proposed}::uuid AND parent_id IS NULL FOR UPDATE`;
    if(!roots.length || proposed===v.categoryId)reject("INELIGIBLE","Select a different top-level category.");
  }
  if(!edit){
    const created=await tx.category.create({data:{...data,parentId:proposed??null},select:{id:true}});
    await auditCatalogue(tx,principal.adminUserId,"category.create",created.id,{...(proposed && {toParent:proposed}),active:data.active,toOrder:data.sortOrder});
    return;
  }
  const id=identifier(v.categoryId),expected=revision(v.version);const [row]=await tx.$queryRaw<{version:string}[]>`SELECT to_char(updated_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS version FROM categories WHERE id=${id}::uuid FOR UPDATE`;if(!row||row.version!==expected)reject("CONFLICT","This category changed. Reload before saving.");
  const before=await tx.category.findUniqueOrThrow({where:{id},select:{
    parentId:true,name:true,slug:true,active:true,sortOrder:true,seoTitle:true,seoDescription:true,
  }});
  const parentId=proposed===undefined?before.parentId:proposed;
  if(parentId && await tx.category.findFirst({where:{parentId:id},select:{id:true}}))
    reject("INELIGIBLE","Move the subcategories before changing this parent.");
  const changed=changedFields(before,{...data,parentId});
  await tx.$executeRaw`UPDATE categories SET parent_id=${parentId}::uuid,name=${name},slug=${slug},active=${data.active},sort_order=${data.sortOrder},seo_title=${data.seoTitle},seo_description=${data.seoDescription},updated_at=GREATEST(clock_timestamp(),updated_at+interval '1 microsecond') WHERE id=${id}::uuid`;
  await auditCatalogue(tx,principal.adminUserId,"category.update",id,{
    changed,...(changed.includes("parentId")&&{fromParent:before.parentId,toParent:parentId}),...(changed.includes("active")&&{active:data.active}),
    ...(changed.includes("sortOrder")&&{fromOrder:before.sortOrder,toOrder:data.sortOrder}),
  });
  });return {ok:true,message:"Category saved. Reload to see current metadata."};
 }
 if(operation==="lifecycle"){
  const v=strictFields(form,["operation","productId","version","transition"]),id=identifier(v.productId),expected=revision(v.version),target=v.transition;if(!["publish","discontinue","archive"].includes(String(target)))reject();
  await transaction(async tx=>{const p=await parent(tx,id,expected);let next="";if(target==="publish"&&p.lifecycle==="draft"){const reasons=await eligibility(tx,p,true);if(reasons.length)reject("INELIGIBLE",reasons.join(" "));next="active";}
   else if(target==="discontinue"&&p.lifecycle==="active")next="discontinued";
   else if(target==="archive"&&["draft","discontinued"].includes(p.lifecycle)){
    await tx.$queryRaw`SELECT id FROM product_variants WHERE product_id=${id}::uuid ORDER BY id FOR UPDATE`;
    const balances=await tx.$queryRaw<{onHand:number;reserved:number}[]>`SELECT b.on_hand AS "onHand",b.reserved FROM inventory_balances b JOIN product_variants v ON v.id=b.variant_id WHERE v.product_id=${id}::uuid ORDER BY b.variant_id FOR UPDATE OF b`;
    if(balances.some(b=>b.onHand!==0||b.reserved!==0))reject("INELIGIBLE","Reconcile stock and reservations to zero before archiving.");
    const open=await tx.$queryRaw<{id:string}[]>`SELECT o.id FROM orders o JOIN order_items i ON i.order_id=o.id JOIN product_variants v ON v.id=i.variant_id WHERE v.product_id=${id}::uuid AND o.cancelled_at IS NULL AND o.fulfillment_status NOT IN ('delivered','cancelled') AND (o.accepted_at IS NOT NULL OR o.payment_status='pending') LIMIT 1`;if(open.length)reject("INELIGIBLE","An open accepted or pending-payment order references this product.");next="archived";
   }else reject("INELIGIBLE","This transition is unavailable. Active products must be discontinued before archiving.");
   await tx.$executeRaw`UPDATE products SET lifecycle=${next},archived_at=CASE WHEN ${next}='archived' THEN clock_timestamp() ELSE NULL END,updated_at=GREATEST(clock_timestamp(),updated_at+interval '1 microsecond') WHERE id=${id}::uuid`;
   const [r]=await tx.$queryRaw<{version:string}[]>`SELECT to_char(updated_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS version FROM products WHERE id=${id}::uuid`;await tx.productLifecycleEvent.create({data:{productId:id,actorAdminId:principal.adminUserId,fromState:p.lifecycle,toState:next,revision:r.version}});
   await auditCatalogue(tx,principal.adminUserId,"product.lifecycle",id,{fromState:p.lifecycle,toState:next});
  });return {ok:true,productId:id,message:"Product lifecycle updated and audit evidence recorded. Reload to view current state."};
 }
 if(operation==="gallery"){
  const v=strictFields(form,["operation","productId","version","mediaId","change","altText","variantId"]),id=identifier(v.productId),expected=revision(v.version),mediaId=identifier(v.mediaId),alt=normalized(v.altText,300,true),variantId=v.variantId===""?null:identifier(v.variantId),change=v.change;
  if(!["cover","up","down","metadata","remove"].includes(String(change)))reject();
  await transaction(async tx=>{const p=await parent(tx,id,expected);editable(p.lifecycle);if(variantId){const [variant]=await tx.$queryRaw<{id:string}[]>`SELECT id FROM product_variants WHERE id=${variantId}::uuid AND product_id=${id}::uuid AND archived_at IS NULL FOR UPDATE`;if(!variant)reject("BINDING","Choose a non-archived variant from this product.");}
   const items=await tx.productMedia.findMany({where:{productId:id},orderBy:{sortOrder:"asc"}}),item=items.find(i=>i.id===mediaId);if(!item)reject("BINDING","Image unavailable for this product.");
   await tx.$queryRaw`SELECT id FROM media_assets WHERE id=${item.assetId}::uuid FOR UPDATE`;
   if(change==="cover"){await tx.productMedia.updateMany({where:{productId:id,isCover:true},data:{isCover:false}});await tx.productMedia.update({where:{id:mediaId},data:{isCover:true}});}
   else if(change==="metadata")await tx.productMedia.update({where:{id:mediaId},data:{altText:alt,variantId}});
   else{
    const list=[...items],index=list.findIndex(i=>i.id===mediaId);if(change==="remove"){
     if(p.lifecycle==="active"&&items.length===1)reject("INELIGIBLE","Discontinue the product before removing its last image.");await tx.productMedia.delete({where:{id:mediaId}});list.splice(index,1);if(item.isCover&&list[0])await tx.productMedia.update({where:{id:list[0].id},data:{isCover:true}});await tx.$executeRaw`UPDATE media_assets SET state='delete_pending',delete_after=clock_timestamp()+interval '24 hours' WHERE id=${item.assetId}::uuid`;
    }else{const adjacent=change==="up"?index-1:index+1;if(adjacent<0||adjacent>=list.length)reject("NO_CHANGE","This image is already at the edge of the gallery.");[list[index],list[adjacent]]=[list[adjacent],list[index]];}
    await tx.$executeRaw`SET CONSTRAINTS product_media_product_id_sort_order_key DEFERRED`;for(let i=0;i<list.length;i++)await tx.productMedia.update({where:{id:list[i].id},data:{sortOrder:i}});
   }
   await advance(tx,id);
   const actor=principal.adminUserId;
   const productId=id;
   if(change==="metadata"){
     const changed=changedFields(item,{altText:alt,variantId});
     await auditCatalogue(tx,actor,"gallery.metadata",item.assetId,{
       productId,changed,...(changed.includes("variantId")&&{fromVariant:item.variantId,toVariant:variantId}),
     });
   }else if(change==="cover"){
     if(!item.isCover)await auditCatalogue(tx,actor,"gallery.cover",item.assetId,{
       productId,previousCover:items.find(m=>m.isCover)?.assetId,nextCover:item.assetId,
     });
   }else if(change==="remove"){
     await auditCatalogue(tx,actor,"gallery.remove",item.assetId,{
       productId,fromOrder:item.sortOrder,isCover:item.isCover,
       ...(item.isCover&&{nextCover:items.find(m=>m.id!==mediaId)?.assetId}),
     });
   }else{
     await auditCatalogue(tx,actor,"gallery.reorder",item.assetId,{
       productId,fromOrder:item.sortOrder,toOrder:items.indexOf(item)+(change==="up"?-1:1),
     });
   }
  });return {ok:true,productId:id,message:"Gallery updated. Removed associations retain objects for safe delayed cleanup. Reload before another operation."};
 }
 reject();
 }catch(error){if(error instanceof CatalogControlError)return {ok:false,code:error.code,message:error.message};if((error as {code?:string})?.code==="P2002")return {ok:false,code:"CONFLICT",message:"A unique identifier or slug is already in use. Review the existing record before retrying."};return {ok:false,code:"UNAVAILABLE",message:"The operation could not be confirmed. For uploads, retain the same file, fields and request key when retrying."};}}

export async function getProductControls(headers:Headers,value:string,after?:unknown){const dashboard=await getAdminDashboard(headers,"catalog:read"),id=identifier(value),cursor=after===undefined?null:identifier(after);
 const [product]=await prisma.$queryRaw<{id:string;name:string;lifecycle:string;categoryId:string;version:string}[]>`SELECT id,name,lifecycle,category_id AS "categoryId",to_char(updated_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS version FROM products WHERE id=${id}::uuid`;if(!product)reject("NOT_FOUND","Product unavailable.");
 const [schema]=await prisma.$queryRaw<{available:boolean}[]>`SELECT to_regclass('public.media_assets') IS NOT NULL AS available`;if(!schema.available)return {dashboard,product,available:false as const,canWrite:false,gallery:[],variants:[],reasons:["Media schema awaits separately authorized deployment."],events:[],nextCursor:null,storage:storageConfigured()};
 const data=await transaction(async tx=>{const gallery=await tx.productMedia.findMany({where:{productId:id,asset:{state:"ready"}},orderBy:{sortOrder:"asc"},select:{id:true,assetId:true,altText:true,variantId:true,variant:{select:{sku:true}},isCover:true,sortOrder:true}});const variants=await tx.productVariant.findMany({where:{productId:id,archivedAt:null},orderBy:{id:"asc"},take:25,select:{id:true,sku:true}});const reasons=await eligibility(tx,product);const events=await tx.$queryRaw<{id:string;fromState:string;toState:string;actor:string;createdAt:string}[]>`SELECT e.id,e.from_state AS "fromState",e.to_state AS "toState",u.name AS actor,to_char(e.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "createdAt" FROM product_lifecycle_events e JOIN admin_users a ON a.id=e.actor_admin_id JOIN auth_users u ON u.id=a.user_id WHERE e.product_id=${id}::uuid AND (${cursor}::uuid IS NULL OR (e.created_at,e.id)<(SELECT created_at,id FROM product_lifecycle_events WHERE product_id=${id}::uuid AND id=${cursor}::uuid)) ORDER BY e.created_at DESC,e.id DESC LIMIT 21`;return {gallery,variants,reasons,events:events.slice(0,20),nextCursor:events.length>20?events[19].id:null};});return {dashboard,product,available:true as const,canWrite:hasAdminPermission(dashboard.role,"catalog:write"),...data,storage:storageConfigured()};
}
export async function getCategoryControls(headers:Headers,cursor?:unknown){const dashboard=await getAdminDashboard(headers,"catalog:read"),after=cursor===undefined?null:identifier(cursor);const rows=await prisma.$queryRaw<{parentId:string|null;parentName:string|null;id:string;name:string;slug:string;active:boolean;sortOrder:number;seoTitle:string|null;seoDescription:string|null;version:string}[]>`SELECT parent_id AS "parentId",(SELECT name FROM categories r WHERE r.id=categories.parent_id) AS "parentName",id,name,slug,active,sort_order AS "sortOrder",seo_title AS "seoTitle",seo_description AS "seoDescription",to_char(updated_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS version FROM categories WHERE (${after}::uuid IS NULL OR id>${after}::uuid) ORDER BY id LIMIT 26`;return {dashboard,canWrite:hasAdminPermission(dashboard.role,"catalog:write"),items:rows.slice(0,25),nextCursor:rows.length>25?rows[24].id:null};}

// Explicit maintenance primitive, not an automatic job. Product -> asset locks;
// deletion tombstones prevent any new reference while object I/O is in progress.
export async function reconcileMediaAsset(productId:string,assetId:string,claimId?:string):Promise<void>{const p=identifier(productId),a=identifier(assetId),claim=claimId===undefined?null:identifier(claimId);const key=await transaction(async tx=>{await parent(tx,p);const [asset]=await tx.$queryRaw<{objectKey:string;state:string;eligible:boolean;claimValid:boolean}[]>`SELECT object_key AS "objectKey",state,((state='deleted') OR (state='delete_pending' AND delete_after<=clock_timestamp()) OR (state='pending' AND created_at<clock_timestamp()-interval '24 hours')) AS eligible,(${claim}::uuid IS NULL OR (reconcile_claim_id=${claim}::uuid AND reconcile_after>clock_timestamp())) AS "claimValid" FROM media_assets WHERE id=${a}::uuid AND product_id=${p}::uuid FOR UPDATE`;if(!asset?.eligible||!asset.claimValid||await tx.productMedia.count({where:{assetId:a}}))reject("INELIGIBLE","This asset is referenced, its claim expired, or its cleanup grace period has not elapsed.");if(asset.state!=="deleted")await tx.$executeRaw`UPDATE media_assets SET state='delete_pending',delete_after=COALESCE(delete_after,clock_timestamp()),upload_attempt_id=NULL,upload_attempt_expires_at=NULL WHERE id=${a}::uuid`;return asset.objectKey;});await deleteObject(key);await transaction(async tx=>{await parent(tx,p);const [asset]=await tx.$queryRaw<{claimValid:boolean}[]>`SELECT (${claim}::uuid IS NULL OR (reconcile_claim_id=${claim}::uuid AND reconcile_after>clock_timestamp())) AS "claimValid" FROM media_assets WHERE id=${a}::uuid FOR UPDATE`;if(!asset?.claimValid||await tx.productMedia.count({where:{assetId:a}}))reject("INELIGIBLE","The cleanup claim expired or the asset is referenced.");await tx.$executeRaw`UPDATE media_assets SET state='deleted' WHERE id=${a}::uuid AND state='delete_pending'`;});}
export async function cleanupMediaAsset(headers:Headers,productId:string,assetId:string):Promise<CatalogResult>{try{await writer(headers);await reconcileMediaAsset(productId,assetId);return {ok:true,productId,message:"Cleanup attempted; the retained tombstone remains eligible for recurring reconciliation."};}catch{return {ok:false,code:"UNAVAILABLE",message:"Cleanup was not confirmed. Referenced objects must be retained."};}}
