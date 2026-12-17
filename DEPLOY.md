# Хостинг: Netlify (сайт) + Vercel (бекенд)

Що де працюватиме, усе на безкоштовних тарифах:

| Що | Де |
|---|---|
| Сайт (React) | Netlify |
| Бекенд (Express) | Vercel, як serverless-функція |
| База PostgreSQL | Neon, підключається з Vercel в один клік |
| Фото страв | Vercel Blob, бо на Vercel немає постійного диска |
| Щоденне оновлення меню з choiceqr | Vercel Cron, о 04:00 UTC |

## 0. Код на GitHub

Netlify і Vercel беруть код з GitHub (`bensikk/chaykof`), тому спершу зробіть push:

```powershell
git push origin main
```

Після кожного наступного push обидва сервіси самі перезберуть сайт.

## 1. Бекенд на Vercel

1. На vercel.com: **Add New → Project** і виберіть репозиторій `chaykof`.
2. **Root Directory** вкажіть `backend`. Це важливо. **Framework Preset**: `Other`.
3. У **Environment Variables** додайте дві змінні:
   - `JWT_SECRET` — довгий випадковий рядок;
   - `CRON_SECRET` — інший довгий випадковий рядок.

   Обидва рядки можна згенерувати командою:
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
4. Натисніть **Deploy**. Перша збірка може впасти, бо ще немає бази. Це нормально.
5. У проєкті відкрийте вкладку **Storage**:
   - **Create Database → Neon (Postgres)**, безкоштовний план, регіон Frankfurt. Підключіть до проєкту: Vercel сам додасть `DATABASE_URL`.
   - **Create → Blob** і підключіть до проєкту: Vercel сам додасть `BLOB_READ_WRITE_TOKEN`.
6. **Deployments → ⋯ → Redeploy**, щоб бекенд побачив базу і сховище фото.
7. Перевірка: відкрийте `https://<ваш-проєкт>.vercel.app/api/health`. Має бути `{"status":"OK"}`.

## 2. Заповнити базу (один раз, зі свого комп'ютера)

Скопіюйте `DATABASE_URL`: у Vercel **Settings → Environment Variables**, або в панелі Neon **Connection string**. Потім у папці `backend`:

```powershell
$env:DATABASE_URL = "postgresql://...вставте свій рядок..."
npm run db:setup
npm run menu:import
npm run db:secure -- "НовийНадійнийПарольАдміна"
```

- `db:setup` створює таблиці. **Він стирає всі дані**, тож запускайте його лише перший раз.
- `menu:import` завантажує меню з choiceqr: 196 позицій, контакти, графік.
- `db:secure` ставить новий пароль адміну і видаляє тестові акаунти `user` та `manager`. Логін лишається `admin`.

Фото, завантажені локально (`backend/uploads`), на хостинг не переносяться. Їх треба додати ще раз через адмінку на сайті.

## 3. Сайт на Netlify

1. На netlify.com: **Add new site → Import an existing project → GitHub** і виберіть `chaykof`.
2. Налаштування збірки підхопляться самі з `netlify.toml`: база `frontend`, команда `npm run build`, папка `dist`.
3. **Environment variables**: додайте `VITE_API_URL` = `https://<ваш-проєкт>.vercel.app`, без `/api` і без `/` у кінці.
4. **Deploy**.
5. За бажанням змініть адресу в **Site configuration → Change site name**, наприклад на `chaykof`, тоді сайт буде на `chaykof.netlify.app`.

Якщо `VITE_API_URL` змінили пізніше, зробіть **Deploys → Trigger deploy**: адреса бекенду вшивається в сайт під час збірки.

## 4. Перевірка

- Меню відкривається, у футері є контакти й «Зараз відкрито».
- «Вхід для персоналу» внизу сторінки: увійдіть як `admin` з новим паролем.
- Додайте фото страви через «📷 Додати», і воно з'явиться в меню.

## Обмеження безкоштовних тарифів

- **Neon** засинає, коли ним довго не користуються. Перше відкриття після паузи може тривати 1–2 секунди.
- **Vercel Cron** на безкоштовному тарифі запускається раз на добу. Якщо меню на choiceqr змінилося, а чекати не хочеться, запустіть `npm run menu:import` з `DATABASE_URL`, як у кроці 2.
- **Vercel** приймає запит до 4.5 МБ. Тому сайт стискає фото в браузері ще до відправки: фото з телефона в 8 МБ стає меншим за 1 МБ.
