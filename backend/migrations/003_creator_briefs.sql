CREATE TABLE IF NOT EXISTS creator_briefs (
  brief_id text PRIMARY KEY,
  actor_user_id text NOT NULL,
  created_at timestamptz NOT NULL,
  topic text NOT NULL,
  objective text NOT NULL,
  duration_seconds integer NOT NULL CHECK (duration_seconds IN (15, 30, 45, 60)),
  footage_source text NOT NULL CHECK (footage_source IN ('original', 'licensed', 'public-domain')),
  brief text NOT NULL,
  model text NOT NULL
);

CREATE INDEX IF NOT EXISTS creator_briefs_actor_time_idx
  ON creator_briefs (actor_user_id, created_at DESC);
