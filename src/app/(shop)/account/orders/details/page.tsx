import { ReviewForm } from "./review-form";
import Link from "next/link";
import { privateOrder } from "@/lib/order-access";
import { Timeline } from "../../tracking/timeline";
import { Workspace } from "../../workspace";
import { bdt } from "../../../money";
import s from "../../account.module.css";

export default async function Details({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  const { order, guest } = await privateOrder(ref);
  const content = <>
    <p className={s.notice}>{ref} · {order.fulfillmentStatus}</p>
    <p>{order.paymentMode === "cod" ? "Cash on delivery" : "Online"} · {order.paymentStatus}</p>
    <dl className={s.order}>
      {order.items.map(line => <div key={line.id}><dt>{line.productName} · {line.sizeLabel} · {line.colorLabel} × {line.quantity}</dt>
        <dd>{bdt(line.totalMinor)}</dd></div>)}
      <div><dt>Subtotal</dt><dd>{bdt(order.subtotalMinor)}</dd></div>
      <div><dt>Discount</dt><dd>{bdt(order.discountMinor)}</dd></div>
      <div><dt>Shipping</dt><dd>{bdt(order.shippingMinor)}</dd></div>
      <div><dt>Tax</dt><dd>{bdt(order.taxMinor)}</dd></div>
      <div><dt>Total</dt><dd>{bdt(order.totalMinor)}</dd></div>
    </dl>
    <p>{order.shippingAddress}</p>
    <Link prefetch={false} className={s.link} href={"/documents?ref="+encodeURIComponent(order.orderNumber)}>Print order record / Save PDF</Link>
    <Timeline order={order}/>
    {order.deliveredAt && !order.cancelledAt && order.paymentStatus==="paid" &&
      order.items.filter(line=>!order.operations.some(event=>event.variantId===line.variantId &&
        (event.details as {outcome?:string}|null)?.outcome==="returned")).map(line=>
        <section key={line.id}>
          <h3>{line.productName} · {line.sizeLabel} · {line.colorLabel}</h3>
          {line.review ? <p>Review received · {line.review.state}</p> :
            <ReviewForm item={line.id} reference={order.orderNumber}/>}
        </section>)}
    {!guest && <Link className={s.link} href="/account/orders">Back to orders</Link>}
  </>;
  return guest ? <section className={s.content}><h2>Guest order</h2>
    <p>Private access on this browser for seven days or until the next guest order.</p>{content}</section>
    : <Workspace title="Order details">{content}</Workspace>;
}
