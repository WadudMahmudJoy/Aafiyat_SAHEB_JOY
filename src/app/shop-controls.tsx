"use client";

import Image from "next/image";
import { useRef, useState, type ReactNode } from "react";
import s from "./shop.module.css";

const paths = {
  search: "M20.5 20.5 16 16 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0",
  account: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4.5 21a7.5 7 0 0 1 15 0",
  bag: "M4 7.5h16l1 14H3z M8.5 10V6a3.5 3.5 0 0 1 7 0v4",
  menu: "M2 6h20M2 12h20M2 18h14",
  close: "m5 5 14 14M5 19 19 5",
  arrow: "M2 12h19m-7-7 7 7-7 7",
  next: "m9 5 7 7-7 7",
  back: "m15 5-7 7 7 7",
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}

export function Panel({ title, icon, children }: { title: string; icon?: keyof typeof paths; children: ReactNode }) {
  const modal = useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" aria-label={title} aria-haspopup="dialog" onClick={() => modal.current?.showModal()}>
      {icon ? <Icon name={icon}/> : title}
    </button>
    <dialog className={s.panel} ref={modal} aria-label={title} onClick={e => {
      if (e.target === e.currentTarget || (e.target as Element).closest("a")) modal.current?.close();
    }}>
      <div>
        <button className={s.close} aria-label="Close" onClick={() => modal.current?.close()}><Icon name="close"/></button>
        <h2>{title}</h2>
        {children}
      </div>
    </dialog>
  </>;
}

export type Slide = { image: string; title: string; line?: string; label: string; link: string; cta: string };

export function Campaign({ slides }: { slides: Slide[] }) {
  const [index, setIndex] = useState(0);
  const start = useRef<number | null>(null);
  const active = index % slides.length;
  const slide = slides[active];
  const move = (step: number) => setIndex((active + step + slides.length) % slides.length);
  return <section aria-roledescription="carousel" aria-label="Campaigns" className={s.hero}
    onTouchStart={e => { start.current = e.touches[0].clientX; }}
    onTouchEnd={e => {
      const distance = (start.current ?? 0) - e.changedTouches[0].clientX;
      if (start.current !== null && Math.abs(distance) > 70) move(Math.sign(distance));
      start.current = null;
    }}>
    <Image src={slide.image} alt="" fill sizes="(max-width: 1250px) 1350px, 110vw" loading="eager" fetchPriority="high"
      unoptimized={slide.image.startsWith("/api/")}/>
    <div className={s.heroText} aria-live="polite" aria-atomic="true">
      <p className={s.kicker}>{slide.label}</p>
      <h1>{slide.title}{slide.line && <em>{slide.line}</em>}</h1>
      <a className={s.cta} href={slide.link}>{slide.cta}<Icon name="arrow"/></a>
    </div>
    {slides.length > 1 && <div className={s.controls}>
      <span>0{active + 1}</span>
      <div className={s.track}>{slides.map((item, i) =>
        <button key={i} aria-current={active === i} aria-label={"Show " + item.title} onClick={() => setIndex(i)}/>)}</div>
      <span>0{slides.length}</span>
      <button aria-label="Previous campaign" onClick={() => move(-1)}><Icon name="back"/></button>
      <button aria-label="Next campaign" onClick={() => move(1)}><Icon name="next"/></button>
    </div>}
  </section>;
}
