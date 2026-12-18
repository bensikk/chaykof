const express = require('express');
const jwt = require('jsonwebtoken');
const pool = require('../config/database');
const { verifyToken, isManagerOrAdmin } = require('../middleware/auth');
const { HttpError, asyncHandler, parseId } = require('../utils/http');

const router = express.Router();

const MAX_COMMENT_LENGTH = 1000;

// Відгук може залишити і гість без акаунта; якщо користувач увійшов, прив'язуємо відгук до нього
const optionalUserId = (req) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return null;
  try {
    return jwt.verify(token, process.env.JWT_SECRET).id;
  } catch {
    return null;
  }
};

// Залишити відгук
router.post('/', asyncHandler(async (req, res) => {
  const rating = Number(req.body.rating);
  const comment = req.body.comment?.trim() || null;
  const name = req.body.name?.trim().slice(0, 255) || null;
  const phone = req.body.phone?.trim().slice(0, 20) || null;

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new HttpError(400, 'Оцінка має бути від 1 до 5');
  }
  if (comment && comment.length > MAX_COMMENT_LENGTH) {
    throw new HttpError(400, `Відгук задовгий (максимум ${MAX_COMMENT_LENGTH} символів)`);
  }

  await pool.query(
    'INSERT INTO feedback (user_id, name, phone, rating, comment) VALUES ($1, $2, $3, $4, $5)',
    [optionalUserId(req), name, phone, rating, comment]
  );
  res.status(201).json({ message: 'Дякуємо за відгук!' });
}));

// Усі відгуки (менеджер/адмін)
router.get('/', verifyToken, isManagerOrAdmin, asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT f.*, u.name AS user_name, u.phone AS user_phone
     FROM feedback f LEFT JOIN users u ON u.id = f.user_id
     ORDER BY f.created_at DESC`
  );
  res.json(result.rows);
}));

// Позначити відгук прочитаним
router.patch('/:id/read', verifyToken, isManagerOrAdmin, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'Feedback not found');
  const result = await pool.query('UPDATE feedback SET is_read = true WHERE id = $1 RETURNING id', [id]);
  if (result.rows.length === 0) {
    throw new HttpError(404, 'Feedback not found');
  }
  res.json({ message: 'OK' });
}));

// Видалити відгук (наприклад, спам)
router.delete('/:id', verifyToken, isManagerOrAdmin, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'Feedback not found');
  const result = await pool.query('DELETE FROM feedback WHERE id = $1 RETURNING id', [id]);
  if (result.rows.length === 0) {
    throw new HttpError(404, 'Feedback not found');
  }
  res.json({ message: 'OK' });
}));

module.exports = router;
