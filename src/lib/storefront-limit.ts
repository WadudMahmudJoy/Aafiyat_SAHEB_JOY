import "server-only";
import { createHmac } from "node:crypto";
import { prisma } from "./prisma";

const keyed = (value: string) => createHmac("sha256", process.env.BETTER_AUTH_SECRET!).update("cod:v1:" + value).digest("hex");

export function reply(status: number, body: object = {}, retry?: number) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store",
    ...(retry && { "Retry-After": String(retry) }) } });
}

// Shared, atomic fixed windows. Never store raw IPs or phone numbers in counters.
export async function limit(subject: string, seconds: number, max: number) {
  const [row] = await prisma.$queryRaw<{attempts: number}[]>`
    INSERT INTO checkout_limits AS l(bucket,attempts,expires_at)
    VALUES (${keyed(subject)},1,now()+${seconds} * interval '1 second')
    ON CONFLICT (bucket) DO UPDATE SET
      attempts=CASE WHEN l.expires_at<=now() THEN 1 ELSE LEAST(l.attempts+1,${max}+1) END,
      expires_at=CASE WHEN l.expires_at<=now() THEN excluded.expires_at ELSE l.expires_at END
    RETURNING attempts`;
  if (row.attempts > max) return reply(429, {}, seconds);
  if (row.attempts === 1) await prisma.$executeRaw`DELETE FROM checkout_limits WHERE bucket IN
    (SELECT bucket FROM checkout_limits WHERE expires_at < now() LIMIT 50 FOR UPDATE SKIP LOCKED)`;
}
