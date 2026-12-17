// Імпорт меню і інформації про кафе з choiceqr.
//
// Сторінки choiceqr містять усі дані меню у <script id="__NEXT_DATA__">:
// розділи, категорії, страви з цінами (у копійках), варіантами ваги і позначками.
// Імпорт оновлює базу так, щоб вона збігалась з choiceqr:
//   - категорії і товари шукає спершу за id з choiceqr, потім за назвою;
//   - нові додає, наявні оновлює (id не змінюються, тож кошики й історія замовлень цілі);
//   - товари з choiceqr, яких там більше немає, і старі товари без пари ховає;
//   - товари, додані вручну в адмінці, не чіпає.
const pool = require('../config/database');
const { withTransaction } = require('../config/database');
const { localImageExists } = require('./images');

const CHOICEQR_URL = (process.env.CHOICEQR_URL || 'https://chaykof907.choiceqr.com').replace(/\/+$/, '');
const LABEL_TYPES = ['new', 'spicy', 'middle-spicy', 'vegetarian', 'vegan'];
const DEFAULT_CATEGORY_ICON = '🍽️';

// ---------- завантаження з choiceqr ----------

const fetchAppData = async (pagePath) => {
  const response = await fetch(`${CHOICEQR_URL}${pagePath}`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (chaykof-menu-sync)' },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    throw new Error(`choiceqr ${pagePath}: HTTP ${response.status}`);
  }
  const html = await response.text();
  const match = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  const app = match && JSON.parse(match[1]).props?.app;
  if (!app?.sections || !Array.isArray(app.menu)) {
    throw new Error(`choiceqr ${pagePath}: не вдалося знайти дані меню (можливо, змінився формат сторінки)`);
  }
  return app;
};

const cleanText = (value) => (value || '').replace(/\s+/g, ' ').trim();

// «БЕЗАЛКОГОЛЬНІ НАПОЇ» -> «Безалкогольні напої»; назви не капсом лишаємо як є
const prettifyName = (value) => {
  const name = cleanText(value);
  return name === name.toUpperCase() ? name.charAt(0) + name.slice(1).toLowerCase() : name;
};

// Ключ для порівняння назв: без регістру, пробілів і розділових знаків
const nameKey = (value) => (value || '').toLowerCase().replace(/[^0-9a-zа-яіїєґ]/g, '');

const toItem = (raw) => {
  const option = (raw.menu_options || []).find((o) => o.active !== false && o.list?.length);
  const weight = raw.weight ? `${raw.weight} ${raw.weightType === 'ml' ? 'мл' : 'г'}` : null;

  const variants = option
    ? [...option.list]
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
        .map((v) => ({ externalId: v._id, label: cleanText(v.name), price: v.price / 100 }))
    : [{ externalId: null, label: weight || 'Стандарт', price: raw.price / 100 }];

  const media = Array.isArray(raw.media) ? raw.media[0] : raw.media;

  return {
    externalId: raw._id,
    categoryExternalId: raw.category,
    name: cleanText(raw.name),
    description: cleanText(raw.description) || null,
    price: Math.min(...variants.map((v) => v.price)),
    labels: (raw.menu_labels || []).map((l) => l.type).filter((t) => LABEL_TYPES.includes(t)),
    imageUrl: media?.medium || media?.big || media?.url || null,
    available: raw.available !== false,
    position: raw.position ?? 0,
    variants,
  };
};

const toCafeInfo = (place) => {
  const contact = place.contactInfo || {};
  const social = contact.socialNetworks || {};
  return {
    name: place.name,
    phone: contact.phone || null,
    address: contact.address?.prediction || null,
    mapUrl: social.google || null,
    instagram: social.instagram || null,
    facebook: social.fb || null,
    wifi: place.wifi || null,
    timezone: place.timezone || 'Europe/Kyiv',
    // day: 0 — неділя ... 6 — субота
    workTime: (place.workTimeAll || []).map((d) => ({
      day: d.dayOfWeek,
      active: d.active !== false,
      from: (d.from || '').slice(0, 5),
      till: (d.till || '').slice(0, 5),
    })),
  };
};

// Повне меню: головна сторінка дає розділи й інформацію про кафе, сторінки розділів — страви
const fetchMenu = async () => {
  const home = await fetchAppData('/');
  const sections = [];

  for (const section of home.sections) {
    const app = await fetchAppData(`/${section.hurl}`);
    sections.push({
      name: cleanText(section.name),
      categories: app.categories.map((c) => ({
        externalId: c._id,
        name: prettifyName(c.name),
        description: cleanText(c.description) || null,
      })),
      items: app.menu.filter((m) => m.section === section._id).map(toItem),
    });
  }

  return { sections, cafeInfo: toCafeInfo(home.place) };
};

// ---------- запис у базу ----------

// Варіанти товару: шукаємо наявні за id з choiceqr, потім за назвою, щоб зберегти їхні id
const syncVariants = async (client, productId, variants) => {
  const existing = (await client.query(
    'SELECT id, label, external_id FROM product_variants WHERE product_id = $1 ORDER BY id',
    [productId]
  )).rows;
  const free = new Set(existing.map((v) => v.id));
  const take = (predicate) => {
    const found = existing.find((v) => free.has(v.id) && predicate(v));
    if (found) free.delete(found.id);
    return found;
  };

  await client.query('UPDATE product_variants SET is_default = false WHERE product_id = $1', [productId]);

  for (const [index, v] of variants.entries()) {
    const match =
      (v.externalId && take((e) => e.external_id === v.externalId)) ||
      take((e) => nameKey(e.label) === nameKey(v.label)) ||
      (variants.length === 1 && existing.length === 1 ? take(() => true) : null);

    if (match) {
      await client.query(
        `UPDATE product_variants SET label = $1, grams = NULL, price = $2, is_default = $3, external_id = $4
         WHERE id = $5`,
        [v.label, v.price, index === 0, v.externalId, match.id]
      );
    } else {
      await client.query(
        `INSERT INTO product_variants (product_id, label, price, is_default, external_id)
         VALUES ($1, $2, $3, $4, $5)`,
        [productId, v.label, v.price, index === 0, v.externalId]
      );
    }
  }

  if (free.size > 0) {
    await client.query('DELETE FROM product_variants WHERE id = ANY($1::int[])', [[...free]]);
  }
};

const syncCategories = async (client, sections, stats) => {
  const existing = (await client.query('SELECT id, name, external_id FROM categories')).rows;
  const claimed = new Set();
  const idByExternal = new Map();

  for (const [sectionIndex, section] of sections.entries()) {
    for (const [categoryIndex, category] of section.categories.entries()) {
      const position = sectionIndex * 100 + categoryIndex;
      const match =
        existing.find((c) => c.external_id === category.externalId) ||
        existing.find((c) => !c.external_id && !claimed.has(c.id) && nameKey(c.name) === nameKey(category.name));

      if (match) {
        claimed.add(match.id);
        await client.query(
          'UPDATE categories SET section = $1, position = $2, external_id = $3 WHERE id = $4',
          [section.name, position, category.externalId, match.id]
        );
        idByExternal.set(category.externalId, match.id);
        stats.categoriesUpdated++;
      } else {
        const inserted = await client.query(
          `INSERT INTO categories (name, description, icon, section, position, external_id)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
          [category.name, category.description, DEFAULT_CATEGORY_ICON, section.name, position, category.externalId]
        );
        idByExternal.set(category.externalId, inserted.rows[0].id);
        stats.categoriesCreated++;
      }
    }
  }

  return idByExternal;
};

const syncProducts = async (client, sections, categoryIds, stats) => {
  const existing = (await client.query(
    'SELECT id, name, category_id, external_id, source, image_url FROM products'
  )).rows;
  const byExternal = new Map(existing.filter((p) => p.external_id).map((p) => [p.external_id, p]));
  const claimed = new Set(); // id наявних товарів, які знайшли пару
  const seenIds = [];         // id усіх товарів, які є на choiceqr (і наявних, і нових)

  // Товар без id з choiceqr з такою ж назвою: спершу в тій самій категорії, потім будь-де
  const findByName = (item, categoryId) => {
    const candidates = existing.filter(
      (p) => !p.external_id && !claimed.has(p.id) && nameKey(p.name) === nameKey(item.name)
    );
    return candidates.find((p) => p.category_id === categoryId) || (candidates.length === 1 ? candidates[0] : null);
  };

  for (const section of sections) {
    for (const item of section.items) {
      const categoryId = categoryIds.get(item.categoryExternalId);
      if (!categoryId) continue; // страва поза категоріями choiceqr не показує, ми теж

      const match = byExternal.get(item.externalId) || findByName(item, categoryId);
      let productId;

      if (match) {
        claimed.add(match.id);
        productId = match.id;
        // Фото, завантажене в адмінці, важливіше за фото з choiceqr.
        // Старі шляхи на файли, яких немає на диску, замінюємо.
        const imageUrl = localImageExists(match.image_url) ? match.image_url : (item.imageUrl || null);
        await client.query(
          `UPDATE products
           SET name = $1, description = $2, price = $3, category_id = $4, labels = $5,
               position = $6, available = $7, image_url = $8,
               source = 'choiceqr', external_id = $9, updated_at = CURRENT_TIMESTAMP
           WHERE id = $10`,
          [item.name, item.description, item.price, categoryId, item.labels,
            item.position, item.available, imageUrl, item.externalId, productId]
        );
        stats.productsUpdated++;
      } else {
        const inserted = await client.query(
          `INSERT INTO products (name, description, price, category_id, labels, position, available,
                                 image_url, source, external_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'choiceqr', $9) RETURNING id`,
          [item.name, item.description, item.price, categoryId, item.labels,
            item.position, item.available, item.imageUrl, item.externalId]
        );
        productId = inserted.rows[0].id;
        stats.productsCreated++;
      }

      seenIds.push(productId);
      await syncVariants(client, productId, item.variants);
    }
  }

  // Старі товари (до першого імпорту), яких немає на choiceqr і яких ніхто не замовляв, видаляємо
  const removed = await client.query(
    `DELETE FROM products p
     WHERE p.source = 'legacy' AND NOT (p.id = ANY($1::int[]))
       AND NOT EXISTS (SELECT 1 FROM order_items oi WHERE oi.product_id = p.id)`,
    [seenIds]
  );
  stats.productsRemoved = removed.rowCount;

  // Решту ховаємо (не видаляємо: на них посилаються замовлення).
  // Товари, додані вручну в адмінці (source = 'manual'), не чіпаємо.
  const hidden = await client.query(
    `UPDATE products SET available = false, updated_at = CURRENT_TIMESTAMP
     WHERE source IN ('choiceqr', 'legacy') AND available = true AND NOT (id = ANY($1::int[]))`,
    [seenIds]
  );
  stats.productsHidden = hidden.rowCount;
};

const saveSetting = (client, key, value) =>
  client.query(
    `INSERT INTO settings (key, value, updated_at) VALUES ($1, $2, CURRENT_TIMESTAMP)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP`,
    [key, JSON.stringify(value)]
  );

let running = null;

async function importMenu() {
  // Два імпорти одночасно (кнопка + автосинхронізація) не запускаємо
  if (running) return running;

  running = (async () => {
    const { sections, cafeInfo } = await fetchMenu();
    const itemCount = sections.reduce((sum, s) => sum + s.items.length, 0);
    if (itemCount === 0) {
      throw new Error('choiceqr повернув порожнє меню, імпорт скасовано');
    }

    const stats = {
      categoriesCreated: 0, categoriesUpdated: 0, categoriesRemoved: 0,
      productsCreated: 0, productsUpdated: 0, productsHidden: 0, productsRemoved: 0,
    };

    await withTransaction(async (client) => {
      const categoryIds = await syncCategories(client, sections, stats);
      await syncProducts(client, sections, categoryIds, stats);

      // Старі категорії, яких немає на choiceqr і в яких не лишилось жодного товару
      const removed = await client.query(
        `DELETE FROM categories c
         WHERE c.external_id IS NULL AND NOT EXISTS (SELECT 1 FROM products p WHERE p.category_id = c.id)`
      );
      stats.categoriesRemoved = removed.rowCount;

      await saveSetting(client, 'cafe_info', cafeInfo);
      await saveSetting(client, 'menu_sync', { at: new Date().toISOString(), source: CHOICEQR_URL, stats });
    });

    return stats;
  })();

  try {
    return await running;
  } finally {
    running = null;
  }
}

async function getLastSync() {
  const result = await pool.query("SELECT value FROM settings WHERE key = 'menu_sync'");
  return result.rows[0]?.value || null;
}

module.exports = { importMenu, getLastSync, CHOICEQR_URL };
