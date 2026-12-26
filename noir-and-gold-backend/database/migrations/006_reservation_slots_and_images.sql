ALTER TABLE reservations ADD COLUMN source text NOT NULL DEFAULT 'online'
    CHECK (source IN ('online','walk-in','phone'));
  ALTER TABLE reservations DROP CONSTRAINT reservations_check;
  ALTER TABLE reservations ADD CONSTRAINT reservation_contact CHECK
    (user_id IS NOT NULL OR (guest_name IS NOT NULL AND (guest_email IS NOT NULL OR source <> 'online')));
  DROP INDEX IF EXISTS active_table_slot;
  CREATE UNIQUE INDEX active_table_slot ON reservations(table_id,reservation_date,reservation_time)
    WHERE status IN ('confirmed','seated');
  ALTER TABLE promotions ADD COLUMN banner_image_url text;
  CREATE TABLE catalog_images (
    id uuid PRIMARY KEY,
    menu_id text UNIQUE REFERENCES menu_items(id) ON DELETE CASCADE,
    promotion_id uuid UNIQUE REFERENCES promotions(id) ON DELETE CASCADE,
    mime_type text NOT NULL,
    content bytea NOT NULL,
    CHECK ((menu_id IS NULL) <> (promotion_id IS NULL))
  );
