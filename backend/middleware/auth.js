const jwt = require('jsonwebtoken');
const pool = require('../config/database');

// Перевірка JWT токена
const verifyToken = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

// Перевірка ролі. Роль читаємо з БД, а не з токена, щоб зміна ролі діяла одразу.
const requireRole = (...roles) => async (req, res, next) => {
  try {
    const result = await pool.query('SELECT role FROM users WHERE id = $1', [req.user.id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (!roles.includes(result.rows[0].role)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    next();
  } catch (err) {
    next(err);
  }
};

module.exports = {
  verifyToken,
  isAdmin: requireRole('admin'),
  isManagerOrAdmin: requireRole('manager', 'admin'),
};
