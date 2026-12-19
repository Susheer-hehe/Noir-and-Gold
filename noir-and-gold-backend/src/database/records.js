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
const numbers = new Set([
  'price',
  'member_discount_percent',
  'minimum_spend',
  'deposit_amount',
  'discount_percent',
  'original_total',
  'final_total',
  'discount_applied',
]);
function record(row) {
  if (!row) return null;
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [camel(key), numbers.has(key) ? Number(value) : value]),
  );
}
async function list(db, sql, params) {
  return (await db.query(sql, params)).rows.map(record);
}
async function one(db, sql, params) {
  const result = record((await db.query(sql, params)).rows[0]);
  if (!result) throw new NotFoundException('Record not found.');
  return result;
}
async function save(db, table, data, id) {
  const keys = fields[table].split(' ').filter((k) => data[camel(k)] !== undefined);
  const values = keys.map((k) =>
    ['dietary_tags', 'zones', 'shifts'].includes(k) ? JSON.stringify(data[camel(k)]) : data[camel(k)],
  );
  const args = keys.map((_, i) => '$' + (i + 2));
  try {
    if (id === undefined) {
      return await one(db, `INSERT INTO ${table} (id,${keys}) VALUES ($1,${args}) RETURNING *`, [
        data.id,
        ...values,
      ]);
    }
    const set = keys.map((k, i) => k + '=' + args[i]);
    if (table !== 'restaurant_tables') set.push('updated_at=now()');
    if (!set.length) throw new BadRequestException('Provide fields to update.');
    const active = table === 'reviews' ? ' AND NOT is_deleted' : '';
    return await one(db, `UPDATE ${table} SET ${set} WHERE id=$1${active} RETURNING *`, [id, ...values]);
  } catch (e) {
    if (e.code === '23505') throw new ConflictException('This record already exists.');
    if (['23514', '23502', '22003', '22007', '22008', '22P02'].includes(e.code))
      throw new BadRequestException('Invalid record values.');
    throw e;
  }
}
async function member(db, user) {
  if (user)
    return one(
      db,
      'SELECT id,full_name,email,role,dietary_preference FROM users WHERE id=$1 AND is_active FOR SHARE',
      [user.userId],
    );
}
module.exports = { record, list, one, save, member };
