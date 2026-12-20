import s from "./catalogue.module.css";

export default function Loading() {
  return <section className={s.message} role="status">Loading the collection…</section>;
}
