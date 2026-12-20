import Link from "next/link";
import { Workspace } from "../workspace";
import { Icon } from "../../../shop-controls";
import s from "../account.module.css";

export const metadata = { title: "Order history" };

export default function Orders() {
  return <Workspace title="Order history">
    <div className={s.empty}>
      <Icon name="bag"/>
      <h3>Order history is private</h3>
      <p>Only orders linked to a verified customer account will appear here.</p>
      <Link className={s.link} href="/products">Continue shopping <Icon name="arrow"/></Link>
    </div>
    <div className={s.links}>
      <Link href="/account/orders/details">Preview order details</Link>
      <Link href="/account/tracking">Order tracking</Link>
    </div>
  </Workspace>;
}
