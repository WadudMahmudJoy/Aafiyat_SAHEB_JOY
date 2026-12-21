import { cache } from "react";
import { notFound } from "next/navigation";
import { publicCms } from "@/lib/admin-cms";
import { getPublicProductBySlug } from "@/lib/catalog";
import { sizeTable } from "@/lib/cms-validation";
import { prisma } from "@/lib/prisma";
import { browse } from "@/lib/shop-listing";
import { Cards, Crumbs } from "../../cards";
import { bdt } from "../../money";
import { ProductOptions } from "../../product-options";
import s from "../../catalogue.module.css";

type Props = { params: Promise<{ slug: string }> };
const load = cache(async (slug: string) => {
  if (slug.length > 160 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return null;
  return getPublicProductBySlug(slug);
});

export async function generateMetadata({ params }: Props) {
  const p = await load((await params).slug);
  return p ? { title: (p.seoTitle || p.name) + " | Aafiyat SAHEB",
    description: p.seoDescription || p.description.slice(0, 160) } : { title: "Unavailable | Aafiyat SAHEB" };
}

async function Guide({ product, category }: { product: string; category: string }) {
  // Resolve the relevant public guide before the CMS projection applies its page limit.
  const find = (reference: { productId: string } | { categoryId: string }) => prisma.contentEntry.findFirst({
    where: { kind: "size-guide", state: "published", visible: true, references: { some: reference } },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { slug: true },
  });
  const match = await find({ productId: product }) ?? await find({ categoryId: category });
  const entries = match ? await publicCms("size-guide", match.slug) : [];
  const guide = entries.find(g => g.products.some(p => p.id === product))
    ?? entries.find(g => g.categories.some(c => c.id === category));
  const table = guide?.measurements && sizeTable(JSON.stringify(guide.measurements));
  if (!table || !guide) return <p>A measurement chart has not been published for this piece.</p>;
  return <div className={s.guide}>
    <h3>{guide.title}</h3><p>{table.description}</p>
    <div tabIndex={0} role="region" aria-label="Measurements">
      <table><caption>Measurements ({table.unit})</caption>
        <thead><tr><th scope="col">Size</th>{table.columns.map((col,i) => <th scope="col" key={i}>{col}</th>)}</tr></thead>
        <tbody>{table.rows.map((r,i) => <tr key={i}><th scope="row">{r.size}</th>{r.values.map((v,j) => <td key={j}>{v}</td>)}</tr>)}</tbody>
      </table>
    </div>
  </div>;
}

export default async function Product({ params }: Props) {
  const product = await load((await params).slug);
  if (!product?.variants.length || !product.images?.length) notFound();
  const { name, slug, description, category, variants } = product;
  const [settings, related, guide, reviews] = await Promise.all([
    prisma.businessSettings.findUnique({ where: { id: true }, select: { freeEnabled: true, inclusive: true, insideFeeMinor: true, outsideFeeMinor: true, freeShippingThresholdMinor: true, exchangeDays: true } }),
    browse({ category: category.slug, exclude: slug }, 4),
    Guide({ product: product.id, category: category.id }),
    prisma.$queryRaw<{body:string;rating:number}[]>`
      SELECT r.body,r.rating FROM product_reviews r JOIN order_items i ON i.id=r.item_id
      JOIN product_variants v ON v.id=i.variant_id JOIN orders o ON o.id=i.order_id
      WHERE v.product_id=${product.id}::uuid AND r.state='approved'
        AND EXISTS (SELECT FROM business_settings WHERE reviews_enabled)
        AND o.payment_status='paid' AND o.delivered_at IS NOT NULL AND o.cancelled_at IS NULL
        AND NOT EXISTS (SELECT FROM fulfillment_events e WHERE e.order_id=o.id AND e.variant_id=i.variant_id
          AND e.details->>'outcome'='returned')
      ORDER BY r.created_at DESC,r.id LIMIT 20`,
  ]);
  const frames = [...product.images].sort((a,b) => Number(b.isCover) - Number(a.isCover)).map(i => ({
    kind: "image" as const, url: i.url, alt: i.altText, option: variants.findIndex(v => v.id === i.variantId),
  }));
  const options = variants.map(({ id, sizeCode, sizeLabel, colorCode, colorLabel, priceMinor, stockStatus }) =>
    ({ id, sizeCode, sizeLabel, colorCode, colorLabel, priceMinor, stockStatus }));
  return <section className={s.wrap}>
    <Crumbs category={category} product={name}/>
    <ProductOptions key={slug} name={name} category={category.name} description={description}
      frames={frames} variants={options} guide={guide}>
      <details><summary>Delivery</summary>
        {settings?.freeEnabled && <p>Free shipping applies when the merchandise subtotal after discounts is {settings.inclusive ? "at or above" : "above"} {bdt(settings.freeShippingThresholdMinor)}.</p>}
        <p>{settings && <>Inside Dhaka district {bdt(settings.insideFeeMinor)} · Outside {bdt(settings.outsideFeeMinor)}</>}</p>
      </details>
      <details><summary>Exchanges</summary>
        {settings && <p>The exchange window is {settings.exchangeDays} days.</p>}
        <p>The window starts at recorded delivery. Exchanges require approval and inspection.</p>
      </details>
    </ProductOptions>
    {!!reviews.length && <section className={s.recommend}>
      <h2>Verified purchase reviews</h2>
      {reviews.map((review,i)=><article key={i} style={{paddingBlock:14,borderTop:"1px solid #ddd4c5",overflowWrap:"anywhere"}}>
        <strong>{review.rating} / 5</strong><p>{review.body}</p>
      </article>)}
    </section>}
    {!!related.items.length && <section className={s.recommend}><h2>You May Also Like</h2><Cards items={related.items}/></section>}
  </section>;
}
