import "server-only";
import { bestOffer } from "./offer-pricing";
import { customerSession, sessionKey } from "./customer-session";
import { gateway } from "./sslcommerz";
import { createHash } from "node:crypto";
import { visibleCategorySql } from "@/lib/category-visibility";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { shippingQuote } from "./delivery-classification";

export const schema = z.array(z.strictObject({
  id: z.uuid().toLowerCase(),
  quantity: z.int().min(1).max(99),
})).min(1).max(30);

type Row = {
  promotions:boolean; productId:string; categoryId:string; parentId:string|null;
  id: string; name: string; slug: string; size: string; color: string; image: string;
  sku: string; onHand: number; reserved: number; version: bigint; anchor: string; brand: string; contact: string; footer: string;
  insideLabel: string; outsideLabel: string; inside: bigint; outside: bigint; enabled: boolean; inclusive: boolean; cod: boolean; online: boolean; minutes: number; message: string;
  price: bigint; available: number; threshold: bigint; days: number;
};

export async function quote(items: Map<string, number>, tx?: Prisma.TransactionClient, coupon?:string) {
  // One statement snapshot for catalogue, inventory and policy. No reservations.
  const rows = await (tx ?? prisma).$queryRaw<Row[]>`
    SELECT v.id, v.sku, p.id AS "productId", c.id AS "categoryId", c.parent_id AS "parentId",
      s.promotions_enabled AS promotions, b.on_hand AS "onHand", b.reserved,
      s.inside_label AS "insideLabel", s.outside_label AS "outsideLabel",
      s.document_brand AS brand, s.service_contact AS contact, s.document_footer AS footer, s.version, s.exchange_anchor AS anchor, s.inside_fee_minor AS inside, s.outside_fee_minor AS outside,
      s.free_enabled AS enabled, s.inclusive, s.cod_enabled AS cod, s.online_enabled AS online, s.reservation_minutes AS minutes, s.payment_message AS message, p.name, p.slug, v.size_label AS size, v.color_label AS color,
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
    ORDER BY v.id
    ${tx ? Prisma.sql`FOR SHARE OF p,v,c,s FOR UPDATE OF b` : Prisma.empty}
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
  if (lines.some(l => !l.valid)) return { rows, result: { lines, summary: null } };
  const { threshold, days, enabled, inclusive, cod, version, insideLabel, outsideLabel } = rows[0];
  const promotions = rows[0].promotions;
  const deal = promotions ? await bestOffer(tx ?? prisma,
    rows.map(r=>({...r,gross:r.price*BigInt(items.get(r.id)!)})),coupon,
    (await customerSession(await sessionKey(),tx ?? prisma))?.id) : null;
  if (coupon && !deal) return { rows, result: { lines, summary: null } };
  const amounts = shippingQuote(subtotal, deal?.discount ?? BigInt(0), rows[0]);
  const rates = { inside: String(rows[0].inside), outside: String(rows[0].outside) };
  const labels = { inside: insideLabel, outside: outsideLabel };
  const revision = createHash("sha256").update(JSON.stringify([deal?.snapshot, String(version), enabled, inclusive, String(threshold), amounts, labels, rates, cod, days,
    lines.map(l => [l.id, l.quantity, l.product?.price, l.product?.name, l.product?.size, l.product?.color])])).digest("hex");
  const online = rows[0].online && !!gateway() && subtotal - BigInt(amounts.discount) <= BigInt(50000000);
  const summary = { promotions, promotion:deal?.snapshot.name, revision, online, message: rows[0].message, minutes: rows[0].minutes, ...amounts, labels, rates, threshold: String(threshold), days, enabled, inclusive,
    cod, version: String(version) };
  return { rows, deal, result: { lines, summary } };
}

export type Quote = Awaited<ReturnType<typeof quote>>["result"];
