CREATE TABLE IF NOT EXISTS synax_media_reservations (
 id TEXT PRIMARY KEY, bytes INTEGER NOT NULL CHECK(bytes > 0), expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS synax_media_reservations_expiry ON synax_media_reservations(expires_at);
