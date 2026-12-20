import { gateway } from "@/lib/sslcommerz";
import { reconcile } from "@/lib/payments";
import { limit, reply } from "@/lib/storefront-limit";
import { clientAddress } from "@/lib/auth-rate-limit";

export async function POST(request: Request, context: { params: Promise<{event:string}> }) {
  const { event } = await context.params;
  const config = gateway();
  if (!config || !["success","cancel","fail","ipn"].includes(event)) return reply(404);
  try {
    if (!request.body || request.headers.get("content-type")?.split(";")[0] !== "application/x-www-form-urlencoded") return reply(415);
    const blocked = await limit("payment:" + (clientAddress(request.headers) ?? "unknown"), 60, 180);
    if (blocked) return blocked;
    const reader = request.body.getReader();
    let body = Buffer.alloc(0);
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (body.length + value.length > 16384) { await reader.cancel(); return reply(413); }
      body = Buffer.concat([body, value]);
    }
    const form = new URLSearchParams(body.toString());
    const reference = form.get("tran_id");
    if (!reference || !/^[a-f0-9]{30}$/.test(reference) || form.getAll("tran_id").length !== 1) return reply(400);
    const state = await reconcile(reference, event === "cancel" || event === "fail" ? undefined : form.get("val_id") || undefined);
    if (event === "ipn") return reply(!state ? 404 : state === "pending" ? 503 : 200);
    return Response.redirect(config.origin + "/checkout", 303);
  } catch { return reply(503); }
}
