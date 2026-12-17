const express = require('express');
const pool = require('../config/database');
const { withTransaction } = require('../config/database');
const { verifyToken, isManagerOrAdmin } = require('../middleware/auth');
const { HttpError, asyncHandler, toPositiveInt, parseId } = require('../utils/http');
const { ordersEnabled } = require('../config/features');

const router = express.Router();

const MAX_ITEM_QUANTITY = 99;
const ORDER_STATUSES = ['pending', 'accepted', 'preparing', 'ready', 'completed', 'cancelled'];

// Спільна частина запитів: замовлення разом із позиціями
const ORDER_ITEMS_JSON = `
  COALESCE(
    json_agg(
      json_build_object(
        'id', oi.id,
        'product_id', oi.product_id,
        'variant_id', oi.variant_id,
        'variant_label', oi.variant_label,
        'variant_grams', oi.variant_grams,
        'quantity', oi.quantity,
        'price', oi.price,
        'product_name', p.name
      ) ORDER BY oi.id
    ) FILTER (WHERE oi.id IS NOT NULL),
    '[]'
  ) AS items`;

const ORDER_ITEMS_JOIN = `
  LEFT JOIN order_items oi ON o.id = oi.order_id
  LEFT JOIN products p ON oi.product_id = p.id`;

// Перевіряє позиції з тіла запиту і приводить їх до чисел
const parseItems = (items) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new HttpError(400, 'Items are required');
  }

  return items.map((item) => {
    const productId = toPositiveInt(item?.product_id);
    const quantity = toPositiveInt(item?.quantity);
    const hasVariant = item?.variant_id !== undefined && item?.variant_id !== null && item?.variant_id !== '';
    const variantId = hasVariant ? toPositiveInt(item.variant_id) : null;

    if (!productId) {
      throw new HttpError(400, 'Invalid product_id');
    }
    if (hasVariant && !variantId) {
      throw new HttpError(400, 'Invalid variant_id');
    }
    if (!quantity || quantity > MAX_ITEM_QUANTITY) {
      throw new HttpError(400, `Quantity must be an integer from 1 to ${MAX_ITEM_QUANTITY}`);
    }

    return { productId, variantId, quantity };
  });
};

// Ціна позиції: обраний варіант, інакше варіант за замовчуванням, інакше базова ціна товару
const resolveItem = async (client, { productId, variantId, quantity }) => {
  const productResult = await client.query(
    'SELECT id, price FROM products WHERE id = $1 AND available = true',
    [productId]
  );
  if (productResult.rows.length === 0) {
    throw new HttpError(404, `Product ${productId} not found or unavailable`);
  }

  const variantResult = variantId
    ? await client.query(
        'SELECT id, price, label, grams FROM product_variants WHERE id = $1 AND product_id = $2',
        [variantId, productId]
      )
    : await client.query(
        `SELECT id, price, label, grams FROM product_variants
         WHERE product_id = $1 ORDER BY is_default DESC, id LIMIT 1`,
        [productId]
      );

  if (variantId && variantResult.rows.length === 0) {
    throw new HttpError(404, `Variant ${variantId} not found for product ${productId}`);
  }

  const variant = variantResult.rows[0];
  return {
    productId,
    variantId: variant?.id ?? null,
    label: variant?.label ?? null,
    grams: variant?.grams ?? null,
    price: variant ? variant.price : productResult.rows[0].price,
    quantity,
  };
};

// Створення замовлення
router.post('/', verifyToken, asyncHandler(async (req, res) => {
  if (!ordersEnabled) {
    throw new HttpError(403, 'Онлайн-замовлення зараз вимкнені');
  }
  const { order_type, table_number } = req.body;
  const items = parseItems(req.body.items);

  const orderType = order_type === 'dine_in' ? 'dine_in' : 'takeaway';
  const tableNumber = orderType === 'dine_in' && table_number ? String(table_number).trim() : null;

  if (orderType === 'dine_in' && !tableNumber) {
    throw new HttpError(400, 'Table number is required for dine-in orders');
  }

  const order = await withTransaction(async (client) => {
    const userResult = await client.query('SELECT phone FROM users WHERE id = $1', [req.user.id]);
    if (userResult.rows.length === 0) {
      throw new HttpError(404, 'User not found');
    }

    const prepared = [];
    for (const item of items) {
      prepared.push(await resolveItem(client, item));
    }

    // Рахуємо в копійках, щоб не накопичувати похибку дробових чисел
    const totalCents = prepared.reduce(
      (sum, item) => sum + Math.round(Number(item.price) * 100) * item.quantity,
      0
    );

    const orderResult = await client.query(
      `INSERT INTO orders (user_id, total_price, status, phone, order_type, table_number)
       VALUES ($1, $2, 'pending', $3, $4, $5) RETURNING *`,
      [req.user.id, (totalCents / 100).toFixed(2), userResult.rows[0].phone, orderType, tableNumber]
    );
    const newOrder = orderResult.rows[0];

    for (const item of prepared) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, variant_id, variant_label, variant_grams, quantity, price)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [newOrder.id, item.productId, item.variantId, item.label, item.grams, item.quantity, item.price]
      );
    }

    return newOrder;
  });

  res.status(201).json({ message: 'Order created successfully', order });
}));

// Усі замовлення (менеджер/адмін). Має стояти перед /:id
router.get('/all', verifyToken, isManagerOrAdmin, asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT o.*, u.name AS user_name, u.username AS user_login, u.phone AS user_phone, ${ORDER_ITEMS_JSON}
     FROM orders o
     JOIN users u ON o.user_id = u.id
     ${ORDER_ITEMS_JOIN}
     GROUP BY o.id, u.name, u.username, u.phone
     ORDER BY o.created_at DESC`
  );
  res.json(result.rows);
}));

// Замовлення поточного користувача
router.get('/', verifyToken, asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT o.*, ${ORDER_ITEMS_JSON}
     FROM orders o
     ${ORDER_ITEMS_JOIN}
     WHERE o.user_id = $1
     GROUP BY o.id
     ORDER BY o.created_at DESC`,
    [req.user.id]
  );
  res.json(result.rows);
}));

// Одне замовлення поточного користувача
router.get('/:id', verifyToken, asyncHandler(async (req, res) => {
  const orderId = parseId(req.params.id, 'Order not found');
  const result = await pool.query(
    `SELECT o.*, ${ORDER_ITEMS_JSON}
     FROM orders o
     ${ORDER_ITEMS_JOIN}
     WHERE o.id = $1 AND o.user_id = $2
     GROUP BY o.id`,
    [orderId, req.user.id]
  );

  if (result.rows.length === 0) {
    throw new HttpError(404, 'Order not found');
  }
  res.json(result.rows[0]);
}));

// Зміна статусу (менеджер/адмін)
router.patch('/:id/status', verifyToken, isManagerOrAdmin, asyncHandler(async (req, res) => {
  const orderId = parseId(req.params.id, 'Order not found');
  const { status } = req.body;

  if (!ORDER_STATUSES.includes(status)) {
    throw new HttpError(400, 'Invalid status');
  }

  const result = await pool.query(
    `UPDATE orders SET status = $1, updated_at = CURRENT_TIMESTAMP
     WHERE id = $2 RETURNING *`,
    [status, orderId]
  );

  if (result.rows.length === 0) {
    throw new HttpError(404, 'Order not found');
  }
  res.json({ message: 'Order status updated successfully', order: result.rows[0] });
}));

module.exports = router;
