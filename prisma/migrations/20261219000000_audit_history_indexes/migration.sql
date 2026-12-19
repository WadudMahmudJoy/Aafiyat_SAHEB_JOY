-- Build both paths atomically. Schedule a write window for populated databases.
BEGIN;
SET LOCAL lock_timeout = '2s';
CREATE INDEX audit_logs_created_at_id_idx ON audit_logs (created_at DESC, id DESC);
CREATE INDEX audit_logs_actor_id_created_at_id_idx ON audit_logs (actor_id, created_at DESC, id DESC);
COMMIT;
