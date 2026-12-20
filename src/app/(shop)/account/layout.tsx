import type { ReactNode } from "react";
import s from "./account.module.css";

export const metadata = {
  title: { default: "My account | Aafiyat SAHEB", template: "%s | Aafiyat SAHEB" },
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};

export default function AccountLayout({ children }: { children: ReactNode }) {
  return <section className={s.shell}>{children}</section>;
}
