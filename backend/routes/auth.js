const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/database');
const { verifyToken } = require('../middleware/auth');
const { HttpError, asyncHandler } = require('../utils/http');
const { ordersEnabled } = require('../config/features');

const router = express.Router();

const PHONE_REGEX = /^\+380\d{9}$/;

// 0XXXXXXXXX -> +380XXXXXXXXX
const normalizePhone = (value) => {
  const trimmed = value?.trim() || '';
  return /^0\d{9}$/.test(trimmed) ? `+38${trimmed}` : trimmed;
};

// Номер з логіну у вигляді лише цифр, у форматі 380XXXXXXXXX
const phoneDigits = (value) => {
  const digits = (value || '').replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('0')) return `38${digits}`;
  if (digits.length === 12 && digits.startsWith('380')) return digits;
  return null;
};

// Реєстрація
// Акаунти гостям потрібні лише для замовлень
router.post('/register', asyncHandler(async (req, res) => {
  if (!ordersEnabled) {
    throw new HttpError(403, 'Реєстрація зараз недоступна');
  }
  const { password } = req.body;
  const username = req.body.username?.trim();
  const name = req.body.name?.trim();
  const phone = normalizePhone(req.body.phone);

  if (!username || !password || !phone || !name) {
    throw new HttpError(400, 'Всі поля обов\'язкові');
  }
  if (password.length < 6) {
    throw new HttpError(400, 'Пароль повинен містити мінімум 6 символів');
  }
  if (!PHONE_REGEX.test(phone)) {
    throw new HttpError(400, 'Формат номера: +380XXXXXXXXX або 0XXXXXXXXX (10 цифр)');
  }

  const existing = await pool.query(
    'SELECT username, phone FROM users WHERE username = $1 OR phone = $2',
    [username, phone]
  );
  if (existing.rows.some((u) => u.username === username)) {
    throw new HttpError(400, 'Цей логін вже займаний');
  }
  if (existing.rows.length > 0) {
    throw new HttpError(400, 'Цей номер телефону вже зареєстрований');
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  try {
    const result = await pool.query(
      `INSERT INTO users (username, phone, password, name, role)
       VALUES ($1, $2, $3, $4, 'user') RETURNING id, username, phone, name, role`,
      [username, phone, hashedPassword, name]
    );
    res.status(201).json({ message: 'Користувач успішно зареєстрований', user: result.rows[0] });
  } catch (err) {
    // Хтось зареєструвався з тими ж даними між перевіркою і вставкою
    if (err.code === '23505') {
      throw new HttpError(400, 'Цей логін або номер телефону вже зареєстрований');
    }
    throw err;
  }
}));

// Вхід за логіном або номером телефону
router.post('/login', asyncHandler(async (req, res) => {
  const { password } = req.body;
  const loginValue = req.body.username?.trim();

  if (!loginValue || !password) {
    throw new HttpError(400, 'Username and password are required');
  }

  const result = await pool.query(
    `SELECT * FROM users
     WHERE username = $1 OR regexp_replace(phone, '\\D', '', 'g') = $2
     ORDER BY (username = $1) DESC
     LIMIT 1`,
    [loginValue, phoneDigits(loginValue)]
  );

  const user = result.rows[0];
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new HttpError(401, 'Invalid credentials');
  }

  const token = jwt.sign(
    { id: user.id, username: user.username, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '7d' }
  );

  res.json({
    message: 'Login successful',
    token,
    user: { id: user.id, username: user.username, phone: user.phone, name: user.name, role: user.role },
  });
}));

// Профіль поточного користувача
router.get('/profile', verifyToken, asyncHandler(async (req, res) => {
  const result = await pool.query(
    'SELECT id, username, phone, name, role FROM users WHERE id = $1',
    [req.user.id]
  );

  if (result.rows.length === 0) {
    throw new HttpError(404, 'User not found');
  }
  res.json(result.rows[0]);
}));

module.exports = router;
