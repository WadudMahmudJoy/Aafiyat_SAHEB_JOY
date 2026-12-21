BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE business_settings
  ALTER COLUMN outside_fee_minor SET DEFAULT 15000,
  ADD COLUMN inside_label text NOT NULL DEFAULT 'Inside Dhaka',
  ADD COLUMN outside_label text NOT NULL DEFAULT 'Outside Dhaka',
  ADD CHECK (length(btrim(inside_label)) BETWEEN 1 AND 48 AND
             length(btrim(outside_label)) BETWEEN 1 AND 48 AND
             lower(btrim(inside_label)) <> lower(btrim(outside_label)));

-- Historical replay inserts the singleton before delivery fees exist, then
-- advances version 1 to 2 for the delivery anchor. Only initialize that
-- bootstrap case, before any staff, settings edits or orders exist.
UPDATE business_settings SET outside_fee_minor=DEFAULT, version=version+1, updated_at=clock_timestamp()
WHERE id AND version=2 AND updated_by IS NULL
  AND outside_fee_minor=14800 AND inside_fee_minor=10000
  AND free_enabled AND NOT inclusive AND free_shipping_threshold_minor=500000
  AND NOT EXISTS (SELECT FROM admin_users)
  AND NOT EXISTS (SELECT FROM audit_logs WHERE action='settings.update')
  AND NOT EXISTS (SELECT FROM orders);
INSERT INTO business_settings(id) VALUES(true) ON CONFLICT (id) DO NOTHING;
COMMIT;
