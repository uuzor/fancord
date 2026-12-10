CREATE TABLE IF NOT EXISTS storage_objects (
  key TEXT PRIMARY KEY,
  sha256 TEXT NOT NULL,
  type TEXT NOT NULL,
  owner TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size INTEGER NOT NULL,
  url TEXT NOT NULL,
  body TEXT,
  r2_key TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_storage_owner
  ON storage_objects (owner, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_storage_type
  ON storage_objects (type, created_at DESC);
