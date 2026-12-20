import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicCategories } from "@/lib/catalog";
import { browse } from "@/lib/shop-listing";
import { categoryArt, categoryUrl } from "../storefront";
import { Icon } from "../shop-controls";
import { Cards, Crumbs } from "./cards";
import s from "./catalogue.module.css";

export type Query = Record<string, string | string[] | undefined>;

export async function Listing({ slug, query }: { slug?: string; query: Query }) {
  const active = await getPublicCategories();
  const category = active.find(c => c.slug === slug);
  if (slug !== undefined && !category) notFound();
  const path = category ? categoryUrl(category.slug) : "/products";
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 80) : "";
  const sort = typeof query.sort === "string" && ["low","high","name"].includes(query.sort) ? query.sort : "new";
  const available = query.available === "yes";
  const page = typeof query.page === "string" && /^[1-9]\d{0,4}$/.test(query.page) ? Number(query.page) : 1;
  const result = await browse({ category: slug, q, sort, page, available });
  const params = new URLSearchParams({ sort, ...(q && { q }), ...(available && { available: "yes" }) });
  const pageUrl = (n: number) => path + "?" + params + "&page=" + n;
  const art = categoryArt(active.find(c => c.id === category?.parentId)?.slug ?? slug);
  return <section className={s.wrap}>
    <Crumbs category={category}/>
    <div className={s.mast} data-category={!!category}>
      <Image src={"/lookbook/" + art + ".webp"} alt="" fill sizes="(max-width: 700px) 70vw, 32vw" priority/>
      <p className={s.label}>Aafiyat SAHEB</p>
      <h1>{category?.name || "All Menswear"}</h1>
    </div>
    <nav className={s.categories} aria-label="Categories">
      <Link aria-current={!category ? "page" : undefined} href="/products">Shop all</Link>
      {active.filter(c => !c.parentId || c.parentId === (category?.parentId ?? category?.id)).map(c => <Link key={c.id} aria-current={category?.id === c.id ? "page" : undefined}
        prefetch={false} href={categoryUrl(c.slug)}>{c.name}</Link>)}
    </nav>
    <form className={s.filters} key={params.toString()} action={path}>
      <label className={s.search}><Icon name="search"/><input aria-label="Search collection" name="q" type="search"
        maxLength={80} placeholder="Search collection" defaultValue={q}/></label>
      <label><input type="checkbox" name="available" value="yes" defaultChecked={available}/>In stock only</label>
      <select aria-label="Sort by" name="sort" defaultValue={sort}>
        <option value="new">Newest first</option><option value="low">Price · Low to high</option>
        <option value="high">Price · High to low</option><option value="name">Name · A to Z</option>
      </select>
      <button className={s.primary}>Apply</button>
    </form>
    {q && <p className={s.query}>Search results for “{q}”</p>}
    {result.items.length ? <Cards items={result.items}/> :
      <div className={s.empty}>
        <h2>{q || available || page > 1 ? "No matching pieces" : "The collection is coming soon"}</h2>
        <p>{q || available || page > 1 ? "Try a different search or clear your filters." : "New pieces will appear here as they become available."}</p>
        {q || available || page > 1 ? <Link href={path}>Clear filters</Link> :
          <Link href="/#collections">Explore featured collections <Icon name="arrow"/></Link>}
      </div>}
    {(page > 1 || result.next) && <nav className={s.pager} aria-label="Product pages">
      {page > 1 && <Link href={pageUrl(page - 1)}>Previous</Link>}
      <span aria-current="page">Page {page}</span>
      {result.next && <Link href={pageUrl(page + 1)}>Next</Link>}
    </nav>}
  </section>;
}
