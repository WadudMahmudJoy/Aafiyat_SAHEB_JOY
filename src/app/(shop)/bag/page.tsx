import Link from "next/link";
import { BagContents } from "../bag-client";
import s from "../bag.module.css";

export const metadata = { title: "Shopping bag | Aafiyat SAHEB" };

export default function Bag() {
  return <section className={s.page}>
    <Link href="/products">← Continue shopping</Link>
    <h1>Shopping bag</h1>
    <BagContents/>
  </section>;
}
