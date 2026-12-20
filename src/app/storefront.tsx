import { categoryTree } from "@/lib/catalog";
import { Navigation } from "./shop-navigation";
import { BagProvider, BagTrigger } from "./(shop)/bag-client";
import Link from "next/link";
import { Icon, Panel } from "./shop-controls";
import s from "./shop.module.css";

// Editorial artwork is optional and does not define catalogue membership.
export function categoryArt(slug?: string) {
  return slug && ["panjabi", "sherwani", "t-shirts", "half-shirts", "full-shirts"].includes(slug) ? slug : "detail";
}
export const categoryUrl = (slug: string) => "/categories/" + encodeURIComponent(slug);
export const productUrl = (slug: string) => "/products/" + encodeURIComponent(slug);
function Wordmark() {
  return <Link prefetch={false} className={s.logo} href="/" aria-label="Aafiyat SAHEB home">Aafiyat<span>SAHEB</span></Link>;
}
async function Links() {
  const roots = await categoryTree().catch(() => []);
  return <><Link prefetch={false} href="/products">Shop</Link><Link prefetch={false} href="/#catalogue">New Arrivals</Link>
    {roots.slice(0, 5).map(({ slug, name }) => <a key={slug} href={categoryUrl(slug)}>{name}</a>)}</>;
}
async function Header() {
  const roots = await categoryTree().catch(() => []);
  return <header className={s.nav}>
      <Navigation roots={roots}/>
      <Wordmark/>
      <div className={s.tools}>
        <Panel title="Search" icon="search">
          <form action="/products" role="search">
            <input type="search" name="q" maxLength={80} aria-label="Product or category" placeholder="Product or category" required/>
            <button aria-label="Submit search"><Icon name="arrow"/></button>
          </form>
          <Links/>
        </Panel>
        <Link className={s.account} href="/account/sign-in" prefetch={false} aria-label="Account"><Icon name="account"/></Link>
        <BagTrigger/>
      </div>
  </header>;
}

export function Storefront({ children }: { children: React.ReactNode }) {
  return <div id="top" className={s.shop}>
    <BagProvider>
    <Link prefetch={false} href="/#collections" className={s.announce}>Discover the season’s featured collections <Icon name="arrow"/></Link>
    <Header/>
    <main>{children}</main>
    <footer className={s.footer}>
      <div><Wordmark/><p>Bangladeshi menswear</p></div>
      <div><h3>Shop</h3><Links/></div>
      <div><h3>Discover</h3><Link prefetch={false} href="/#collections">Featured Collections</Link><Link prefetch={false} href="/#story">Our Story</Link><a href="#top">Back to top ↑</a></div>
      <div id="service"><h3>Customer Service</h3>
        <Panel title="Size & fit"><p>Check the listed size and colour combinations for each piece. For a closer fit check, compare your measurements with a similar garment laid flat.</p></Panel>
        <Panel title="Ordering & delivery"><p>Online orders and payments are not yet available. Delivery options and return terms will be shared before ordering opens.</p></Panel>
      </div>
      <small>© {new Date().getFullYear()} Aafiyat SAHEB</small>
    </footer>
    </BagProvider>
  </div>;
}
