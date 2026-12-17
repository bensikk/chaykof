require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { usesBlobStorage } = require('./services/images');
const { HttpError } = require('./utils/http');

// База: або один рядок DATABASE_URL (хостинг, наприклад Neon), або окремі DB_* (локально)
const REQUIRED_ENV = process.env.DATABASE_URL
  ? ['JWT_SECRET']
  : ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'JWT_SECRET'];
const missingEnv = REQUIRED_ENV.filter((key) => !process.env[key]);
if (missingEnv.length > 0) {
  throw new Error(`Не задано змінні середовища: ${missingEnv.join(', ')} (див. backend/.env.example)`);
}

const app = express();

app.use(cors());
app.use(express.json());

// Локально фото лежать у backend/uploads. На Vercel диск лише для читання, там фото у Vercel Blob.
if (!usesBlobStorage && !process.env.VERCEL) {
  const uploadsDir = path.join(__dirname, 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  app.use('/uploads', express.static(uploadsDir));
}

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

// Текст показуємо для очікуваних помилок: 4xx і наших HttpError (наприклад, «сховище не підключене»).
// Деталі непередбачених помилок пишемо тільки в лог сервера.
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500 && !(err instanceof HttpError)) {
    console.error(err);
    return res.status(500).json({ error: 'Внутрішня помилка сервера' });
  }
  res.status(status).json({ error: err.message });
});

module.exports = app;
