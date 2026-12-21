BEGIN;
SET LOCAL lock_timeout = '2s';
ALTER TABLE audit_logs DROP CONSTRAINT audit_logs_action_check;
ALTER TABLE audit_logs ADD CONSTRAINT audit_logs_action_check CHECK(action IN (
 'settings.update','offer.create','offer.update','content.save','content.upload','content.remove-image',
 'admin.role','admin.activate','admin.deactivate','admin.revoke','invitation.create','invitation.revoke','invitation.expire','invitation.delivery',
 'onboarding.start','onboarding.mail','onboarding.verify','onboarding.provision','onboarding.close','onboarding.enroll','onboarding.activate',
 'category.create','category.update','product.create','product.update','variant.create','variant.update',
 'product.lifecycle','gallery.upload','gallery.metadata','gallery.cover','gallery.reorder','gallery.remove','review.moderate'
));
-- AlterTable
ALTER TABLE "business_settings" ADD COLUMN     "promotions_enabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "storefront" JSONB NOT NULL DEFAULT '{}';

-- AlterTable
ALTER TABLE "offers" ADD COLUMN     "account_limit" INTEGER,
ADD COLUMN     "category_id" UUID,
ADD COLUMN     "minimum" BIGINT NOT NULL DEFAULT 0,
ADD COLUMN     "product_id" UUID,
ADD COLUMN     "redeemable" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "usage_limit" INTEGER,
ADD COLUMN     "used" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "offer_uses" (
    "order_id" UUID NOT NULL,
    "offer_id" UUID NOT NULL,
    "state" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT clock_timestamp(),
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT clock_timestamp(),

    CONSTRAINT "offer_uses_pkey" PRIMARY KEY ("order_id")
);

-- CreateTable
CREATE TABLE "product_reviews" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "item_id" UUID NOT NULL,
    "rating" INTEGER NOT NULL,
    "body" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'pending',
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT clock_timestamp(),

    CONSTRAINT "product_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "offer_uses_offer_id_state_idx" ON "offer_uses"("offer_id", "state");

-- CreateIndex
CREATE UNIQUE INDEX "product_reviews_item_id_key" ON "product_reviews"("item_id");

-- CreateIndex
CREATE INDEX "product_reviews_state_created_at_id_idx" ON "product_reviews"("state", "created_at" DESC, "id");

-- CreateIndex
CREATE INDEX "offers_active_redeemable_ends_at_idx" ON "offers"("active", "redeemable", "ends_at");

-- CreateIndex
CREATE INDEX "offers_product_id_idx" ON "offers"("product_id");

-- CreateIndex
CREATE INDEX "offers_category_id_idx" ON "offers"("category_id");

-- AddForeignKey
ALTER TABLE "offers" ADD CONSTRAINT "offers_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "offers" ADD CONSTRAINT "offers_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "offer_uses" ADD CONSTRAINT "offer_uses_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "offer_uses" ADD CONSTRAINT "offer_uses_offer_id_fkey" FOREIGN KEY ("offer_id") REFERENCES "offers"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "product_reviews" ADD CONSTRAINT "product_reviews_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "order_items"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE business_settings DROP CONSTRAINT business_settings_reviews_enabled_check;
ALTER TABLE offers ADD CHECK (num_nonnulls(product_id,category_id)<=1 AND minimum>=0 AND used>=0
  AND (usage_limit IS NULL OR (usage_limit>0 AND used<=usage_limit))
  AND (account_limit IS NULL OR account_limit>0));
ALTER TABLE product_reviews ADD CHECK(rating BETWEEN 1 AND 5 AND length(btrim(body)) BETWEEN 1 AND 1000
  AND state IN ('pending','approved','hidden','rejected') AND version>0);
ALTER TABLE offer_uses ADD CHECK(state IN ('held','consumed','released'));

-- The checkout transaction is the sole point of admission. A conditional
-- counter write serializes even purchases that lock different inventory.
CREATE FUNCTION guard_offer_use() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE o orders%ROWTYPE; cap integer;
BEGIN
 IF TG_OP='UPDATE' THEN
   IF pg_trigger_depth()<2 OR OLD.state='released'
      OR NOT (NEW.state='released' OR (OLD.state='held' AND NEW.state='consumed'))
      OR (to_jsonb(NEW)-'state'-'updated_at')<>(to_jsonb(OLD)-'state'-'updated_at')
     THEN RAISE EXCEPTION 'Protected offer use'; END IF;
   IF NEW.state='released' THEN
     UPDATE offers SET used=used-1 WHERE id=OLD.offer_id;
   END IF;
   RETURN NEW;
 END IF;
 SELECT * INTO STRICT o FROM orders WHERE id=NEW.order_id AND creation_xid=txid_current();
 IF o.discount_minor<=0 OR (o.policy_snapshot->'promotion'->>'id') IS DISTINCT FROM NEW.offer_id::text
   OR NEW.state<>(CASE WHEN o.payment_mode='cod' THEN 'consumed' ELSE 'held' END)
   OR NOT EXISTS (SELECT FROM business_settings WHERE promotions_enabled)
   THEN RAISE EXCEPTION 'Invalid offer evidence'; END IF;
 UPDATE offers SET used=used+1
   WHERE id=NEW.offer_id AND version::text=o.policy_snapshot->'promotion'->>'version'
   AND active AND redeemable AND starts_at<=clock_timestamp() AND ends_at>clock_timestamp()
   AND (usage_limit IS NULL OR used<usage_limit) RETURNING account_limit INTO cap;
 IF NOT FOUND THEN RAISE EXCEPTION 'Offer unavailable'; END IF;
 IF cap IS NOT NULL AND (o.owner_account_id IS NULL OR
   (SELECT count(*) FROM offer_uses u JOIN orders r ON r.id=u.order_id
    WHERE u.offer_id=NEW.offer_id AND r.owner_account_id=o.owner_account_id AND u.state<>'released')>=cap)
   THEN RAISE EXCEPTION 'Account limit'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER offer_use_guard BEFORE INSERT OR UPDATE ON offer_uses FOR EACH ROW EXECUTE FUNCTION guard_offer_use();
CREATE TRIGGER offer_use_retain BEFORE DELETE OR TRUNCATE ON offer_uses FOR EACH STATEMENT EXECUTE FUNCTION protect_business_audit();

CREATE FUNCTION settle_offer() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.cancelled_at IS NOT NULL OR NEW.payment_status IN ('cancelled','failed','expired','reconciliation') THEN
   UPDATE offer_uses SET state='released',updated_at=clock_timestamp() WHERE order_id=NEW.id AND state<>'released';
 ELSIF NEW.payment_status='paid' THEN
   UPDATE offer_uses SET state='consumed',updated_at=clock_timestamp() WHERE order_id=NEW.id AND state='held';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER settle_offer AFTER UPDATE ON orders FOR EACH ROW
 WHEN (NEW.payment_status IS DISTINCT FROM OLD.payment_status OR NEW.cancelled_at IS DISTINCT FROM OLD.cancelled_at)
 EXECUTE FUNCTION settle_offer();

CREATE FUNCTION protect_review() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='INSERT' THEN
   IF NEW.state<>'pending' OR NEW.version<>1 OR NOT EXISTS (
     SELECT FROM order_items i JOIN orders o ON o.id=i.order_id WHERE i.id=NEW.item_id
      AND o.delivered_at IS NOT NULL AND o.payment_status='paid' AND o.cancelled_at IS NULL
      AND NOT EXISTS (SELECT FROM fulfillment_events e WHERE e.order_id=o.id AND e.variant_id=i.variant_id
                      AND e.details->>'outcome'='returned')
   ) THEN RAISE EXCEPTION 'Ineligible review'; END IF;
 ELSIF NEW.version<>OLD.version+1 OR NEW.state=OLD.state OR NEW.state='pending'
    OR to_jsonb(NEW)-'state'-'version'<>to_jsonb(OLD)-'state'-'version' THEN
   RAISE EXCEPTION 'Review content is immutable';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER review_guard BEFORE INSERT OR UPDATE ON product_reviews FOR EACH ROW EXECUTE FUNCTION protect_review();
CREATE TRIGGER review_retain BEFORE DELETE OR TRUNCATE ON product_reviews FOR EACH STATEMENT EXECUTE FUNCTION protect_business_audit();
COMMIT;
