import { privateOrder } from "@/lib/order-access";
import { money } from "@/lib/order-validation";
import { Print } from "./print";
import s from "./record.module.css";

export const metadata = {title:"Private order record",robots:{index:false,follow:false},referrer:"no-referrer" as const};
const amount = (n:bigint)=>money(String(n));
export default async function Document({searchParams}:{searchParams:Promise<{ref?:string}>}) {
  const {order:o} = await privateOrder((await searchParams).ref,true);
  const policy = o.policySnapshot as Record<string,string>;
  const record = o.fulfillmentStatus==="cancelled" ? "Cancellation record" :
    o.operations.some(e=>(e.details as Record<string,string>).outcome) ? "Return / exchange record" :
    o.paymentStatus==="paid" ? "Payment receipt" : o.acceptedAt ? "Order confirmation" : "Order record";
  const collected = o.operations.find(e=>e.action==="collect")?.createdAt;
  const paid = collected ?? (o.payment?.state==="paid" ? o.payment.verifiedAt : null);
  const date = (d:Date)=>d.toLocaleString("en-GB",{timeZone:"Asia/Dhaka"})+" (Dhaka)";
  return <main className={s.sheet}>
    <header><strong>{policy.brand || "Aafiyat SAHEB"}</strong><Print/></header>
    <h1>{record}</h1><p>{o.orderNumber} · {date(o.createdAt)}</p>
    <section><div><h2>Deliver to</h2>{o.contactName}<br/>{o.contactPhone}<br/>{o.shippingAddress}</div>
      <div><h2>{o.paymentMode==="cod"?"Cash on delivery":"SSLCOMMERZ · Test"}</h2>
        Payment · {o.paymentStatus}<br/>Fulfillment · {o.fulfillmentStatus}
        {paid && <p>Recorded {date(paid)}</p>}
      </div></section>
    {o.items.map(i=><article key={i.id}><div><b>{i.productName}</b><br/>{i.sku} · {i.sizeLabel} / {i.colorLabel}
      <br/>{i.quantity} × {amount(i.unitPriceMinor)}{i.discountMinor>0 && " less "+amount(i.discountMinor)}</div>
      <b>{amount(i.totalMinor)}</b></article>)}
    <dl>{([["Subtotal",o.subtotalMinor],["Discount",o.discountMinor],["Delivery",o.shippingMinor],["Tax",o.taxMinor],
      ["Original payable",o.totalMinor]] as const).map(([label,value])=>
        <div key={label}><dt>{label}</dt><dd>{amount(value)}</dd></div>)}</dl>
    {o.operations.map(e=>{
      const d=e.details as Record<string,string>;
      return (d.outcome || e.action==="cancel") && <p key={e.id}>{date(e.createdAt)} · {d.sku} {d.quantity && "x "+d.quantity} {d.outcome || "Cancelled"}
        {d.refund && " · Refund requested, confirmation pending"}</p>;
    })}
    <footer>{policy.contact && <p>Customer service · {policy.contact}</p>}{policy.footer}</footer>
  </main>;
}
