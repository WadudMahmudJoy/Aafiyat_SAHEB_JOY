"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Quote } from "../api/bag/route";
import { Icon } from "../shop-controls";
import { bdt } from "./money";
import s from "./bag.module.css";

type Item = { id: string; quantity: number };
const key = "aafiyat.bag.1";
const empty: Quote = { lines: [], summary: null };
const unavailable = "That quantity is unavailable. Check your selection and bag.";
const failure = "Couldn’t verify your selection. Please try again.";

async function verify(items: Item[]): Promise<Quote> {
  if (!items.length) return empty;
  const response = await fetch("/api/bag", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(items), signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Quote unavailable");
  return response.json();
}

function read(): Item[] {
  const raw = localStorage.getItem(key);
  if (!raw) return [];
  try {
    const data = JSON.parse(raw);
    if (Array.isArray(data) && data.length <= 30 && data.every(x =>
      typeof x?.id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x.id) &&
      Number.isInteger(x.quantity) && x.quantity > 0 && x.quantity <= 99)) {
      const merged = new Map<string, number>();
      for (const { id, quantity } of data) {
        const total = (merged.get(id) ?? 0) + quantity;
        if (total > 99) return [];
        merged.set(id, total);
      }
      return Array.from(merged, ([id, quantity]) => ({ id, quantity }));
    }
  } catch { /* Corrupted guest data is never a quote. */ }
  return [];
}

type BagState = {
  quote: Quote; busy: boolean; error: string; refresh: () => void; open: () => void;
  change: (item: Item, action: "add" | "set" | "buy" | "check") => Promise<boolean>;
};
const Context = createContext<BagState | null>(null);
export function useBag() {
  const bag = useContext(Context);
  if (!bag) throw new Error("Missing storefront");
  return bag;
}

export function BagProvider({ children }: { children: ReactNode }) {
  const [quote, setQuote] = useState(empty);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [showItems, setShowItems] = useState(false);
  const pathname = usePathname();

  const refresh = useCallback(async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      setQuote(await verify(read()));
      setError("");
    } catch {
      setQuote(empty);
      setError(failure);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    const update = () => { if (!document.hidden) void refresh(); };
    const restore = (e: PageTransitionEvent) => { if (e.persisted) update(); };
    const sync = (e: StorageEvent) => { if (!e.key || e.key === key) update(); };
    queueMicrotask(update);
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", restore);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", restore);
      document.removeEventListener("visibilitychange", update);
    };
  }, [pathname, refresh]);

  const change: BagState["change"] = async (item, action) => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      if (action === "buy" || action === "check") {
        if (!(await verify([item])).summary) {
          setError(unavailable);
          return false;
        }
        if (action === "buy") router.push("/checkout?buy=" + item.id + "&qty=" + item.quantity);
        return true;
      }
      const items = read();
      const index = items.findIndex(x => x.id === item.id);
      const quantity = item.quantity + (action === "add" ? items[index]?.quantity ?? 0 : 0);
      if (!quantity) {
        if (index >= 0) items.splice(index, 1);
      }
      else items[index < 0 ? items.length : index] = { id: item.id, quantity };
      if (quantity > 99 || items.length > 30) {
        setError("The bag holds up to 30 different options and 99 pieces of each.");
        return false;
      }
      const next = await verify(items);
      if (quantity && !next.lines.find(l => l.id === item.id)?.valid) {
        setQuote(await verify(read()));
        setError(unavailable);
        return false;
      }
      localStorage.setItem(key, JSON.stringify(next.lines.map(({ id, quantity }) => ({ id, quantity }))));
      setQuote(next);
      if (action === "add") showDrawer();
      return true;
    } catch {
      setError(failure);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  function showDrawer() {
    setShowItems(true);
    drawer.current?.showModal();
  }

  function open() {
    showDrawer();
    void refresh();
  }

  return <Context.Provider value={{ quote, busy, error, change, open, refresh }}>
    {children}
    <dialog onClose={() => setShowItems(false)} ref={drawer} className={s.drawer} aria-label="Shopping bag"
      onClick={e => { if (e.target === e.currentTarget || (e.target as Element).closest("a")) drawer.current?.close(); }}>
      <div>
        <div className={s.row}><h2>Shopping bag</h2>
          <button aria-label="Close bag" onClick={() => drawer.current?.close()}><Icon name="close"/></button>
        </div>
        {showItems && <BagContents compact/>}
      </div>
    </dialog>
  </Context.Provider>;
}

export function BagTrigger() {
  const { quote, open } = useBag();
  const count = quote.lines.reduce((sum, l) => sum + l.quantity, 0);
  return <button className={s.trigger} aria-label="Shopping bag" aria-haspopup="dialog" onClick={open}>
    <Icon name="bag"/>{count > 0 && <span aria-live="polite">{count}</span>}
  </button>;
}

function Lines({ quote, edit }: { quote: Quote; edit: boolean }) {
  const { change, busy } = useBag();
  return <ul>{quote.lines.map(({ id, quantity, product, valid, more }) => {
    const set = (quantity: number) => change({ id, quantity }, "set");
    return <li key={id} className={s.line} aria-label={product ? [product.name, product.size, product.color].join(" ") : undefined}>
      {product ? <>
        <Link href={"/products/" + product.slug} className={s.photo} tabIndex={-1} aria-hidden>
          <Image fill unoptimized src={product.image} alt=""/>
        </Link>
        <div>
          <Link className={s.name} href={"/products/" + product.slug}>{product.name}</Link>
          <p>Size {product.size}{product.color && " · " + product.color}</p>
          <p>{bdt(product.price)} × {quantity}</p>
          {valid ? <strong>{bdt(product.total)}</strong> : <p role="alert">Quantity unavailable</p>}
          {edit && (valid ? <div className={s.step}>
            <button disabled={quantity === 1} aria-disabled={busy || quantity === 1} aria-label="Decrease quantity" onClick={() => set(quantity - 1)}>−</button>
            <output>{quantity}</output>
            <button disabled={!more} aria-disabled={busy || !more} aria-label="Increase quantity" onClick={() => set(quantity + 1)}>+</button>
          </div> : <button className={s.text} disabled={busy} onClick={() => set(1)}>Reset to one</button>)}
        </div>
      </> : <p>This selection is no longer available.</p>}
      {edit && <button disabled={busy} onClick={() => set(0)} className={s.text}>Remove</button>}
    </li>;
  })}</ul>;
}

function Totals({ summary }: { summary: NonNullable<Quote["summary"]> }) {
  return <div aria-live="polite">
    <div className={s.row}>Subtotal <strong>{bdt(summary.subtotal)}</strong></div>
    <div className={s.row}>Shipping <strong>{summary.shipping === null ? "Pending" : "Free"}</strong></div>
    <div className={s.total}>Final payable <strong>{summary.payable ? bdt(summary.payable) : "Pending"}</strong></div>
    <p>Free shipping above {bdt(summary.threshold)} after discounts. {summary.days}-day exchange window.</p>
    {!summary.payable && <p>Delivery rates are awaiting confirmation.</p>}
  </div>;
}

function Empty() {
  return <div className={s.empty}><Icon name="bag"/><h2>Your bag is empty</h2>
    <Link href="/products" className={s.primary}>Explore the collection</Link></div>;
}

export function BagContents({ compact = false }) {
  const { quote, busy, error, refresh } = useBag();
  return <>
    {error && <p role="alert">{error} <button className={s.text} onClick={refresh}>Refresh bag</button></p>}
    {!quote.lines.length ? busy ? <p role="status">Checking bag…</p> : !error && <Empty/> :
      <div className={compact ? s.compact : s.grid}>
        <Lines quote={quote} edit/>
        <aside className={s.summary}>
          {!compact && <h2>Bag summary</h2>}
          {quote.summary ? <>
            <Totals summary={quote.summary}/>
            {!busy && !error && <Link href="/checkout" className={s.primary}>Checkout <Icon name="arrow"/></Link>}
          </> : <p>Update or remove unavailable items to continue.</p>}
          {compact && <Link href="/bag" className={s.secondary}>View bag</Link>}
        </aside>
      </div>}
  </>;
}

function validateDetail(input: HTMLInputElement | HTMLTextAreaElement) {
  const value = input.value.trim();
  input.setCustomValidity("");
  if (input.required && !value) return "This field is required.";
  if (input.validity.typeMismatch) return "Enter a valid email address or leave this blank.";
  if (input.type === "tel" && !/^\+?[0-9০-৯]{7,15}$/.test(value.replace(/[\s()-]/g, ""))) {
    return "Enter a phone number with 7 to 15 digits.";
  }
  return "";
}

function CustomerDetails() {
  // Keep values in the browser. No submit target, persistence or address lookup.
  const [errors, setErrors] = useState<Record<string, string>>({});
  function validation(name: string) {
    function check(input: HTMLInputElement | HTMLTextAreaElement, touched: boolean) {
      const message = validateDetail(input);
      input.setCustomValidity(message);
      if (touched || errors[name]) setErrors(previous => ({ ...previous, [name]: message }));
    }
    return {
      id: name, name, "aria-invalid": !!errors[name],
      "aria-describedby": errors[name] ? name + "-error" : undefined,
      onInput: (event: React.FormEvent<HTMLInputElement | HTMLTextAreaElement>) => check(event.currentTarget, false),
      onBlur: (event: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => check(event.currentTarget, true),
    };
  }
  function feedback(name: string) {
    return errors[name] && <span className={s.error} id={name + "-error"} role="alert">{errors[name]}</span>;
  }
  return <div className={s.guest}>
    <h2>Customer Details</h2>
    <p>Continue as a guest. <Link className={s.text} href="/account/sign-in">Sign in</Link> or{" "}
      <Link className={s.text} href="/account/register">Register</Link> (preview only).</p>
    <div className={s.fields}>
      <div>
        <label htmlFor="fullName">Full name</label>
        <input {...validation("fullName")} type="text" autoComplete="name" autoCapitalize="words" required maxLength={120}/>
        {feedback("fullName")}
      </div>
      <div>
        <label htmlFor="phone">Phone number</label>
        <input {...validation("phone")} type="tel" inputMode="tel" autoComplete="tel" required maxLength={32}/>
        {feedback("phone")}
      </div>
      <div>
        <label htmlFor="email">Email address (optional)</label>
        <input {...validation("email")} type="email" inputMode="email" autoComplete="email" maxLength={254}/>
        {feedback("email")}
      </div>
      <div>
        <label htmlFor="address">Full delivery address</label>
        <textarea {...validation("address")} autoComplete="street-address" required rows={2} maxLength={500}
          placeholder="House, street, area, city or district"/>
        {feedback("address")}
      </div>
    </div>
    <fieldset className={s.methods}>
      <legend>Payment method</legend>
      <label><input type="radio" name="paymentMethod" value="cod" defaultChecked/>Cash on Delivery (COD)</label>
      <label><input type="radio" name="paymentMethod" value="sslcommerz"/>Pay online — SSLCOMMERZ</label>
    </fieldset>
  </div>;
}

export function Checkout({ direct }: { direct?: Item }) {
  const { quote, busy, error } = useBag();
  const [instant, setInstant] = useState<Quote | null>(null);
  useEffect(() => {
    if (!direct) return;
    const selection = direct;
    let latest = 0;
    let active = true;
    function load() {
      const attempt = ++latest;
      verify([selection]).then(
        q => { if (active && latest === attempt) setInstant(q); },
        () => { if (active && latest === attempt) setInstant(empty); },
      );
    }
    load();
    const restore = (e: PageTransitionEvent) => { if (e.persisted) load(); };
    window.addEventListener("focus", load);
    window.addEventListener("pageshow", restore);
    return () => {
      active = false;
      window.removeEventListener("focus", load);
      window.removeEventListener("pageshow", restore);
    };
  }, [direct]);
  const current = direct ? instant : quote;
  if (!current || (!direct && busy && !current.lines.length)) return <p role="status">Checking selection…</p>;
  if (!direct && !error && !current.lines.length) return <Empty/>;
  if (!current.summary || (!direct && error)) return <p role="alert">Unable to confirm this selection. <Link className={s.text} href={direct ? "/products" : "/bag"}>Review items</Link></p>;
  return <div className={s.grid}>
    <CustomerDetails/>
    <aside className={s.summary}>
      <div className={s.row}><h2>Order summary</h2><Link className={s.text} href="/bag">View bag</Link></div>
      {direct && <p>Buy Now includes only this selection. Your bag stays unchanged.</p>}
      <Lines quote={current} edit={false}/>
      <Totals summary={current.summary}/>
      <button disabled className={s.primary}>Place order</button>
      <p>Preview only. Orders and payments are unavailable. Your details will not be sent.</p>
    </aside>
  </div>;
}
