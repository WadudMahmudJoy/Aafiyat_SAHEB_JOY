import Link from "next/link";
import { Icon, Panel } from "./shop-controls";
import s from "./shop.module.css";

export const categories = [
  ["panjabi", "Panjabi"], ["sherwani", "Sherwani"], ["t-shirts", "T-Shirts"],
  ["half-shirts", "Half Shirts"], ["full-shirts", "Full Shirts"],
];
export const categoryUrl = (slug: string) => "/categories/" + encodeURIComponent(slug);
export const productUrl = (slug: string) => "/products/" + encodeURIComponent(slug);
function Wordmark() {
  return <Link prefetch={false} className={s.logo} href="/" aria-label="Aafiyat SAHEB home">Aafiyat<span>SAHEB</span></Link>;
}
function Links() {
  return <><Link prefetch={false} href="/products">Shop</Link><Link prefetch={false} href="/#catalogue">New Arrivals</Link>
    {categories.map(([id, name]) => <a key={id} href={categoryUrl(id)}>{name}</a>)}</>;
}
function Header() {
  return <header>
    <Link prefetch={false} href="/#collections" className={s.announce}>Discover the season’s featured collections <Icon name="arrow"/></Link>
    <div className={s.nav}>
      <div className={s.menu}><Panel title="Menu" icon="menu"><Links/><Link prefetch={false} href="/#collections">Featured Collections</Link><a href="#service">Customer Service</a></Panel></div>
      <Wordmark/>
      <nav aria-label="Shop"><Links/></nav>
      <div className={s.tools}>
        <Panel title="Search" icon="search">
          <form action="/products" role="search">
            <input type="search" name="q" maxLength={80} aria-label="Product or category" placeholder="Product or category" required/>
            <button aria-label="Submit search"><Icon name="arrow"/></button>
          </form>
          <Links/>
        </Panel>
        <Panel title="Account" icon="account"><p>Customer accounts aren’t available yet. You can browse the collection without signing in.</p><Link prefetch={false} href="/#categories">Browse categories</Link></Panel>
        <Panel title="Shopping bag" icon="bag"><p>Your bag is empty. Online ordering isn’t available yet.</p><Link prefetch={false} href="/#categories">Explore the collection</Link></Panel>
      </div>
    </div>
  </header>;
}

export function Storefront({ children }: { children: React.ReactNode }) {
  return <div id="top" className={s.shop}>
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
  </div>;
}
