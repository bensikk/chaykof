-- ================================================
-- CHAYKOF & LOFT BAR - Повний скрипт налаштування БД
-- УВАГА: видаляє всі таблиці й дані та створює їх наново.
-- Меню після цього: cd backend && npm run menu:import
-- ================================================

-- Видалення існуючих таблиць та типів
DROP TABLE IF EXISTS cart_items CASCADE; -- таблиця зі старих версій, більше не використовується
DROP TABLE IF EXISTS feedback CASCADE;
DROP TABLE IF EXISTS settings CASCADE;
DROP TABLE IF EXISTS order_items CASCADE;
DROP TABLE IF EXISTS orders CASCADE;
DROP TABLE IF EXISTS product_variants CASCADE;
DROP TABLE IF EXISTS products CASCADE;
DROP TABLE IF EXISTS categories CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TYPE IF EXISTS user_role CASCADE;

-- ================================================
-- СТРУКТУРА
-- ================================================

CREATE TYPE user_role AS ENUM ('user', 'admin', 'manager');

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    phone VARCHAR(20) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    name VARCHAR(255),
    role user_role DEFAULT 'user',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Категорії. section — розділ меню («Поїсти», «Попити»...), position — порядок показу.
-- external_id — id категорії на choiceqr (заповнює імпорт меню).
CREATE TABLE categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    icon VARCHAR(50),
    section VARCHAR(100),
    position INTEGER NOT NULL DEFAULT 0,
    external_id VARCHAR(50) UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Товари. labels — позначки: new, spicy, middle-spicy, vegetarian, vegan.
-- source: 'choiceqr' — прийшов з імпорту, 'manual' — доданий в адмінці.
CREATE TABLE products (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    price DECIMAL(10, 2) NOT NULL,
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    image_url VARCHAR(500),
    available BOOLEAN DEFAULT true,
    labels TEXT[] NOT NULL DEFAULT '{}',
    position INTEGER NOT NULL DEFAULT 0,
    source VARCHAR(20) NOT NULL DEFAULT 'manual',
    external_id VARCHAR(50) UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Варіанти товарів (порція/вага та ціна)
CREATE TABLE product_variants (
    id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    label VARCHAR(150),
    grams INTEGER,
    price DECIMAL(10, 2) NOT NULL,
    is_default BOOLEAN DEFAULT false,
    external_id VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Тільки один варіант може бути варіантом за замовчуванням
CREATE UNIQUE INDEX idx_product_variants_default ON product_variants(product_id) WHERE is_default = true;

CREATE TABLE orders (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    total_price DECIMAL(10, 2) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    order_type VARCHAR(20) NOT NULL DEFAULT 'takeaway',
    table_number VARCHAR(20),
    status VARCHAR(50) DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Позиції замовлення. Назву і ціну варіанта зберігаємо копією,
-- щоб історія не змінювалась, коли змінюється меню.
CREATE TABLE order_items (
    id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id),
    variant_id INTEGER REFERENCES product_variants(id) ON DELETE SET NULL,
    variant_label VARCHAR(150),
    variant_grams INTEGER,
    quantity INTEGER NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Налаштування сайту (інформація про кафе тощо), ключ -> JSON
CREATE TABLE settings (
    key VARCHAR(100) PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Відгуки гостей
CREATE TABLE feedback (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    name VARCHAR(255),
    phone VARCHAR(20),
    rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT,
    is_read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_orders_user ON orders(user_id);
CREATE INDEX idx_order_items_order ON order_items(order_id);
CREATE INDEX idx_order_items_product ON order_items(product_id);

-- ================================================
-- ТЕСТОВІ КОРИСТУВАЧІ (пароль для всіх: "password")
-- ================================================

INSERT INTO users (username, phone, password, name, role) VALUES
    ('admin', '+380990000001', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Адміністратор', 'admin'),
    ('manager', '+380990000002', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Менеджер', 'manager'),
    ('user', '+380990000003', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Тестовий користувач', 'user');

-- ================================================
-- КАТЕГОРІЇ (як на choiceqr; імпорт меню знайде їх за назвою)
-- ================================================

INSERT INTO categories (name, icon, section, position) VALUES
    ('Піца', '🍕', 'Поїсти', 0),
    ('Бургери', '🍔', 'Поїсти', 1),
    ('Фритюр', '🍟', 'Поїсти', 2),
    ('Соуси', '🥫', 'Поїсти', 3),
    ('Хот-дог', '🌭', 'Поїсти', 4),
    ('Японія', '🍣', 'Поїсти', 5),
    ('Перші страви', '🍲', 'Поїсти', 6),
    ('Основні страви', '🍽️', 'Поїсти', 7),
    ('Салати', '🥗', 'Поїсти', 8),
    ('Паста', '🍝', 'Поїсти', 9),
    ('Кава', '☕', 'Попити', 100),
    ('Чай', '🍵', 'Попити', 101),
    ('Безалкогольні напої', '🥤', 'Попити', 102),
    ('Коктейлі', '🍸', 'Попити міцного', 200),
    ('Вино', '🍷', 'Попити міцного', 201),
    ('Ігристе', '🥂', 'Попити міцного', 202),
    ('Віскі', '🥃', 'Попити міцного', 203),
    ('Ром', '🥃', 'Попити міцного', 204),
    ('Пиво', '🍺', 'Попити міцного', 205),
    ('Горілка', '🥃', 'Попити міцного', 206),
    ('Коньяк', '🥃', 'Попити міцного', 207),
    ('Текіла', '🥃', 'Попити міцного', 208),
    ('До пива', '🧀', 'Закусити', 300),
    ('Кальяни', '💨', 'Подиміти', 400);
