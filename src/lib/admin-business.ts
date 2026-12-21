import "server-only";
import { copyKeys, parseCopy, type StoreCopy } from "./storefront-settings";
import { visibleCategory } from "./category-visibility";
import { trackingPrefix } from "./fulfillment-rules";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "./prisma";
import { auth } from "./auth";
import { getAdminDashboard } from "./admin-dashboard";
import { requireAdminPermission } from "./admin-authorization";
import { BusinessInputError,strictBusinessFields,minorUnits,parseOfferValue,plainText,boundedInteger,booleanText,utcInstant } from "./business-rules";
import { storageConfigured } from "./media-storage";
type Settings={storefront:StoreCopy;promotions_enabled:boolean;inside_label:string;outside_label:string;document_brand:string;service_contact:string;document_footer:string;courier_name:string;tracking_base:string;payment_message:string;reservation_minutes:number;inside_fee_minor:bigint;outside_fee_minor:bigint;free_enabled:boolean;inclusive:boolean;cod_enabled:boolean;online_enabled:boolean;version:bigint;free_shipping_threshold_minor:bigint;low_stock_threshold:number|null;consent_visible:boolean;consent_notice:string;consent_version:number;exchange_days:number;exchange_anchor:string;reviews_enabled:boolean};
type OfferRow={product_id:string|null;category_id:string|null;product_name:string|null;category_name:string|null;
 minimum:bigint;usage_limit:number|null;account_limit:number|null;redeemable:boolean;used:number;held:number;id:string;name:string;coupon_code:string|null;kind:string;value:bigint;starts_at:Date;ends_at:Date;active:boolean;version:bigint};
class Conflict extends Error{}
function revision(value:string){if(!/^[1-9]\d{0,18}$/.test(value)||BigInt(value)>BigInt("9223372036854775806"))throw new BusinessInputError();return BigInt(value);}
function uuid(value:string){if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value))throw new BusinessInputError();return value.toLowerCase();}
const settingsDto=(r:Settings)=>({...r,inside_fee_minor:String(r.inside_fee_minor),outside_fee_minor:String(r.outside_fee_minor),version:r.version.toString(),free_shipping_threshold_minor:r.free_shipping_threshold_minor.toString()});
const offerDto=(r:OfferRow)=>({...r,minimum:String(r.minimum),version:r.version.toString(),value:r.value.toString(),starts_at:r.starts_at.toISOString(),ends_at:r.ends_at.toISOString()});
export async function readBusiness(headers:Headers,mode:"settings"|"offers",cursor?:string){
 const permission=mode==="settings"?"settings:manage":"marketing:manage";
 const dashboard=await getAdminDashboard(headers,permission);
 const after=cursor?uuid(cursor):null;
 const [present]=await prisma.$queryRaw<{present:boolean}[]>`SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='business_settings' AND column_name='promotions_enabled') AND to_regclass('public.offers') IS NOT NULL AS present`;
 if(!present.present)return {dashboard,available:false as const,settings:null,offers:[],nextCursor:null,audit:[],storage:storageConfigured()};
 const [settings]=await prisma.$queryRaw<Settings[]>`SELECT * FROM business_settings WHERE id=true`;
 const offers=mode==="offers"?await prisma.$queryRaw<OfferRow[]>`SELECT f.*,p.name product_name,c.name category_name,
  (SELECT count(*)::int FROM offer_uses u WHERE u.offer_id=f.id AND state='held') held
  FROM offers f LEFT JOIN products p ON p.id=f.product_id LEFT JOIN categories c ON c.id=f.category_id
  WHERE (${after}::uuid IS NULL OR f.id>${after}::uuid) ORDER BY f.id LIMIT 21`:[];
 const prefix=mode==="settings"?"settings.update":"offer.%";
 const audit=await prisma.$queryRaw<{id:string;action:string;entity_id:string;summary:Prisma.JsonValue;at:string}[]>`SELECT id,action,entity_id,summary,to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS at FROM audit_logs WHERE action LIKE ${prefix} ORDER BY created_at DESC,id DESC LIMIT 20`;
 return {dashboard,available:true as const,settings:mode==="settings"?settingsDto(settings):null,offers:offers.slice(0,20).map(offerDto),nextCursor:offers.length>20?offers[19].id:null,audit,storage:storageConfigured()};
}
export type BusinessResult={ok:boolean;message:string};
export async function writeBusiness(headers:Headers,mode:"settings"|"offers",form:FormData):Promise<BusinessResult>{
 try{
  const base=auth.options.baseURL;if(typeof base!=="string"||headers.get("origin")!==new URL(base).origin||headers.get("sec-fetch-site")==="cross-site")return {ok:false,message:"Access denied."};
  const permission=mode==="settings"?"settings:manage":"marketing:manage";
  if(mode==="settings"){
   const fields=["inside","outside","freeEnabled","inclusive","codEnabled","onlineEnabled"];
   const shop=form.has("promotions")||form.has("reviews");
   if(shop)fields.push("promotions","reviews",...copyKeys);
   const labels=form.has("insideLabel")||form.has("outsideLabel");
   if(labels)fields.push("insideLabel","outsideLabel");
   const payment=form.has("paymentMessage")||form.has("minutes");
   if(payment)fields.push("minutes","paymentMessage");
   const documents=form.has("exchangeDays");
   if(documents)fields.push("exchangeDays","brand","contact","footer","courier","tracking");
   const extended=fields.some(key=>form.has(key));
   const v=strictBusinessFields(form,[...(extended?fields:[]),"version","threshold","lowStock","consentVisible","consentNotice"]);
   const version=revision(v.version),threshold=minorUnits(v.threshold),low=v.lowStock===""?null:boundedInteger(v.lowStock),visible=booleanText(v.consentVisible),notice=plainText(v.consentNotice,1000);
   if(visible&&!notice)throw new BusinessInputError();
   const saved=await prisma.$transaction(async tx=>{
    await tx.$executeRaw`SET LOCAL lock_timeout='2s'`;
    const actor=await requireAdminPermission(permission,headers,tx);
    const [old]=await tx.$queryRaw<Settings[]>`SELECT * FROM business_settings WHERE id=true FOR UPDATE`;
    if(!old||old.version!==version)throw new Conflict();
    const noticeVersion=old.consent_version+(old.consent_notice===notice?0:1);
    const changed:string[]=[];
    const changes:Record<string,{before:string|number|boolean|null;after:string|number|boolean|null}>={};
    if(old.free_shipping_threshold_minor!==threshold){
     changed.push("shipping");
     changes.thresholdMinor={before:String(old.free_shipping_threshold_minor),after:String(threshold)};
    }
    if(old.low_stock_threshold!==low){
     changed.push("lowStock");
     changes.lowStock={before:old.low_stock_threshold,after:low};
    }
    // Record wording revisions without copying free-form notice text into the log.
    if(old.consent_visible!==visible)changes.consentVisible={before:old.consent_visible,after:visible};
    if(old.consent_version!==noticeVersion)changes.noticeVersion={before:old.consent_version,after:noticeVersion};
    if(changes.consentVisible||changes.noticeVersion)changed.push("consent");
    const minutes=payment?boundedInteger(v.minutes):old.reservation_minutes;
    if(minutes<15||minutes>60)throw new BusinessInputError();
    const days=documents?boundedInteger(v.exchangeDays):old.exchange_days;
    const tracking=documents?plainText(v.tracking,180):old.tracking_base;
    const courier=documents?plainText(v.courier,80):old.courier_name;
    if(days<1||days>30||(tracking&&(!courier||!trackingPrefix(tracking))))throw new BusinessInputError();
    const insideLabel=labels?plainText(v.insideLabel,48,true):old.inside_label;
    const outsideLabel=labels?plainText(v.outsideLabel,48,true):old.outside_label;
    if(insideLabel.toLowerCase()===outsideLabel.toLowerCase()||/[\r\n]/.test(insideLabel+outsideLabel))throw new BusinessInputError();
    const copy=shop?parseCopy(v):old.storefront;
    const changedCopy=copyKeys.filter(k=>copy[k]!==old.storefront[k]);
    changed.push(...changedCopy.map(k=>"storefront."+k));
    const next={
      promotions_enabled:shop?booleanText(v.promotions):old.promotions_enabled,
      reviews_enabled:shop?booleanText(v.reviews):old.reviews_enabled,
      inside_label:insideLabel, outside_label:outsideLabel,
      exchange_days:days, courier_name:courier, tracking_base:tracking,
      document_brand:documents?plainText(v.brand,80,true):old.document_brand,
      service_contact:documents?plainText(v.contact,160):old.service_contact,
      document_footer:documents?plainText(v.footer,240):old.document_footer,
      reservation_minutes:minutes,
      payment_message:payment?plainText(v.paymentMessage,180):old.payment_message,
      inside_fee_minor:extended?minorUnits(v.inside):old.inside_fee_minor,
      outside_fee_minor:extended?minorUnits(v.outside):old.outside_fee_minor,
      free_enabled:extended?booleanText(v.freeEnabled):old.free_enabled,
      inclusive:extended?booleanText(v.inclusive):old.inclusive,
      cod_enabled:extended?booleanText(v.codEnabled):old.cod_enabled,
      online_enabled:extended?booleanText(v.onlineEnabled):old.online_enabled,
    };
    for(const field of Object.keys(next) as (keyof typeof next)[]){
      const before=old[field],after=next[field];
      if(before===after)continue;
      changed.push(field);
      changes[field]={before:typeof before==="bigint"?String(before):before,after:typeof after==="bigint"?String(after):after};
    }
    if(!changed.length)return false;
    await tx.$executeRaw`UPDATE business_settings SET storefront=${JSON.stringify(copy)}::jsonb,
      promotions_enabled=${next.promotions_enabled},reviews_enabled=${next.reviews_enabled},inside_label=${insideLabel},outside_label=${outsideLabel},exchange_days=${days},courier_name=${courier},tracking_base=${tracking},
      document_brand=${next.document_brand},service_contact=${next.service_contact},document_footer=${next.document_footer},
      reservation_minutes=${minutes},payment_message=${next.payment_message},inside_fee_minor=${next.inside_fee_minor},
      outside_fee_minor=${next.outside_fee_minor},free_enabled=${next.free_enabled},inclusive=${next.inclusive},
      cod_enabled=${next.cod_enabled},online_enabled=${next.online_enabled},free_shipping_threshold_minor=${threshold},low_stock_threshold=${low},consent_visible=${visible},consent_notice=${notice},consent_version=${noticeVersion},version=version+1,updated_by=${actor.adminUserId}::uuid,updated_at=GREATEST(clock_timestamp(),updated_at+interval '1 microsecond') WHERE id=true`;
    await tx.auditLog.create({data:{actorId:actor.adminUserId,action:"settings.update",entityId:"business_settings",summary:{version:(version+BigInt(1)).toString(),noticeVersion,changed,changes}}});
    return true;
   },{maxWait:5000,timeout:10000});
   if(!saved)return {ok:true,message:"No settings changed."};
  }else{
   const extended=form.has("redeemable");
   const v=strictBusinessFields(form,["id","version","name","coupon","kind","value","startsAt","endsAt","active",
     ...(extended?["redeemable","product","category","minimum","usageLimit","accountLimit"]:[])]);
   const product=v.product?uuid(v.product):null,category=v.category?uuid(v.category):null;
   const minimum=extended?minorUnits(v.minimum):BigInt(0),redeemable=extended && booleanText(v.redeemable);
   const usageLimit=v.usageLimit?boundedInteger(v.usageLimit):null;
   const accountLimit=v.accountLimit?boundedInteger(v.accountLimit):null;
   if((product&&category)||usageLimit===0||accountLimit===0)throw new BusinessInputError();
   const id=uuid(v.id),version=v.version==="0"?BigInt(0):revision(v.version),name=plainText(v.name,120,true),coupon=plainText(v.coupon,40).toUpperCase()||null,active=booleanText(v.active);
   if(coupon&&!/^[A-Z0-9][A-Z0-9_-]{0,39}$/.test(coupon))throw new BusinessInputError();
   // percentage is entered in percentage points; 12.34% becomes 1234 basis points.
   const value=parseOfferValue(v.kind,v.value);
   const start=utcInstant(v.startsAt),end=utcInstant(v.endsAt);if(start>=end)throw new BusinessInputError();
   await prisma.$transaction(async tx=>{
    await tx.$executeRaw`SET LOCAL lock_timeout='2s'`;
    const actor=await requireAdminPermission(permission,headers,tx);
    if(active && redeemable){
      if(product && !await tx.product.findFirst({where:{id:product,lifecycle:"active",archivedAt:null,category:visibleCategory}}))throw new BusinessInputError();
      if(category && !await tx.category.findFirst({where:{id:category,...visibleCategory}}))throw new BusinessInputError();
    }
    if(version===BigInt(0))await tx.$executeRaw`INSERT INTO offers(product_id,category_id,minimum,usage_limit,account_limit,redeemable,id,name,coupon_code,kind,value,starts_at,ends_at,active,updated_by) VALUES(${product}::uuid,${category}::uuid,${minimum},${usageLimit},${accountLimit},${redeemable},${id}::uuid,${name},${coupon},${v.kind},${value},${start}::timestamptz,${end}::timestamptz,${active},${actor.adminUserId}::uuid)`;
    else {const count=await tx.$executeRaw`UPDATE offers SET product_id=${product}::uuid,category_id=${category}::uuid,minimum=${minimum},
     usage_limit=${usageLimit},account_limit=${accountLimit},redeemable=${redeemable},name=${name},coupon_code=${coupon},kind=${v.kind},value=${value},starts_at=${start}::timestamptz,ends_at=${end}::timestamptz,active=${active},version=version+1,updated_by=${actor.adminUserId}::uuid,updated_at=GREATEST(clock_timestamp(),updated_at+interval '1 microsecond') WHERE id=${id}::uuid AND version=${version} AND (${extended} OR NOT redeemable)`;if(count!==1)throw new Conflict();}
    await tx.auditLog.create({data:{actorId:actor.adminUserId,action:version===BigInt(0)?"offer.create":"offer.update",entityId:id,summary:{version:(version+BigInt(1)).toString(),kind:v.kind,value:String(value),active,redeemable,product,category,minimum:String(minimum),usageLimit,accountLimit,coded:!!coupon,start,end}}});
   },{maxWait:5000,timeout:10000});
  }
  return {ok:true,message:"Saved. Reload current data before another change."};
 }catch(e){if(e instanceof Conflict)return {ok:false,message:"This record changed. Reload before saving."};if(e instanceof BusinessInputError)return {ok:false,message:"Check the supplied fields, amounts and UTC schedule."};return {ok:false,message:"Save was not confirmed. Check access, duplicate identifiers and current data before retrying."};}
}
export { offerPreview as previewOffer } from "./business-rules";
