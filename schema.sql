-- Skema database D1 untuk aplikasi Kontrak.
-- Jalankan sekali (aman diulang):
--   npx wrangler d1 execute kontrak-db --remote --file schema.sql

CREATE TABLE IF NOT EXISTS projects (
  id         TEXT PRIMARY KEY,
  nama       TEXT,
  data       TEXT NOT NULL,          -- JSON lengkap state aplikasi (input + referensi + snapshot)
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_projects_updated ON projects (updated_at DESC);
