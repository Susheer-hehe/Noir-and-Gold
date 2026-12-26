CREATE TABLE IF NOT EXISTS online_checkouts (
id uuid PRIMARY KEY, kind text NOT NULL, user_id text, details jsonb NOT NULL,
cents integer NOT NULL CHECK (cents > 0), intent_id text UNIQUE,
status text NOT NULL DEFAULT 'pending', reference text,
created_at timestamptz NOT NULL DEFAULT now()
      );
