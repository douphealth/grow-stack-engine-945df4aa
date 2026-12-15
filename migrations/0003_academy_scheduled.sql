-- Lessons handed to Brevo with scheduledAt (cancelled on unsubscribe). Same SQL as server/db.ts ensureSchema().
CREATE TABLE IF NOT EXISTS academy_scheduled (batch_id TEXT PRIMARY KEY, email TEXT NOT NULL, day INTEGER NOT NULL, send_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS academy_scheduled_email ON academy_scheduled(email, send_at);
