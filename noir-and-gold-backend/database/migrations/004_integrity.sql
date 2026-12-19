ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE menu_items DROP CONSTRAINT IF EXISTS menu_items_slug_key;
CREATE UNIQUE INDEX live_menu_slug ON menu_items(slug) WHERE NOT is_deleted;
ALTER TABLE reviews DROP CONSTRAINT IF EXISTS reviews_booking_ref_key;
CREATE UNIQUE INDEX live_booking_review ON reviews(booking_ref) WHERE NOT is_deleted;
CREATE UNIQUE INDEX active_table_slot ON reservations(table_id,reservation_date,reservation_time) WHERE status <> 'cancelled';
CREATE UNIQUE INDEX confirmed_event_slot ON event_requests(venue,preferred_date,preferred_time) WHERE status='confirmed' AND NOT is_deleted;
CREATE INDEX order_lines ON order_items(order_id);
CREATE INDEX member_orders ON orders(user_id,created_at);
ALTER TABLE event_requests ADD COLUMN deposit_amount numeric(12,2) GENERATED ALWAYS AS
 (greatest(500, guest_count::numeric * CASE WHEN venue LIKE '%VIP%' THEN 150 ELSE 120 END)) STORED;
