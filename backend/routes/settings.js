const express = require('express');
const pool = require('../config/database');
const { verifyToken, isAdmin } = require('../middleware/auth');
const { HttpError, asyncHandler } = require('../utils/http');
const { ordersEnabled } = require('../config/features');

const router = express.Router();

// Поки меню ще не імпортували з choiceqr
const DEFAULT_CAFE_INFO = {
  name: 'Сімейне кафе CHAYKOF & LOFT BAR',
  phone: '0962596128',
  address: 'вулиця Центральна, Сахновщина, Харківська область',
  mapUrl: 'https://maps.app.goo.gl/N2jXVjJb53sT6X2r7',
  instagram: 'https://www.instagram.com/chaykof_official/',
  facebook: 'https://www.facebook.com/profile.php?id=100051160608109',
  wifi: null,
  timezone: 'Europe/Kyiv',
  workTime: [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, active: true, from: '07:45', till: '22:00' })),
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// День тижня і час «зараз» у часовому поясі кафе
const nowInTimezone = (timezone) => {
  const format = (timeZone) => new Intl.DateTimeFormat('en-GB', {
    timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date());

  let parts;
  try {
    parts = format(timezone);
  } catch {
    parts = format('Europe/Kyiv');
  }
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return { day: WEEKDAYS.indexOf(get('weekday')), time: `${get('hour')}:${get('minute')}` };
};

const getOpenStatus = (info) => {
  const now = nowInTimezone(info.timezone);
  const today = info.workTime.find((d) => d.day === now.day);
  const openNow = Boolean(today?.active && today.from && today.till && now.time >= today.from && now.time < today.till);
  return { openNow, today: today?.active ? { from: today.from, till: today.till } : null };
};

// cafe_info оновлює імпорт з choiceqr, cafe_info_admin — адмін.
// Те, що вписав адмін, важливіше: імпорт його не перезапише.
const loadSettings = async () => {
  const result = await pool.query(
    "SELECT key, value FROM settings WHERE key IN ('cafe_info', 'cafe_info_admin')"
  );
  const byKey = Object.fromEntries(result.rows.map((r) => [r.key, r.value || {}]));
  return { imported: byKey.cafe_info || {}, admin: byKey.cafe_info_admin || {} };
};

const TEXT_FIELDS = { name: 120, phone: 40, address: 300, wifi: 120 };
const URL_FIELDS = ['mapUrl', 'instagram', 'facebook'];
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

// Порожнє поле означає «брати з choiceqr»
const parseAdminInfo = (body = {}) => {
  const info = {};

  for (const [field, maxLength] of Object.entries(TEXT_FIELDS)) {
    const value = typeof body[field] === 'string' ? body[field].trim() : '';
    if (value.length > maxLength) {
      throw new HttpError(400, `Поле «${field}» задовге (максимум ${maxLength} символів)`);
    }
    if (value) info[field] = value;
  }

  for (const field of URL_FIELDS) {
    const value = typeof body[field] === 'string' ? body[field].trim() : '';
    if (!value) continue;
    if (!/^https?:\/\/\S+$/.test(value) || value.length > 500) {
      throw new HttpError(400, `Посилання «${field}» має починатися з http:// або https://`);
    }
    info[field] = value;
  }

  if (body.workTime != null) {
    if (!Array.isArray(body.workTime) || body.workTime.length !== 7) {
      throw new HttpError(400, 'Графік роботи має містити 7 днів');
    }
    const days = new Set();
    info.workTime = body.workTime.map((d) => {
      const day = Number(d?.day);
      if (!Number.isInteger(day) || day < 0 || day > 6 || days.has(day)) {
        throw new HttpError(400, 'Невірний день у графіку роботи');
      }
      days.add(day);
      const active = Boolean(d.active);
      if (active && (!TIME_REGEX.test(d.from) || !TIME_REGEX.test(d.till))) {
        throw new HttpError(400, 'Час роботи вкажіть у форматі ГГ:ХХ');
      }
      return { day, active, from: active ? d.from : null, till: active ? d.till : null };
    });
  }

  return info;
};

// Інформація про кафе: контакти, Wi-Fi, години роботи і чи відкрито зараз
router.get('/cafe', asyncHandler(async (req, res) => {
  const { imported, admin } = await loadSettings();
  const info = { ...DEFAULT_CAFE_INFO, ...imported, ...admin };
  res.json({ ...info, ...getOpenStatus(info), ordersEnabled });
}));

// Для форми в адмінці: що вписав адмін і що прийшло з choiceqr
router.get('/cafe/admin', verifyToken, isAdmin, asyncHandler(async (req, res) => {
  const { imported, admin } = await loadSettings();
  res.json({ admin, imported: { ...DEFAULT_CAFE_INFO, ...imported } });
}));

router.put('/cafe', verifyToken, isAdmin, asyncHandler(async (req, res) => {
  const info = parseAdminInfo(req.body);
  await pool.query(
    `INSERT INTO settings (key, value, updated_at) VALUES ('cafe_info_admin', $1, CURRENT_TIMESTAMP)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP`,
    [JSON.stringify(info)]
  );
  res.json({ message: 'Інформацію збережено', admin: info });
}));

module.exports = router;
