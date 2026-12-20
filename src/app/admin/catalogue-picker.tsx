"use client";

import { useState } from "react";
import type { Choice, ChoiceKind } from "@/lib/catalogue-choices";
import { searchChoices } from "./catalogue-choice-action";
import styles from "./catalogue-picker.module.css";

function Browse({ kind, productId, choose, selected }: {
  kind: ChoiceKind; productId?: string; choose: (choice: Choice) => void; selected: string[];
}) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState<{ choices: Choice[]; next: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const noun = kind === "variant" ? "variants" : kind === "products" ? "products" : "categories";
  async function load(cursor = "") {
    setBusy(true);
    setError(false);
    try {
      const result = await searchChoices(kind, query, cursor, productId);
      if (result) setPage(result);
      else setError(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return <details className={styles.picker}>
    <summary>Browse {noun}</summary>
    <div className={styles.actions}>
      <input type="search" aria-label={"Search " + noun} maxLength={100} value={query}
        placeholder={kind === "variant" ? "SKU, size or colour" : "Name or slug"} readOnly={busy}
        onChange={event => { setQuery(event.target.value); setPage(undefined); setError(false); }}
        onKeyDown={event => {
          if (event.key === "Enter") {
            event.preventDefault();
            if (!busy && !event.nativeEvent.isComposing) void load();
          }
        }}/>
      <button type="button" disabled={busy} onClick={() => load()}>Search</button>
    </div>
    <p role="status">{busy ? "Searching…" : error ? "Search unavailable. Check access and retry." :
      page ? page.choices.length ? page.choices.length + " results on this page" : "No matching " + noun : "Search with a blank field to browse all pages."}</p>
    {page && !error && <>
      {page.choices.map(choice => <button key={choice.id} type="button" className={styles.choice}
        disabled={busy || selected.includes(choice.id) || selected.length >= 20}
        onClick={() => choose(choice)}>{choice.label}{selected.includes(choice.id) && " (selected)"}</button>)}
      <div className={styles.actions}>
        <button type="button" disabled={busy} onClick={() => load()}>First page</button>
        {page.next && <button type="button" disabled={busy} onClick={() => load(page.next)}>Next {noun}</button>}
      </div>
    </>}
  </details>;
}

export function CataloguePicker({ kind, id, name, label, empty, initial, value, onChange, productId, error }: {
  kind: "parent" | "draft" | "filter" | "variant"; id?: string; name: string; label: string; empty: string;
  initial: Choice[]; value: string; onChange?: (id: string) => void; productId?: string; error?: boolean;
}) {
  const [picked, setPicked] = useState<Choice>();
  const current = onChange ? value : picked?.id ?? value;
  const options = [...initial];
  if (current && !options.some(option => option.id === current)) {
    options.push({ id: current, label: picked?.id === current ? picked.label : "Selected item unavailable" });
  }
  function choose(choice: Choice) {
    setPicked(choice);
    onChange?.(choice.id);
  }
  return <>
    <select id={id} aria-label={label} name={name} required={kind === "draft"} value={current}
      aria-invalid={error} aria-describedby={error ? "categoryId-error" : undefined}
      onChange={event => choose({ id: event.target.value, label: event.target.selectedOptions[0].text })}>
      <option value="">{empty}</option>
      {options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
    </select>
    <Browse kind={kind} productId={productId} selected={[current]} choose={choose}/>
  </>;
}

export function ReferencePicker({ kind, ids }: { kind: "products" | "categories"; ids: string[] }) {
  const [text, setText] = useState(ids.join(","));
  const selected = text.split(",").map(id => id.trim().toLowerCase()).filter(Boolean);
  return <div className={styles.references}>
    <label>{kind === "products" ? "Ordered featured product IDs" : "Ordered category IDs"} (comma separated)
      <input name={kind} value={text} maxLength={750} onChange={event => setText(event.target.value)}/>
    </label>
    <p role="status">{selected.length} of 20 selected</p>
    <Browse kind={kind} selected={selected} choose={choice => setText([...selected, choice.id].join(","))}/>
  </div>;
}
