"use client";

import { useState } from "react";
import s from "./account.module.css";

const labels = {
  name: "Full name", email: "Email address", phone: "Phone number",
  area: "Delivery area", address: "Street address", password: "Password",
  next: "New password", confirm: "Confirm new password",
};

export type Field = keyof typeof labels;

function Input({ field }: { field: Field }) {
  const [error, setError] = useState("");
  const secret = field === "password" || field === "next" || field === "confirm";
  const type = secret ? "password" : field === "email" ? "email" : field === "phone" ? "tel" : "text";
  const id = "preview-" + field;
  return <div className={s.input}>
    <label htmlFor={id}>{labels[field]}</label>
    <input id={id} type={type} autoComplete="off" disabled={secret}
      placeholder={secret ? "Unavailable in preview" : undefined}
      required={!secret} maxLength={field === "address" ? 500 : 254}
      aria-invalid={!!error} aria-describedby={error ? id + "-error" : undefined}
      onChange={() => setError("")}
      onBlur={({ currentTarget: input }) => {
        if (!input.value.trim()) setError("Enter your " + labels[field].toLowerCase() + ".");
        else if (!input.validity.valid) setError("Enter a valid email address.");
        else if (field === "phone" && !/^\+?[0-9]{7,15}$/.test(input.value.replace(/[\s()-]/g, ""))) {
          setError("Enter a phone number with 7 to 15 digits.");
        }
      }}/>
    {error && <span role="alert" id={id + "-error"}>{error}</span>}
  </div>;
}

// Deliberately no form action, named controls, storage or credential collection.
export function Fields({ fields, action }: { fields: Field[]; action: string }) {
  return <fieldset className={s.fields}>
    <legend className="sr-only">{action} preview</legend>
    {fields.map(field => <Input key={field} field={field}/>)}
    <button type="button" disabled>{action}</button>
  </fieldset>;
}
