import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "../../shop-controls";
import s from "./account.module.css";

const destinations = [
  ["/account", "Overview"],
  ["/account/personal-information", "Personal information"],
  ["/account/addresses", "Delivery addresses"],
  ["/account/orders", "Order history"],
  ["/account/tracking", "Order tracking"],
] as const;

export function Workspace({ title, children }: { title: string; children: ReactNode }) {
  return <>
    <div className={s.heading}>
      <div><p className={s.kicker}>Customer preview</p><h1>My account</h1></div>
      <Link className={s.link} href="/account/sign-in">Sign in <Icon name="arrow"/></Link>
    </div>
    <div className={s.grid}>
      <nav className={s.nav} aria-label="Customer account">
        {destinations.map(([href, label]) =>
          <Link href={href} key={href} aria-current={title === label ? "page" : undefined}>
            {label}<Icon name="next"/>
          </Link>)}
      </nav>
      <section className={s.content} aria-label={title}>
        <h2>{title}</h2>
        <p className={s.notice}>You’re viewing a preview. Customer sign-in is unavailable. No private details are loaded or saved.</p>
        {children}
      </section>
    </div>
  </>;
}
