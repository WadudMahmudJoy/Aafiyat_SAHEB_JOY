import { z } from "zod";
import { couponInput } from "@/lib/offer-pricing";
import { clientAddress } from "@/lib/auth-rate-limit";
import { limit } from "@/lib/storefront-limit";
import { schema, quote } from "@/lib/checkout-quote";
export type { Quote } from "@/lib/checkout-quote";

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  let coupon: string | undefined;
  const reader = request.body?.getReader();
  if (!reader || request.headers.get("content-type")?.split(";")[0] !== "application/json") return reply(null, 415);
  const items = new Map<string, number>();
  try {
    let bytes = 0;
    const chunks: Uint8Array[] = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > 4096) {
        await reader.cancel();
        return reply(null, 413);
      }
      chunks.push(value);
    }
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!Array.isArray(body)) {
      if (request.headers.get("origin") !== new URL(process.env.BETTER_AUTH_URL!).origin) return reply(null,403);
      const denied = await limit("coupon:"+(clientAddress(request.headers) ?? "unverified"),60,20);
      if (denied) return denied;
      coupon = z.strictObject({items:schema,coupon:couponInput}).parse(body).coupon;
    }
    const lines = schema.parse(coupon ? body.items : body);
    for (const { id, quantity } of lines) {
      const sum = (items.get(id) ?? 0) + quantity;
      if (sum > 99) return reply(null, 400);
      items.set(id, sum);
    }
  } catch {
    return reply(null, 400);
  }
  try {
    const {result} = await quote(items,undefined,coupon);
    return coupon && !result.summary ? reply(null,409) : reply(result);
  } catch {
    return reply(null, 503);
  }
}
