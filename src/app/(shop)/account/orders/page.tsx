import Link from "next/link";
import { requireCustomer } from "@/lib/customer-session";
import { prisma } from "@/lib/prisma";
import { Workspace } from "../workspace";
import { bdt } from "../../money";
import s from "../account.module.css";

export default async function Orders({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const account = await requireCustomer();
  const value = (await searchParams).page ?? "";
  const page = /^[1-9]\d{0,4}$/.test(value) ? Number(value) : 1;
  const orders = await prisma.order.findMany({
    where: { ownerAccountId: account.id, customerId: account.customerId },
    select: { orderNumber: true, totalMinor: true, fulfillmentStatus: true, createdAt: true },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 11, skip: (page - 1) * 10,
  });
  return <Workspace title="Order history">
    {!orders.length && <p className={s.empty}>No orders on this page. Guest purchases remain separate.</p>}
    {orders.slice(0,10).map(o => <div key={o.orderNumber} className={s.links}>
      <Link href={"/account/orders/details?ref=" + encodeURIComponent(o.orderNumber)}>{o.orderNumber}</Link>
      <span>{o.createdAt.toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" })} · {bdt(o.totalMinor)} · {o.fulfillmentStatus}</span>
    </div>)}
    <div className={s.links}>
      {page > 1 && <Link href={"?page=" + (page-1)}>Previous</Link>}
      {orders.length > 10 && <Link href={"?page=" + (page+1)}>Next</Link>}
    </div>
  </Workspace>;
}
