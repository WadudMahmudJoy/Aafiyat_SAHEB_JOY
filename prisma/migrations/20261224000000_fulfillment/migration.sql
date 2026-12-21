BEGIN;
-- AlterTable
ALTER TABLE "business_settings" ADD COLUMN     "courier_name" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "document_brand" TEXT NOT NULL DEFAULT 'Aafiyat SAHEB',
ADD COLUMN     "document_footer" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "service_contact" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "tracking_base" TEXT NOT NULL DEFAULT '',
ALTER COLUMN "exchange_anchor" SET DEFAULT 'delivery';

-- CreateTable
CREATE TABLE "fulfillment_events" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "revision" INTEGER NOT NULL,
    "actor_id" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "before" TEXT NOT NULL,
    "after" TEXT NOT NULL,
    "variant_id" UUID,
    "details" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT clock_timestamp(),

    CONSTRAINT "fulfillment_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "fulfillment_events_order_id_revision_key" ON "fulfillment_events"("order_id", "revision");

-- AddForeignKey
ALTER TABLE "fulfillment_events" ADD CONSTRAINT "fulfillment_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "admin_users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "fulfillment_events" ADD CONSTRAINT "fulfillment_events_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE business_settings DROP CONSTRAINT business_settings_exchange_days_check,
 DROP CONSTRAINT business_settings_exchange_anchor_check, ADD CHECK(exchange_days BETWEEN 1 AND 30);
UPDATE business_settings SET exchange_anchor='delivery', version=version+1 WHERE exchange_anchor='unresolved';
ALTER TABLE business_settings ADD CHECK(exchange_anchor='delivery');
ALTER TABLE orders DROP CONSTRAINT order_states_valid;
ALTER TABLE orders ADD CONSTRAINT order_states_valid CHECK (
 (payment_mode='online_prepaid' OR (payment_mode='cod' AND (payment_status='unpaid' OR (payment_status='paid' AND delivered_at IS NOT NULL)) AND accepted_at IS NOT NULL)) AND payment_status IN ('unpaid','pending','paid','partially_refunded','refunded','failed','cancelled','expired','reconciliation') AND
 fulfillment_status IN ('unfulfilled','confirmed','processing','packed','shipped','delivered','returned','exchanged','cancelled') AND
 (payment_mode='cod' OR accepted_at IS NULL OR payment_status IN ('paid','partially_refunded','refunded')) AND
 (fulfillment_status NOT IN ('confirmed','processing','packed','shipped','delivered','returned','exchanged') OR accepted_at IS NOT NULL) AND
 ((cancelled_at IS NOT NULL)=(fulfillment_status='cancelled')) AND
 ((delivered_at IS NOT NULL)=(fulfillment_status IN ('delivered','returned','exchanged'))) AND
 ((acknowledged_at IS NULL)=(acknowledged_by IS NULL)) AND
 (acknowledged_at IS NULL OR accepted_at IS NOT NULL));


ALTER TABLE stock_movements
 DROP CONSTRAINT stock_movements_type_delta_valid, ADD CONSTRAINT stock_movements_type_delta_valid CHECK (
 (order_id IS NULL AND actor_admin_id IS NOT NULL AND delta_reserved=0 AND
  ((movement_type='receive' AND delta_on_hand>0) OR (movement_type='correction' AND delta_on_hand<>0)))
 OR (order_id IS NOT NULL AND actor_admin_id IS NOT NULL AND delta_reserved=0 AND (
    (movement_type IN ('cancel_restore','inspected_return') AND delta_on_hand>0)
    OR (movement_type='exchange_issue' AND delta_on_hand<0)))
 OR (order_id IS NOT NULL AND actor_admin_id IS NULL AND (
  (movement_type='cod_sale' AND delta_on_hand<0 AND delta_reserved=0) OR
  (movement_type='reserve' AND delta_on_hand=0 AND delta_reserved>0) OR
  (movement_type='release' AND delta_on_hand=0 AND delta_reserved<0) OR
  (movement_type='capture' AND delta_on_hand=delta_reserved AND delta_reserved<0))));
CREATE OR REPLACE FUNCTION protect_order_snapshot() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP <> 'UPDATE' THEN RAISE EXCEPTION USING ERRCODE='55000', MESSAGE='Order history is retained'; END IF;
 IF pg_trigger_depth()=2 AND
    (to_jsonb(NEW)-'fulfillment_status'-'payment_status'-'delivered_at'-'cancelled_at')=
    (to_jsonb(OLD)-'fulfillment_status'-'payment_status'-'delivered_at'-'cancelled_at')
    AND EXISTS (SELECT FROM fulfillment_events e WHERE e.order_id=OLD.id AND e.before=OLD.fulfillment_status
      AND e.after=NEW.fulfillment_status AND e.revision=(SELECT max(revision) FROM fulfillment_events WHERE order_id=OLD.id)
      AND NEW.payment_status=CASE WHEN e.action='collect' AND OLD.payment_mode='cod' THEN 'paid' ELSE OLD.payment_status END)
    THEN RETURN NEW; END IF;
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


ALTER TABLE fulfillment_events ADD CHECK (revision>0 AND length(btrim(reason)) BETWEEN 1 AND 500);
-- A checkout cannot skip the gateway or operational evidence by inserting a final state.
CREATE FUNCTION initial_checkout_state() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.checkout_key IS NOT NULL AND (NEW.fulfillment_status<>'unfulfilled'
   OR NEW.payment_status<>CASE WHEN NEW.payment_mode='cod' THEN 'unpaid' ELSE 'pending' END)
   THEN RAISE EXCEPTION 'Invalid checkout state'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER checkout_initial BEFORE INSERT ON orders FOR EACH ROW EXECUTE FUNCTION initial_checkout_state();

CREATE FUNCTION apply_fulfillment() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE o orders%ROWTYPE; previous_action text; exchange boolean;
BEGIN
 IF TG_OP <> 'INSERT' THEN RAISE EXCEPTION 'Fulfillment history retained'; END IF;
 SELECT * INTO STRICT o FROM orders WHERE id=NEW.order_id FOR UPDATE;
 IF NEW.before<>o.fulfillment_status OR NEW.revision<>(SELECT coalesce(max(revision),0)+1
      FROM fulfillment_events WHERE order_id=o.id AND id<>NEW.id) OR
    (NEW.variant_id IS NOT NULL AND NOT EXISTS(SELECT FROM order_items WHERE order_id=o.id AND variant_id=NEW.variant_id))
    THEN RAISE EXCEPTION 'Stale fulfillment operation'; END IF;
 IF NEW.action='note' AND NEW.after=NEW.before THEN RETURN NEW; END IF;
 IF o.accepted_at IS NULL OR o.checkout_key IS NULL OR (o.payment_mode='online_prepaid' AND o.payment_status<>'paid')
   OR NOT coalesce(CASE NEW.action
     WHEN 'confirm' THEN NEW.before='unfulfilled' AND NEW.after='confirmed'
     WHEN 'process' THEN NEW.before='confirmed' AND NEW.after='processing'
     WHEN 'pack' THEN NEW.before='processing' AND NEW.after='packed'
     WHEN 'ship' THEN NEW.before='packed' AND NEW.after='shipped'
     WHEN 'deliver' THEN NEW.before='shipped' AND NEW.after='delivered'
     WHEN 'cancel' THEN NEW.before IN ('unfulfilled','confirmed','processing','packed') AND NEW.after='cancelled'
     WHEN 'collect' THEN NEW.before='delivered' AND NEW.after=NEW.before AND o.payment_mode='cod'
       AND o.payment_status='unpaid' AND NEW.details->>'amountMinor'=o.total_minor::text
     ELSE NEW.before='delivered' AND NEW.variant_id IS NOT NULL AND o.payment_status='paid'
      AND ((NEW.action IN ('request_return','request_exchange','approve','reject') AND NEW.after=NEW.before)
       OR (NEW.action IN ('restock','quarantine') AND NEW.after IN ('delivered','returned','exchanged')))
   END,false) THEN RAISE EXCEPTION 'Invalid fulfillment transition'; END IF;
 -- Whole lines only. Require the original debit and evidence of every reversal.
 IF NEW.action='cancel' OR NEW.variant_id IS NOT NULL THEN
   IF EXISTS (SELECT FROM order_items i WHERE i.order_id=o.id
     AND (NEW.variant_id IS NULL OR i.variant_id=NEW.variant_id) AND NOT EXISTS (
       SELECT FROM stock_movements m WHERE m.order_id=o.id AND m.variant_id=i.variant_id
       AND m.movement_type=CASE WHEN o.payment_mode='cod' THEN 'cod_sale' ELSE 'capture' END
       AND m.delta_on_hand=-i.quantity)) THEN RAISE EXCEPTION 'Missing sale'; END IF;
 END IF;
 IF NEW.action IN ('cancel','restock') AND EXISTS (
    SELECT FROM order_items i WHERE i.order_id=o.id AND (NEW.action='cancel' OR i.variant_id=NEW.variant_id)
      AND NOT EXISTS (SELECT FROM stock_movements m WHERE m.order_id=o.id AND m.variant_id=i.variant_id
        AND m.movement_type=CASE WHEN NEW.action='cancel' THEN 'cancel_restore' ELSE 'inspected_return' END
        AND m.actor_admin_id=NEW.actor_id AND m.delta_on_hand=i.quantity
        AND m.request_fingerprint=NEW.details->>'fingerprint')) THEN RAISE EXCEPTION 'Missing restoration'; END IF;
 IF NEW.variant_id IS NOT NULL THEN
   SELECT action INTO previous_action FROM fulfillment_events WHERE order_id=o.id AND variant_id=NEW.variant_id
     AND revision<NEW.revision ORDER BY revision DESC LIMIT 1;
   IF NOT coalesce(CASE
     WHEN NEW.action IN ('request_return','request_exchange') THEN previous_action IS NULL
     WHEN NEW.action IN ('approve','reject') THEN previous_action IN ('request_return','request_exchange')
     WHEN NEW.action IN ('restock','quarantine') THEN previous_action='approve'
   END,false) THEN RAISE EXCEPTION 'Invalid item decision'; END IF;
   SELECT EXISTS(SELECT FROM fulfillment_events WHERE order_id=o.id AND variant_id=NEW.variant_id
     AND action='request_exchange') INTO exchange;
   IF NEW.action IN ('restock','quarantine') AND exchange AND NOT EXISTS (
     SELECT FROM stock_movements m JOIN order_items i USING(order_id,variant_id)
       WHERE m.order_id=o.id AND m.variant_id=NEW.variant_id AND m.movement_type='exchange_issue'
       AND m.actor_admin_id=NEW.actor_id AND m.delta_on_hand=-i.quantity
       AND m.request_fingerprint=NEW.details->>'fingerprint') THEN RAISE EXCEPTION 'Missing replacement'; END IF;
   IF NEW.action='request_exchange' AND NOT coalesce(NEW.created_at<=o.delivered_at+
      (o.policy_snapshot->>'exchangeDays')::int*interval '24 hours',false)
      THEN RAISE EXCEPTION 'Exchange window closed'; END IF;
 END IF;
 UPDATE orders SET fulfillment_status=NEW.after,
    delivered_at=CASE WHEN NEW.action='deliver' THEN NEW.created_at ELSE delivered_at END,
    cancelled_at=CASE WHEN NEW.action='cancel' THEN NEW.created_at ELSE cancelled_at END,
    payment_status=CASE WHEN NEW.action='collect' THEN 'paid' ELSE payment_status END WHERE id=o.id;
 RETURN NEW;
END $$;
CREATE TRIGGER fulfillment_projection AFTER INSERT ON fulfillment_events FOR EACH ROW EXECUTE FUNCTION apply_fulfillment();
CREATE TRIGGER fulfillment_protect BEFORE UPDATE OR DELETE OR TRUNCATE ON fulfillment_events FOR EACH STATEMENT EXECUTE FUNCTION apply_fulfillment();
COMMIT;
