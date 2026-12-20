import "server-only";
import { randomUUID } from "node:crypto";
import { prisma } from "./prisma";
import { gateway, initiate, resume, validate, type Verdict } from "./sslcommerz";
import { reply } from "./storefront-limit";

const terminal = ["paid","reconciliation"];

export async function reconcile(reference: string, validationId?: string) {
  const config = gateway();
  const payment = await prisma.onlinePayment.findUnique({ where: { reference },
    include: { order: { select: { totalMinor: true } } } });
  if (!payment || terminal.includes(payment.state)) return payment?.state;
  let result: Verdict = { state: "pending", reason: "Provider unavailable" };
  if (config && config.merchant === payment.merchant) {
    try { result = await validate(config, reference, payment.order.totalMinor, validationId); }
    catch { /* Unknown results never authorize fulfillment. */ }
  }

  // Never wait on the network while holding payment or inventory locks.
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SET LOCAL lock_timeout='3s'`;
    const [current] = await tx.$queryRaw<{ state: string; elapsed: boolean }[]>`
      SELECT state,expires_at<=clock_timestamp() AS elapsed FROM online_payments
      WHERE reference=${reference} FOR UPDATE`;
    if (terminal.includes(current.state)) return current.state;
    const held = current.state === "pending";
    if (result.state === "paid" && (current.elapsed || !held)) {
      result = { ...result, state: "reconciliation", reason: "Payment after hold ended" };
    } else if (!held && result.state !== "reconciliation") {
      await tx.onlinePayment.update({ where: { reference }, data: { nextCheck: new Date(Date.now()+3600000) } });
      return current.state;
    } else if (current.elapsed && result.state === "pending") {
      result = { state: "expired", reason: "Local hold expired" };
    }
    const state = result.state;
    const orderId = payment.orderId;
    if (held && state !== "pending") {
      const capture = state === "paid";
      const lines = await tx.orderItem.findMany({ where: { orderId }, orderBy: { variantId: "asc" } });
      for (const { variantId, quantity } of lines) {
        const sold = capture ? quantity : 0;
        const [balance] = await tx.$queryRaw<{on_hand:number;reserved:number}[]>`
          UPDATE inventory_balances SET on_hand=on_hand-${sold}::int, reserved=reserved-${quantity}::int,
            updated_at=GREATEST(clock_timestamp(),updated_at+interval '1 microsecond')
          WHERE variant_id=${variantId}::uuid AND reserved>=${quantity}
          RETURNING on_hand,reserved`;
        if (!balance) throw new Error("Reservation invariant");
        await tx.stockMovement.create({ data: {
          orderId, variantId, movementType: capture ? "capture" : "release",
          deltaOnHand: -sold, deltaReserved: -quantity, reservedBefore: balance.reserved + quantity,
          reservedAfter: balance.reserved, onHandBefore: balance.on_hand + sold, onHandAfter: balance.on_hand,
          idempotencyKey: randomUUID(), reason: "Online payment " + state, requestFingerprint: payment.merchant,
        } });
      }
    }
    await tx.onlinePayment.update({ where: { reference }, data: {
      state, reason: result.reason, nextCheck: new Date(Date.now() + (state === "pending" ? 60000 : 3600000)),
      ...(state !== "pending" && { hosted: null }),
      ...(result.verified !== undefined && { verifiedAt: new Date(), verifiedMinor: result.verified, validationDigest: result.evidence }),
    } });
    return state;
  }, { timeout: 12000 });
}

export async function startPayment(orderId: string, input: {
  name: string; phone: string; address: string; city?: string; postcode?: string; email?: string;
}) {
  const config = gateway();
  const payment = await prisma.onlinePayment.findUniqueOrThrow({ where: { orderId },
    include: { order: { select: { totalMinor: true, items: { select: { productName: true, quantity: true } } } } } });
  if (!config || payment.merchant !== config.merchant || !input.city || !input.postcode || !input.email) return;
  try {
    const hosted = await initiate(config, payment.reference, payment.order.totalMinor,
      { ...input, city: input.city, postcode: input.postcode, email: input.email }, payment.order.items);
    await prisma.onlinePayment.updateMany({ where: { orderId, state: "pending" }, data: { hosted, reason: "Session issued" } });
  } catch {
    await prisma.onlinePayment.updateMany({ where: { orderId, state: "pending" }, data: { reason: "Session uncertain" } });
  }
}

export async function paymentReceipt(order: { id: string; orderNumber: string; totalMinor: bigint }, check: boolean) {
  const where = { orderId: order.id };
  let payment = await prisma.onlinePayment.findUniqueOrThrow({ where });
  if (check && payment.state === "pending") {
    await reconcile(payment.reference);
    payment = await prisma.onlinePayment.findUniqueOrThrow({ where });
  }
  const config = gateway();
  const enabled = await prisma.businessSettings.findUnique({ where: { id: true }, select: { onlineEnabled: true } });
  const url = enabled?.onlineEnabled && config && config.merchant === payment.merchant && payment.hosted &&
    payment.state === "pending" && payment.expiresAt > new Date() ? await resume(config, payment.hosted) : null;
  return reply(200, { reference: order.orderNumber, payable: String(order.totalMinor), state: payment.state, url });
}
