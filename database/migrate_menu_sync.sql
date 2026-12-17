-- Migration: menu import from choiceqr, product labels, site settings, guest feedback

BEGIN;

ALTER TABLE categories ADD COLUMN IF NOT EXISTS section VARCHAR(100);
ALTER TABLE categories ADD COLUMN IF NOT EXISTS position INTEGER NOT NULL DEFAULT 0;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS external_id VARCHAR(50) UNIQUE;

ALTER TABLE products ADD COLUMN IF NOT EXISTS labels TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE products ADD COLUMN IF NOT EXISTS position INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN IF NOT EXISTS external_id VARCHAR(50) UNIQUE;
-- Товари, що вже є в базі, позначаємо 'legacy': перший імпорт меню
-- сховає ті з них, яких немає на choiceqr. Нові товари з адмінки — 'manual'.
ALTER TABLE products ADD COLUMN IF NOT EXISTS source VARCHAR(20) NOT NULL DEFAULT 'legacy';
ALTER TABLE products ALTER COLUMN source SET DEFAULT 'manual';

ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS external_id VARCHAR(50);

CREATE TABLE IF NOT EXISTS settings (
    key VARCHAR(100) PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS feedback (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    name VARCHAR(255),
    phone VARCHAR(20),
    rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT,
    is_read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_order_items_product ON order_items(product_id);

COMMIT;
