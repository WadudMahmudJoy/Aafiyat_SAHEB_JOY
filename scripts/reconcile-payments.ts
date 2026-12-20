import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { reconcile } from "../src/lib/payments";

async function main() {
  const now = new Date();
  const rows = await prisma.onlinePayment.findMany({ where: {
    nextCheck: { lte: now }, OR: [{ state: "pending" },
      { state: { in: ["expired","cancelled","failed"] }, expiresAt: { gt: new Date(Date.now()-7*86400000) } }],
  }, orderBy: { nextCheck: "asc" }, take: 100, select: { reference: true } });
  let failed = 0;
  for (let i=0; i<rows.length; i+=4) {
    const outcomes = await Promise.allSettled(rows.slice(i,i+4).map(row => reconcile(row.reference)));
    failed += outcomes.filter(r => r.status === "rejected").length;
  }
  console.log("Payments checked", rows.length, "errors", failed);
  if (failed) process.exitCode = 1;
}
main().catch(() => { console.error("Payment reconciliation unavailable"); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
