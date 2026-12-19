ALTER TABLE menu_items
  ADD COLUMN IF NOT EXISTS image_url text;

ALTER TABLE promotions
  ADD COLUMN IF NOT EXISTS discount_percent numeric(5, 2) NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'reviews_booking_ref_fkey'
      AND conrelid = 'reviews'::regclass
  ) THEN
    ALTER TABLE reviews
      ADD CONSTRAINT reviews_booking_ref_fkey
      FOREIGN KEY (booking_ref)
      REFERENCES reservations (booking_ref)
      ON UPDATE CASCADE
      ON DELETE CASCADE;
  END IF;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'promotions_discount_percent_check'
      AND conrelid = 'promotions'::regclass
  ) THEN
    ALTER TABLE promotions
      ADD CONSTRAINT promotions_discount_percent_check
      CHECK (discount_percent >= 0 AND discount_percent <= 100);
  END IF;
END;
$$;
