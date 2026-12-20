import Link from "next/link";
import { fulfillmentStates } from "@/lib/order-validation";
import { Workspace } from "../workspace";
import s from "../account.module.css";

export const metadata = { title: "Order tracking" };

const meanings = {
  unfulfilled: "Fulfillment has not started.",
  processing: "The order is being prepared.",
  shipped: "The order has been dispatched.",
  delivered: "Delivery has been recorded.",
  cancelled: "The order was cancelled.",
} satisfies Record<typeof fulfillmentStates[number], string>;

export default function Tracking() {
  return <Workspace title="Order tracking">
    <div className={s.empty}>
      <h3>Tracking is not yet available</h3>
      <p>Delivery updates will require verified access to the order. A phone number or order number alone cannot unlock it.</p>
    </div>
    <h3>Fulfillment status guide</h3>
    <p>These are possible statuses, not updates for an order.</p>
    <dl className={s.order}>
      {fulfillmentStates.map(state => <div key={state}>
        <dt>{state.charAt(0).toUpperCase() + state.slice(1)}</dt><dd>{meanings[state]}</dd>
      </div>)}
    </dl>
    <div className={s.links}><Link href="/account/orders">Back to order history</Link></div>
  </Workspace>;
}
