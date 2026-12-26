'use strict';
const { randomUUID } = require('node:crypto');
const bcrypt = require('bcrypt');
const { save } = require('./records');

module.exports = async function bootstrapData(db, env = process.env) {
  const seeded = await db.schema_migrations.findUnique({ where: { version: 'catalog_v1' } });
  if (!seeded) {
    const [legacy] = await db.$queryRaw`SELECT to_regclass('application_state')::text AS snapshot`;
    if (legacy.snapshot && (await db.$queryRaw`SELECT 1 FROM application_state LIMIT 1`).length) {
      throw new Error('Existing snapshot detected. Import it before starting the relational API.');
    }
    const seed = require('./seed');
    for (const [table, rows] of Object.entries({
      restaurant_tables: seed.tables,
      menu_items: seed.menuItems,
      staff: seed.staff,
      promotions: seed.promotions,
    })) {
      if (!(await db[table].findFirst())) {
        for (const row of rows) await save(db, table, row);
      }
    }
    await db.schema_migrations.create({ data: { version: 'catalog_v1' } });
  }
  const demo = env.NODE_ENV !== 'production' && env.SEED_DEMO_USERS === 'true';
  const email = env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!!email !== !!env.ADMIN_PASSWORD) throw new Error('Set both ADMIN_EMAIL and ADMIN_PASSWORD.');
  async function account(name, address, password, role) {
    if (await db.users.findUnique({ where: { email: address } })) return;
    await db.users.create({
      data: {
        id: randomUUID(),
        full_name: name,
        email: address,
        password_hash: await bcrypt.hash(password, 12),
        role,
        dietary_preference: role === 'member' ? 'halal' : null,
        seating_preference: role === 'member' ? 'window' : null,
      },
    });
  }
  if (email || demo)
    await account('Noir Admin', email || 'admin@noirandgold.com', env.ADMIN_PASSWORD || 'admin123!', 'admin');
  if (demo) await account('Muhammad Saim', 'saim@noirandgold.com', 'member123!', 'member');
};
