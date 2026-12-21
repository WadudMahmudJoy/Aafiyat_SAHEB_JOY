import { randomUUID } from "node:crypto";
import { CataloguePicker } from "./catalogue-picker";
import { copyFields,copyKeys } from "@/lib/storefront-settings";
import Link from "next/link";
import type { readBusiness } from "@/lib/admin-business";
import { ShippingFields } from "./shipping-fields";
import BusinessForm from "./business-form";
import styles from "./inventory/inventory.module.css";
import businessStyles from "./business.module.css";
type Data=Awaited<ReturnType<typeof readBusiness>>;
const money=(n:string)=>{const x=BigInt(n);return (x/BigInt(100)).toString()+"."+(x%BigInt(100)).toString().padStart(2,"0");};
function OfferFields({offer}:{offer?:Data["offers"][number]}){return <>
 <input type="hidden" name="id" value={offer?.id??randomUUID()}/><input type="hidden" name="version" value={offer?.version??"0"}/>
 <label>Offer name shown at checkout<input name="name" required maxLength={120} defaultValue={offer?.name}/></label>
 <label>Coupon code (optional)<input name="coupon" maxLength={40} defaultValue={offer?.coupon_code??""}/></label>
 <label>Checkout use<select name="redeemable" defaultValue={String(offer?.redeemable??false)}>
   <option value="false">Preview only</option><option value="true">Allow redemption</option></select></label>
 <p>Leave both targets empty for storewide use. Select one product or one category including its children.</p>
 <CataloguePicker kind="products" name="product" label="Product target" empty="All products"
   initial={offer?.product_id?[{id:offer.product_id,label:offer.product_name??"Unavailable"}]:[]} value={offer?.product_id??""}/>
 <CataloguePicker kind="categories" name="category" label="Category target" empty="All categories"
   initial={offer?.category_id?[{id:offer.category_id,label:offer.category_name??"Unavailable"}]:[]} value={offer?.category_id??""}/>
 <label>Minimum eligible merchandise (BDT)<input name="minimum" required inputMode="decimal" defaultValue={offer?money(offer.minimum):"0"}/></label>
 <label>Total uses including holds (blank for unlimited)<input name="usageLimit" type="number" min={Math.max(1,offer?.used??0)} defaultValue={offer?.usage_limit??""}/></label>
 <label>Uses per verified account (blank allows guests)<input name="accountLimit" type="number" min="1" defaultValue={offer?.account_limit??""}/></label>
 <label>Discount type<select name="kind" defaultValue={offer?.kind??"fixed"}><option value="fixed">Fixed BDT</option><option value="percentage">Percentage</option></select></label>
 <label>Discount value (BDT or percent)<input name="value" inputMode="decimal" required defaultValue={offer?money(offer.value):""}/></label>
 <label>Start (UTC)<input name="startsAt" type="datetime-local" step="0.001" required defaultValue={offer?.starts_at.slice(0,-1)}/></label>
 <label>End (UTC; exclusive)<input name="endsAt" type="datetime-local" step="0.001" required defaultValue={offer?.ends_at.slice(0,-1)}/></label>
 <label>Administrative status<select name="active" defaultValue={String(offer?.active??false)}><option value="false">Inactive / draft</option><option value="true">Active configuration</option></select></label></>;}
export default function BusinessView({data,mode}:{data:Data;mode:"settings"|"offers"}){
 if(!data.available)return <section className={styles.empty}><h1>{mode==="settings"?"Business settings":"Marketing offers"}</h1><p>This module awaits separately authorized database migration deployment. No save is available.</p></section>;
 const s=data.settings;
 return <section className={businessStyles.workspace}><header className={styles.heading}><h1>{mode==="settings"?"Business settings":"Marketing offers"}</h1><Link href="/admin">Admin overview</Link></header>
 {mode==="settings"&&s?<><section className={styles.panel}><h2>Shipping, stock and consent</h2><p>Rates are in BDT. Customers confirm whether the address is in Dhaka district when a delivery charge applies.</p><BusinessForm mode="settings"><input type="hidden" name="version" value={s.version}/><ShippingFields key={s.version} settings={s}/>
 <h3>Storefront and marketing</h3>
 <label>Checkout promotions<select name="promotions" defaultValue={String(s.promotions_enabled)}><option value="false">Off</option><option value="true">Enabled</option></select></label>
 <label>Published reviews<select name="reviews" defaultValue={String(s.reviews_enabled)}><option value="false">Hidden</option><option value="true">Show approved reviews</option></select></label>
 <p>Blank copy uses the existing storefront defaults. Published CMS stories take precedence. Social links must be HTTPS profile URLs.</p>
 {copyKeys.map(key=><label key={key}>{copyFields[key][0]}
   {copyFields[key][1]>200?<textarea name={key} maxLength={copyFields[key][1]} defaultValue={s.storefront[key]??""}/>:
     <input name={key} maxLength={copyFields[key][1]} defaultValue={s.storefront[key]??""}/>}</label>)}
 <label>Default low-stock threshold (blank: no default)<input name="lowStock" inputMode="numeric" defaultValue={s.low_stock_threshold??""}/></label><label>Promotional consent UI<select name="consentVisible" defaultValue={String(s.consent_visible)}><option value="false">Hidden</option><option value="true">Visible</option></select></label><label>Consent notice<textarea name="consentNotice" maxLength={1000} defaultValue={s.consent_notice}/></label><p>Notice version: {s.consent_version}. Visibility or wording never grants consent or sends messages.</p></BusinessForm></section><section className={styles.panel}><h2>Policy and integration status</h2><p>Exchange: {s.exchange_days} days from recorded delivery for new orders.</p><p>Public reviews are {s.reviews_enabled?"enabled for approved submissions":"hidden"}.</p><p>SSLCOMMERZ: sandbox only. Availability depends on server configuration.</p><p>Object storage: {data.storage?"Configuration fields present; connectivity not established by this page.":"Unconfigured."}</p></section></>:<>
 <p>The best single discount applies. Coupons must match or beat automatic savings. Offers require activation, redemption permission, a current UTC schedule and enabled checkout promotions. <Link href="/admin/marketing/reviews">Moderate product reviews</Link></p>
 <section className={styles.panel}><h2>Create offer</h2><BusinessForm mode="offers"><OfferFields/></BusinessForm></section>
 {data.offers.map(o=><section className={styles.panel} key={o.id}><h2>{o.name}</h2><p>{o.active?"Active configuration":"Inactive / draft"} · Revision {o.version} · {o.redeemable?"Redemption allowed":"Preview only"} · {o.used-o.held} consumed · {o.held} held</p><BusinessForm mode="offers"><OfferFields offer={o}/></BusinessForm></section>)}
 {!data.offers.length&&<p>No offers configured.</p>}<nav><Link href="/admin/marketing/offers">First page</Link>{data.nextCursor&&<Link href={"/admin/marketing/offers?cursor="+data.nextCursor}>Next offers</Link>}</nav></>}
 <section className={styles.panel}><h2>Recent change history</h2><p>Latest twenty authorized changes; summaries contain versions and changed categories, not credentials or customer details.</p><ul>{data.audit.map(a=><li key={a.id}>{a.at} · {a.action} · {a.entity_id} · {JSON.stringify(a.summary)}</li>)}</ul>{!data.audit.length&&<p>No changes recorded.</p>}</section></section>;
}
