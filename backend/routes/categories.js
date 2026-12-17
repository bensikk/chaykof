const express = require('express');
const pool = require('../config/database');
const { HttpError, asyncHandler, parseId } = require('../utils/http');

const router = express.Router();

// Усі категорії
router.get('/', asyncHandler(async (req, res) => {
  const result = await pool.query('SELECT * FROM categories ORDER BY position, name');
  res.json(result.rows);
}));

// Одна категорія з доступними товарами
router.get('/:id', asyncHandler(async (req, res) => {
  const categoryId = parseId(req.params.id, 'Category not found');

  const categoryResult = await pool.query('SELECT * FROM categories WHERE id = $1', [categoryId]);
  if (categoryResult.rows.length === 0) {
    throw new HttpError(404, 'Category not found');
  }

  const productsResult = await pool.query(
    'SELECT * FROM products WHERE category_id = $1 AND available = true',
    [categoryId]
  );

  res.json({ category: categoryResult.rows[0], products: productsResult.rows });
}));

module.exports = router;
