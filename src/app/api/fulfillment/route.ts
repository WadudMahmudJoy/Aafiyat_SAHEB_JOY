import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { requireAdminPermission } from "@/lib/admin-authorization";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { available, labels, steps, trackingPrefix, type Action } from "@/lib/fulfillment-rules";
import { reply } from "@/lib/storefront-limit";
import { minorUnits } from "@/lib/business-rules";

const text = z.string().trim().min(1).max(500).regex(/^[^<>\x00-\x08\x0b-\x1f]+$/);
const schema = z.strictObject({
  id: z.uuidv4(), orderId: z.uuid(), revision: z.int().nonnegative(),
  action: z.enum(Object.keys(labels) as Action[]), reason: text, variantId: z.uuid().optional(),
  courier: text.max(80).optional(), consignment: z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/).optional(),
  amount: z.string().regex(/^\d{1,12}(?:\.\d{1,2})?$/).optional(),
});
class Conflict extends Error {}
export async function POST(request: Request) {
  const headers = request.headers;
  const base = auth.options.baseURL;
  if (typeof base !== "string" || headers.get("origin") !== new URL(base).origin ||
      headers.get("sec-fetch-site") === "cross-site") return reply(403);
  if (headers.get("content-type") !== "application/json" || !request.body) return reply(415);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  let input;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 8192) { await reader.cancel(); return reply(413); }
      chunks.push(value);
    }
    input = schema.parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
  } catch { return reply(400); }
  const { id, orderId, revision, action, reason, variantId, courier, consignment, amount } = input;
  if ((action === "ship") !== !!courier || !!courier !== !!consignment || (action === "collect") !== !!amount) return reply(400);
  const fingerprint = createHash("sha256").update(JSON.stringify(input)).digest("hex");
  try {
    return await prisma.$transaction(async tx => {
      await tx.$executeRaw`SET LOCAL lock_timeout='3s'`;
      const actor = await requireAdminPermission("orders:manage", headers, tx).catch(() => null);
      if (!actor) return reply(403);
      const actorId = actor.adminUserId;
      await tx.$queryRaw`SELECT id FROM orders WHERE id=${orderId}::uuid FOR UPDATE`;
      const order = await tx.order.findUnique({ where: { id: orderId }, include: {
        items: { orderBy: { variantId: "asc" } },
        operations: { orderBy: { revision: "desc" } },
      } });
      if (!order) return reply(404);
      const { operations, items, paymentStatus, fulfillmentStatus: before } = order;
      const replay = operations.find(e => e.id === id);
      if (replay) return reply(replay.actorId === actorId && (replay.details as Record<string,string>).fingerprint === fingerprint ? 200 : 409);
      const paid = paymentStatus === "paid";
      if (revision !== operations.length || (action !== "note" && (!order.checkoutKey || !order.acceptedAt ||
          (order.paymentMode !== "cod" && !paid))) ||
          !available(before, order.paymentMode === "cod" && !paid, paid, operations, variantId).includes(action)) return reply(409);

      const details: Record<string,string> = { fingerprint, paymentBefore: paymentStatus,
        paymentAfter: action === "collect" ? "paid" : paymentStatus };
      let after = before;
      if (Object.hasOwn(steps, action)) after = steps[action as keyof typeof steps][1];
      if (courier && consignment) {
        const config = await tx.businessSettings.findUniqueOrThrow({ where: { id: true } });
        details.courier = courier;
        details.consignment = consignment;
        if (config.courierName === courier && trackingPrefix(config.trackingBase)) details.link = config.trackingBase + consignment;
      }
      if (amount) {
        if (minorUnits(amount) !== order.totalMinor) return reply(409);
        details.amountMinor = String(order.totalMinor);
      }
      async function move(line: typeof items[number], movementType: "exchange_issue" | "inspected_return" | "cancel_restore") {
        const issue = movementType === "exchange_issue";
        const delta = issue ? -line.quantity : line.quantity;
        if (issue) {
          const active = await tx.$queryRaw<{id:string}[]>`SELECT v.id FROM product_variants v JOIN products p ON v.product_id=p.id
            WHERE v.id=${line.variantId}::uuid AND v.active AND v.archived_at IS NULL
              AND p.lifecycle='active' AND p.archived_at IS NULL FOR SHARE OF p,v`;
          if (!active.length) throw new Conflict();
        }
        const [row] = await tx.$queryRaw<{on_hand:number;reserved:number}[]>`UPDATE inventory_balances
          SET on_hand=on_hand+${delta}::int, updated_at=greatest(clock_timestamp(),updated_at+interval '1 microsecond')
          WHERE variant_id=${line.variantId}::uuid AND on_hand+${delta}::int>=reserved RETURNING on_hand,reserved`;
        if (!row) throw new Conflict();
        await tx.stockMovement.create({ data: { orderId, actorAdminId: actorId, variantId: line.variantId,
          movementType, deltaOnHand: delta, onHandBefore: row.on_hand-delta, onHandAfter: row.on_hand,
          reservedBefore: row.reserved, reservedAfter: row.reserved, reason: action+" "+id,
          idempotencyKey: randomUUID(), requestFingerprint: fingerprint } });
      }
      if (action === "cancel") {
        after = "cancelled";
        if (paid) details.refund = "requested";
        for (const line of items) await move(line, "cancel_restore");
      }
      if (variantId) {
        const line = items.find(i => i.variantId === variantId);
        if (!line) return reply(409);
        details.sku = line.sku;
        details.quantity = String(line.quantity);
        if (action === "request_exchange") {
          const policy = order.policySnapshot as Record<string,unknown>;
          const days = policy.exchangeDays;
          if (typeof days !== "number" || !Number.isInteger(days) || days < 1 || days > 30) return reply(409);
          const [clock] = await tx.$queryRaw<{eligible:boolean}[]>`SELECT clock_timestamp() <= delivered_at +
             ${days}::int * interval '24 hours' AS eligible FROM orders WHERE id=${orderId}::uuid`;
          if (!clock.eligible) return reply(409);
        }
        if (action === "restock" || action === "quarantine") {
          const exchange = operations.some(e => e.variantId === variantId && e.action === "request_exchange");
          // A replacement must be on hand independently of the returned unit.
          if (exchange) await move(line, "exchange_issue");
          else details.refund = "requested";
          if (action === "restock") await move(line, "inspected_return");
          details.outcome = exchange ? "exchanged" : "returned";
          const completed = operations.filter(e => e.action === "restock" || e.action === "quarantine");
          if (completed.length + 1 === items.length) {
            after = exchange && completed.every(e => (e.details as Record<string,string>).outcome === "exchanged") ? "exchanged" : "returned";
          }
        }
      }
      await tx.fulfillmentEvent.create({ data: { id, orderId, revision: revision+1, actorId,
        action, reason, variantId, before, after, details } });
      return reply(200);
    }, { timeout: 10000 });
  } catch (e) {
    return reply(e instanceof Conflict ? 409 : 503);
  }
}
