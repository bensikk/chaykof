const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/database');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

const normalizePhone = (value) => {
  const trimmed = value?.trim() || '';
  if (/^0\d{9}$/.test(trimmed)) {
    return `+38${trimmed}`;
  }
  return trimmed;
};

const buildPhoneCandidates = (value) => {
  const candidates = new Set();
  const trimmed = value?.trim() || '';

  if (!trimmed) {
    return [];
  }

  candidates.add(trimmed);

  const normalized = normalizePhone(trimmed);
  if (normalized) {
    candidates.add(normalized);
  }

  if (/^\+380\d{9}$/.test(normalized)) {
    candidates.add(`0${normalized.slice(4)}`);
  }

  return Array.from(candidates);
};

// Реєстрація
router.post('/register', async (req, res) => {
  try {
    const { username, phone, password, name } = req.body;
    const normalizedUsername = username?.trim();
    const normalizedPhone = normalizePhone(phone);
    const normalizedName = name?.trim();
    const phoneRegex = /^\+380\d{9}$/;

    if (!normalizedUsername || !password || !normalizedPhone || !normalizedName) {
      return res.status(400).json({ error: 'Всі поля обов\'язкові' });
    }

    if (password.length < 6) {
      return res.status(400).json({ 
        error: 'Пароль повинен містити мінімум 6 символів' 
      });
    }

    if (!phoneRegex.test(normalizedPhone)) {
      return res.status(400).json({ error: 'Формат номера: +380XXXXXXXXX або 0XXXXXXXXX (10 цифр)' });
    }

    // Перевірка на наявність користувача
    const usernameExists = await pool.query(
      'SELECT id FROM users WHERE username = $1',
      [normalizedUsername]
    );

    if (usernameExists.rows.length > 0) {
      return res.status(400).json({ error: 'Цей логін вже займаний' });
    }

    const phoneExists = await pool.query(
      'SELECT id FROM users WHERE phone = $1',
      [normalizedPhone]
    );

    if (phoneExists.rows.length > 0) {
      return res.status(400).json({ error: 'Цей номер телефону вже зареєстрований' });
    }

    // Хешування пароля
    const hashedPassword = await bcrypt.hash(password, 10);

    // Вставка користувача
    const result = await pool.query(
      'INSERT INTO users (username, phone, password, name, role) VALUES ($1, $2, $3, $4, $5) RETURNING id, username, phone, name, role',
      [normalizedUsername, normalizedPhone, hashedPassword, normalizedName, 'user']
    );

    res.status(201).json({
      message: 'Користувач успішно зареєстрований',
      user: result.rows[0]
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Логін
router.post('/login', async (req, res) => {
  try {
    const { username, login, phone, password } = req.body;
    const loginValue = username?.trim() || login?.trim() || phone?.trim();
    const phoneCandidates = buildPhoneCandidates(loginValue);
    const rawDigits = (loginValue || '').replace(/\D/g, '');
    const digitsCandidates = new Set();

    if (rawDigits) {
      digitsCandidates.add(rawDigits);
      if (rawDigits.length === 10 && rawDigits.startsWith('0')) {
        digitsCandidates.add(`380${rawDigits.slice(1)}`);
      }
      if (rawDigits.length === 12 && rawDigits.startsWith('380')) {
        digitsCandidates.add(`0${rawDigits.slice(3)}`);
      }
    }

    if (!loginValue || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const result = await pool.query(
      'SELECT * FROM users WHERE username = $1 OR phone = ANY($2) OR regexp_replace(phone, \'\\D\', \'\', \'g\') = ANY($3)',
      [loginValue, phoneCandidates, Array.from(digitsCandidates)]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = result.rows[0];
    const validPassword = await bcrypt.compare(password, user.password);

    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, phone: user.phone, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRE }
    );

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        username: user.username,
        phone: user.phone,
        name: user.name,
        role: user.role
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Отримання профілю
router.get('/profile', verifyToken, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, username, phone, name, role FROM users WHERE id = $1',
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
