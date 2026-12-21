import Link from "next/link";
import { customerSession, sessionKey } from "@/lib/customer-session";
import { guestReference } from "@/lib/order-access";
import { prisma } from "@/lib/prisma";
import { Workspace } from "../workspace";
import s from "../account.module.css";

export const metadata = { title: "Order tracking" };

export default async function Tracking() {
  const account = await customerSession(await sessionKey());
  if (!account) {
    const ref = await guestReference();
    return <section className={s.content}><h2>Order tracking</h2>
      {ref ? <Link className={s.link} href={"/account/orders/details?ref="+ref}>Track your latest guest order</Link> :
        <p>For guest purchases, use the same browser within seven days of checkout. A reference alone cannot unlock a private order.</p>}
      <p><Link className={s.link} href="/account/sign-in">Sign in for account orders</Link></p>
    </section>;
  }
  const orders = await prisma.order.findMany({where:{ownerAccountId:account.id,customerId:account.customerId},
    orderBy:[{createdAt:"desc"},{id:"desc"}],take:5,select:{orderNumber:true,fulfillmentStatus:true,paymentStatus:true}});
  return <Workspace title="Order tracking">
    {!orders.length && <p>No purchases on this account yet.</p>}
    {orders.map(o=><div key={o.orderNumber} className={s.links}>
      <Link href={"/account/orders/details?ref="+encodeURIComponent(o.orderNumber)}>{o.orderNumber}</Link>
      <span>{o.fulfillmentStatus} · {o.paymentStatus}</span>
    </div>)}
    <Link className={s.link} href="/account/orders">View all orders</Link>
  </Workspace>;
}
