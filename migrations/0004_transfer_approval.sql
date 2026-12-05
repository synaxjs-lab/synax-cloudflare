CREATE TABLE IF NOT EXISTS synax_transfer_approvals (
 id TEXT PRIMARY KEY, sender TEXT NOT NULL CHECK(sender IN ('person_1','person_2')),
 name TEXT NOT NULL, mime TEXT NOT NULL, bytes INTEGER NOT NULL, mode TEXT NOT NULL CHECK(mode IN ('direct','stored')),
 state TEXT NOT NULL CHECK(state IN ('pending','approved','uploading','consumed','cancelled')),
 expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS synax_transfer_approvals_expiry ON synax_transfer_approvals(expires_at);
