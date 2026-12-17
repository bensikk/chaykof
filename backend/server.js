require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const REQUIRED_ENV = ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'JWT_SECRET'];
const missingEnv = REQUIRED_ENV.filter((key) => !process.env[key]);
if (missingEnv.length > 0) {
  console.error(`✗ У backend/.env не задано: ${missingEnv.join(', ')} (див. .env.example)`);
  process.exit(1);
}

const app = express();

app.use(cors());
app.use(express.json());

const uploadsDir = path.join(__dirname, 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/categories', require('./routes/categories'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/menu', require('./routes/menu'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api/feedback', require('./routes/feedback'));

app.get('/api/health', (req, res) => {
  res.json({ status: 'OK' });
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Текст помилки показуємо лише для очікуваних помилок (4xx).
// Деталі внутрішніх помилок (500) пишемо тільки в лог сервера.
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) {
    console.error(err);
    return res.status(500).json({ error: 'Внутрішня помилка сервера' });
  }
  res.status(status).json({ error: err.message });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`✓ Server is running on http://localhost:${PORT}`);
  startMenuAutoSync();
});

// Автоматичне оновлення меню з choiceqr кожні MENU_SYNC_HOURS годин (0 або порожньо — вимкнено)
function startMenuAutoSync() {
  const hours = Number(process.env.MENU_SYNC_HOURS);
  if (!(hours > 0)) return;

  const { importMenu } = require('./services/menuImport');
  const sync = () => importMenu()
    .then((s) => console.log(`✓ Меню оновлено з choiceqr: +${s.productsCreated}, оновлено ${s.productsUpdated}, приховано ${s.productsHidden}`))
    .catch((err) => console.error('✗ Автооновлення меню не вдалося:', err.message));

  console.log(`✓ Автооновлення меню з choiceqr кожні ${hours} год`);
  setTimeout(sync, 10 * 1000);
  setInterval(sync, hours * 60 * 60 * 1000);
}
