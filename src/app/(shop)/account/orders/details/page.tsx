import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCustomer } from "@/lib/customer-session";
import { prisma } from "@/lib/prisma";
import { Workspace } from "../../workspace";
import { bdt } from "../../../money";
import s from "../../account.module.css";

export default async function Details({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const account = await requireCustomer();
  const { ref } = await searchParams;
  if (typeof ref !== "string" || !ref || ref.length > 64) notFound();
  const order = await prisma.order.findFirst({
    where: { orderNumber: ref, ownerAccountId: account.id, customerId: account.customerId },
    select: { paymentStatus: true, paymentMode: true, fulfillmentStatus: true, subtotalMinor: true,
      shippingMinor: true, discountMinor: true, taxMinor: true, totalMinor: true, shippingAddress: true,
      items: { select: { productName: true, sizeLabel: true, colorLabel: true, quantity: true, totalMinor: true, id: true } } },
  });
  if (!order) notFound();
  return <Workspace title="Order details">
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
    <Link className={s.link} href="/account/orders">Back to orders</Link>
  </Workspace>;
}
