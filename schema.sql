CREATE TABLE IF NOT EXISTS donasi (
  id          TEXT PRIMARY KEY,           -- "saweria:<id>" / "sociabuzz:<id>"
  sumber      TEXT NOT NULL,
  amount      INTEGER NOT NULL,
  username    TEXT NOT NULL,
  message     TEXT NOT NULL DEFAULT '',
  tes         INTEGER NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'pending',   -- pending | done | dead
  attempts    INTEGER NOT NULL DEFAULT 0,
  lease_token TEXT,
  lease_until INTEGER,
  created_at  INTEGER NOT NULL,
  done_at     INTEGER
);
CREATE INDEX IF NOT EXISTS idx_donasi_antre ON donasi (status, lease_until);

CREATE TABLE IF NOT EXISTS mentah (          -- payload webhook asli, untuk debug (dipangkas otomatis)
  n INTEGER PRIMARY KEY AUTOINCREMENT,
  sumber TEXT, waktu INTEGER, isi TEXT
);
