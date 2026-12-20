import Link from "next/link";
import s from "./catalogue.module.css";

export default function Missing() {
  return <section className={s.message}>
    <h1>This page is unavailable</h1>
    <p>Explore the current collection instead.</p>
    <Link className={s.primary} href="/products">Return to shop</Link>
  </section>;
}
