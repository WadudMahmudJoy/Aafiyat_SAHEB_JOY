import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { reconcileBatch } from "../src/lib/reconciliation";
import { reconcileContentAsset } from "../src/lib/admin-cms";

reconcileBatch("content", reconcileContentAsset)
  .then(() => console.log("Content reconciliation pass completed."))
  .catch(() => {
    console.error("Content reconciliation failed. Retry on the next scheduled run.");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
