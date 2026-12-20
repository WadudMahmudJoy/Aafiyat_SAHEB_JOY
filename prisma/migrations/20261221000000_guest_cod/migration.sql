BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE business_settings
  ADD COLUMN inside_fee_minor bigint NOT NULL DEFAULT 10000 CHECK (inside_fee_minor >= 0),
  ADD COLUMN outside_fee_minor bigint NOT NULL DEFAULT 14800 CHECK (outside_fee_minor >= 0),
  ADD COLUMN free_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN inclusive boolean NOT NULL DEFAULT false,
  ADD COLUMN cod_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN online_enabled boolean NOT NULL DEFAULT false;
INSERT INTO business_settings(id) VALUES(true) ON CONFLICT (id) DO NOTHING;

ALTER TABLE orders DROP CONSTRAINT order_states_valid,
  ADD COLUMN checkout_key text,
  ADD COLUMN checkout_fingerprint text,
  ADD CONSTRAINT checkout_identity CHECK (
    (payment_mode='online_prepaid' AND checkout_key IS NULL AND checkout_fingerprint IS NULL)
    OR (payment_mode='cod' AND checkout_key IS NOT NULL AND checkout_fingerprint IS NOT NULL
      AND checkout_key ~ '^[0-9a-f]{64}$' AND checkout_fingerprint ~ '^[0-9a-f]{64}$'));
CREATE UNIQUE INDEX orders_checkout_key_key ON orders(checkout_key);
ALTER TABLE orders ADD CONSTRAINT order_states_valid CHECK (
 (payment_mode='online_prepaid' OR (payment_mode='cod' AND payment_status='unpaid' AND accepted_at IS NOT NULL)) AND payment_status IN ('unpaid','pending','paid','partially_refunded','refunded') AND
 fulfillment_status IN ('unfulfilled','processing','shipped','delivered','cancelled') AND
 (payment_mode='cod' OR accepted_at IS NULL OR payment_status IN ('paid','partially_refunded','refunded')) AND
 (fulfillment_status NOT IN ('processing','shipped','delivered') OR accepted_at IS NOT NULL) AND
 ((cancelled_at IS NOT NULL)=(fulfillment_status='cancelled')) AND
 ((delivered_at IS NOT NULL)=(fulfillment_status='delivered')) AND
 ((acknowledged_at IS NULL)=(acknowledged_by IS NULL)) AND
 (acknowledged_at IS NULL OR accepted_at IS NOT NULL));

ALTER TABLE stock_movements DROP CONSTRAINT stock_movements_type_delta_valid,
  ALTER COLUMN actor_admin_id DROP NOT NULL,
  ADD COLUMN order_id uuid,
  ADD CONSTRAINT stock_movements_order_id_variant_id_fkey FOREIGN KEY(order_id,variant_id)
    REFERENCES order_items(order_id,variant_id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  ADD CONSTRAINT stock_movements_type_delta_valid CHECK (
    (movement_type='cod_sale' AND delta_on_hand<0 AND order_id IS NOT NULL AND actor_admin_id IS NULL)
    OR (actor_admin_id IS NOT NULL AND order_id IS NULL AND
      ((movement_type='receive' AND delta_on_hand>0) OR (movement_type='correction' AND delta_on_hand<>0))));
CREATE UNIQUE INDEX stock_movements_order_id_variant_id_key ON stock_movements(order_id,variant_id);
CREATE TABLE checkout_limits (
  bucket text PRIMARY KEY, attempts integer NOT NULL, expires_at timestamptz(6) NOT NULL
);
CREATE INDEX checkout_limits_expires_at_idx ON checkout_limits(expires_at);
COMMIT;
