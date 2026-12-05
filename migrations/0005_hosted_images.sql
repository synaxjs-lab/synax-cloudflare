CREATE TABLE IF NOT EXISTS synax_hosted_images (id TEXT PRIMARY KEY, provider_file_id TEXT NOT NULL, path TEXT NOT NULL, mime TEXT NOT NULL, bytes INTEGER NOT NULL, created_at INTEGER NOT NULL);
