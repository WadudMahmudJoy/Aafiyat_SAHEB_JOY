-- Existing categories remain roots. Parent visibility is evaluated on reads.
ALTER TABLE categories ADD COLUMN parent_id uuid,
  ADD CONSTRAINT categories_parent_id_fkey FOREIGN KEY (parent_id)
    REFERENCES categories(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  ADD CONSTRAINT categories_not_own_parent CHECK (parent_id <> id);
CREATE INDEX categories_parent_id_active_sort_order_id_idx ON categories(parent_id, active, sort_order, id);

-- Lock the proposed root against concurrent demotion. Check both ends after
-- the statement so multi-row updates cannot construct a third level.
CREATE FUNCTION enforce_category_depth() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.parent_id IS NOT NULL THEN
    PERFORM 1 FROM categories WHERE id = NEW.parent_id AND parent_id IS NULL FOR UPDATE;
    IF NOT FOUND OR EXISTS (SELECT 1 FROM categories WHERE parent_id = NEW.id) THEN
      RAISE EXCEPTION 'Only root categories can have children' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NULL;
END;
$$;
CREATE TRIGGER categories_depth AFTER INSERT OR UPDATE OF parent_id ON categories
  FOR EACH ROW EXECUTE FUNCTION enforce_category_depth();
