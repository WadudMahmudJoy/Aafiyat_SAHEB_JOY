import { schema, quote } from "@/lib/checkout-quote";
export type { Quote } from "@/lib/checkout-quote";

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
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
    const lines = schema.parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
    for (const { id, quantity } of lines) {
      const sum = (items.get(id) ?? 0) + quantity;
      if (sum > 99) return reply(null, 400);
      items.set(id, sum);
    }
  } catch {
    return reply(null, 400);
  }
  try {
    return reply((await quote(items)).result);
  } catch {
    return reply(null, 503);
  }
}
