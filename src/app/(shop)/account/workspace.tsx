import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "../../shop-controls";
import { Fields } from "./fields";
import { requireCustomer } from "@/lib/customer-session";
import s from "./account.module.css";

const destinations = [
  ["/account", "Overview"],
  ["/account/personal-information", "Personal information"],
  ["/account/addresses", "Delivery addresses"],
  ["/account/orders", "Order history"],
  ["/account/tracking", "Order tracking"],
] as const;

export async function Workspace({ title, children }: { title: string; children: ReactNode }) {
  const account = await requireCustomer();
  return <>
    <div className={s.heading}>
      <div><p className={s.kicker}>Welcome, {account.customer.displayName}</p><h1>My account</h1></div>
      <Fields action="Sign out" mode="sign-out"/>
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
        {children}
      </section>
    </div>
  </>;
}
