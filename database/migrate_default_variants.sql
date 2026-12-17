-- Migration: give every product without variants a default "Стандарт" variant

BEGIN;

INSERT INTO product_variants (product_id, label, grams, price, is_default)
SELECT p.id, 'Стандарт', NULL, p.price, true
FROM products p
WHERE NOT EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id);

COMMIT;
