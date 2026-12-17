const { Pool } = require('pg');
require('dotenv').config();

// На хостингу база задається одним рядком DATABASE_URL (Neon дає його готовим),
// локально — окремими DB_HOST, DB_PORT тощо
// sslmode=require pg і так перевіряє як verify-full, але щоразу пише про це попередження в лог
const connectionConfig = () => (process.env.DATABASE_URL
  ? { connectionString: process.env.DATABASE_URL.replace(/sslmode=(prefer|require|verify-ca)\b/, 'sslmode=verify-full') }
  : {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  });

const pool = new Pool({
  ...connectionConfig(),
  // Serverless-функцій може бути запущено кілька одночасно: кожній вистачить кількох з'єднань
  max: process.env.VERCEL ? 3 : 10,
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
});

// Виконує fn в одній транзакції на одному з'єднанні.
// pool.query('BEGIN') так не можна: кожен запит пулу може піти іншим з'єднанням.
async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = pool;
module.exports.withTransaction = withTransaction;
module.exports.connectionConfig = connectionConfig;
