"use client";

import { useEffect, useRef, useState } from "react";
import s from "./account.module.css";

const labels = {
  name: "Full name", email: "Email address", phone: "Phone number", address: "Full delivery address",
  password: "Password", next: "New password", confirm: "Confirm new password",
};
export type Field = keyof typeof labels;

export function Fields({ fields = [], action, mode, defaults = {}, id }: {
  fields?: Field[]; action: string; mode: string; defaults?: Partial<Record<Field, string>>; id?: string;
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const proof = useRef("");
  useEffect(() => {
    if ((mode === "verify" || mode === "reset-password") && location.hash) {
      proof.current = location.hash.slice(1);
      history.replaceState(history.state, "", location.pathname);
    }
  }, [mode]);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if (data.next && data.next !== data.confirm) return setMessage("Passwords must match.");
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/customer", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, action: mode, id, token: proof.current || undefined }), signal: AbortSignal.timeout(15000) });
      if (response.status === 202) {
        setMessage("If eligible, check your email for a link valid for 30 minutes.");
      } else if (response.ok) {
        if (mode === "sign-in") location.replace("/account");
        else if (["verify","sign-out","reset-password"].includes(mode)) location.replace("/account/sign-in");
        else location.reload();
        return;
      } else if (response.status === 429) setMessage("Too many attempts. Please wait before trying again.");
      else if (response.status >= 500) setMessage("Service unavailable. Please try again later.");
      else if (mode === "sign-in") setMessage("Check your credentials and verify your email before signing in.");
      else if (mode === "reset-password" || mode === "verify") setMessage("Check your password or request a fresh email link.");
      else setMessage("Check your details and session. Use a Bangladesh mobile or international number.");
    } catch { setMessage("Unable to confirm the request. Check your connection."); }
    setBusy(false);
  }
  return <form method="post" className={s.fields} onSubmit={submit}>
    {fields.map(field => {
      const secret = ["password","next","confirm"].includes(field);
      const type = secret ? "password" : field === "email" ? "email" : field === "phone" ? "tel" : "text";
      return <div className={s.input} key={field}>
        <label>{labels[field]}
          <input name={field} type={type} required defaultValue={defaults[field]}
            minLength={secret ? 15 : 1} maxLength={secret ? 128 : field === "address" ? 500 : field === "phone" ? 32 : field === "name" ? 120 : 254}
            autoComplete={secret ? field === "password" ? "current-password" : "new-password"
              : field === "phone" ? "tel" : field === "address" ? "street-address" : field}/>
        </label>
      </div>;
    })}
    {fields.includes("next") && <p>Use 15 to 128 characters.</p>}
    <button disabled={busy}>{busy ? "Please wait…" : action}</button>
    {message && <p role="status">{message}</p>}
  </form>;
}
