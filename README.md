# CHAYKOF & LOFT BAR — сайт кафе

Сайт сімейного кафе: меню з категоріями, кошик, замовлення «з собою» або «в кафе», адмін-панель для товарів і панель менеджера для замовлень.

- **frontend/** — React 18 + Vite + React Router
- **backend/** — Node.js + Express, JWT-авторизація, завантаження фото (multer)
- **database/** — SQL-скрипти для PostgreSQL

## Перший запуск

Потрібні Node.js 18+ і PostgreSQL.

```bash
# 1. Залежності
cd backend && npm install
cd ../frontend && npm install

# 2. Налаштування: скопіюйте приклад і впишіть пароль від PostgreSQL та JWT_SECRET
cd ../backend
cp .env.example .env

# 3. База даних
npm run db:create   # створює базу DB_NAME, якщо її ще немає
npm run db:setup    # таблиці, тестові акаунти і 19 категорій
npm run db:seed     # товари меню (необов'язково)
```

> `db:setup` видаляє всі таблиці й створює їх наново, а `db:seed` замінює всі товари.
> Для бази, у якій уже є дані, використовуйте `npm run db:migrate`: він оновлює структуру і зберігає дані.

## Запуск

Два термінали:

```bash
cd backend && npm run dev     # API на http://localhost:5000
```

```bash
cd frontend && npm run dev    # сайт на http://localhost:5173
```

Vite пересилає запити `/api` та `/uploads` на бекенд. Тому з телефона в тій самій Wi-Fi мережі сайт відкривається за адресою `http://<IP комп'ютера>:5173`.

## Тестові акаунти

Пароль у всіх: `password`

| Логін     | Роль         | Сторінка   |
|-----------|--------------|------------|
| `admin`   | адміністратор | `/admin`   |
| `manager` | менеджер      | `/manager` |
| `user`    | покупець      | —          |

Увійти можна і за логіном, і за номером телефону.

## API

| Метод  | Шлях                        | Доступ          |
|--------|-----------------------------|-----------------|
| POST   | `/api/auth/register`        | усі             |
| POST   | `/api/auth/login`           | усі             |
| GET    | `/api/auth/profile`         | користувач      |
| GET    | `/api/categories`           | усі             |
| GET    | `/api/categories/:id`       | усі             |
| GET    | `/api/products`             | усі (`?category=`, `?available=true`) |
| GET    | `/api/products/:id`         | усі             |
| POST   | `/api/products`             | адмін           |
| PUT    | `/api/products/:id`         | адмін           |
| DELETE | `/api/products/:id`         | адмін           |
| POST   | `/api/products/upload`      | адмін (фото)    |
| POST   | `/api/orders`               | користувач      |
| GET    | `/api/orders`               | користувач (свої) |
| GET    | `/api/orders/:id`           | користувач (своє) |
| GET    | `/api/orders/all`           | менеджер, адмін |
| PATCH  | `/api/orders/:id/status`    | менеджер, адмін |

Як працюють кошик, ціни і видалення товарів:

- Кошик зберігається в браузері (localStorage). На сервер він потрапляє лише при оформленні замовлення.
- Ціну замовлення рахує сервер за цінами з бази. Кількість кожної позиції — від 1 до 99.
- Якщо товар уже є в замовленнях, при видаленні він не зникає з бази, а стає недоступним. Так історія замовлень лишається цілою.

## База даних

Таблиці: `users`, `categories`, `products`, `product_variants` (порції/грамовка з ціною), `orders`, `order_items`.

Файли в `database/`:

- `setup.sql` — уся структура з нуля і тестові дані
- `add_products.sql` — меню кафе
- `migrate_*.sql` — оновлення старих баз; повторний запуск безпечний, `npm run db:migrate` запускає всі

## Контакти кафе

вулиця Центральна, Сахновщина, Харківська область · 0962596128 · Пн–Нд 07:45–22:00
[Instagram](https://www.instagram.com/chaykof_official/) · [Facebook](https://www.facebook.com/profile.php?id=100051160608109)
