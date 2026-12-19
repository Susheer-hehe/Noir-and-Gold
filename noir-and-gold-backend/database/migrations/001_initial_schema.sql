CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('admin', 'member')),
  dietary_preference text,
  seating_preference text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS restaurant_tables (
  id text PRIMARY KEY,
  number integer NOT NULL UNIQUE CHECK (number > 0),
  zone text NOT NULL,
  capacity integer NOT NULL CHECK (capacity > 0),
  minimum_spend numeric(10, 2) NOT NULL DEFAULT 0 CHECK (minimum_spend >= 0),
  coordinates jsonb NOT NULL DEFAULT '{"x":0,"y":0,"z":0}'::jsonb,
  is_available boolean NOT NULL DEFAULT true,
  is_under_maintenance boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS menu_items (
  id text PRIMARY KEY,
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  image_url text,
  course text NOT NULL CHECK (course IN ('starter', 'main', 'dessert', 'beverage')),
  price numeric(10, 2) NOT NULL CHECK (price >= 0),
  member_discount_percent numeric(5, 2) NOT NULL DEFAULT 0
    CHECK (member_discount_percent >= 0 AND member_discount_percent <= 100),
  dietary_tags jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_available boolean NOT NULL DEFAULT true,
  is_deleted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reservations (
  id uuid PRIMARY KEY,
  booking_ref text NOT NULL UNIQUE,
  table_id text NOT NULL REFERENCES restaurant_tables(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  user_id text REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
  guest_name text,
  guest_email text,
  dietary_preference text,
  zone text NOT NULL,
  reservation_date date NOT NULL,
  reservation_time time NOT NULL,
  party_size integer NOT NULL CHECK (party_size > 0),
  special_requests text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'confirmed'
    CHECK (status IN ('confirmed', 'seated', 'completed', 'cancelled', 'no_show')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (user_id IS NOT NULL OR (guest_name IS NOT NULL AND guest_email IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS reservations_table_slot_idx
  ON reservations (table_id, reservation_date, reservation_time)
  WHERE status <> 'cancelled';
CREATE INDEX IF NOT EXISTS reservations_user_history_idx
  ON reservations (user_id, reservation_date DESC);

CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY,
  user_id text REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
  guest_name text,
  guest_email text,
  dietary_preference text,
  original_total numeric(12, 2) NOT NULL CHECK (original_total >= 0),
  discount_applied numeric(12, 2) NOT NULL DEFAULT 0 CHECK (discount_applied >= 0),
  final_total numeric(12, 2) NOT NULL CHECK (final_total >= 0),
  status text NOT NULL DEFAULT 'confirmed',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (final_total = original_total - discount_applied),
  CHECK (user_id IS NOT NULL OR (guest_name IS NOT NULL AND guest_email IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS order_items (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id text REFERENCES menu_items(id) ON UPDATE CASCADE ON DELETE SET NULL,
  item_name text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price numeric(10, 2) NOT NULL CHECK (unit_price >= 0),
  discount_percent numeric(5, 2) NOT NULL DEFAULT 0 CHECK (discount_percent BETWEEN 0 AND 100),
  original_total numeric(12, 2) NOT NULL CHECK (original_total >= 0),
  discount_saved numeric(12, 2) NOT NULL CHECK (discount_saved >= 0),
  final_total numeric(12, 2) NOT NULL CHECK (final_total >= 0)
);

CREATE TABLE IF NOT EXISTS reviews (
  id uuid PRIMARY KEY,
  booking_ref text NOT NULL UNIQUE REFERENCES reservations(booking_ref) ON UPDATE CASCADE ON DELETE CASCADE,
  author_id text REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
  guest_name text,
  guest_email text,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  is_approved boolean NOT NULL DEFAULT false,
  is_deleted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS staff (
  id uuid PRIMARY KEY,
  full_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('server', 'chef', 'host', 'manager', 'sommelier')),
  email text UNIQUE,
  phone text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS promotions (
  id uuid PRIMARY KEY,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  discount_percent numeric(5, 2) NOT NULL DEFAULT 0
    CHECK (discount_percent >= 0 AND discount_percent <= 100),
  start_date date NOT NULL,
  end_date date NOT NULL,
  is_archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS event_requests (
  id uuid PRIMARY KEY,
  event_ref text NOT NULL UNIQUE,
  user_id text REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
  contact_name text,
  contact_email text,
  venue text NOT NULL,
  event_type text NOT NULL,
  preferred_date date NOT NULL,
  preferred_time time,
  guest_count integer NOT NULL CHECK (guest_count > 0),
  catering_notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'declined', 'withdrawn')),
  payment_status text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'refunded', 'failed')),
  is_deleted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS favourites (
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  menu_item_id text NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  note text NOT NULL DEFAULT '',
  saved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, menu_item_id)
);

CREATE TABLE IF NOT EXISTS payments (
  id uuid PRIMARY KEY,
  event_id uuid NOT NULL REFERENCES event_requests(id) ON DELETE CASCADE,
  provider_intent_id text UNIQUE,
  amount numeric(12, 2) NOT NULL CHECK (amount >= 0),
  currency char(3) NOT NULL DEFAULT 'USD',
  status text NOT NULL CHECK (status IN ('pending', 'paid', 'refunded', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

