-- Growth Academy e-mail drip (days 2-7). Same SQL as server/db.ts ensureSchema(), which also creates it at runtime.
CREATE TABLE IF NOT EXISTS academy_drip (
  email TEXT PRIMARY KEY,
  uid TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  archetype TEXT NOT NULL,
  goal TEXT NOT NULL,
  start_utc INTEGER NOT NULL,
  last_day INTEGER NOT NULL DEFAULT 1,
  next_due INTEGER NOT NULL,
  fails INTEGER NOT NULL DEFAULT 0,
  unsub INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS academy_drip_due ON academy_drip(unsub, next_due);
CREATE TABLE IF NOT EXISTS app_kv (k TEXT PRIMARY KEY, v INTEGER NOT NULL);
