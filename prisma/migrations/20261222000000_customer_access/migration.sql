BEGIN;
SET LOCAL lock_timeout='5s';
-- AlterTable
ALTER TABLE "customer_accounts" ADD COLUMN     "password_hash" TEXT;

-- CreateTable
CREATE TABLE "customer_sessions" (
    "digest" TEXT NOT NULL,
    "account_id" UUID NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "customer_sessions_pkey" PRIMARY KEY ("digest")
);

-- CreateTable
CREATE TABLE "customer_challenges" (
    "digest" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "phone" TEXT,
    "password_hash" TEXT,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "customer_challenges_pkey" PRIMARY KEY ("digest")
);

-- CreateTable
CREATE TABLE "customer_addresses" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "account_id" UUID NOT NULL,
    "address" TEXT NOT NULL,
    "is_default" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "customer_addresses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "customer_sessions_account_id_idx" ON "customer_sessions"("account_id");

-- CreateIndex
CREATE INDEX "customer_sessions_expires_at_idx" ON "customer_sessions"("expires_at");

-- CreateIndex
CREATE INDEX "customer_challenges_expires_at_idx" ON "customer_challenges"("expires_at");

-- CreateIndex
CREATE INDEX "customer_challenges_email_idx" ON "customer_challenges"("email");

-- CreateIndex
CREATE INDEX "customer_addresses_account_id_idx" ON "customer_addresses"("account_id");

-- AddForeignKey
ALTER TABLE "customer_sessions" ADD CONSTRAINT "customer_sessions_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "customer_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_addresses" ADD CONSTRAINT "customer_addresses_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "customer_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE UNIQUE INDEX customer_one_primary ON customer_addresses(account_id) WHERE is_default;
COMMIT;
