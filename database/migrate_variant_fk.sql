-- Migration: allow deleting product_variants referenced by order_items

BEGIN;

ALTER TABLE order_items DROP CONSTRAINT IF EXISTS order_items_variant_id_fkey;

ALTER TABLE order_items
  ADD CONSTRAINT order_items_variant_id_fkey
  FOREIGN KEY (variant_id)
  REFERENCES product_variants(id)
  ON DELETE SET NULL;

COMMIT;
