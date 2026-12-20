import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./prisma";
import type { Prisma } from "@/generated/prisma/client";

export const issuer = "storefront-v1";
export const cookieName = "__Host-aafiyat-customer";
export const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function sessionKey() {
  const token = (await cookies()).get(cookieName)?.value;
  return token && /^[0-9a-f]{64}$/.test(token) ? digest(token) : undefined;
}

export async function customerSession(key?: string, db: Prisma.TransactionClient = prisma) {
  if (!key) return null;
  const session = await db.customerSession.findFirst({
    where: { digest: key, expiresAt: { gt: new Date() }, account: {
      identityIssuer: issuer, verifiedAt: { not: null }, disabledAt: null, customer: { archivedAt: null },
    } },
    select: { account: { select: { id: true, customerId: true, customer: {
      select: { displayName: true, phone: true, email: true },
    } } } },
  });
  return session?.account ?? null;
}

export async function requireCustomer() {
  const account = await customerSession(await sessionKey());
  if (!account) redirect("/account/sign-in");
  return account;
}

export function addresses(accountId: string) {
  return prisma.customerAddress.findMany({ where: { accountId }, take: 20,
    select: { id: true, address: true, primary: true }, orderBy: [{ primary: "desc" }, { id: "asc" }] });
}
