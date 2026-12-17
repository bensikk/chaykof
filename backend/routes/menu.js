const express = require('express');
const { verifyToken, isAdmin } = require('../middleware/auth');
const { asyncHandler } = require('../utils/http');
const { importMenu, getLastSync, CHOICEQR_URL } = require('../services/menuImport');

const router = express.Router();

// Коли і з яким результатом меню востаннє імпортували з choiceqr
router.get('/sync', verifyToken, isAdmin, asyncHandler(async (req, res) => {
  res.json({ source: CHOICEQR_URL, last: await getLastSync() });
}));

// Імпортувати меню з choiceqr зараз
router.post('/sync', verifyToken, isAdmin, asyncHandler(async (req, res) => {
  try {
    const stats = await importMenu();
    res.json({ message: 'Меню оновлено з choiceqr', stats });
  } catch (err) {
    console.error('Menu import failed:', err);
    // Помилка мережі або формату choiceqr — не внутрішня помилка сервера, показуємо текст адміну
    res.status(502).json({ error: `Не вдалося оновити меню: ${err.message}` });
  }
}));

module.exports = router;
