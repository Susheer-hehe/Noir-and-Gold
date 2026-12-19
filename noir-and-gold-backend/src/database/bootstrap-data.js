'use strict';
const { randomUUID } = require('node:crypto');
const bcrypt = require('bcrypt');
const { save } = require('./records');

module.exports = async function bootstrapData(db, env = process.env) {
  const seeded = await db.query("SELECT 1 FROM schema_migrations WHERE version='catalog_v1'");
  if (!seeded.rows.length) {
    const legacy = await db.query("SELECT to_regclass('application_state') AS snapshot");
    if (legacy.rows[0].snapshot && (await db.query('SELECT 1 FROM application_state LIMIT 1')).rows.length) {
      throw new Error('Existing snapshot detected. Import it before starting the relational API.');
    }
    const seed = require('./seed');
    for (const [table, rows] of Object.entries({
      restaurant_tables: seed.tables,
      menu_items: seed.menuItems,
      staff: seed.staff,
      promotions: seed.promotions,
    })) {
      if (!(await db.query('SELECT 1 FROM ' + table + ' LIMIT 1')).rows.length) {
        for (const row of rows) await save(db, table, row);
      }
    }
    await db.query("INSERT INTO schema_migrations(version) VALUES ('catalog_v1')");
  }
  const demo = env.NODE_ENV !== 'production' && env.SEED_DEMO_USERS === 'true';
  const email = env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!!email !== !!env.ADMIN_PASSWORD) throw new Error('Set both ADMIN_EMAIL and ADMIN_PASSWORD.');
  async function account(name, address, password, role) {
    if ((await db.query('SELECT 1 FROM users WHERE email=$1', [address])).rows.length) return;
    await db.query(
      `INSERT INTO users(id,full_name,email,password_hash,role,dietary_preference,seating_preference)
      VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING`,
      [
        randomUUID(),
        name,
        address,
        await bcrypt.hash(password, 12),
        role,
        role === 'member' ? 'halal' : null,
        role === 'member' ? 'window' : null,
      ],
    );
  }
  if (email || demo)
    await account('Noir Admin', email || 'admin@noirandgold.com', env.ADMIN_PASSWORD || 'admin123!', 'admin');
  if (demo) await account('Muhammad Saim', 'saim@noirandgold.com', 'member123!', 'member');
};
