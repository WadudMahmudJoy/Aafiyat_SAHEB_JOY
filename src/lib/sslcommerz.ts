import "server-only";
import { request } from "node:https";
import { createHash } from "node:crypto";
import { symmetricDecrypt, symmetricEncrypt } from "better-auth/crypto";
import { minorUnits } from "./business-rules";

const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const sandbox = "https://sandbox.sslcommerz.com";

export function gateway() {
  try {
    const origin = new URL(process.env.BETTER_AUTH_URL!).origin;
    const mode = process.env.SSLCOMMERZ_MODE;
    if (mode === "fixture") {
      const db = new URL(process.env.DATABASE_URL!);
      const host = new URL(process.env.SSLCOMMERZ_FIXTURE_URL!);
      if (db.hostname === "127.0.0.1" && db.port && db.port !== "55432" && /^\/commerce03_[a-f0-9]{32}$/.test(db.pathname)
          && /^https:\/\/127\.0\.0\.1:\d+$/.test(origin) && host.protocol === "https:" && host.hostname === "127.0.0.1" && host.port)
        return { origin, base: host.origin, merchant: hash("fixture"), credentials: null };
    }
    const store_id = process.env.SSLCOMMERZ_STORE_ID;
    const store_passwd = process.env.SSLCOMMERZ_STORE_PASSWORD;
    if (mode === "sandbox" && store_id?.trim() && store_passwd?.trim() &&
        origin === process.env.SSLCOMMERZ_CALLBACK_ORIGIN && origin.startsWith("https://") &&
        !/localhost|127\.0\.0\.1|\[::1\]/i.test(origin))
      return { origin, base: sandbox, merchant: hash("sandbox:" + store_id), credentials: { store_id, store_passwd } };
  } catch { return null; }
  return null;
}

type Config = NonNullable<ReturnType<typeof gateway>>;
type RecordData = Record<string, unknown>;

// No framework fetch cache or URL telemetry for credential-bearing validation requests.
function call(config: Config, path: string, fields: Record<string, string>, post = false) {
  const params = new URLSearchParams({ ...fields, ...config.credentials }).toString();
  return new Promise<RecordData>((resolve, reject) => {
    const fail = () => reject(new Error("Gateway unavailable"));
    const req = request(config.base + path + (post ? "" : "?" + params), {
      method: post ? "POST" : "GET", headers: post ? { "Content-Type": "application/x-www-form-urlencoded" } : {},
      signal: AbortSignal.timeout(7000),
    }, res => {
      if (res.statusCode !== 200) { res.destroy(); fail(); return; }
      let bytes = 0;
      const chunks: Buffer[] = [];
      res.on("error", fail);
      res.on("data", chunk => {
        bytes += chunk.length;
        if (bytes > 131072) { res.destroy(); fail(); } else chunks.push(chunk);
      });
      res.on("end", () => {
        try { resolve(JSON.parse(Buffer.concat(chunks).toString())); } catch { fail(); }
      });
    });
    req.on("error", fail);
    req.end(post ? params : undefined);
  });
}

function destination(config: Config, value: string) {
  const url = new URL(value);
  if (url.origin !== config.base || url.username || url.password || url.hash ||
    !url.pathname.startsWith("/gwprocess/")) throw new Error("Invalid hosted destination");
  return url.href;
}
export async function resume(config: Config, encrypted: string) {
  return destination(config, await symmetricDecrypt({ key: process.env.BETTER_AUTH_SECRET!, data: encrypted }));
}

export async function initiate(config: Config, reference: string, total: bigint, input: {
  name: string; email: string; phone: string; address: string; city: string; postcode: string;
}, items: { productName: string; quantity: number }[]) {
  const callback = config.origin + "/api/payments/";
  const data = await call(config, "/gwprocess/v4/api.php", {
    tran_id: reference, currency: "BDT", total_amount: (total / BigInt(100)) + "." + String(total % BigInt(100)).padStart(2,"0"),
    success_url: callback + "success", fail_url: callback + "fail", cancel_url: callback + "cancel", ipn_url: callback + "ipn",
    cus_name: input.name, cus_email: input.email, cus_phone: input.phone,
    cus_add1: input.address.slice(0,50), cus_add2: input.address.slice(50), cus_city: input.city,
    cus_postcode: input.postcode, cus_country: "Bangladesh", shipping_method: "Courier",
    ship_name: input.name, ship_add1: input.address.slice(0,50), ship_add2: input.address.slice(50),
    ship_city: input.city, ship_postcode: input.postcode, ship_country: "Bangladesh",
    product_name: items.map(i => i.productName).join(", ").slice(0,255),
    product_category: "Clothing", product_profile: "physical-goods",
    num_of_item: String(items.reduce((n,i) => n + i.quantity, 0)),
  }, true);
  if (data.status !== "SUCCESS" || typeof data.GatewayPageURL !== "string") throw new Error("Session unavailable");
  return symmetricEncrypt({ key: process.env.BETTER_AUTH_SECRET!, data: destination(config, data.GatewayPageURL) });
}

export type Verdict = { state: "pending" | "failed" | "cancelled" | "expired" | "paid" | "reconciliation";
  reason: string; verified?: bigint; evidence?: string };

export async function validate(config: Config, reference: string, total: bigint, validationId?: string): Promise<Verdict> {
  const unknown: Verdict = { state: "pending", reason: "Awaiting confirmation" };
  const validContext = (row: RecordData) => row.tran_id === reference &&
    (row.store_id === undefined || row.store_id === config.credentials?.store_id);
  if (!validationId) {
    const query = await call(config, "/validator/api/merchantTransIDvalidationAPI.php", { tran_id: reference, format: "json", v: "1" });
    if (query.APIConnect !== "DONE" || !Array.isArray(query.element)) return unknown;
    const rows = query.element.filter(validContext);
    if (rows.length !== query.element.length) return unknown;
    const success = rows.find(r => ["VALID","VALIDATED"].includes(r.status));
    if (!success) {
      if (rows.length === 1 && ["FAILED","CANCELLED","EXPIRED"].includes(rows[0].status))
        return { state: rows[0].status.toLowerCase(), reason: "Merchant query" };
      return unknown;
    }
    validationId = success.val_id;
  }
  if (typeof validationId !== "string" || !/^[\w-]{1,50}$/.test(validationId)) return unknown;
  const row = await call(config, "/validator/api/validationserverAPI.php", { val_id: validationId, format: "json", v: "1" });
  if (!validContext(row) || row.val_id !== validationId || (row.status !== "VALID" && row.status !== "VALIDATED") ||
      (row.APIConnect !== undefined && row.APIConnect !== "DONE")) return unknown;
  if (typeof row.amount !== "string" || typeof row.currency_amount !== "string" || row.currency !== "BDT" || row.currency_type !== "BDT" || minorUnits(String(row.amount)) !== total ||
      minorUnits(String(row.currency_amount)) !== total)
    return { state: "reconciliation", reason: "Amount or currency mismatch" };
  const evidence = hash(validationId);
  if (row.risk_level !== "0" && row.risk_level !== 0)
    return { state: "reconciliation", reason: "Provider risk review", verified: total, evidence };
  return { state: "paid", reason: "Validated", verified: total, evidence };
}
