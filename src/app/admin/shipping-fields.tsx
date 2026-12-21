"use client";

import { useState } from "react";
import type { readBusiness } from "@/lib/admin-business";
import { freeShippingEligible, minorUnits } from "@/lib/business-rules";
import { money } from "@/lib/order-validation";

type Settings = NonNullable<Awaited<ReturnType<typeof readBusiness>>["settings"]>;
const decimal = (minor: string) => money(minor).slice(4).replaceAll(",", "");

export function ShippingFields({ settings: s }: { settings: Settings }) {
  const [values, set] = useState({
    inside: decimal(s.inside_fee_minor), outside: decimal(s.outside_fee_minor),
    threshold: decimal(s.free_shipping_threshold_minor), freeEnabled: String(s.free_enabled),
    inclusive: String(s.inclusive), codEnabled: String(s.cod_enabled), onlineEnabled: String(s.online_enabled),
    minutes:String(s.reservation_minutes), paymentMessage:s.payment_message,
    sample: decimal(s.free_shipping_threshold_minor),
  });
  function field(key: keyof typeof values) {
    return { name: key === "sample" ? undefined : key, value: values[key],
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
        set({ ...values, [key]: event.target.value }) };
  }
  function preview() {
    try {
      const amount = minorUnits(values.sample);
      const free = values.freeEnabled === "true" && freeShippingEligible(amount, minorUnits(values.threshold), values.inclusive === "true");
      const fee = (value: string) => money(String(free ? 0 : minorUnits(value)));
      return "Inside " + fee(values.inside) + " · Outside " + fee(values.outside);
    } catch { return "Enter valid amounts to preview delivery fees."; }
  }
  return <>
    <label>Inside Dhaka checkout label<input name="insideLabel" required maxLength={48} defaultValue={s.inside_label}/></label>
    <label>Inside Dhaka fee (BDT)<input required inputMode="decimal" {...field("inside")}/></label>
    <label>Outside Dhaka checkout label<input name="outsideLabel" required maxLength={48} defaultValue={s.outside_label}/></label>
    <label>Outside Dhaka fee (BDT)<input required inputMode="decimal" {...field("outside")}/></label>
    <label>Free shipping<select {...field("freeEnabled")}><option value="true">Enabled</option><option value="false">Disabled</option></select></label>
    <label>Free-shipping threshold (BDT)<input required inputMode="decimal" {...field("threshold")}/></label>
    <label>After discounts<select {...field("inclusive")}><option value="false">Strictly above</option><option value="true">At or above</option></select></label>
    <label>Preview subtotal (BDT)<input inputMode="decimal" {...field("sample")}/></label>
    <output aria-live="polite">{preview()}</output>
    <label>Cash on delivery<select {...field("codEnabled")}><option value="true">Enabled</option><option value="false">Disabled</option></select></label>
    <label>SSLCOMMERZ<select {...field("onlineEnabled")}><option value="false">Disabled</option><option value="true">Enabled when configured</option></select></label>
    <label>Stock hold (minutes)<input {...field("minutes")} type="number" min={15} max={60} required/></label>
    <label>Exchange window in days from delivery<input name="exchangeDays" required type="number" min={1} max={30} defaultValue={s.exchange_days}/></label>
    <label>Document wordmark<input name="brand" required maxLength={80} defaultValue={s.document_brand}/></label>
    <label>Customer service contact<input name="contact" maxLength={160} defaultValue={s.service_contact}/></label>
    <label>Document footer<input name="footer" maxLength={240} defaultValue={s.document_footer}/></label>
    <label>Preferred courier<input name="courier" maxLength={80} defaultValue={s.courier_name}/></label>
    <label>Approved HTTPS tracking prefix (optional, end with /)<input type="url" name="tracking" maxLength={180} defaultValue={s.tracking_base}/></label>
    <label>Payment availability message<input {...field("paymentMessage")} maxLength={180}/></label>
    <p>Online payments also require a configured sandbox. Live processing is disabled.</p>
  </>;
}
