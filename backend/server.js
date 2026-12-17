// Локальний запуск (npm start). На Vercel сервер запускає api/index.js.
let app;
try {
  app = require('./app');
} catch (err) {
  console.error(`✗ ${err.message}`);
  process.exit(1);
}

const PORT = process.env.PORT || 5000;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`✓ Server is running on http://localhost:${PORT}`);
  startMenuAutoSync();
});

// Автоматичне оновлення меню з choiceqr кожні MENU_SYNC_HOURS годин (0 або порожньо — вимкнено).
// На Vercel замість цього працює щоденний cron (vercel.json).
function startMenuAutoSync() {
  const hours = Number(process.env.MENU_SYNC_HOURS);
  if (!(hours > 0)) return;

  const { importMenu } = require('./services/menuImport');
  const sync = () => importMenu()
    .then((s) => console.log(`✓ Меню оновлено з choiceqr: +${s.productsCreated}, оновлено ${s.productsUpdated}, приховано ${s.productsHidden}`))
    .catch((err) => console.error('✗ Автооновлення меню не вдалося:', err.message));

  console.log(`✓ Автооновлення меню з choiceqr кожні ${hours} год`);
  setTimeout(sync, 10 * 1000);
  setInterval(sync, hours * 60 * 60 * 1000);
}
