"use client";

import { useId, useRef, useState } from "react";
import type { categoryTree } from "@/lib/catalog";
import Link from "next/link";
import { Icon } from "./shop-controls";
import s from "./navigation.module.css";

type Tree = Awaited<ReturnType<typeof categoryTree>>;
const url = (slug: string) => "/categories/" + encodeURIComponent(slug);
const menu = [
  ["/", "Home"], ["/products", "Shop"], ["/#catalogue", "New Arrivals"],
  ["/#collections", "Featured Collections"], ["#service", "Customer Service"], ["/account", "My Account"],
];

function Drawer({ roots, more = false }: { roots: Tree; more?: boolean }) {
  const modal = useRef<HTMLDialogElement>(null);
  const [tab, select] = useState(0);
  const [expanded, expand] = useState("");
  const [opened, show] = useState(false);
  const id = useId();
  return <>
    <button className={more ? s.more : undefined} aria-label={more ? "All categories" : "Menu"} aria-haspopup="dialog"
      onClick={() => {
        select(0);
        expand("");
        show(true);
        modal.current?.showModal();
      }}>{more ? "More" : <Icon name="menu"/>}</button>
    <dialog className={s.drawer} ref={modal} aria-label="Menu" onClose={() => show(false)}
      onClick={e => { if (e.target === e.currentTarget || (e.target as Element).closest("a")) modal.current?.close(); }}>
      <div className={s.sheet}>
        <div className={s.heading}>Aafiyat SAHEB
          <button aria-label="Close menu" onClick={() => modal.current?.close()}><Icon name="close"/></button>
        </div>
        <div role="tablist" aria-label="Navigation sections" className={s.tabs}>
          {["Categories", "Menu"].map((label, i) =>
            <button key={label} role="tab" id={id + "tab" + i} aria-controls={id + "panel" + i}
              aria-selected={tab === i} tabIndex={tab === i ? 0 : -1} onClick={() => select(i)}
              onKeyDown={e => {
                const next = e.key === "Home" ? 0 : e.key === "End" ? 1 :
                  ["ArrowLeft", "ArrowRight"].includes(e.key) ? 1 - i : null;
                if (next === null) return;
                e.preventDefault();
                select(next);
                document.getElementById(id + "tab" + next)?.focus();
              }}>{label}</button>)}
        </div>
        <div role="tabpanel" id={id+"panel0"} aria-labelledby={id+"tab0"} hidden={tab !== 0} tabIndex={0} className={s.body}>
          {opened && roots.map(root => <div key={root.slug}>
            <div className={s.row}>
              <a href={url(root.slug)}>{root.name}</a>
              {!!root.children.length && <button aria-label={root.name + " subcategories"}
                aria-expanded={expanded === root.slug} aria-controls={id + root.slug}
                onClick={() => expand(expanded === root.slug ? "" : root.slug)}>
                {expanded === root.slug ? "−" : "+"}
              </button>}
            </div>
            {!!root.children.length && <div className={s.children} id={id + root.slug} hidden={expanded !== root.slug}>
              {expanded === root.slug && root.children.map(c => <a key={c.slug} href={url(c.slug)}>{c.name}</a>)}
            </div>}
          </div>)}
          {!roots.length && <Link prefetch={false} href="/products">Browse the shop</Link>}
        </div>
        <div role="tabpanel" id={id+"panel1"} aria-labelledby={id+"tab1"} hidden={tab !== 1} tabIndex={0} className={s.body}>
          {menu.map(([href, label]) => <a key={href} href={href}>{label}</a>)}
        </div>
      </div>
    </dialog>
  </>;
}

function Branch({ root }: { root: Tree[number] }) {
  const [open, toggle] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  return <div className={s.branch}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) toggle(false); }}
    onKeyDown={e => {
      if (e.key === "Escape" && open) {
        toggle(false);
        trigger.current?.focus();
      }
    }}>
    <a href={url(root.slug)} title={root.name}>{root.name}</a>
    {!!root.children.length && <>
      <button ref={trigger} aria-label={root.name + " subcategories"} aria-expanded={open}
        aria-controls={id} onClick={() => toggle(!open)}><Icon name="next"/></button>
      <div id={id} hidden={!open} className={s.dropdown}>
        {open && root.children.map(c => <a key={c.slug} href={url(c.slug)}>{c.name}</a>)}
      </div>
    </>}
  </div>;
}

export function Navigation({ roots }: { roots: Tree }) {
  const limit = roots.length > 5 ? 4 : 5;
  return <>
    <div className={s.mobile}><Drawer roots={roots}/></div>
    <nav aria-label="Shop" className={s.desktop}>
      <Link prefetch={false} href="/products">Shop</Link><Link prefetch={false} href="/#catalogue">New Arrivals</Link>
      {roots.slice(0, limit).map(root => <Branch key={root.slug} root={root}/>)}
      {roots.length > limit && <Drawer more roots={roots}/>}
    </nav>
  </>;
}
