BEGIN;
SET LOCAL lock_timeout='5s';
-- DropIndex
DROP INDEX "stock_movements_order_id_variant_id_key";

-- AlterTable
ALTER TABLE "business_settings" ADD COLUMN     "payment_message" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "reservation_minutes" INTEGER NOT NULL DEFAULT 30;

-- CreateTable
CREATE TABLE "online_payments" (
    "order_id" UUID NOT NULL,
    "reference" TEXT NOT NULL,
    "merchant" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'pending',
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "next_check" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "hosted" TEXT,
    "validation_digest" TEXT,
    "verified_minor" BIGINT,
    "verified_at" TIMESTAMPTZ(6),
    "reason" TEXT,

    CONSTRAINT "online_payments_pkey" PRIMARY KEY ("order_id")
);

-- CreateTable
CREATE TABLE "payment_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "order_id" UUID NOT NULL,
    "state" TEXT NOT NULL,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "online_payments_reference_key" ON "online_payments"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "online_payments_validation_digest_key" ON "online_payments"("validation_digest");

-- CreateIndex
CREATE INDEX "online_payments_state_next_check_idx" ON "online_payments"("state", "next_check");

-- CreateIndex
CREATE INDEX "payment_events_order_id_created_at_idx" ON "payment_events"("order_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "stock_movements_order_id_variant_id_movement_type_key" ON "stock_movements"("order_id", "variant_id", "movement_type");

-- AddForeignKey
ALTER TABLE "online_payments" ADD CONSTRAINT "online_payments_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "payment_events" ADD CONSTRAINT "payment_events_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "online_payments"("order_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE business_settings ADD CHECK (reservation_minutes BETWEEN 15 AND 60),
  ADD CHECK (length(payment_message)<=180);
ALTER TABLE orders DROP CONSTRAINT checkout_identity, DROP CONSTRAINT order_states_valid,
  ADD CONSTRAINT checkout_identity CHECK (
    (payment_mode='online_prepaid' AND checkout_key IS NULL AND checkout_fingerprint IS NULL
      AND payment_status IN ('unpaid','pending','paid','partially_refunded','refunded'))
    OR (checkout_key IS NOT NULL AND checkout_fingerprint IS NOT NULL
      AND checkout_key ~ '^[0-9a-f]{64}$' AND checkout_fingerprint ~ '^[0-9a-f]{64}$'
      AND (payment_mode='cod' OR ((accepted_at IS NOT NULL)=(payment_status='paid')))));
ALTER TABLE orders ADD CONSTRAINT order_states_valid CHECK (
 (payment_mode='online_prepaid' OR (payment_mode='cod' AND payment_status='unpaid' AND accepted_at IS NOT NULL)) AND payment_status IN ('unpaid','pending','paid','partially_refunded','refunded','failed','cancelled','expired','reconciliation') AND
 fulfillment_status IN ('unfulfilled','processing','shipped','delivered','cancelled') AND
 (payment_mode='cod' OR accepted_at IS NULL OR payment_status IN ('paid','partially_refunded','refunded')) AND
 (fulfillment_status NOT IN ('processing','shipped','delivered') OR accepted_at IS NOT NULL) AND
 ((cancelled_at IS NOT NULL)=(fulfillment_status='cancelled')) AND
 ((delivered_at IS NOT NULL)=(fulfillment_status='delivered')) AND
 ((acknowledged_at IS NULL)=(acknowledged_by IS NULL)) AND
 (acknowledged_at IS NULL OR accepted_at IS NOT NULL));


ALTER TABLE stock_movements DROP CONSTRAINT stock_movements_reserved_unchanged,
 DROP CONSTRAINT stock_movements_type_delta_valid, ADD CONSTRAINT stock_movements_type_delta_valid CHECK (
 (order_id IS NULL AND actor_admin_id IS NOT NULL AND delta_reserved=0 AND
  ((movement_type='receive' AND delta_on_hand>0) OR (movement_type='correction' AND delta_on_hand<>0)))
 OR (order_id IS NOT NULL AND actor_admin_id IS NULL AND (
  (movement_type='cod_sale' AND delta_on_hand<0 AND delta_reserved=0) OR
  (movement_type='reserve' AND delta_on_hand=0 AND delta_reserved>0) OR
  (movement_type='release' AND delta_on_hand=0 AND delta_reserved<0) OR
  (movement_type='capture' AND delta_on_hand=delta_reserved AND delta_reserved<0))));
CREATE UNIQUE INDEX one_reservation_outcome ON stock_movements(order_id,variant_id)
 WHERE movement_type IN ('release','capture');

ALTER TABLE online_payments ADD CHECK (state IN ('pending','paid','failed','cancelled','expired','reconciliation')),
 ADD CHECK ((verified_at IS NULL)=(verified_minor IS NULL) AND (verified_at IS NULL)=(validation_digest IS NULL)
   AND (state<>'paid' OR verified_at IS NOT NULL));
CREATE OR REPLACE FUNCTION protect_order_snapshot() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP <> 'UPDATE' THEN RAISE EXCEPTION USING ERRCODE='55000', MESSAGE='Order history is retained'; END IF;
 IF pg_trigger_depth()=2 AND OLD.payment_mode='online_prepaid' AND OLD.checkout_key IS NOT NULL
    AND (to_jsonb(NEW)-'payment_status'-'accepted_at')=(to_jsonb(OLD)-'payment_status'-'accepted_at')
    AND EXISTS(SELECT 1 FROM online_payments WHERE order_id=OLD.id AND state=NEW.payment_status)
    AND (NEW.accepted_at IS NOT NULL)=(NEW.payment_status='paid') THEN RETURN NEW; END IF;
 IF (to_jsonb(NEW)-'acknowledged_at'-'acknowledged_by') IS DISTINCT FROM (to_jsonb(OLD)-'acknowledged_at'-'acknowledged_by') THEN
  RAISE EXCEPTION USING ERRCODE='55000', MESSAGE='Order snapshots and status transitions are protected';
 END IF;
 IF OLD.acknowledged_at IS NOT NULL AND (NEW.acknowledged_at,NEW.acknowledged_by) IS DISTINCT FROM (OLD.acknowledged_at,OLD.acknowledged_by) THEN
  RAISE EXCEPTION USING ERRCODE='55000', MESSAGE='Acknowledgement is immutable';
 END IF;
 IF NEW.acknowledged_at IS NOT NULL AND OLD.acknowledged_at IS NULL AND
    (OLD.accepted_at IS NULL OR OLD.cancelled_at IS NOT NULL OR OLD.fulfillment_status='cancelled') THEN
  RAISE EXCEPTION USING ERRCODE='23514', MESSAGE='Order is not eligible for acknowledgement';
 END IF;
 RETURN NEW;
END $$;

CREATE FUNCTION guard_payment() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='DELETE' OR TG_OP='TRUNCATE' THEN RAISE EXCEPTION 'Payment history retained'; END IF;
 IF TG_OP='INSERT' THEN
   IF NEW.state<>'pending' OR NOT EXISTS(SELECT FROM orders WHERE id=NEW.order_id AND creation_xid=txid_current()
      AND payment_mode='online_prepaid' AND payment_status='pending' AND checkout_key IS NOT NULL)
      THEN RAISE EXCEPTION 'Invalid initial payment'; END IF;
 ELSIF (NEW.order_id,NEW.reference,NEW.merchant,NEW.expires_at) IS DISTINCT FROM
       (OLD.order_id,OLD.reference,OLD.merchant,OLD.expires_at)
    OR OLD.state IN ('paid','reconciliation')
    OR (OLD.state<>'pending' AND NEW.state NOT IN (OLD.state,'reconciliation')) THEN
    RAISE EXCEPTION 'Immutable payment';
 END IF;
 IF NEW.state='paid' AND NOT EXISTS(SELECT FROM orders WHERE id=NEW.order_id AND total_minor=NEW.verified_minor
    AND currency='BDT' AND clock_timestamp()<NEW.expires_at) THEN RAISE EXCEPTION 'Payment mismatch'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER payment_guard BEFORE INSERT OR UPDATE OR DELETE ON online_payments FOR EACH ROW EXECUTE FUNCTION guard_payment();
CREATE TRIGGER payment_keep BEFORE TRUNCATE ON online_payments FOR EACH STATEMENT EXECUTE FUNCTION guard_payment();
CREATE FUNCTION payment_history() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='UPDATE' AND OLD.state<>NEW.state THEN
   UPDATE orders SET payment_status=NEW.state,accepted_at=CASE WHEN NEW.state='paid' THEN NEW.verified_at END
     WHERE id=NEW.order_id;
 END IF;
 IF TG_OP='INSERT' OR NEW.state<>OLD.state OR NEW.reason IS DISTINCT FROM OLD.reason THEN
   INSERT INTO payment_events(order_id,state,reason) VALUES (NEW.order_id,NEW.state,NEW.reason);
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER payment_change AFTER INSERT OR UPDATE ON online_payments FOR EACH ROW EXECUTE FUNCTION payment_history();
CREATE TRIGGER payment_event_guard BEFORE INSERT OR UPDATE OR DELETE ON payment_events FOR EACH ROW EXECUTE FUNCTION protect_order_evidence();
CREATE TRIGGER payment_event_keep BEFORE TRUNCATE ON payment_events FOR EACH STATEMENT EXECUTE FUNCTION protect_order_evidence();
COMMIT;
