DROP TABLE IF EXISTS donasi;
DROP TABLE IF EXISTS mentah;
CREATE TABLE donasi (game TEXT NOT NULL, id TEXT NOT NULL, sumber TEXT NOT NULL, amount INTEGER NOT NULL, username TEXT NOT NULL, message TEXT NOT NULL DEFAULT '', tes INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'pending', attempts INTEGER NOT NULL DEFAULT 0, lease_token TEXT, lease_until INTEGER, created_at INTEGER NOT NULL, done_at INTEGER, PRIMARY KEY (game, id));
CREATE INDEX idx_donasi_antre ON donasi (game, status, lease_until);
CREATE TABLE mentah (n INTEGER PRIMARY KEY AUTOINCREMENT, sumber TEXT, waktu INTEGER, isi TEXT);
