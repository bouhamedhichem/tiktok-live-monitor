CREATE TABLE IF NOT EXISTS comments (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  text text NOT NULL,
  timestamp timestamptz NOT NULL,
  payload jsonb NOT NULL
);

CREATE INDEX IF NOT EXISTS comments_timestamp_idx ON comments (timestamp DESC);

CREATE TABLE IF NOT EXISTS leads (
  phone_number text PRIMARY KEY,
  first_seen timestamptz NOT NULL,
  last_seen timestamptz NOT NULL,
  payload jsonb NOT NULL
);

CREATE INDEX IF NOT EXISTS leads_last_seen_idx ON leads (last_seen DESC);
CREATE INDEX IF NOT EXISTS leads_status_idx ON leads ((payload ->> 'status'));
