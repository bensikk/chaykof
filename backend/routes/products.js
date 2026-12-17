const express = require('express');
const multer = require('multer');
const pool = require('../config/database');
const { withTransaction } = require('../config/database');
const { verifyToken, isAdmin } = require('../middleware/auth');
const { HttpError, asyncHandler, toPositiveInt, parseId } = require('../utils/http');
const { imageUpload, saveProductImage, deleteImageIfUnused, MAX_UPLOAD_MB } = require('../services/images');

const router = express.Router();


const PRODUCT_SELECT = `
  SELECT
    p.id, p.name, p.description, p.image_url, p.available, p.labels, p.source,
    COALESCE(dv.price, p.price) AS price,
    c.id AS category_id,
    c.name AS category_name,
    json_agg(
      json_build_object(
        'id', pv.id,
        'label', pv.label,
        'grams', pv.grams,
        'price', pv.price,
        'is_default', pv.is_default
      ) ORDER BY pv.price
    ) FILTER (WHERE pv.id IS NOT NULL) AS variants
  FROM products p
  JOIN categories c ON p.category_id = c.id
  LEFT JOIN product_variants pv ON pv.product_id = p.id
  LEFT JOIN product_variants dv ON dv.product_id = p.id AND dv.is_default = true`;

const PRODUCT_GROUP_BY = 'GROUP BY p.id, c.id, dv.price';

const LABEL_TYPES = ['new', 'spicy', 'middle-spicy', 'vegetarian', 'vegan'];
const POPULAR_DAYS = 30;
const POPULAR_LIMIT = 8;

const toPrice = (value) => {
  const n = Number(value);
  return value !== '' && value !== null && Number.isFinite(n) && n >= 0 ? n : null;
};

// Перевіряє дані товару з форми адмінки
const parseProductBody = (body) => {
  const name = body.name?.trim();
  const price = toPrice(body.price);
  const categoryId = toPositiveInt(body.category_id);

  if (!name) throw new HttpError(400, 'Назва товару обов\'язкова');
  if (price === null) throw new HttpError(400, 'Некоректна ціна');
  if (!categoryId) throw new HttpError(400, 'Оберіть категорію');

  return {
    name,
    description: body.description?.trim() || null,
    price,
    categoryId,
    imageUrl: body.image_url?.trim() || null,
    available: body.available !== false,
    labels: Array.isArray(body.labels) ? [...new Set(body.labels.filter((l) => LABEL_TYPES.includes(l)))] : [],
    variants: normalizeVariants(body.variants, price),
  };
};

// Хоча б один варіант і рівно один за замовчуванням
const normalizeVariants = (variants, basePrice) => {
  const list = Array.isArray(variants) ? variants : [];
  if (list.length === 0) {
    return [{ id: null, label: 'Стандарт', grams: null, price: basePrice, isDefault: true }];
  }

  let defaultIndex = list.findIndex((v) => v.is_default === true);
  if (defaultIndex === -1) defaultIndex = 0;

  return list.map((v, i) => {
    const price = toPrice(v.price);
    if (price === null) throw new HttpError(400, 'Некоректна ціна варіанту');
    return {
      id: toPositiveInt(v.id),
      label: v.label?.trim() || 'Варіант',
      grams: toPositiveInt(v.grams),
      price,
      isDefault: i === defaultIndex,
    };
  });
};

// Зберігає варіанти товару. Наявні оновлюємо за id, а не перестворюємо,
// щоб id у кошиках покупців лишались дійсними.
const saveVariants = async (client, productId, variants) => {
  const existing = await client.query('SELECT id FROM product_variants WHERE product_id = $1', [productId]);
  const existingIds = new Set(existing.rows.map((r) => r.id));
  const keptIds = [];

  // Знімаємо прапорець, щоб не порушити унікальний індекс «один дефолтний варіант»
  await client.query('UPDATE product_variants SET is_default = false WHERE product_id = $1', [productId]);

  for (const v of variants) {
    if (v.id && existingIds.has(v.id)) {
      await client.query(
        'UPDATE product_variants SET label = $1, grams = $2, price = $3, is_default = $4 WHERE id = $5',
        [v.label, v.grams, v.price, v.isDefault, v.id]
      );
      keptIds.push(v.id);
    } else {
      const inserted = await client.query(
        `INSERT INTO product_variants (product_id, label, grams, price, is_default)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [productId, v.label, v.grams, v.price, v.isDefault]
      );
      keptIds.push(inserted.rows[0].id);
    }
  }

  await client.query(
    'DELETE FROM product_variants WHERE product_id = $1 AND NOT (id = ANY($2::int[]))',
    [productId, keptIds]
  );
};

// Список товарів
router.get('/', asyncHandler(async (req, res) => {
  const conditions = [];
  const params = [];

  if (req.query.category !== undefined) {
    params.push(parseId(req.query.category, 'Category not found'));
    conditions.push(`p.category_id = $${params.length}`);
  }
  if (req.query.available === 'true') {
    conditions.push('p.available = true');
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await pool.query(
    `${PRODUCT_SELECT} ${where} ${PRODUCT_GROUP_BY} ORDER BY c.position, c.name, p.position, p.id`,
    params
  );
  res.json(result.rows);
}));

// Популярне: найчастіше замовлювані доступні товари за останні 30 днів
router.get('/popular', asyncHandler(async (req, res) => {
  const result = await pool.query(
    `WITH top AS (
       SELECT oi.product_id, SUM(oi.quantity) AS ordered
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.status <> 'cancelled' AND o.created_at >= NOW() - make_interval(days => $1)
       GROUP BY oi.product_id
     )
     ${PRODUCT_SELECT}
     JOIN top ON top.product_id = p.id
     WHERE p.available = true
     ${PRODUCT_GROUP_BY}, top.ordered
     ORDER BY top.ordered DESC, p.name
     LIMIT $2`,
    [POPULAR_DAYS, POPULAR_LIMIT]
  );
  res.json(result.rows);
}));

// Завантаження фото для форми товару (адмін): повертає адресу, яку потім зберігає форма
router.post('/upload', verifyToken, isAdmin, imageUpload, asyncHandler(async (req, res) => {
  const url = await saveProductImage(req.file);
  res.json({ success: true, url });
}));

// Фото одразу для товару (адмін): швидке додавання зі списку товарів
router.post('/:id/image', verifyToken, isAdmin, imageUpload, asyncHandler(async (req, res) => {
  const productId = parseId(req.params.id, 'Product not found');
  const current = await pool.query('SELECT image_url FROM products WHERE id = $1', [productId]);
  if (current.rows.length === 0) {
    throw new HttpError(404, 'Product not found');
  }

  const url = await saveProductImage(req.file);
  await pool.query(
    'UPDATE products SET image_url = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
    [url, productId]
  );
  await deleteImageIfUnused(pool, current.rows[0].image_url);
  res.json({ message: 'Фото збережено', image_url: url });
}));

// Прибрати фото товару (адмін)
router.delete('/:id/image', verifyToken, isAdmin, asyncHandler(async (req, res) => {
  const productId = parseId(req.params.id, 'Product not found');
  const current = await pool.query('SELECT image_url FROM products WHERE id = $1', [productId]);
  if (current.rows.length === 0) {
    throw new HttpError(404, 'Product not found');
  }

  await pool.query(
    'UPDATE products SET image_url = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = $1',
    [productId]
  );
  await deleteImageIfUnused(pool, current.rows[0].image_url);
  res.json({ message: 'Фото прибрано' });
}));

// Один товар
router.get('/:id', asyncHandler(async (req, res) => {
  const productId = parseId(req.params.id, 'Product not found');
  const result = await pool.query(`${PRODUCT_SELECT} WHERE p.id = $1 ${PRODUCT_GROUP_BY}`, [productId]);

  if (result.rows.length === 0) {
    throw new HttpError(404, 'Product not found');
  }
  res.json(result.rows[0]);
}));

// Додавання товару (адмін)
router.post('/', verifyToken, isAdmin, asyncHandler(async (req, res) => {
  const data = parseProductBody(req.body);

  const product = await withTransaction(async (client) => {
    const result = await client.query(
      `INSERT INTO products (name, description, price, category_id, image_url, available, labels, source)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'manual') RETURNING *`,
      [data.name, data.description, data.price, data.categoryId, data.imageUrl, data.available, data.labels]
    );
    await saveVariants(client, result.rows[0].id, data.variants);
    return result.rows[0];
  });

  res.status(201).json({ message: 'Product created successfully', product });
}));

// Оновлення товару (адмін)
router.put('/:id', verifyToken, isAdmin, asyncHandler(async (req, res) => {
  const productId = parseId(req.params.id, 'Product not found');
  const data = parseProductBody(req.body);

  const previous = await pool.query('SELECT image_url FROM products WHERE id = $1', [productId]);

  const product = await withTransaction(async (client) => {
    const result = await client.query(
      `UPDATE products
       SET name = $1, description = $2, price = $3, category_id = $4,
           image_url = $5, available = $6, labels = $7, updated_at = CURRENT_TIMESTAMP
       WHERE id = $8 RETURNING *`,
      [data.name, data.description, data.price, data.categoryId, data.imageUrl, data.available, data.labels, productId]
    );
    if (result.rows.length === 0) {
      throw new HttpError(404, 'Product not found');
    }
    await saveVariants(client, productId, data.variants);
    return result.rows[0];
  });

  // Якщо фото замінили, старий файл більше не потрібен
  if (previous.rows[0]?.image_url !== product.image_url) {
    await deleteImageIfUnused(pool, previous.rows[0]?.image_url);
  }

  res.json({ message: 'Product updated successfully', product });
}));

// Видалення товару (адмін).
// Товар, який уже є в замовленнях, не видаляємо, а ховаємо: інакше зламається історія замовлень.
router.delete('/:id', verifyToken, isAdmin, asyncHandler(async (req, res) => {
  const productId = parseId(req.params.id, 'Product not found');

  try {
    const result = await pool.query('DELETE FROM products WHERE id = $1 RETURNING image_url', [productId]);
    if (result.rows.length === 0) {
      throw new HttpError(404, 'Product not found');
    }
    await deleteImageIfUnused(pool, result.rows[0].image_url);
    res.json({ message: 'Товар видалено', hidden: false });
  } catch (err) {
    if (err.code !== '23503') throw err; // 23503 — на товар посилаються замовлення

    await pool.query(
      'UPDATE products SET available = false, updated_at = CURRENT_TIMESTAMP WHERE id = $1',
      [productId]
    );
    res.json({ message: 'Товар є в замовленнях, тому його приховано (недоступний)', hidden: true });
  }
}));

// Помилки multer
router.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE'
      ? `Файл занадто великий. Максимум ${MAX_UPLOAD_MB}MB`
      : `Помилка завантаження файлу: ${err.message}`;
    return next(new HttpError(400, message));
  }
  next(err);
});

module.exports = router;
