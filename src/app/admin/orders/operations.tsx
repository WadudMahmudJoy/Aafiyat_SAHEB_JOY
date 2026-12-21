import Link from "next/link";
import type { getOrderDetail } from "@/lib/admin-orders";
import { available, labels, type Action } from "@/lib/fulfillment-rules";
import { money } from "@/lib/order-validation";
import styles from "../inventory/inventory.module.css";
import { OperationForm } from "./operation-form";

type Detail = NonNullable<Awaited<ReturnType<typeof getOrderDetail>>>;
export function Operations({ data }: { data: Detail }) {
  const { order, operations, items } = data;
  const choices = (variant?: string) => available(order.fulfillmentStatus,
    order.paymentMode === "cod" && order.paymentStatus === "unpaid", order.paymentStatus === "paid", operations, variant);
  const active = order.acceptedAt && order.checkout && (order.paymentMode === "cod" || order.paymentStatus === "paid");
  const revision = operations[0]?.revision ?? 0;
  return <section className={styles.panel}>
    <h2>Fulfillment</h2>
    <Link prefetch={false} className={styles.link} href={"/documents?ref="+encodeURIComponent(order.orderNumber)}>Print order record / Save PDF</Link>
    {data.manage && <OperationForm key={revision} orderId={order.id} revision={revision}
      courier={data.courier} actions={active ? choices() : ["note"]}
      lines={active ? items.map(i => ({ id:i.variantId, text:i.sku+" x "+i.quantity, actions:choices(i.variantId) })) : []}/>}
    {order.policy.exchangeDays && <p>Exchange requests within {order.policy.exchangeDays} days of delivery. Record whole lines only.
      Inspection issues the same SKU for exchanges. Refund requests require separate reconciliation.</p>}
    <h3>Operations timeline</h3>
    {!operations.length && <p>No staff actions recorded here yet.</p>}
    {operations.map(e => {
      const d = e.details as Record<string,string>;
      return <article key={e.id} className={styles.historyReason} style={{borderTop:"1px solid #ddd5c8",paddingBlock:12,overflowWrap:"anywhere"}}>
        <strong>{labels[e.action as Action]} {d.sku} {d.quantity && "x "+d.quantity}</strong>
        <p>{e.actor.user.name} · {e.createdAt.toISOString()} · {e.before} → {e.after}</p>
        <p>{e.reason}</p>
        {d.courier && <p>{d.courier} · {d.consignment}</p>}
        {d.amountMinor && <p>Collected {money(d.amountMinor)} · {d.paymentBefore} → {d.paymentAfter}</p>}
        {d.outcome && <p>Line {d.outcome}</p>}
        {d.refund && <strong>Refund requested · Reconciliation required</strong>}
      </article>;
    })}
  </section>;
}
