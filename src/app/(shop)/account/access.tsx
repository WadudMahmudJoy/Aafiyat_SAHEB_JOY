import Link from "next/link";
import Image from "next/image";
import { Fields, type Field } from "./fields";
import s from "./account.module.css";

const access = {
  "sign-in": { title: "Sign in", action: "Sign in", fields: ["email", "password"] },
  register: { title: "Create an account", action: "Register", fields: ["name", "email", "next", "confirm"] },
  "forgot-password": { title: "Forgot password?", action: "Send reset link", fields: ["email"] },
  "reset-password": { title: "Reset password", action: "Reset password", fields: ["next", "confirm"] },
} satisfies Record<string, { title: string; action: string; fields: Field[] }>;

export function Access({ mode }: { mode: keyof typeof access }) {
  const { title, fields, action } = access[mode];
  return <div className={s.access}>
    <div className={s.fabric}>
      <Image src="/lookbook/detail.webp" alt="" fill sizes="(max-width: 700px) 100vw, 40vw"/>
      <p>Aafiyat <span>SAHEB</span></p>
    </div>
    <div className={s.entry}>
      <p className={s.kicker}>Customer account</p>
      <h1>{title}</h1>
      <p className={s.notice}>Preview only. {mode === "forgot-password" ? "Reset emails cannot be sent yet."
        : mode === "reset-password" ? "Password changes require a verified reset link and are unavailable."
        : "Customer access is not yet available."} No details are sent.</p>
      <Fields action={action} fields={fields}/>
      <div className={s.links}>
        {mode === "sign-in" ? <>
          <Link href="/account/forgot-password">Forgot password?</Link>
          <Link href="/account/register">Create an account</Link>
        </> : <Link href="/account/sign-in">Back to sign in</Link>}
        {mode === "forgot-password" && <Link href="/account/reset-password">Preview reset screen</Link>}
      </div>
      <div className={s.links}>
        <Link href="/account">Explore account preview</Link>
        <Link href="/checkout">Guest checkout</Link>
      </div>
    </div>
  </div>;
}
