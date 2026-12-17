// Фото товарів: прийом файлу, стискання і зберігання в backend/uploads
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const sharp = require('sharp');
const { HttpError } = require('../utils/http');

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const MAX_UPLOAD_MB = 15;
const MAX_SIDE_PX = 1200;

// Файл тримаємо в пам'яті: на диск пишемо вже стиснуту версію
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

  const filename = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}.webp`;
  try {
    await sharp(file.buffer)
      .rotate() // повертаємо за EXIF, щоб фото з телефона не лежали боком
      .resize({ width: MAX_SIDE_PX, height: MAX_SIDE_PX, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toFile(path.join(UPLOADS_DIR, filename));
  } catch (err) {
    throw new HttpError(400, 'Не вдалося прочитати зображення. Спробуйте JPG або PNG');
  }
  return `/uploads/${filename}`;
}

// Шлях до файлу на диску для /uploads/..., або null для зовнішніх посилань
const localImagePath = (url) => {
  if (typeof url !== 'string' || !url.startsWith('/uploads/')) return null;
  const filePath = path.join(UPLOADS_DIR, path.basename(url));
  return filePath;
};

const localImageExists = (url) => {
  const filePath = localImagePath(url);
  return Boolean(filePath && fs.existsSync(filePath));
};

// Видаляє файл фото, якщо він більше ніде не використовується
async function deleteImageIfUnused(db, url) {
  const filePath = localImagePath(url);
  if (!filePath) return;

  const used = await db.query('SELECT 1 FROM products WHERE image_url = $1 LIMIT 1', [url]);
  if (used.rows.length > 0) return;

  try {
    await fs.promises.unlink(filePath);
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Failed to delete image:', err);
  }
}

module.exports = {
  UPLOADS_DIR,
  MAX_UPLOAD_MB,
  imageUpload,
  saveProductImage,
  localImageExists,
  deleteImageIfUnused,
};
