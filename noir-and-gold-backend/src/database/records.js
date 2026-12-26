'use strict';
const { NotFoundException, ConflictException, BadRequestException } = require('@nestjs/common');

// Only these identifiers can be used in generated writes.
const fields = {
  restaurant_tables: 'number zone capacity minimum_spend coordinates is_available is_under_maintenance',
  menu_items:
    'name slug description image_url course price member_discount_percent dietary_tags is_available is_deleted',
  staff: 'full_name role email phone is_active zones shifts',
  promotions: 'title description discount_percent start_date end_date is_archived banner_image_url',
  reviews: 'is_approved is_deleted',
};
const camel = (key) => key.replace(/_(.)/g, (_, c) => c.toUpperCase());
const { Prisma } = require('@prisma/client');
const dateOnly = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v);
const timeOnly = (v) => (v instanceof Date ? v.toISOString().slice(11, 19) : v);
const asTime = (v) => (v ? new Date('1970-01-01T' + v + 'Z') : null);
function record(row) {
  if (!row) return null;
  return Object.fromEntries(
    Object.entries(row).map(([key, v]) => [
      camel(key),
      key.endsWith('_date')
        ? dateOnly(v)
        : key.endsWith('_time')
          ? timeOnly(v)
          : Prisma.Decimal.isDecimal(v)
            ? Number(v)
            : v,
    ]),
  );
}
async function list(query) {
  return (await query).map(record);
}
async function one(query) {
  const row = await query;
  if (!row) throw new NotFoundException('Record not found.');
  return record(row);
}
async function save(db, table, data, id) {
  const values = {};
  for (const k of fields[table].split(' ')) {
    const v = data[camel(k)];
    if (v !== undefined) values[k] = k.endsWith('_date') ? new Date(v) : v;
  }
  try {
    if (id === undefined) return await one(db[table].create({ data: { id: data.id, ...values } }));
    if (table !== 'restaurant_tables') values.updated_at = new Date();
    if (!Object.keys(values).length) throw new BadRequestException('Provide fields to update.');
    const where = table === 'reviews' ? { id, is_deleted: false } : { id };
    return await one(db[table].update({ where, data: values }));
  } catch (e) {
    if (e.code === 'P2025') throw new NotFoundException('Record not found.');
    if (e.code === 'P2002') throw new ConflictException('This record already exists.');
    if (
      e instanceof Prisma.PrismaClientValidationError ||
      ['P2000', 'P2011', 'P2004', 'P2020', 'P2023'].includes(e.code)
    )
      throw new BadRequestException('Invalid record values.');
    throw e;
  }
}
async function member(db, user) {
  if (user)
    return one(
      db.$queryRaw`SELECT id,full_name,email,role,dietary_preference FROM users WHERE id=${user.userId} AND is_active FOR SHARE`.then(
        (rows) => rows[0],
      ),
    );
}
module.exports = { dateOnly, timeOnly, asTime, record, list, one, save, member };
