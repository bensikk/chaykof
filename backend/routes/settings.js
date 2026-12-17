const express = require('express');
const pool = require('../config/database');
const { asyncHandler } = require('../utils/http');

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

// Інформація про кафе: контакти, Wi-Fi, години роботи і чи відкрито зараз
router.get('/cafe', asyncHandler(async (req, res) => {
  const result = await pool.query("SELECT value FROM settings WHERE key = 'cafe_info'");
  const info = { ...DEFAULT_CAFE_INFO, ...(result.rows[0]?.value || {}) };
  res.json({ ...info, ...getOpenStatus(info) });
}));

module.exports = router;
