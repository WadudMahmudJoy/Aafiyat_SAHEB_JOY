import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { reconcileBatch } from "../src/lib/reconciliation";
import { reconcileMediaAsset } from "../src/lib/admin-catalog-controls";

reconcileBatch("product", reconcileMediaAsset)
  .then(() => console.log("Media reconciliation pass completed."))
  .catch(() => {
    console.error("Media reconciliation failed. Retry on the next scheduled run.");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
