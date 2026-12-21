"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Quote } from "../api/bag/route";
import { Icon } from "../shop-controls";
import { delivery, type District } from "@/lib/delivery-classification";
import { bdt } from "./money";
import s from "./bag.module.css";

type Item = { id: string; quantity: number };
const key = "aafiyat.bag.1";
const empty: Quote = { lines: [], summary: null };
const unavailable = "That quantity is unavailable. Check your selection and bag.";
const failure = "Couldn’t verify your selection. Please try again.";

async function verify(items: Item[], coupon?: string): Promise<Quote> {
  if (!items.length) return empty;
  const response = await fetch("/api/bag", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(coupon ? {items,coupon} : items), signal: AbortSignal.timeout(8000),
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

function Totals({ summary, checkout = false }: { checkout?: boolean; summary: NonNullable<Quote["summary"]> }) {
  return <div aria-live="polite">
    <div className={s.row}>Subtotal <strong>{bdt(summary.subtotal)}</strong></div>
    {summary.promotion && <p>Applied · {summary.promotion}</p>}
    {(checkout || summary.promotion) && <div className={s.row}>Discount <strong>{bdt(summary.discount)}</strong></div>}
    <div className={s.row}>Shipping <strong>{summary.shipping === null ? "Pending" : summary.shipping === "0" ? "Free" : bdt(summary.shipping)}</strong></div>
    <div className={s.total}>Final payable <strong>{summary.payable ? bdt(summary.payable) : "Pending"}</strong></div>
    <p>{summary.enabled && <>Free shipping {summary.inclusive ? "from" : "above"} {bdt(summary.threshold)} after discounts.</>} {summary.days}-day exchange window.</p>
    {!summary.payable && <p>Confirm your delivery district at checkout.</p>}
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
  if (input.type === "tel" && !/^(?:01\d{9}|8801\d{9}|\+[1-9]\d{6,14})$/.test(value.replace(/[\s()-]/g, "").replace(/[০-৯]/g, c => String(c.charCodeAt(0) - 0x09e6)))) {
    return "Use a Bangladesh mobile number or include your international calling code.";
  }
  return "";
}

type Profile = { id: string; displayName: string; phone: string; email: string | null; addresses: { address: string; id: string }[] };

function CustomerDetails({ profile, changeAddress }: { profile?: Profile; changeAddress: () => void }) {
  const street = useRef<HTMLTextAreaElement>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  function validation(name: string) {
    function check(input: HTMLInputElement | HTMLTextAreaElement, touched: boolean) {
      const message = validateDetail(input);
      if (name !== "email") input.setCustomValidity(message);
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
  return <>
    <h2>Customer Details</h2>
    {profile ? <p>Ordering as {profile.displayName}</p> : <p>Continue as a guest. <Link className={s.text} href="/account/sign-in">Sign in</Link> or{" "}
      <Link className={s.text} href="/account/register">Register</Link>.</p>}
    <div className={s.fields}>
      <div>
        <label htmlFor="fullName">Full name</label>
        <input {...validation("fullName")} defaultValue={profile?.displayName ?? ""} type="text" autoComplete="name" autoCapitalize="words" required maxLength={120}/>
        {feedback("fullName")}
      </div>
      <div>
        <label htmlFor="phone">Phone number</label>
        <input {...validation("phone")} defaultValue={profile?.phone ?? ""} type="tel" inputMode="tel" autoComplete="tel" required maxLength={32}/>
        {feedback("phone")}
      </div>
      <div>
        <label htmlFor="email">Email address (optional)</label>
        <input {...validation("email")} defaultValue={profile?.email ?? ""} type="email" inputMode="email" autoComplete="email" maxLength={254}/>
        {feedback("email")}
      </div>
      <div>
        <label htmlFor="address">Full delivery address</label>
        <textarea ref={street} defaultValue={profile?.addresses[0]?.address} {...validation("address")} onChange={changeAddress} autoComplete="street-address" required rows={2} maxLength={500}
          placeholder="House, street, area, city or district"/>
        {feedback("address")}
      </div>
    </div>
    {!!profile?.addresses.length && <details className={s.saved}>
      <summary>Choose a saved address</summary>
      {profile.addresses.map(a => <button type="button" key={a.id} onClick={e => {
        if (!street.current) return;
        street.current.value = a.address;
        street.current.dispatchEvent(new Event("input", { bubbles: true }));
        changeAddress();
        e.currentTarget.closest("details")?.removeAttribute("open");
        street.current.focus();
      }}>{a.address}</button>)}
    </details>}
  </>;
}

type Summary = NonNullable<Quote["summary"]>;
const zones = ["inside", "outside"] as const;

function PaymentMethods({ summary, paying, select, district, choose, receiptNeeded, issue }: {
  summary: Summary; paying: boolean; select: (online: boolean) => void;
  district?: District; choose: (district: District) => void; receiptNeeded: boolean; issue: string;
}) {
  const { cod, online, free, labels, rates } = summary;
  const option = (zone: District) => labels[zone] + " (" + bdt(rates[zone]).slice(4) + " BDT)";
  return <fieldset className={s.methods}>
    <legend>Payment method</legend>
    <label><input type="radio" name="paymentMethod" value="cod" disabled={!cod} checked={cod && !paying} onChange={()=>select(false)}/>Cash on Delivery (COD){!cod && " · Unavailable"}</label>
    {cod && !paying && <fieldset className={s.zones}>
      <legend>Dhaka district{free && " · Free shipping"}</legend>
      {zones.map(zone => <label key={zone}>
        <input type="radio" name="district" value={zone} required={!free} checked={district===zone} onChange={()=>choose(zone)}/>
        {free ? labels[zone] + " (Free)" : option(zone)}
      </label>)}
    </fieldset>}
    <label><input type="radio" name="paymentMethod" value="sslcommerz" disabled={!online} checked={paying} onChange={()=>select(true)}/>Pay online — SSLCOMMERZ {online ? "· Test only" : "· Unavailable"}</label>
    <fieldset className={s.gateway} hidden={!paying} disabled={!paying}>
      <legend>SSLCOMMERZ payment details</legend>
      {!free && <label>Delivery location (Dhaka district)
        <select name="district" required value={district ?? ""} onChange={e=>choose(e.target.value as District)}>
          <option value="" disabled>Select district coverage</option>
          {zones.map(zone=><option value={zone} key={zone}>{option(zone)}</option>)}
        </select>
      </label>}
      <label hidden={!receiptNeeded}>Payment receipt email
        <input name="receiptEmail" type="email" autoComplete="email" required={receiptNeeded} disabled={!receiptNeeded} maxLength={50}/>
      </label>
      <label>Delivery city or town<input name="city" required maxLength={50} autoComplete="address-level2"/></label>
      <label>Bangladesh postcode<input name="postcode" required pattern="[0-9]{4}" inputMode="numeric" autoComplete="postal-code"/></label>
      {issue && <p className={s.error} role="alert">{issue}</p>}
      <p>SSLCOMMERZ requires a receipt email, city and postcode. Use up to 50 characters for your name and receipt email and 100 for your address.</p>
    </fieldset>
  </fieldset>;
}

export function Checkout({ direct, profile }: { direct?: Item; profile?: Profile }) {
  const { quote, busy, error, refresh } = useBag();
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

  type Receipt = { reference: string; payable: string; state?: string; url?: string };
  const [confirmed, setConfirmed] = useState<Receipt>();
  const checkoutRouter = useRouter();
  const [payment, setPayment] = useState<Receipt>();
  const [online, select] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const [receiptNeeded, setReceiptNeeded] = useState(!profile?.email || profile.email.length > 50);
  const [gatewayIssue, setGatewayIssue] = useState("");
  function syncEmail() {
    const email = form.current?.elements.namedItem("email");
    if (email instanceof HTMLInputElement) setReceiptNeeded(!email.value || email.value.length > 50);
  }
  const confirmation = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!confirmed) return;
    confirmation.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [confirmed]);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [checking, setChecking] = useState(true);
  const [district, setDistrict] = useState<District>();
  const sending = useRef(false);
  const base = direct ? instant : quote;
  const [code, setCode] = useState("");
  const [applying, setApplying] = useState(false);
  const [couponError, setCouponError] = useState("");
  const [applied, setApplied] = useState<{code:string; revision:string; quote:Quote}>();
  const unapplied = !!base?.summary?.promotions && !!code.trim() && !applied;
  const stale = !!applied && applied.revision !== base?.summary?.revision;
  const current = !stale && applied ? applied.quote : base;

  function clearCoupon() {
    setCode("");
    setCouponError("");
    setApplied(undefined);
  }
  async function applyCoupon() {
    if (!base?.summary || applying || sending.current || !code.trim()) return;
    setApplying(true);
    try {
      const priced = await verify(base.lines.map(({id,quantity})=>({id,quantity})),code.trim());
      if (!priced.summary) throw new Error();
      setApplied({code:code.trim(), revision:base.summary.revision, quote:priced});
      setCouponError("");
    } catch {
      setCouponError("This coupon could not be applied. Check eligibility or keep your current offer.");
    } finally { setApplying(false); }
  }
  const storage = "aafiyat.checkout.1";
  type Attempt = { key: string; items: Item[]; direct: boolean };

  const send = useCallback(async (attempt: Attempt, details?: object) => {
    if (sending.current) return;
    sending.current = true;
    setPending(true);
    setMessage("");
    try {
      setUncertain(true);
      const response = await fetch("/api/checkout", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(details ? { key: attempt.key, items: attempt.items, ...details }
          : { key: attempt.key, recover: true }), signal: AbortSignal.timeout(20000),
      });
      if (response.ok) {
        const receipt = await response.json();
        if (!/^AS-[A-F0-9]{32}$/.test(receipt.reference) || !/^\d+$/.test(receipt.payable)) throw new Error();
        if (receipt.state && receipt.state !== "paid") {
          setPayment(receipt);
          if (details && receipt.url && receipt.state === "pending") window.location.assign(receipt.url);
          return;
        }
        setPayment(undefined);
        setConfirmed(receipt);
        try {
          if (JSON.parse(sessionStorage.getItem(storage) ?? "null")?.key === attempt.key) {
            sessionStorage.removeItem(storage);
            if (!attempt.direct) {
              const remaining = read().filter(line => !attempt.items.some(i => i.id === line.id && i.quantity === line.quantity));
              localStorage.setItem(key, JSON.stringify(remaining));
              refresh();
            }
          }
        } catch { setMessage("Please review your bag before shopping again."); }
      } else if (response.status === 404 && !details) {
        // Keep the same key if an earlier submission may still be in flight.
        setUncertain(false);
        setMessage("No confirmed order found. Review your details before retrying.");
      } else if (response.status === 400) {
        setUncertain(false);
        setMessage("Check the contact details and delivery address.");
      } else if (response.status === 409) {
        setMessage("Your selection or the delivery terms changed. Reload to review before ordering.");
      } else if (response.status === 403) {
        setMessage("Sign in to the original customer account to check this order.");
      } else if (response.status === 429) {
        setMessage("Too many attempts. Please wait before checking again.");
      } else throw new Error();
    } catch {
      setMessage("Order status uncertain. Check your order before retrying.");
    } finally {
      setPending(false);
      setChecking(false);
      sending.current = false;
    }
  }, [refresh]);

  const recover = useCallback(() => {
    try {
      const previous = sessionStorage.getItem(storage);
      if (previous) return void send(JSON.parse(previous));
    } catch { setMessage("Allow session storage to safely retry checkout."); }
    setChecking(false);
  }, [send]);
  useEffect(() => { queueMicrotask(recover); }, [recover]);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current || uncertain || applying || unapplied || stale || !current?.summary || (!direct && busy)) return;
    const data = new FormData(event.currentTarget);
    if (data.get("paymentMethod") === "sslcommerz" &&
        (String(data.get("fullName")).trim().length > 50 || String(data.get("address")).trim().length > 100)) {
      setGatewayIssue("For SSLCOMMERZ, shorten your name to 50 characters and address to 100 characters.");
      return;
    }
    try {
      const previous = sessionStorage.getItem(storage);
      const attempt = {
        key: previous ? JSON.parse(previous).key : crypto.randomUUID(),
        items: current.lines.map(({ id, quantity }) => ({ id, quantity })), direct: !!direct,
      };
      sessionStorage.setItem(storage, JSON.stringify(attempt));
      void send(attempt, {
        receiptEmail: data.get("receiptEmail") ?? undefined,
        city: data.get("city") ?? undefined, postcode: data.get("postcode") ?? undefined,
        accountId: profile?.id, name: data.get("fullName"), phone: data.get("phone"), email: data.get("email"),
        address: data.get("address"), method: data.get("paymentMethod"),
        coupon: applied?.code, district, revision: current.summary.revision,
      });
    } catch { setMessage("Allow session storage and use a secure connection to place an order."); }
  }

  if (payment) {
    const waiting = payment.state === "pending";
    const review = payment.state === "reconciliation";
    return <section className={s.summary} role="status" style={{ overflowWrap: "anywhere" }}>
      <h2>{waiting ? payment.url ? "Awaiting payment" : "Payment processing" :
        review ? "Payment requires review" : "Payment " + payment.state}</h2>
      <p>{payment.reference} · {bdt(payment.payable)}</p>
      <p>{waiting ? "Check the result before making another payment." :
        "Your bag has been preserved. If you were charged, contact support before trying again."}</p>
      {message && <p>{message}</p>}
      {waiting && payment.url && <a className={s.primary} href={payment.url}>Resume payment</a>}
      {waiting && <button className={s.secondary} disabled={pending} onClick={recover}>Check payment</button>}
      {!waiting && <button className={s.secondary} onClick={() => {
        sessionStorage.removeItem(storage);
        checkoutRouter.replace("/bag");
      }}>Return to bag</button>}
    </section>;
  }
  if (confirmed) return <section ref={confirmation} tabIndex={-1} className={s.summary} role="status" aria-label="Order confirmed">
    <h2>Order confirmed</h2>
    <Link className={s.text} href={"/account/orders/details?ref="+confirmed.reference}>Track order and print record</Link>
    <p>Save your order reference</p><strong style={{ overflowWrap: "anywhere", userSelect: "all" }}>{confirmed.reference}</strong>
    <div className={s.total}>{confirmed.state ? "Paid" : "Due on delivery"} <strong>{bdt(confirmed.payable)}</strong></div>
    <p>{confirmed.state ? "Payment verified · Test only" : "Cash on Delivery · Unpaid"}</p>{message && <p>{message}</p>}
    <Link href="/shop" className={s.primary}>Continue shopping</Link>
  </section>;
  const notice = message && <p role="alert">{message} <button type="button" disabled={pending} className={s.text} onClick={recover}>Check order</button></p>;
  if (checking || !current || (!direct && busy && !current.lines.length)) return <p role="status">Checking selection…</p>;
  if (!direct && !error && !current.lines.length) return <>{notice}<Empty/></>;
  if (!current.summary || (!direct && error)) return <>{notice}<p role="alert">Unable to confirm this selection. <Link className={s.text} href={direct ? "/products" : "/bag"}>Review items</Link></p></>;
  const summary = current.summary;
  const totals = delivery(summary, district);
  const paying = summary.online && (online || !summary.cod);
  const outsideRange = paying && totals.payable !== null && (BigInt(totals.payable)<BigInt(1000) || BigInt(totals.payable)>BigInt(50000000));
  return <form ref={form} method="post" onInput={()=>{syncEmail(); setGatewayIssue("");}} onSubmit={submit} className={s.grid}>
    <div className={s.guest}>
      <CustomerDetails profile={profile} changeAddress={()=>setDistrict(undefined)}/>
      <PaymentMethods summary={summary} paying={paying} district={district} choose={setDistrict}
        select={value=>{syncEmail(); select(value);}} receiptNeeded={receiptNeeded} issue={gatewayIssue}/>
    </div>
    <aside className={s.summary}>
      <div className={s.row}><h2>Order summary</h2><Link className={s.text} href="/bag">View bag</Link></div>
      {direct && <p>Buy Now includes only this selection. Your bag stays unchanged.</p>}
      <Lines quote={current} edit={false}/>
      {(summary.promotions || applied) && <div className={s.coupon}>
        <label htmlFor="coupon">Coupon code</label>
        <div>
          <input id="coupon" autoComplete="off" maxLength={40} value={code}
            disabled={applying || pending || uncertain || !!applied}
            onChange={e=>{setCode(e.target.value);setCouponError("");}}
            onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();void applyCoupon();}}}/>
          <button type="button" className={s.text} disabled={pending || applying || uncertain || !code.trim()}
            onClick={applied ? clearCoupon : applyCoupon}>{applied ? "Remove" : applying ? "Checking..." : "Apply"}</button>
        </div>
        {stale && <p role="alert">Your bag or offer changed. Remove the code and review the new total.</p>}
        {couponError && <p role="alert">{couponError}</p>}
        {unapplied && !applying && <p role="status">Apply or clear the code before ordering.</p>}
      </div>}
      <Totals checkout summary={{ ...summary, ...totals }}/>
      {notice}
      <button disabled={applying || unapplied || stale || pending || uncertain || (!direct && busy) || (!paying && !summary.cod) || outsideRange || !totals.payable} className={s.primary}>
        {pending ? "Checking order…" : paying ? "Continue to SSLCOMMERZ" : "Place order"}</button>
      {summary.message && <p>{summary.message}</p>}
      {outsideRange && <p>Online payments require BDT 10 to 500,000.</p>}
      <p>{paying ? "Stock held for " + summary.minutes + " minutes. No real payment." : summary.cod ? "Pay in cash when your order arrives." : "Ordering is temporarily unavailable."}</p>
    </aside>
  </form>;
}
