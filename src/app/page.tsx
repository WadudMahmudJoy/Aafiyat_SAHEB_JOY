import { storefrontCopy } from "@/lib/storefront-copy";
import Link from "next/link";
import { redirect } from "next/navigation";
import { categoryTree } from "@/lib/catalog";
import { Storefront, categoryArt, categoryUrl, productUrl } from "./storefront";
import { Cards } from "./(shop)/cards";
import { browse } from "@/lib/shop-listing";
import Image from "next/image";
import { publicCms } from "@/lib/admin-cms";
import { Campaign, Icon, type Slide } from "./shop-controls";
import s from "./shop.module.css";

export const metadata = {
  title: "Aafiyat SAHEB | Bangladeshi Menswear",
  description: "Explore the world of Aafiyat SAHEB, from embroidered Panjabi and wedding Sherwani to everyday shirts.",
};
export const dynamic = "force-dynamic";

const photo = (name: string) => "/lookbook/" + name + ".webp";
const summer = { image: photo("summer"), label: "The summer edit", title: "Days in the Sun", link: categoryUrl("half-shirts"), cta: "Explore Half Shirts" };
const occasion = { image: photo("occasion"), label: "The wedding edit", title: "Ceremonial Grace", link: categoryUrl("sherwani"), cta: "Explore Sherwani" };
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

function Heading({ children }: { children: string }) {
  return <h2 className={s.heading}><span aria-hidden="true"/>{children}<span aria-hidden="true"/></h2>;
}
type Params = Record<string, string | string[] | undefined>;
const slug = (value: Params[string]) => typeof value === "string" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value) && value.length <= 120 ? value : undefined;
async function Catalogue() {
  const page = await browse({}, 4).catch(() => null);
  return <section className={s.catalogue} id="catalogue">
    <Heading>New Arrivals</Heading>
    {page?.items.length ? <>
      <Cards items={page.items}/>
      <Link prefetch={false} className={s.more} href="/products">View all products <Icon name="arrow"/></Link>
    </> : <p>{page ? "New pieces will appear here when the collection launches." : "The catalogue is temporarily unavailable."}</p>}
  </section>;
}

export default async function HomePage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const product = slug(params.item), category = slug(params.category);
  if (product) redirect(productUrl(product));
  if (category || params.q || params.all) {
    const search = typeof params.q === "string" ? "?q=" + encodeURIComponent(params.q.slice(0, 80)) : "";
    redirect((category ? categoryUrl(category) : "/products") + search);
  }
  const [hero, banners, stories, catalogue, roots, copy] = await Promise.all([
    publicCms("hero","homepage-hero").catch(() => []),
    publicCms("banner").catch(() => []),
    publicCms("story").catch(() => []),
    Catalogue(), categoryTree().catch(() => []), storefrontCopy(),
  ]);
  const categories = roots.slice(0, 5);
  const editorial = (slide: typeof summer) => {
    const target = roots.find(c => categoryUrl(c.slug) === slide.link);
    return target ? { ...slide, cta: "Explore " + target.name }
      : { ...slide, link: "/products", cta: "Shop the collection" };
  };
  const seasonal = editorial(summer), wedding = editorial(occasion);
  const eligible = new Set(roots.flatMap(root => [root.slug, ...root.children.map(c => c.slug)]));
  const validLink = (entry: Entry) => !entry.ctaUrl?.startsWith("/categories/")
    || eligible.has(entry.ctaUrl.slice("/categories/".length));
  const visibleHero = hero.find(validLink);
  const visibleBanners = banners.filter(validLink);
  const slides = [visibleHero ? campaign(visibleHero) : heritage, ...visibleBanners.slice(0, 2).map(campaign)];
  if (slides.length === 1) slides.push(wedding, seasonal);
  const story = stories.find(e => e.slug === "our-story") ?? stories[0];
  const features = [visibleBanners[0] ? campaign(visibleBanners[0]) : wedding, visibleBanners[1] ? campaign(visibleBanners[1]) : seasonal];
  return <Storefront>
      <Campaign slides={slides}/>
      <section id="categories" className={s.categories}>
        <Heading>Shop by Category</Heading>
        <div className={s.tiles}>{categories.map(({slug: id, name}) =>
          <a href={categoryUrl(id)} key={id}>
            <Image src={photo(categoryArt(id))} alt="" width={412} height={621} sizes={id === "full-shirts" ? "(max-width: 680px) 90vw, 18vw" : "(max-width: 680px) 46vw, 18vw"}/>
            <span>{name}<Icon name="arrow"/></span>
          </a>)}</div>
        {(!categories.length || roots.length > 5) && <Link className={s.more} href="/products">Browse the shop <Icon name="arrow"/></Link>}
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
        <div><p className={s.kicker}>Our story</p><h2>{story?.title || copy.storyTitle || "Aafiyat SAHEB"}</h2>
          <p>{story?.body || copy.story || "Aafiyat SAHEB takes its cues from Bangladeshi dress. The embroidery of a wedding Sherwani, the clean lines of a Panjabi and the ease of an everyday shirt each have a place in our wardrobe."}</p>
          <a className={s.more} href="#categories">Explore the collection <Icon name="arrow"/></a>
        </div>
      </section>
  </Storefront>;
}
