import { trackingPrefix } from "@/lib/fulfillment-rules";
import type { privateOrder } from "@/lib/order-access";
import s from "../account.module.css";

const actions: Record<string,string> = {
  confirm:"Confirmed",process:"Processing",pack:"Packed",ship:"Shipped",deliver:"Delivered",
  collect:"COD payment recorded",cancel:"Cancelled",request_return:"Return requested",request_exchange:"Exchange requested",
  approve:"Approved for inspection",reject:"Request declined",restock:"Inspection complete",quarantine:"Inspection complete",
};
const format = (date:Date) => date.toLocaleString("en-GB",{timeZone:"Asia/Dhaka",dateStyle:"medium",timeStyle:"short"});
export function Timeline({order}:{order:Awaited<ReturnType<typeof privateOrder>>["order"]}) {
  const policy = order.policySnapshot as Record<string,string>;
  return <>
    <h3>Order timeline</h3>
    <p>Dhaka time</p>
    <ol className={s.timeline}>
      <li>Order placed · {format(order.createdAt)}</li>
      {order.payment?.state==="paid" && order.payment.verifiedAt &&
        <li>Online payment verified · {format(order.payment.verifiedAt)}</li>}
      {order.operations.map(e=>{
        const d=e.details as Record<string,string>;
        return <li key={e.id}><strong>{actions[e.action]} {d.sku} {d.quantity && "x "+d.quantity} {d.outcome}</strong> · {format(e.createdAt)}
          {d.courier && <p>{d.courier} · {d.consignment} {d.link && /^[a-zA-Z0-9_-]{1,80}$/.test(d.consignment) && d.link.endsWith(d.consignment) && trackingPrefix(d.link.slice(0,-d.consignment.length)) &&
            <a className={s.link} href={d.link} rel="noreferrer noopener" target="_blank">Courier tracking</a>}</p>}
          {d.refund && <p>Refund requested. Confirmation pending.</p>}
        </li>;
      })}
    </ol>
    {policy.exchangeDays && <p>Contact customer service within {policy.exchangeDays} days of delivery for exchange requests. {policy.contact}</p>}
  </>;
}
