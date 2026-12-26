ALTER TABLE users DROP CONSTRAINT users_role_check;
  ALTER TABLE users ADD CONSTRAINT users_role_check CHECK
    (role IN ('admin','member','server','host','manager','chef','sommelier'));
  ALTER TABLE staff ADD COLUMN user_id text UNIQUE REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN zones jsonb NOT NULL DEFAULT '[]',
    ADD COLUMN shifts jsonb NOT NULL DEFAULT '[]';
  CREATE TABLE review_moderation (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    review_id uuid NOT NULL REFERENCES reviews(id),
    admin_id text NOT NULL, action text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE stripe_events (id text PRIMARY KEY, received_at timestamptz DEFAULT now());
  ALTER TABLE payments ADD COLUMN refund_id text UNIQUE;
