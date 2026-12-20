import Link from "next/link";
import { paymentStates } from "@/lib/order-validation";
import { Workspace } from "../../workspace";
import s from "../../account.module.css";

export const metadata = { title: "Order details" };

export default function Details() {
  return <Workspace title="Order details">
    <div className={s.empty}>
      <h3>No verified order selected</h3>
      <p>Access to an individual order requires a verified account and confirmed ownership.</p>
    </div>
    <dl className={s.order}>
      {["Order number & date", "Items & quantities", "Delivery address", "Payment status", "Fulfillment", "Order total"].map(label =>
        <div key={label}><dt>{label}</dt><dd>Private</dd></div>)}
    </dl>
    <details className={s.guide}>
      <summary>Possible payment statuses</summary>
      <p>{paymentStates.map(state => state.replaceAll("_", " ")).join(" · ")}</p>
    </details>
    <div className={s.links}>
      <Link href="/account/orders">Order history</Link>
      <Link href="/account/tracking">Order tracking</Link>
    </div>
  </Workspace>;
}
