-- Migration: replace email with phone and store phone on orders
-- NOTE: Update phone numbers below before running if you have real users.

BEGIN;

-- 1) Users: add phone, fill for existing users, enforce constraints, drop email
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(20);

-- Demo/default numbers (change as needed)
UPDATE users SET phone = '+380990000001' WHERE username = 'admin' AND (phone IS NULL OR phone = '');
UPDATE users SET phone = '+380990000002' WHERE username = 'manager' AND (phone IS NULL OR phone = '');
UPDATE users SET phone = '+380990000003' WHERE username = 'user' AND (phone IS NULL OR phone = '');

-- If you have other users, set their phone numbers here before enforcing NOT NULL
-- Автозаповнення для всіх інших користувачів без телефону
UPDATE users
SET phone = '+380900' || lpad(id::text, 6, '0')
WHERE (phone IS NULL OR phone = '');

ALTER TABLE users ALTER COLUMN phone SET NOT NULL;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'users_phone_unique'
  ) THEN
    ALTER TABLE users ADD CONSTRAINT users_phone_unique UNIQUE (phone);
  END IF;
END $$;

ALTER TABLE users DROP COLUMN IF EXISTS email;

-- 2) Orders: add phone, backfill from users, enforce NOT NULL
ALTER TABLE orders ADD COLUMN IF NOT EXISTS phone VARCHAR(20);

UPDATE orders o
SET phone = u.phone
FROM users u
WHERE o.user_id = u.id AND (o.phone IS NULL OR o.phone = '');

ALTER TABLE orders ALTER COLUMN phone SET NOT NULL;

COMMIT;
