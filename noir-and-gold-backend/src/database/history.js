'use strict';
const { record } = require('./records');
async function orders(db, { userId, date, status, id } = {}) {
  const created_at = date ? { gte: new Date(date), lt: new Date(Date.parse(date) + 86400000) } : undefined;
  const rows = await db.orders.findMany({
    where: { user_id: userId, created_at, status, id },
    orderBy: { created_at: 'desc' },
    include: { order_items: { orderBy: { id: 'asc' } } },
  });
  return rows.map(({ order_items, ...row }) => ({
    ...record(row),
    memberDiscountSaved: Number(row.discount_applied),
    items: order_items.map(({ id, order_id, item_name, discount_saved, ...item }) => ({
      ...record(item),
      name: item_name,
      memberDiscountSaved: Number(discount_saved),
    })),
  }));
}
module.exports = { orders };
