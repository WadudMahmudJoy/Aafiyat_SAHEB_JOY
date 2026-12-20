import { addresses, customerSession, sessionKey } from "@/lib/customer-session";
import Link from "next/link";
import { Checkout } from "../bag-client";
import s from "../bag.module.css";

export const metadata = { title: "Checkout | Aafiyat SAHEB", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { buy, qty } = await searchParams;
  const direct = buy === undefined && qty === undefined ? undefined : {
    id: typeof buy === "string" ? buy : "", quantity: typeof qty === "string" && /^[1-9]\d?$/.test(qty) ? Number(qty) : 0,
  };
  const account = await customerSession(await sessionKey());
  const profile = account ? { ...account.customer, id: account.id, addresses: await addresses(account.id) } : undefined;
  return <section className={s.page}>
    <Link href="/bag">← Shopping bag</Link>
    <h1>Checkout</h1>
    <Checkout key={JSON.stringify(direct)} direct={direct} profile={profile}/>
  </section>;
}
