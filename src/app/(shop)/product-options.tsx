"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import type { PublicVariant } from "@/lib/catalog";
import { Icon, Panel } from "../shop-controls";
import { useBag } from "./bag-client";
import { bdt } from "./money";
import s from "./catalogue.module.css";

type Option = Pick<PublicVariant, "id" | "sizeCode" | "sizeLabel" | "colorCode" | "colorLabel" | "priceMinor" | "stockStatus">;
type Frame = { kind: "image"; url: string; alt: string; option: number };
const available = (v: Option) => v.stockStatus !== "Out of Stock";

export function ProductOptions({ name, category, description, variants, frames, guide, children }: {
  name: string; category: string; description: string; variants: Option[]; frames: Frame[];
  guide: ReactNode; children: ReactNode;
}) {
  const [choice, setChoice] = useState(Math.max(0, variants.findIndex(available)));
  const [photo, setPhoto] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const { change, busy, error } = useBag();
  const variant = variants[choice];
  const disabled = busy || !available(variant);
  const item = { id: variant.id, quantity };
  const colors = new Map(variants.map(v => [v.colorCode, v.colorLabel]));
  const sizes = new Map(variants.map(v => [v.sizeCode, v.sizeLabel]));
  const frame = frames[photo];

  function select(index: number) {
    if (index === choice) return;
    setChoice(index);
    setQuantity(1);
    const related = frames.findIndex(f => f.option === index);
    const colorPhoto = frames.findIndex(f => variants[f.option]?.colorCode === variants[index].colorCode);
    const general = frames.findIndex(f => f.option === -1);
    setPhoto(related >= 0 ? related : colorPhoto >= 0 ? colorPhoto : Math.max(0, general));
  }

  function switchColor(code: string) {
    const same = variants.findIndex(v => v.colorCode === code && v.sizeCode === variant.sizeCode);
    const stocked = variants.findIndex(v => v.colorCode === code && available(v));
    select(same >= 0 ? same : stocked >= 0 ? stocked : variants.findIndex(v => v.colorCode === code));
  }

  return <div className={s.product}>
    <section aria-label="Product gallery" className={s.gallery}>
      <div className={s.mainImage}>
        <Image key={frame.url} unoptimized fill src={frame.url} alt={frame.alt} loading="eager"/>
        {frames.length > 1 && <>
          <button aria-label="Previous photo" onClick={() => setPhoto((photo + frames.length - 1) % frames.length)}><Icon name="back"/></button>
          <button aria-label="Next photo" onClick={() => setPhoto((photo + 1) % frames.length)}><Icon name="next"/></button>
          <span>{photo + 1} / {frames.length}</span>
        </>}
      </div>
      {frames.length > 1 && <div className={s.thumbs}>{frames.map((f, i) =>
        <button key={f.url} aria-label={"View photo " + (i + 1)} aria-pressed={i === photo} onClick={() => setPhoto(i)}>
          <Image unoptimized fill src={f.url} alt=""/>
        </button>)}</div>}
    </section>
    <article className={s.info}>
      <p className={s.label}>{category}</p>
      <h1>{name}</h1>
      <div className={s.price} aria-live="polite" aria-atomic="true">
        <strong>{bdt(variant.priceMinor)}</strong><span data-status={variant.stockStatus}>{variant.stockStatus}</span>
      </div>
      {description && <p className={s.description}>{description}</p>}
      <fieldset>
        <legend>Colour</legend>
        {Array.from(colors, ([code, label]) =>
          <button key={code} disabled={busy} aria-pressed={variant.colorCode === code} onClick={() => switchColor(code)}>{label}</button>)}
      </fieldset>
      <div className={s.size}>
        <Panel title="Size guide">{guide}</Panel>
        <fieldset>
          <legend>Size</legend>
          {Array.from(sizes, ([code, label]) => {
            const index = variants.findIndex(v => v.sizeCode === code && v.colorCode === variant.colorCode);
            return <button key={code} disabled={busy || index < 0} aria-pressed={choice === index}
              onClick={() => select(index)}>{label}</button>;
          })}
        </fieldset>
      </div>
      <div className={s.quantity}>
        Quantity
        <div>
          <button disabled={busy || quantity <= 1} aria-label="Decrease quantity" onClick={() => setQuantity(quantity - 1)}>−</button>
          <output>{quantity}</output>
          <button disabled={disabled || quantity >= 99} aria-label="Increase quantity" onClick={async () => {
            if (await change({ ...item, quantity: quantity + 1 }, "check")) setQuantity(quantity + 1);
          }}>+</button>
        </div>
      </div>
      <div className={s.actions}>
        <button disabled={!available(variant)} aria-disabled={busy} onClick={() => change(item, "add")}><Icon name="bag"/> Add to Bag</button>
        <button disabled={!available(variant)} aria-disabled={busy} onClick={() => change(item, "buy")}>Buy Now</button>
      </div>
      {error && <p role="alert">{error}</p>}
      <p className={s.notice}>Bag items do not reserve stock. Checkout is available for preview only.</p>
      {children}
    </article>
  </div>;
}
