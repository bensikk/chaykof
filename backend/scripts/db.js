// Робота з базою даних:
//   npm run db:create   — створити базу DB_NAME, якщо її немає
//   npm run db:setup    — створити таблиці з нуля (database/setup.sql). УВАГА: видаляє всі дані!
//   npm run db:migrate  — оновити стару базу (database/migrate_*.sql), дані зберігаються
//   npm run menu:import — завантажити актуальне меню й інформацію про кафе з choiceqr
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

const DATABASE_DIR = path.join(__dirname, '..', '..', 'database');

const { connectionConfig } = require('../config/database');

// database — лише для локальної бази (create підключається до службової postgres)
const connect = async (database) => {
  const config = connectionConfig();
  const client = new Client(database && !process.env.DATABASE_URL ? { ...config, database } : config);
  await client.connect();
  return client;
};

const runSqlFiles = async (files) => {
  const client = await connect(process.env.DB_NAME);
  try {
    for (const file of files) {
      console.log(`→ ${file}`);
      await client.query(fs.readFileSync(path.join(DATABASE_DIR, file), 'utf8'));
    }
  } finally {
    await client.end();
  }
};

const commands = {
  async create() {
    if (process.env.DATABASE_URL) {
      console.log('✓ DATABASE_URL задано: базу вже створив хостинг');
      return;
    }
    const client = await connect('postgres');
    try {
      const exists = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [process.env.DB_NAME]);
      if (exists.rows.length > 0) {
        console.log(`✓ База ${process.env.DB_NAME} вже існує`);
        return;
      }
      const name = process.env.DB_NAME.replace(/"/g, '""');
      await client.query(`CREATE DATABASE "${name}"`);
      console.log(`✓ Базу ${process.env.DB_NAME} створено`);
    } finally {
      await client.end();
    }
  },
  setup: () => runSqlFiles(['setup.sql']),
  // Перед показом людям: новий пароль адміна і видалення тестових акаунтів user/manager
  async secure() {
    const password = process.argv[3];
    if (!password || password.length < 8) {
      throw new Error('Вкажіть новий пароль адміна (мінімум 8 символів): npm run db:secure -- "НовийПароль"');
    }
    const bcrypt = require('bcryptjs');
    const client = await connect();
    try {
      const hash = await bcrypt.hash(password, 10);
      const admin = await client.query("UPDATE users SET password = $1 WHERE username = 'admin' RETURNING id", [hash]);
      if (admin.rows.length === 0) throw new Error('Користувача admin не знайдено');
      console.log('✓ Пароль адміна змінено');

      for (const username of ['user', 'manager']) {
        try {
          const r = await client.query('DELETE FROM users WHERE username = $1 RETURNING id', [username]);
          if (r.rows.length) console.log(`✓ Тестовий акаунт ${username} видалено`);
        } catch (err) {
          if (err.code !== '23503') throw err;
          console.log(`• ${username} має замовлення, тому лишається`);
        }
      }
    } finally {
      await client.end();
    }
  },
  migrate: () => runSqlFiles(
    fs.readdirSync(DATABASE_DIR).filter((f) => /^migrate_.*\.sql$/.test(f)).sort()
  ),
  async import() {
    const pool = require('../config/database');
    const { importMenu, CHOICEQR_URL } = require('../services/menuImport');
    try {
      console.log(`→ ${CHOICEQR_URL}`);
      const s = await importMenu();
      console.log(`Категорії: +${s.categoriesCreated} нових, ${s.categoriesUpdated} оновлено, ${s.categoriesRemoved} порожніх видалено`);
      console.log(`Товари: +${s.productsCreated} нових, ${s.productsUpdated} оновлено, ${s.productsHidden} приховано, ${s.productsRemoved} старих видалено`);
    } finally {
      await pool.end();
    }
  },
};

const command = commands[process.argv[2]];
if (!command) {
  console.error(`Використання: node scripts/db.js <${Object.keys(commands).join('|')}>`);
  process.exit(1);
}

command()
  .then(() => console.log('✓ Готово'))
  .catch((err) => {
    console.error('✗ Помилка:', err.message);
    process.exit(1);
  });
