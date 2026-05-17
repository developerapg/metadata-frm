-- MFT local SQLite store — initial schema.
-- Holds app-internal state: saved connections, ingestion jobs, audit log.
-- The METADATA table itself lives in the USER'S target database, NOT here.

CREATE TABLE IF NOT EXISTS app_meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Placeholders for upcoming phases (created here so a single migration handles them).
-- Connections (Fase 2): password is encrypted at rest with CONNECTION_SECRET_KEY.
CREATE TABLE IF NOT EXISTS connections (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  name              TEXT NOT NULL UNIQUE,
  engine            TEXT NOT NULL DEFAULT 'postgres',
  host              TEXT NOT NULL,
  port              INTEGER NOT NULL,
  database          TEXT NOT NULL,
  schema_name       TEXT NOT NULL,
  username          TEXT NOT NULL,
  password_cipher   TEXT NOT NULL, -- libsodium / aes-gcm ciphertext (Fase 2)
  is_active         INTEGER NOT NULL DEFAULT 0,
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Ingestion jobs (Fase 4): live status tracking for the SSE log stream.
CREATE TABLE IF NOT EXISTS ingestion_jobs (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  connection_id INTEGER NOT NULL REFERENCES connections(id) ON DELETE CASCADE,
  status        TEXT NOT NULL CHECK (status IN ('pending','running','completed','failed')),
  started_at    TEXT,
  finished_at   TEXT,
  summary_json  TEXT,
  log_path      TEXT
);

-- Operation log (Fase 9): audit of every runtime CRUD against a physical table.
CREATE TABLE IF NOT EXISTS operation_log (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  ts            TEXT NOT NULL DEFAULT (datetime('now')),
  form_id       INTEGER,
  operation     TEXT NOT NULL CHECK (operation IN ('insert','update','delete','select')),
  pk_json       TEXT,
  success       INTEGER NOT NULL,
  error_message TEXT
);

CREATE INDEX IF NOT EXISTS operation_log_ts_idx ON operation_log (ts);
CREATE INDEX IF NOT EXISTS ingestion_jobs_status_idx ON ingestion_jobs (status);
