-- Migration: add order type and table number to orders

BEGIN;

ALTER TABLE orders ADD COLUMN IF NOT EXISTS order_type VARCHAR(20) DEFAULT 'takeaway';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS table_number VARCHAR(20);

UPDATE orders SET order_type = 'takeaway' WHERE order_type IS NULL;

ALTER TABLE orders ALTER COLUMN order_type SET NOT NULL;

COMMIT;
