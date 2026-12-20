import { CataloguePicker } from "../catalogue-picker";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import type { getProductControls,getCategoryControls } from "@/lib/admin-catalog-controls";
import { hasAdminPermission } from "@/lib/admin-permissions";
import ControlFeedback from "./control-feedback";
import ControlForm from "./control-form";
import styles from "../inventory/inventory.module.css";
import workflow from "./workflow.module.css";
import "./catalog-controls.css";
export function ControlsError(){return <section className={styles.empty} role="alert"><h1>Catalogue controls unavailable</h1><p>Check your session, identifier and database deployment. No operation has been confirmed.</p><Link href="/admin/products">Return to products</Link></section>;}
export function ProductControlsView({data}:{data:Awaited<ReturnType<typeof getProductControls>>}){
 const p=data.product;
 const fields={productId:p.id,version:p.version};
 const inventoryVariant=hasAdminPermission(data.dashboard.role,"inventory:manage") ? data.variants[0] : undefined;
 const canManageImages=data.canWrite&&p.lifecycle!=="archived";
 return <ControlFeedback><section>
 <header className={styles.heading}><div><p className={styles.eyebrow}>PRODUCT IMAGES AND PUBLISHING</p><h1>{p.name}</h1><p className={styles.intro}>Manage the product gallery and review what is required before publishing.</p></div></header>
 <nav className={workflow.actions} aria-label="Product workspace">
  <Link prefetch={false} className={workflow.secondary} href={`/admin/products/${p.id}`}>Back to Product</Link>
  {data.available&&<a className={workflow.secondary} href="#product-images">{canManageImages?"Manage Images":"View Images"}</a>}
  {inventoryVariant&&<Link prefetch={false} className={workflow.secondary} href={`/admin/inventory/${inventoryVariant.id}`} aria-describedby="media-inventory-destination">Go to Inventory</Link>}
  {data.available&&<a className={workflow.secondary} href="#publication">Review Publication</a>}
 </nav>
 {inventoryVariant&&<p id="media-inventory-destination" className={styles.note}>Go to Inventory opens SKU {inventoryVariant.sku}. Other SKUs are listed on the product page.</p>}
 <p className={styles.note}>Lifecycle: {p.lifecycle} · Revision (UTC): {p.version}</p>
 {!data.available?<section id="product-images" className={styles.empty}><p role="status" id="publication">The media schema awaits separately authorized deployment. Product and inventory workflows remain available.</p></section>:<div className="catalogProductSections">
 <section id="product-images" tabIndex={-1} className={styles.panel} aria-labelledby="product-images-heading"><h2 id="product-images-heading">Product images</h2>
 {canManageImages?<>{!data.storage?<p role="status">Object storage is not configured. Upload is unavailable until an operator supplies private S3-compatible configuration.</p>:<ControlForm fields={{...fields,operation:"upload",idempotencyKey:randomUUID()}} label="Upload and verify image" upload><label>Alt text<input name="altText" maxLength={300} required/></label><p className={styles.note}>PNG, JPEG and single-frame WebP only. Uploads are decoded and re-encoded; filenames do not become object keys. Ambiguous retries retain the same file, fields and key.</p></ControlForm>}</>:<p className={styles.note}>View the existing product images in the gallery below.</p>}</section>
 <section className={styles.panel}><h2 className={styles.sectionTitle}>Gallery management</h2><p className={styles.note}>One cover, up to twenty images. Changes require the revision shown above. Variant choices show up to 200 non-archived variants.</p>
 {data.gallery.length?<div className="catalogGallery">{data.gallery.map(m=><article key={m.id}>
 {/* Authenticated byte route verifies ownership, READY state and stored content hash. */}
 {/* eslint-disable-next-line @next/next/no-img-element */}
 <img src={`/api/admin/media/${m.assetId}`} alt={m.altText}/><p className={styles.note}>Image {m.sortOrder+1}{m.isCover?" · Cover":""}</p>
 {canManageImages?<ControlForm fields={{...fields,operation:"gallery",mediaId:m.id}} label="Save image operation"><label>Alt text<input name="altText" defaultValue={m.altText} maxLength={300} required/></label><div>Variant association
 <CataloguePicker key={m.id + p.version} kind="variant" productId={p.id} label="Variant association" name="variantId" empty="Whole product gallery"
   initial={[...data.variants, ...(m.variantId && m.variant && !data.variants.some(v => v.id === m.variantId) ? [{id:m.variantId,sku:m.variant.sku}] : [])].map(v => ({id:v.id,label:v.sku}))}
   value={m.variantId ?? ""}/></div><label>Image operation<select aria-label="Image operation" name="change" defaultValue="metadata"><option value="metadata">Save alt text / variant</option><option value="cover">Set as cover</option><option value="up">Move earlier</option><option value="down">Move later</option><option value="remove">Remove association</option></select></label></ControlForm>:<p>{m.altText}</p>}</article>)}</div>:<p className={styles.empty}>No ready images in this gallery.</p>}</section>
 <section id="publication" tabIndex={-1} className={styles.panel} aria-labelledby="publication-heading"><h2 id="publication-heading">Publication eligibility</h2>{data.reasons.length?<ul>{data.reasons.map(r=><li key={r}>{r}</li>)}</ul>:<p>Category, pricing and ready-image requirements are satisfied. Eligibility is rechecked under locks when publishing.</p>}</section>
 {data.canWrite&&p.lifecycle!=="archived"&&<section className={styles.panel}><h2>Publication and lifecycle actions</h2><div className="catalogLifecycleActions">
 {p.lifecycle==="draft"&&<ControlForm key="publish" fields={{...fields,operation:"lifecycle",transition:"publish"}} label="Publish draft"><p className={styles.note}>Publish only when the requirements above are satisfied.</p></ControlForm>}
 {p.lifecycle==="active"&&<ControlForm key="discontinue" fields={{...fields,operation:"lifecycle",transition:"discontinue"}} label="Discontinue product" destructive><p className={styles.note}>Stops public sellability. This action does not alter stock.</p></ControlForm>}
 {["draft","discontinued"].includes(p.lifecycle)&&<ControlForm key="archive" fields={{...fields,operation:"lifecycle",transition:"archive"}} label="Archive product" destructive><p className={styles.note}>Requires zero physical/reserved stock and no open accepted or pending-payment orders. Archive retains all history.</p></ControlForm>}
 </div></section>}
 <section className={styles.panel}><h2>Lifecycle history</h2>{data.events.length?<ul>{data.events.map(e=><li key={e.id}>{e.fromState} → {e.toState} · {e.actor} · {e.createdAt} UTC</li>)}</ul>:<p>No lifecycle changes recorded.</p>}{data.nextCursor&&<Link href={`/admin/products/${p.id}/media?cursor=${data.nextCursor}`} className={styles.link}>Older lifecycle events →</Link>}</section></div>}
 </section></ControlFeedback>;}
type Category=Awaited<ReturnType<typeof getCategoryControls>>["items"][number];
function CategoryFields({category}:{category?:Category}){return <>
  <span>Parent category</span>
  <CataloguePicker kind="parent" name="parentId" label="Parent category" empty="Top level"
    productId={category?.id} value={category?.parentId??""}
    initial={category?.parentId?[{id:category.parentId,label:category.parentName??"Current parent"}]:[]}/>
  <label>Name<input name="name" maxLength={120} required defaultValue={category?.name}/></label><label>Slug<input name="slug" maxLength={100} required pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={category?.slug}/></label><label>Visibility<select aria-label="Visibility" name="active" defaultValue={String(category?.active??true)}><option value="true">Active</option><option value="false">Inactive</option></select></label><label>Sort order<input name="sortOrder" inputMode="numeric" pattern="[0-9]+" defaultValue={category?.sortOrder??0} required/></label><label>SEO title<input name="seoTitle" maxLength={70} defaultValue={category?.seoTitle??""}/></label><label>SEO description<textarea name="seoDescription" maxLength={160} defaultValue={category?.seoDescription??""}/></label></>;}
export function CategoriesView({data}:{data:Awaited<ReturnType<typeof getCategoryControls>>}){return <ControlFeedback><section><header className={styles.heading}><div><p className={styles.eyebrow}>CATALOGUE TAXONOMY</p><h1>Categories</h1><p className={styles.intro}>Manage metadata, visibility and ordering. Deactivation hides the category, its subcategories and their products. Child visibility settings are retained. Category deletion is unavailable.</p></div></header>{data.canWrite&&<section className={styles.panel}><h2>Add category</h2><ControlForm fields={{operation:"createCategory"}} label="Add category"><CategoryFields/></ControlForm></section>}<div className="catalogCategoryGrid">{data.items.map(c=><section key={c.id} className={styles.panel}><h2>{c.name}</h2><p className={styles.note}>{c.active?"Active":"Inactive"} · Sort {c.sortOrder} · {c.slug}</p>{data.canWrite?<ControlForm fields={{operation:"updateCategory",categoryId:c.id,version:c.version}} label="Save category"><CategoryFields category={c}/></ControlForm>:<p>{c.seoDescription??"No SEO description supplied."}</p>}</section>)}</div><nav className={styles.pagination} aria-label="Category pages"><Link className={styles.link} href="/admin/categories">First page</Link>{data.nextCursor&&<Link className={styles.link} href={`/admin/categories?cursor=${data.nextCursor}`}>Next categories →</Link>}</nav></section></ControlFeedback>;}
