// pnpm worker:invitations runs one bounded batch. No public worker endpoint.
import "dotenv/config";

let stopping = false;
function stopAfterCurrentJob() {
  stopping = true;
}
process.on("SIGINT", stopAfterCurrentJob);
process.on("SIGTERM", stopAfterCurrentJob);

async function main() {
  // Load environment-dependent modules inside the sanitized failure boundary.
  const { prisma } = await import("../src/lib/prisma");
  try {
    const { deliverNextInvitation } = await import("../src/lib/invitation-delivery");
    for (let i = 0; i < 20 && !stopping; i++) {
      const { status } = await deliverNextInvitation();
      console.log(`Invitation delivery: ${status}`);
      if (status === "idle") break;
      if (["delivered", "expired", "cancelled"].includes(status)) continue;
      process.exitCode = 1;
      if (status !== "failed") break;
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(() => {
  console.error("Invitation delivery: unavailable");
  process.exitCode = 1;
});
