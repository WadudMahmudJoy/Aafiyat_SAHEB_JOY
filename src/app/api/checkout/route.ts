import { authorizeGuest } from "@/lib/order-access";
import { couponInput } from "@/lib/offer-pricing";
import { gateway } from "@/lib/sslcommerz";
import { paymentReceipt, startPayment } from "@/lib/payments";
import { customerSession, sessionKey } from "@/lib/customer-session";
import { reply, limit } from "@/lib/storefront-limit";
import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { clientAddress } from "@/lib/auth-rate-limit";
import { quote, schema } from "@/lib/checkout-quote";
import { delivery } from "@/lib/delivery-classification";

const text = (max: number) => z.string().trim().min(1).max(max).regex(/^[^<>\x00-\x08\x0b-\x1f\x7f]+$/);
const phone = z.string().max(32).transform(value => value.trim()
  .replace(/[à§¦-à§¯]/g, c => String(c.charCodeAt(0) - 0x09e6))
  .replace(/[\s()-]/g, "").replace(/^01(\d{9})$/, "+8801$1").replace(/^8801(\d{9})$/, "+8801$1"))
  .pipe(z.string().regex(/^\+[1-9]\d{6,14}$/));
const requestKey = z.uuidv4();
const checkout = z.strictObject({
  accountId: z.uuid().optional(), key: requestKey, method: z.enum(["cod","sslcommerz"]), city: text(50).optional(), postcode: z.string().regex(/^\d{4}$/).optional(), items: schema, revision: z.string().regex(/^[a-f0-9]{64}$/),
  name: text(120), phone, address: text(500),
  coupon: couponInput.optional(),
  receiptEmail: z.email().max(50).optional(),
  email: z.union([z.literal(""), z.email().max(254)]).optional(),
  district: z.enum(["inside", "outside"]).optional(),
});
const lookup = z.strictObject({ key: requestKey, recover: z.literal(true) });
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const keyed = (value: string) => createHmac("sha256", process.env.BETTER_AUTH_SECRET!).update("cod:v1:" + value).digest("hex");

const receipt = { id: true, paymentMode: true, ownerAccountId: true, orderNumber: true, totalMinor: true } as const;
async function success(order: { id: string; paymentMode: string; ownerAccountId: string | null; orderNumber: string; totalMinor: bigint }, check = false) {
  if (order.ownerAccountId && (await customerSession(await sessionKey()))?.id !== order.ownerAccountId) return reply(403);
  const result = order.paymentMode === "online_prepaid" ? await paymentReceipt(order, check)
    : reply(200, { reference: order.orderNumber, payable: String(order.totalMinor) });
  if (!order.ownerAccountId && result.ok) authorizeGuest(result, order.orderNumber);
  return result;
}

export async function POST(request: Request) {
  try {
    if (!process.env.BETTER_AUTH_SECRET || process.env.BETTER_AUTH_SECRET.length < 32) return reply(503);
    const headers = request.headers;
    if (headers.get("origin") !== new URL(process.env.BETTER_AUTH_URL!).origin ||
      headers.get("sec-fetch-site") === "cross-site") return reply(403);
    if (headers.get("content-type")?.split(";")[0] !== "application/json" || !request.body) return reply(415);
    const denied = await limit("ip:" + (clientAddress(headers) ?? "unverified"), 60, 30);
    if (denied) return denied;
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 8192) { await reader.cancel(); return reply(413); }
      chunks.push(value);
    }
    let data;
    try {
      data = z.union([checkout, lookup]).parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
    } catch { return reply(400); }
    const checkoutKey = digest(data.key);
    const previous = await prisma.order.findUnique({ where: { checkoutKey }, select: { ...receipt, checkoutFingerprint: true } });
    if ("recover" in data) return previous ? await success(previous,true) : reply(404);
    const fingerprint = keyed(JSON.stringify(data));
    if (previous) return previous.checkoutFingerprint === fingerprint ? await success(previous) : reply(409);
    const online = data.method === "sslcommerz";
    const config = gateway();
    if (data.receiptEmail && (!online || (data.email && data.email.length <= 50))) return reply(400);
    const paymentEmail = data.receiptEmail ?? data.email;
    if (online && (!config || !paymentEmail || paymentEmail.length > 50 || !data.city || !data.postcode ||
      data.name.length > 50 || data.address.length > 100)) return reply(400);
    const blocked = await limit("phone:" + data.phone, 600, 6);
    if (blocked) return blocked;
    const items = new Map(data.items.map(i => [i.id, i.quantity]));
    if (items.size !== data.items.length) return reply(400);
    const input = data;
    const session = await sessionKey();
    const create = () => prisma.$transaction(async tx => {
      await tx.$executeRaw`SET LOCAL lock_timeout='3s'`;
      await tx.$executeRaw`SET LOCAL statement_timeout='5s'`;
      const { rows, deal, result: { summary } } = await quote(items, tx, input.coupon);
      if (!summary || !(online ? summary.online : summary.cod) || summary.revision !== input.revision) return null;
      const { shipping, payable } = delivery(summary, input.district);
      if (shipping === null || payable === null || BigInt(payable) > BigInt("9223372036854775807")) return null;
      if (online && (BigInt(payable) < BigInt(1000) || BigInt(payable) > BigInt(50000000))) return null;
      const policy = rows[0];
      const owner = await customerSession(session, tx);
      if (owner?.id !== input.accountId) return null;
      const customer = owner ? { id: owner.customerId } : await tx.customer.create({ data: { displayName: input.name, phone: input.phone, email: input.email || null } });
      const created = await tx.order.create({ data: {
        checkoutKey, checkoutFingerprint: fingerprint, orderNumber: "AS-" + randomBytes(16).toString("hex").toUpperCase(),
        customerId: customer.id, ownerAccountId: owner?.id, contactName: input.name, contactPhone: input.phone,
        contactEmail: input.email || null, shippingAddress: input.address,
        subtotalMinor: BigInt(summary.subtotal), discountMinor: BigInt(summary.discount), shippingMinor: BigInt(shipping),
        taxMinor: 0, totalMinor: BigInt(payable), paymentMode: online ? "online_prepaid" : "cod", paymentStatus: online ? "pending" : "unpaid",
        acceptedAt: online ? null : new Date(), fulfillmentStatus: "unfulfilled",
        shippingRuleSnapshot: { version: summary.version, boundary: "Dhaka district", labels: summary.labels, declared: input.district ?? null,
          inside: String(policy.inside), outside: String(policy.outside), threshold: summary.threshold,
          enabled: summary.enabled, inclusive: summary.inclusive, free: summary.free },
        policySnapshot: { ...(deal && { promotion:deal.snapshot }), brand: policy.brand, contact: policy.contact, footer: policy.footer, version: summary.version, exchangeDays: summary.days, exchangeAnchor: policy.anchor, cod: !online, ...(online && { reservationMinutes: policy.minutes }) },
      } });
      if (deal) await tx.offerUse.create({ data: {
        orderId:created.id, offerId:deal.snapshot.id, state:online ? "held" : "consumed",
      } });
      if (online) await tx.onlinePayment.create({ data: {
        reference: randomBytes(15).toString("hex"), orderId: created.id, merchant: config!.merchant,
        expiresAt: new Date(Date.now() + policy.minutes * 60000), nextCheck: new Date(Date.now() + 60000),
      } });
      for (const row of rows) {
        const quantity = items.get(row.id)!;
        const discount = deal?.shares.get(row.id) ?? BigInt(0);
        await tx.orderItem.create({ data: { orderId: created.id, variantId: row.id, productName: row.name,
          sku: row.sku, sizeLabel: row.size, colorLabel: row.color, quantity, unitPriceMinor: row.price,
          discountMinor: discount, totalMinor: row.price * BigInt(quantity) - discount } });
        // Preserve the exact monotonic revision used by admin stock corrections.
        const changed = await tx.$executeRaw`UPDATE inventory_balances
          SET on_hand=on_hand-${online ? 0 : quantity}::int, reserved=reserved+${online ? quantity : 0}::int,
            updated_at=GREATEST(clock_timestamp(),updated_at+interval '1 microsecond')
          WHERE variant_id=${row.id}::uuid AND on_hand=${row.onHand} AND reserved=${row.reserved}
            AND on_hand-reserved>=${quantity}`;
        if (changed !== 1) throw new Error("Stock changed");
        await tx.stockMovement.create({ data: { orderId: created.id, variantId: row.id,
          movementType: online ? "reserve" : "cod_sale", deltaOnHand: online ? 0 : -quantity, deltaReserved: online ? quantity : 0, onHandBefore: row.onHand,
          onHandAfter: row.onHand - (online ? 0 : quantity), reservedBefore: row.reserved, reservedAfter: row.reserved + (online ? quantity : 0),
          reason: (online ? "Online hold " : "COD order ") + created.orderNumber, idempotencyKey: randomUUID(), requestFingerprint: fingerprint } });
      }
      return created;
    }, { isolationLevel: "Serializable", timeout: 12000 });
    // A conflicting inventory writer can abort a serializable transaction.
    // Retry only a known rollback. An unknown commit outcome requires lookup.
    let order;
    try {
      order = await create();
    } catch (error) {
      const recorded = await prisma.order.findUnique({ where: { checkoutKey }, select: { ...receipt, checkoutFingerprint: true } });
      if (recorded) return recorded.checkoutFingerprint === fingerprint ? await success(recorded) : reply(409);
      // Raw locking reads may report SQLSTATE via Prisma's raw query error.
      const failure = error as { code?: string; meta?: { code?: string } };
      if (failure?.code !== "P2034" && !(failure?.code === "P2010" &&
        ["40001", "40P01"].includes(failure.meta?.code ?? ""))) {
        const fresh = await quote(items, undefined, input.coupon);
        if (!fresh.result.summary || fresh.result.summary.revision !== input.revision) return reply(409);
        throw error;
      }
      order = await create();
    }
    if (order && online) await startPayment(order.id, { ...input, email: paymentEmail });
    if (order) return await success(order);
    const replay = await prisma.order.findUnique({ where: { checkoutKey }, select: { ...receipt, checkoutFingerprint: true } });
    return replay?.checkoutFingerprint === fingerprint ? await success(replay) : reply(409);
  } catch {
    // A disconnect may have happened after COMMIT. Retry only with the same key.
    return reply(503, {}, 2);
  }
}
