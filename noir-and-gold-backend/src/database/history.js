'use strict';
const { list } = require('./records');
function orders(db, { userId, date, status, id } = {}) {
  return list(
    db,
    `SELECT o.*, discount_applied::float8 AS member_discount_saved,
    (SELECT coalesce(json_agg(json_build_object(
      'menuItemId',menu_item_id,'name',item_name,'quantity',quantity,'unitPrice',unit_price,
      'discountPercent',discount_percent,'originalTotal',original_total,'memberDiscountSaved',discount_saved,
      'finalTotal',final_total) ORDER BY i.id),'[]') FROM order_items i WHERE i.order_id=o.id) AS items
    FROM orders o WHERE ($1::text IS NULL OR user_id=$1) AND ($2::text IS NULL OR
      to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD')=$2) AND ($3::text IS NULL OR status=$3)
      AND ($4::uuid IS NULL OR o.id=$4) ORDER BY created_at DESC`,
    [userId, date, status, id],
  );
}
module.exports = { orders };
