import Link from "next/link";
import Image from "next/image";
import { publicCms } from "@/lib/admin-cms";
import { getPublicProductBySlug, getPublicProducts } from "@/lib/catalog";
import { Campaign, Icon, Panel, type Slide } from "./shop-controls";
import s from "./shop.module.css";

export const metadata = {
  title: "Aafiyat SAHEB | Bangladeshi Menswear",
  description: "Explore the world of Aafiyat SAHEB, from embroidered Panjabi and wedding Sherwani to everyday shirts.",
};
export const dynamic = "force-dynamic";

const categories = [
  ["panjabi", "Panjabi"], ["sherwani", "Sherwani"], ["t-shirts", "T-Shirts"],
  ["half-shirts", "Half Shirts"], ["full-shirts", "Full Shirts"],
];
const categoryUrl = (slug: string) => "/?category=" + encodeURIComponent(slug) + "#catalogue";
const productUrl = (slug: string) => "/?item=" + encodeURIComponent(slug) + "#catalogue";
const photo = (name: string) => "/lookbook/" + name + ".webp";
const seasonal = { image: photo("summer"), label: "The summer edit", title: "Days in the Sun", link: categoryUrl("half-shirts"), cta: "Explore Half Shirts" };
const wedding = { image: photo("occasion"), label: "The wedding edit", title: "Ceremonial Grace", link: categoryUrl("sherwani"), cta: "Explore Sherwani" };
const heritage = { image: photo("heritage"), label: "The heritage collection", title: "Where Tradition", line: "Meets Royalty", link: "#categories", cta: "Explore Collection" };

type Entry = Awaited<ReturnType<typeof publicCms>>[number];
function campaign(entry: Entry): Slide {
  const product = entry.products[0], category = entry.categories[0];
  const target = entry.ctaUrl?.match(/^\/(categories|products)\/([a-z0-9-]+)$/);
  const link = target ? (target[1] === "products" ? productUrl : categoryUrl)(target[2])
    : product ? productUrl(product.slug) : category ? categoryUrl(category.slug) : "#categories";
  return { title: entry.title, label: entry.subtitle || "Aafiyat SAHEB", image: entry.image!,
    link, cta: target && entry.ctaLabel ? entry.ctaLabel : "Explore Collection" };
}

function Wordmark() {
  return <Link prefetch={false} className={s.logo} href="/" aria-label="Aafiyat SAHEB home">Aafiyat<span>SAHEB</span></Link>;
}
function Links() {
  return <><Link prefetch={false} href="/#catalogue">New Arrivals</Link>
    {categories.map(([id, name]) => <a key={id} href={categoryUrl(id)}>{name}</a>)}</>;
}
function Heading({ children }: { children: string }) {
  return <h2 className={s.heading}><span aria-hidden="true"/>{children}<span aria-hidden="true"/></h2>;
}
function Header() {
  return <header>
    <a href="#collections" className={s.announce}>Discover the season’s featured collections <Icon name="arrow"/></a>
    <div className={s.nav}>
      <div className={s.menu}><Panel title="Menu" icon="menu"><Links/><a href="#collections">Featured Collections</a><a href="#service">Customer Service</a></Panel></div>
      <Wordmark/>
      <nav aria-label="Shop"><Links/></nav>
      <div className={s.tools}>
        <Panel title="Search" icon="search">
          <form action="/#catalogue" role="search">
            <input type="search" name="q" maxLength={80} aria-label="Product or category" placeholder="Product or category" required/>
            <button aria-label="Submit search"><Icon name="arrow"/></button>
          </form>
          <Links/>
        </Panel>
        <Panel title="Account" icon="account"><p>Customer accounts aren’t available yet. You can browse the collection without signing in.</p><a href="#categories">Browse categories</a></Panel>
        <Panel title="Shopping bag" icon="bag"><p>Your bag is empty. Online ordering isn’t available yet.</p><a href="#categories">Explore the collection</a></Panel>
      </div>
    </div>
  </header>;
}

type Params = Record<string, string | string[] | undefined>;
const slug = (value: Params[string]) => typeof value === "string" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value) && value.length <= 120 ? value : undefined;
async function Catalogue({ params }: { params: Params }) {
  const categorySlug = slug(params.category);
  const item = slug(params.item);
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const cursor = typeof params.after === "string" && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(params.after) ? params.after : undefined;
  const filtered = !!(categorySlug || search || item || params.all || cursor);
  const category = categories.find(([id]) => id === categorySlug)?.[1] || categorySlug?.replaceAll("-", " ");
  const page = item ? null : await getPublicProducts({ categorySlug, search, cursor, newest: !filtered, limit: filtered ? 12 : 4 }).catch(() => null);
  const detail = item ? await getPublicProductBySlug(item).catch(() => undefined) : null;
  const query = new URLSearchParams({ ...(categorySlug && { category: categorySlug }), ...(search && { q: search }), after: page?.nextCursor ?? "" });
  return <section className={s.catalogue} id="catalogue">
    <Heading>{item ? detail?.name || "Product" : search ? "Results for “" + search + "”" : category || (filtered ? "All Products" : "New Arrivals")}</Heading>
    {detail ? <div className={s.detail}>
      {detail.images?.[0] && <Image unoptimized src={detail.images[0].url} alt={detail.images[0].altText} width={480} height={580}/>}
      <div><p>{detail.description}</p>{detail.variants.map(v => <p key={v.id}>{v.sizeLabel} · {v.colorLabel} — BDT {v.priceMinor.slice(0,-2) || "0"}.{v.priceMinor.padStart(2,"0").slice(-2)} · {v.stockStatus}</p>)}</div>
    </div> : page?.items.length ? <div className={s.grid}>
      {page.items.map(p => <a key={p.id} href={productUrl(p.slug)}>
        {p.coverImage && <Image unoptimized src={p.coverImage.url} alt={p.coverImage.altText} width={400} height={500}/>}
        <small>{p.category.name}</small><h3>{p.name}</h3>
      </a>)}
    </div> : <p>{item ? "This product is unavailable." : !page ? "The catalogue is temporarily unavailable." : search ? "No products matched your search." : category ? "There are no pieces in this category yet." : "New pieces will appear here when the collection launches."}</p>}
    {page?.nextCursor && <a className={s.more} href={"/?" + query + "#catalogue"}>Next page <Icon name="arrow"/></a>}
    {filtered ? <Link prefetch={false} className={s.more} href="/#categories">Browse all categories</Link> : !!page?.items.length && <Link prefetch={false} className={s.more} href="/?all=1#catalogue">View all products <Icon name="arrow"/></Link>}
  </section>;
}

export default async function HomePage({ searchParams }: { searchParams: Promise<Params> }) {
  const [hero, banners, stories, catalogue] = await Promise.all([
    publicCms("hero","homepage-hero").catch(() => []),
    publicCms("banner").catch(() => []),
    publicCms("story").catch(() => []),
    searchParams.then(params => Catalogue({ params })),
  ]);
  const slides = [hero[0] ? campaign(hero[0]) : heritage, ...banners.slice(0, 2).map(campaign)];
  if (slides.length === 1) slides.push(wedding, seasonal);
  const story = stories.find(e => e.slug === "our-story") ?? stories[0];
  const features = [banners[0] ? campaign(banners[0]) : wedding, banners[1] ? campaign(banners[1]) : seasonal];
  return <div id="top" className={s.shop}>
    <Header/>
    <main>
      <Campaign slides={slides}/>
      <section id="categories" className={s.categories}>
        <Heading>Shop by Category</Heading>
        <div className={s.tiles}>{categories.map(([id, name]) =>
          <a href={categoryUrl(id)} key={id}>
            <Image src={photo(id)} alt="" width={412} height={621} sizes={id === "full-shirts" ? "(max-width: 680px) 90vw, 18vw" : "(max-width: 680px) 46vw, 18vw"}/>
            <span>{name}<Icon name="arrow"/></span>
          </a>)}</div>
      </section>
      {catalogue}
      <section id="collections" className={s.collections}>
        <Heading>Featured Collections</Heading>
        <div>{features.map((entry,i) =>
          <a key={i} href={entry.link} data-placement={i ? "seasonal" : "occasion"}>
            <Image fill sizes="(max-width: 1000px) 960px, 75vw" unoptimized={entry.image.startsWith("/api/")} src={entry.image} alt=""/>
            <div><p className={s.kicker}>{entry.label}</p><h3>{entry.title}</h3><span>{entry.cta}<Icon name="arrow"/></span></div>
          </a>)}</div>
      </section>
      <section id="story" className={s.story}>
        <div data-placement="campaign-poster">
          <Image src={story?.image || photo("detail")} alt="" fill unoptimized={!!story?.image} sizes="(max-width: 680px) 100vw, 46vw"/>
        </div>
        <div><p className={s.kicker}>Our story</p><h2>{story?.title || "Aafiyat SAHEB"}</h2>
          <p>{story?.body || "Aafiyat SAHEB takes its cues from Bangladeshi dress. The embroidery of a wedding Sherwani, the clean lines of a Panjabi and the ease of an everyday shirt each have a place in our wardrobe."}</p>
          <a className={s.more} href="#categories">Explore the collection <Icon name="arrow"/></a>
        </div>
      </section>
    </main>
    <footer className={s.footer}>
      <div><Wordmark/><p>Bangladeshi menswear</p></div>
      <div><h3>Shop</h3><Links/></div>
      <div><h3>Discover</h3><a href="#collections">Featured Collections</a><a href="#story">Our Story</a><a href="#top">Back to top ↑</a></div>
      <div id="service"><h3>Customer Service</h3>
        <Panel title="Size & fit"><p>Check the listed size and colour combinations for each piece. For a closer fit check, compare your measurements with a similar garment laid flat.</p></Panel>
        <Panel title="Ordering & delivery"><p>Online orders and payments are not yet available. Delivery options and return terms will be shared before ordering opens.</p></Panel>
      </div>
      <small>© {new Date().getFullYear()} Aafiyat SAHEB</small>
    </footer>
  </div>;
}
