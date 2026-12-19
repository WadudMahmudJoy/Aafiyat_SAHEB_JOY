import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "./prisma";

type Job = { id: string; parent: string };
type ProcessAsset = (parent: string, id: string, claim: string) => Promise<void>;

// SQL identifiers are fixed here. Only the claim and batch size are parameters.
export async function reconcileBatch(kind: "product" | "content", processAsset: ProcessAsset) {
  const product = kind === "product";
  const table = product ? Prisma.sql`media_assets` : Prisma.sql`content_assets`;
  const owner = product ? Prisma.sql`reconcile_claim_id` : Prisma.sql`claim_id`;
  const parent = product ? Prisma.sql`a.product_id` : Prisma.sql`a.entry_id`;
  const claim = randomUUID();
  const jobs = await prisma.$transaction(async tx => {
    async function take(deleted: boolean, limit: number) {
      const eligible = deleted ? Prisma.sql`state='deleted'` : Prisma.sql`(
        (state='delete_pending' AND delete_after<=statement_timestamp()) OR
        (state='pending' AND created_at<statement_timestamp()-interval '24 hours')
      )`;
      return tx.$queryRaw<Job[]>`WITH picked AS (
        SELECT id FROM ${table}
        WHERE reconcile_after<=statement_timestamp() AND ${eligible}
        ORDER BY reconcile_after,id LIMIT ${limit} FOR UPDATE SKIP LOCKED
      ) UPDATE ${table} a SET ${owner}=${claim}::uuid,
        reconcile_after=clock_timestamp()+interval '1 minute'
        FROM picked WHERE a.id=picked.id RETURNING a.id,${parent} AS parent`;
    }
    // Reserve space for both queues. Borrow any unused capacity.
    const work = await take(false, 75);
    const sweep = await take(true, 100 - work.length);
    const spare = 100 - work.length - sweep.length;
    if (spare && work.length === 75) work.push(...await take(false, spare));
    return [...work, ...sweep];
  });

  let failures = 0;
  let renewed = performance.now();
  for (let offset = 0; offset < jobs.length; offset += 4) {
    // Extend only unstarted work still owned by this invocation. The asset
    // service rechecks ownership and references on both sides of object I/O.
    if (performance.now() - renewed >= 20000) {
      const remaining = jobs.slice(offset).map(job => Prisma.sql`${job.id}::uuid`);
      await prisma.$executeRaw`UPDATE ${table} SET reconcile_after=clock_timestamp()+interval '1 minute'
        WHERE ${owner}=${claim}::uuid AND reconcile_after>clock_timestamp()
        AND id IN (${Prisma.join(remaining)})`;
      renewed = performance.now();
    }
    const results = await Promise.allSettled(jobs.slice(offset, offset + 4).map(async job => {
      await processAsset(job.parent, job.id, claim);
      // Retain tombstones for late writes. A crash before rescheduling causes
      // a harmless repeat after lease expiry. Never extend a replacement claim.
      const changed = await prisma.$executeRaw`UPDATE ${table}
        SET ${owner}=NULL, reconcile_after=clock_timestamp()+interval '24 hours'
        WHERE id=${job.id}::uuid AND state='deleted'
        AND ${owner}=${claim}::uuid AND reconcile_after>clock_timestamp()`;
      if (changed !== 1) throw new Error("Reconciliation claim lost.");
    }));
    failures += results.filter(result => result.status === "rejected").length;
  }
  if (failures) throw new Error("Reconciliation requires retry.");
}
