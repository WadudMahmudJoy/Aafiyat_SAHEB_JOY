import { visibleCategorySql } from "@/lib/category-visibility";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { freeShippingEligible } from "@/lib/business-rules";

const schema = z.array(z.strictObject({
  id: z.uuid().toLowerCase(),
  quantity: z.int().min(1).max(99),
})).min(1).max(30);

type Row = {
  id: string; name: string; slug: string; size: string; color: string; image: string;
  price: bigint; available: number; threshold: bigint; days: number;
};

async function quote(items: Map<string, number>) {
  // One statement snapshot for catalogue, inventory and policy. No reservations.
  const rows = await prisma.$queryRaw<Row[]>`
    SELECT v.id, p.name, p.slug, v.size_label AS size, v.color_label AS color,
      photo.image, v.price_minor AS price, b.on_hand - b.reserved AS available,
      s.free_shipping_threshold_minor AS threshold, s.exchange_days AS days
    FROM product_variants v
    JOIN products p ON p.id = v.product_id AND p.lifecycle = 'active' AND p.archived_at IS NULL
    JOIN categories c ON c.id = p.category_id AND ${visibleCategorySql}
    JOIN inventory_balances b ON b.variant_id = v.id AND b.on_hand > b.reserved
    JOIN business_settings s ON s.id = true
    JOIN LATERAL (
      SELECT '/api/media/' || m.asset_id AS image
      FROM product_media m JOIN media_assets a ON a.id = m.asset_id AND a.state = 'ready'
      WHERE m.product_id = p.id
      ORDER BY (m.variant_id = v.id) DESC NULLS LAST, m.is_cover DESC, m.sort_order LIMIT 1
    ) photo ON true
    WHERE v.id IN (${Prisma.join([...items.keys()].map(id => Prisma.sql`${id}::uuid`))})
      AND v.active AND v.archived_at IS NULL AND v.price_minor > 0 AND v.currency = 'BDT'
  `;
  let subtotal = BigInt(0);
  const lines = [...items].map(([id, quantity]) => {
    const row = rows.find(r => r.id === id);
    if (!row) return { id, quantity, product: null, valid: false, more: false };
    const { name, slug, size, color, image, available, price } = row;
    const total = price * BigInt(quantity);
    subtotal += total;
    return { id, quantity, product: { name, slug, size, color, image, price: String(price), total: String(total) },
      valid: quantity <= available, more: quantity < Math.min(available, 99) };
  });
  if (lines.some(l => !l.valid)) return { lines, summary: null };
  const { threshold, days } = rows[0];
  const free = freeShippingEligible(subtotal, threshold);
  // No paid delivery tariff exists yet. Unknown fees must never become zero.
  return { lines, summary: { subtotal: String(subtotal), threshold: String(threshold), days,
    shipping: free ? "0" : null, payable: free ? String(subtotal) : null } };
}

export type Quote = Awaited<ReturnType<typeof quote>>;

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
    return reply(await quote(items));
  } catch {
    return reply(null, 503);
  }
}
