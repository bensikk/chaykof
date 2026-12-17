// Фото товарів: прийом файлу, стискання і зберігання.
// Локально фото лежать у backend/uploads. На Vercel диска немає, тому там фото йдуть
// у Vercel Blob. Vercel підключає Blob або токеном BLOB_READ_WRITE_TOKEN (старий спосіб),
// або змінною BLOB_STORE_ID з тимчасовим ключем функції (OIDC); бібліотека вміє обидва.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const sharp = require('sharp');
const { HttpError } = require('../utils/http');

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const MAX_UPLOAD_MB = 15;
const MAX_SIDE_PX = 1200;

const usesBlobStorage = Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
const BLOB_HOST = /^https:\/\/[^/]+\.blob\.vercel-storage\.com\//;

// Файл тримаємо в пам'яті: зберігаємо вже стиснуту версію
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new HttpError(400, 'Можна завантажувати лише зображення'));
    }
  },
}).single('image');

// Фото з телефона важать кілька мегабайт. Зменшуємо до 1200px і зберігаємо як WebP:
// так меню з сотнею фото швидко відкривається навіть на мобільному інтернеті.
async function saveProductImage(file) {
  if (!file) {
    throw new HttpError(400, 'Файл не завантажено');
  }

  let buffer;
  try {
    buffer = await sharp(file.buffer)
      .rotate() // повертаємо за EXIF, щоб фото з телефона не лежали боком
      .resize({ width: MAX_SIDE_PX, height: MAX_SIDE_PX, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
  } catch (err) {
    throw new HttpError(400, 'Не вдалося прочитати зображення. Спробуйте JPG або PNG');
  }

  const filename = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}.webp`;

  if (usesBlobStorage) {
    const { put } = require('@vercel/blob');
    try {
      const blob = await put(`products/${filename}`, buffer, {
        access: 'public',
        contentType: 'image/webp',
      });
      return blob.url;
    } catch (err) {
      console.error('Blob upload failed:', err);
      // Найчастіша причина: сховище створене як Private, а фото меню мають бачити всі гості
      throw new HttpError(503, `Не вдалося зберегти фото у Vercel Blob: ${err.message}. `
        + 'Сховище має бути публічним (Public)');
    }
  }

  if (process.env.VERCEL) {
    // На Vercel немає постійного диска: без Blob фото нікуди зберегти
    throw new HttpError(503, 'Сховище фото не підключене. Підключіть Vercel Blob у вкладці Storage проєкту');
  }

  await fs.promises.writeFile(path.join(UPLOADS_DIR, filename), buffer);
  return `/uploads/${filename}`;
}

// Шлях до файлу на диску для /uploads/..., або null для інших адрес
const localImagePath = (url) => {
  if (typeof url !== 'string' || !url.startsWith('/uploads/')) return null;
  return path.join(UPLOADS_DIR, path.basename(url));
};

const isBlobImage = (url) => typeof url === 'string' && BLOB_HOST.test(url);

// Фото, яке завантажив адмін (а не взяте з choiceqr), і воно справді є.
// Старі шляхи /uploads/... на файли, яких немає на диску, не рахуються.
const ownImageExists = (url) => {
  if (isBlobImage(url)) return true;
  const filePath = localImagePath(url);
  return Boolean(filePath && fs.existsSync(filePath));
};

// Видаляє файл фото, якщо він більше ніде не використовується
async function deleteImageIfUnused(db, url) {
  const filePath = localImagePath(url);
  const blob = isBlobImage(url) && usesBlobStorage;
  if (!filePath && !blob) return;

  const used = await db.query('SELECT 1 FROM products WHERE image_url = $1 LIMIT 1', [url]);
  if (used.rows.length > 0) return;

  try {
    if (blob) {
      const { del } = require('@vercel/blob');
      await del(url);
    } else {
      await fs.promises.unlink(filePath);
    }
  } catch (err) {
    // Фото вже немає або сховище недоступне: на роботу сайту це не впливає
    if (err.code !== 'ENOENT') console.error('Failed to delete image:', err.message);
  }
}

module.exports = {
  MAX_UPLOAD_MB,
  usesBlobStorage,
  imageUpload,
  saveProductImage,
  ownImageExists,
  deleteImageIfUnused,
};
