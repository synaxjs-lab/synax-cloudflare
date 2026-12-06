// Fixed, idempotent D1 migrations. No data deletion, password reset or user input.
export const requiredTables = ["synax_state", "synax_sessions", "synax_messages", "synax_user_usage", "synax_chat_settings", "synax_call_signals", "synax_uploads", "synax_upload_parts", "synax_login_attempts", "synax_media_reservations", "synax_workspace_status", "synax_workspace_games", "synax_transfer_approvals", "synax_hosted_images", "synax_music_status"] as const;
export const schemaStatements = [
  "CREATE TABLE IF NOT EXISTS synax_music_status (user_id TEXT PRIMARY KEY CHECK(user_id IN ('person_1','person_2')), song TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS synax_hosted_images (id TEXT PRIMARY KEY, provider_file_id TEXT NOT NULL, path TEXT NOT NULL, mime TEXT NOT NULL, bytes INTEGER NOT NULL, created_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS synax_transfer_approvals (\n id TEXT PRIMARY KEY, sender TEXT NOT NULL CHECK(sender IN ('person_1','person_2')),\n name TEXT NOT NULL, mime TEXT NOT NULL, bytes INTEGER NOT NULL, mode TEXT NOT NULL CHECK(mode IN ('direct','stored')),\n state TEXT NOT NULL CHECK(state IN ('pending','approved','uploading','consumed','cancelled')),\n expires_at INTEGER NOT NULL\n)",
  "CREATE INDEX IF NOT EXISTS synax_transfer_approvals_expiry ON synax_transfer_approvals(expires_at)",
  "CREATE TABLE IF NOT EXISTS synax_workspace_status (user_id TEXT PRIMARY KEY CHECK(user_id IN ('person_1','person_2')), activity TEXT NOT NULL DEFAULT '', privacy TEXT NOT NULL DEFAULT 'exact', focus_until INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS synax_workspace_games (kind TEXT PRIMARY KEY, version INTEGER NOT NULL, state TEXT NOT NULL, updated_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS synax_state (\n  id TEXT PRIMARY KEY,\n  state TEXT NOT NULL,\n  updated_at TEXT NOT NULL\n)",
  "CREATE TABLE IF NOT EXISTS synax_sessions (\n  token TEXT PRIMARY KEY,\n  user_id TEXT NOT NULL CHECK (user_id IN ('person_1', 'person_2', 'admin')),\n  session_start INTEGER NOT NULL,\n  last_active INTEGER NOT NULL,\n  allowed_seconds INTEGER NOT NULL,\n  is_expired INTEGER NOT NULL DEFAULT 0,\n  active INTEGER NOT NULL DEFAULT 0,\n  ended_at INTEGER\n)",
  "CREATE INDEX IF NOT EXISTS synax_sessions_user_id_idx ON synax_sessions(user_id)",
  "CREATE INDEX IF NOT EXISTS synax_sessions_session_start_idx ON synax_sessions(session_start DESC)",
  "CREATE TABLE IF NOT EXISTS synax_messages (\n  id TEXT PRIMARY KEY,\n  client_message_id TEXT UNIQUE,\n  sender_id TEXT NOT NULL CHECK (sender_id IN ('person_1', 'person_2', 'system')),\n  type TEXT NOT NULL CHECK (type IN ('text', 'image', 'video', 'file', 'voice', 'system')),\n  text TEXT NOT NULL DEFAULT '',\n  file_url TEXT,\n  file_name TEXT,\n  file_size INTEGER,\n  audio_duration REAL,\n  timestamp INTEGER NOT NULL,\n  status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'delivered', 'read')),\n  reactions TEXT NOT NULL DEFAULT '{}',\n  reply_to TEXT,\n  is_pinned INTEGER NOT NULL DEFAULT 0,\n  is_edited INTEGER NOT NULL DEFAULT 0,\n  deleted INTEGER NOT NULL DEFAULT 0\n)",
  "CREATE INDEX IF NOT EXISTS synax_messages_timestamp_idx ON synax_messages(timestamp DESC, id DESC)",
  "CREATE INDEX IF NOT EXISTS synax_messages_sender_status_idx ON synax_messages(sender_id, status)",
  "CREATE INDEX IF NOT EXISTS synax_messages_client_message_id_idx ON synax_messages(client_message_id)",
  "CREATE TABLE IF NOT EXISTS synax_user_usage (\n  user_id TEXT PRIMARY KEY CHECK (user_id IN ('person_1', 'person_2')),\n  continuous_used_seconds INTEGER NOT NULL DEFAULT 0,\n  daily_used_seconds INTEGER NOT NULL DEFAULT 0,\n  daily_usage_date TEXT,\n  active INTEGER NOT NULL DEFAULT 0,\n  active_started_at INTEGER,\n  last_heartbeat INTEGER NOT NULL DEFAULT 0,\n  last_seen INTEGER NOT NULL DEFAULT 0,\n  updated_at TEXT,\n  usage_version INTEGER NOT NULL DEFAULT 0\n)",
  "CREATE TABLE IF NOT EXISTS synax_chat_settings (\n  chat_id TEXT PRIMARY KEY,\n  background_type TEXT NOT NULL DEFAULT 'preset',\n  background_value TEXT NOT NULL DEFAULT 'stars',\n  background_updated_at INTEGER NOT NULL DEFAULT 0,\n  updated_by TEXT,\n  updated_at TEXT\n)",
  "CREATE TABLE IF NOT EXISTS synax_call_signals (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  from_user_id TEXT NOT NULL CHECK (from_user_id IN ('person_1', 'person_2')),\n  target_user_id TEXT NOT NULL CHECK (target_user_id IN ('person_1', 'person_2')),\n  type TEXT NOT NULL,\n  call_type TEXT NOT NULL CHECK (call_type IN ('voice', 'video')),\n  payload TEXT NOT NULL,\n  created_at TEXT NOT NULL\n)",
  "CREATE INDEX IF NOT EXISTS synax_call_signals_target_id_idx ON synax_call_signals(target_user_id, id)",
  "CREATE INDEX IF NOT EXISTS synax_call_signals_created_at_idx ON synax_call_signals(created_at)",
  "CREATE TABLE IF NOT EXISTS synax_uploads (\n  upload_id TEXT PRIMARY KEY,\n  object_key TEXT NOT NULL UNIQUE,\n  r2_upload_id TEXT NOT NULL,\n  user_id TEXT NOT NULL CHECK (user_id IN ('person_1', 'person_2')),\n  file_name TEXT NOT NULL,\n  content_type TEXT NOT NULL,\n  file_size INTEGER NOT NULL,\n  uploaded_size INTEGER NOT NULL DEFAULT 0,\n  created_at INTEGER NOT NULL,\n  completed INTEGER NOT NULL DEFAULT 0\n)",
  "CREATE INDEX IF NOT EXISTS synax_uploads_user_id_idx ON synax_uploads(user_id, created_at)",
  "CREATE TABLE IF NOT EXISTS synax_upload_parts (\n  upload_id TEXT NOT NULL,\n  part_number INTEGER NOT NULL,\n  etag TEXT NOT NULL,\n  part_size INTEGER NOT NULL,\n  PRIMARY KEY (upload_id, part_number),\n  FOREIGN KEY (upload_id) REFERENCES synax_uploads(upload_id) ON DELETE CASCADE\n)",
  "CREATE TABLE IF NOT EXISTS synax_login_attempts (\n  attempt_key TEXT PRIMARY KEY,\n  window_started_at INTEGER NOT NULL,\n  failure_count INTEGER NOT NULL DEFAULT 0,\n  locked_until INTEGER,\n  updated_at INTEGER NOT NULL\n)",
  "CREATE INDEX IF NOT EXISTS synax_login_attempts_locked_until_idx ON synax_login_attempts(locked_until)",
  "CREATE INDEX IF NOT EXISTS synax_login_attempts_updated_at_idx ON synax_login_attempts(updated_at)",
  "CREATE TABLE IF NOT EXISTS synax_media_reservations (\n id TEXT PRIMARY KEY, bytes INTEGER NOT NULL CHECK(bytes > 0), expires_at INTEGER NOT NULL\n)",
  "CREATE INDEX IF NOT EXISTS synax_media_reservations_expiry ON synax_media_reservations(expires_at)"
];
export async function ensureSynaxSchema(db: any): Promise<boolean> {
  const result = await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all();
  const names = new Set((result.results || []).map((row: any) => row.name));
  if (requiredTables.every(name => names.has(name))) return false;
  // Cloudflare D1 batches are transactional. Existing tables/rows are preserved.
  await db.batch(schemaStatements.map(statement => db.prepare(statement)));
  return true;
}
