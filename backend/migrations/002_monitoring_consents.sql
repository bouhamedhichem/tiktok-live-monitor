CREATE TABLE IF NOT EXISTS monitoring_consents (
  consent_id text PRIMARY KEY,
  actor_user_id text NOT NULL,
  room_username text NOT NULL,
  acknowledged_at timestamptz NOT NULL,
  authorized boolean NOT NULL CHECK (authorized = true),
  privacy_notice_accepted boolean NOT NULL CHECK (privacy_notice_accepted = true),
  socket_id text NOT NULL
);

CREATE INDEX IF NOT EXISTS monitoring_consents_actor_time_idx
  ON monitoring_consents (actor_user_id, acknowledged_at DESC);
CREATE INDEX IF NOT EXISTS monitoring_consents_room_time_idx
  ON monitoring_consents (room_username, acknowledged_at DESC);
