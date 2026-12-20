import Link from "next/link";
import Image from "next/image";
import type { Card } from "@/lib/shop-listing";
import { categoryUrl, productUrl } from "../storefront";
import { Icon } from "../shop-controls";
import { bdt } from "./money";
import s from "./catalogue.module.css";

export function Crumbs({ category, product }: { category?: { name: string; slug: string }; product?: string }) {
  return <nav className={s.crumbs} aria-label="Breadcrumb">
    <Link href="/">Home</Link>
    <Link href="/products">Shop</Link>
    {category && <Link href={categoryUrl(category.slug)}>{category.name}</Link>}
    {product && <span>{product}</span>}
  </nav>;
}

export function Cards({ items }: { items: Card[] }) {
  return <div className={s.cards}>{items.map(item =>
    <Link prefetch={false} key={item.slug} href={productUrl(item.slug)} className={s.card}>
      <div className={s.portrait}>
        <Image unoptimized fill src={item.image} alt={item.alt}/>
        <span data-status={item.status}>{item.status}</span>
      </div>
      <small>{item.category}</small>
      <h3>{item.name}</h3>
      <p>{item.multiple && "From "}{bdt(item.price)} <Icon name="arrow"/></p>
    </Link>)}</div>;
}
