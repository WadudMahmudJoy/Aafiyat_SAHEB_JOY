"use client";
import s from "./catalogue.module.css";

export default function ErrorView({ reset }: { reset: () => void }) {
  return <section className={s.message} role="alert">
    <h1>The collection is temporarily unavailable</h1>
    <button className={s.primary} onClick={reset}>Try again</button>
  </section>;
}
