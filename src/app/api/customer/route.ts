import { randomBytes } from "node:crypto";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { cookies } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { clientAddress } from "@/lib/auth-rate-limit";
import { cookieName, customerSession, digest, issuer, sessionKey } from "@/lib/customer-session";
import { customerMailer } from "@/lib/customer-mail";
import { limit, reply } from "@/lib/storefront-limit";

const text = (max: number) => z.string().trim().min(1).max(max).regex(/^[^<>\x00-\x1f\x7f]+$/);
const profile = { name: text(120), phone: z.string().max(32).transform(value => value
  .replace(/[০-৯]/g, c => String(c.charCodeAt(0) - 0x09e6)).replace(/[\s()-]/g, "")
  .replace(/^01(\d{9})$/, "+8801$1").replace(/^8801(\d{9})$/, "+8801$1")).pipe(z.string().regex(/^\+[1-9]\d{6,14}$/)) };
const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
const password = z.string().min(15).max(128).refine(v => !!v.trim());
const change = { next: password, confirm: password };
const token = z.string().regex(/^[a-f0-9]{64}$/);
const input = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("register"), ...profile, email, ...change }),
  z.strictObject({ action: z.literal("sign-in"), email, password }),
  z.strictObject({ action: z.literal("verify"), token, password }),
  z.strictObject({ action: z.literal("forgot-password"), email }),
  z.strictObject({ action: z.literal("reset-password"), token, ...change }),
  z.strictObject({ action: z.literal("sign-out") }),
  z.strictObject({ action: z.literal("profile"), ...profile }),
  z.strictObject({ action: z.literal("save"), id: z.uuid().optional(), address: text(500) }),
  z.strictObject({ action: z.enum(["default", "remove"]), id: z.uuid() }),
]);
const random = () => randomBytes(32).toString("hex");
const options = { path: "/", secure: true, httpOnly: true, sameSite: "lax" as const };
const failure = () => reply(400);
const dummy = hashPassword(random());

export async function POST(request: Request) {
  try {
    const headers = request.headers;
    if (headers.get("origin") !== new URL(process.env.BETTER_AUTH_URL!).origin ||
        headers.get("sec-fetch-site") === "cross-site") return reply(403);
    if (headers.get("content-type") !== "application/json" || !request.body) return reply(415);
    const ip = clientAddress(headers) ?? "unverified";
    const denied = await limit("customer-ip:" + ip, 60, 45);
    if (denied) return denied;
    const reader = request.body.getReader();
    let body = Buffer.alloc(0);
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (body.length + value.length > 4096) { await reader.cancel(); return reply(413); }
      body = Buffer.concat([body, value]);
    }
    let parsed: unknown;
    try { parsed = JSON.parse(body.toString()); } catch { return failure(); }
    const result = input.safeParse(parsed);
    if (!result.success) return failure();
    const data = result.data;
    if ("next" in data && data.next !== data.confirm) return failure();
    const key = await sessionKey();
    const jar = await cookies();
    if (data.action === "sign-out") {
      if (key) await prisma.customerSession.deleteMany({ where: { digest: key } });
      jar.set(cookieName, "", { ...options, maxAge: 0 });
      return reply(200);
    }
    if ("email" in data || "token" in data) {
      const subject = "email" in data ? data.email : data.token;
      const blocked = await limit("customer:" + data.action + ":" + subject, 600, 6);
      if (blocked) return blocked;
      const now = new Date();
      await prisma.$executeRaw`DELETE FROM customer_challenges WHERE digest IN
        (SELECT digest FROM customer_challenges WHERE expires_at < now() LIMIT 50 FOR UPDATE SKIP LOCKED)`;
      await prisma.$executeRaw`DELETE FROM customer_sessions WHERE digest IN
        (SELECT digest FROM customer_sessions WHERE expires_at < now() LIMIT 50 FOR UPDATE SKIP LOCKED)`;
      if ("email" in data) {
        const account = await prisma.customerAccount.findUnique({ where: {
          identityIssuer_identitySubject: { identityIssuer: issuer, identitySubject: data.email },
        }, select: { id: true, passwordHash: true, disabledAt: true, verifiedAt: true, customer: { select: { archivedAt: true } } } });
        const active = account?.verifiedAt && !account.disabledAt && !account.customer.archivedAt;
        if (data.action === "sign-in") {
          const valid = await verifyPassword({ hash: account?.passwordHash ?? await dummy, password: data.password });
          if (!valid || !active || !account.passwordHash) return failure();
          const raw = random();
          await prisma.$transaction(async tx => {
            const [current] = await tx.$queryRaw<{id:string}[]>`SELECT id FROM customer_accounts
              WHERE id=${account.id}::uuid AND password_hash=${account.passwordHash} AND disabled_at IS NULL FOR UPDATE`;
            if (!current) throw new Error();
            if (key) await tx.customerSession.deleteMany({ where: { digest: key } });
            await tx.customerSession.create({ data: { digest: digest(raw), accountId: current.id,
              expiresAt: new Date(Date.now() + 86400000) } });
          });
          jar.set(cookieName, raw, { ...options, maxAge: 86400 });
          return reply(200);
        }
        const send = customerMailer();
        const register = data.action === "register";
        const purpose = register ? "verify" : "reset";
        const raw = random();
        const hash = register ? await hashPassword(data.next) : null;
        // Same synchronous work and public response whether or not this identity exists.
        await prisma.customerChallenge.create({ data: {
          digest: digest(raw), email: data.email, purpose,
          expiresAt: new Date(now.getTime() + 1800000),
          ...(register ? { name: data.name, phone: data.phone, passwordHash: hash } : {}),
        } });
        if (register ? !account : active) {
          const recipient = data.email;
          after(async () => {
            try { await send(recipient, purpose, raw); }
            catch { console.error("Customer email delivery failed"); }
          });
        }
        return reply(202);
      }

      const verify = data.action === "verify";
      const challenge = await prisma.customerChallenge.findFirst({ where: {
        digest: digest(data.token), purpose: verify ? "verify" : "reset", expiresAt: { gt: now },
      } });
      if (!challenge) return failure();
      if (verify && (!challenge.passwordHash ||
        !await verifyPassword({ hash: challenge.passwordHash, password: data.password }))) return failure();
      const hash = verify ? challenge.passwordHash : await hashPassword(data.next);
      const applied = await prisma.$transaction(async tx => {
        const consumed = await tx.customerChallenge.deleteMany({ where: {
          digest: challenge.digest, expiresAt: { gt: new Date() },
        } });
        if (!consumed.count) return false;
        const identity = { identityIssuer: issuer, identitySubject: challenge.email };
        if (verify) {
          const customer = await tx.customer.create({ data: { displayName: challenge.name!, phone: challenge.phone!, email: challenge.email } });
          await tx.customerAccount.create({ data: { ...identity, passwordHash: hash, verifiedAt: now, customerId: customer.id } });
        } else {
          const account = await tx.customerAccount.update({ where: {
            identityIssuer_identitySubject: identity, disabledAt: null, verifiedAt: { not: null },
          }, data: { passwordHash: hash } });
          await tx.customerSession.deleteMany({ where: { accountId: account.id } });
        }
        await tx.customerChallenge.deleteMany({ where: { email: challenge.email } });
        return true;
      });
      return applied ? reply(200) : failure();
    }

    const command = data;
    const saved = await prisma.$transaction(async tx => {
      const account = await customerSession(key, tx);
      if (!account) return false;
      const accountId = account.id;
      await tx.$queryRaw`SELECT id FROM customer_accounts WHERE id=${accountId}::uuid FOR UPDATE`;
      if (command.action === "profile") {
        await tx.customer.update({ where: { id: account.customerId }, data: { displayName: command.name, phone: command.phone } });
        return true;
      }
      const count = await tx.customerAddress.count({ where: { accountId } });
      if (command.action === "save" && !command.id) {
        if (count >= 20) return false;
        await tx.customerAddress.create({ data: { accountId, address: command.address, primary: !count } });
        return true;
      }
      if (!command.id) return false;
      const where = { id: command.id, accountId };
      const item = await tx.customerAddress.findFirst({ where });
      if (!item) return false;
      if (command.action === "remove") {
        await tx.customerAddress.delete({ where });
        if (item.primary) {
          const first = await tx.customerAddress.findFirst({ where: { accountId }, orderBy: { id: "asc" } });
          if (first) await tx.customerAddress.update({ where: { id: first.id, accountId }, data: { primary: true } });
        }
      } else if (command.action === "default") {
        await tx.customerAddress.updateMany({ where: { accountId, primary: true }, data: { primary: false } });
        await tx.customerAddress.update({ where, data: { primary: true } });
      } else if (command.action === "save") {
        await tx.customerAddress.update({ where, data: { address: command.address } });
      }
      return true;
    }, { isolationLevel: "Serializable" });
    return saved ? reply(200) : failure();
  } catch { return reply(503); }
}
