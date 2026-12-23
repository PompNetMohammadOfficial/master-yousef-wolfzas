-- Server-side registry for opaque, expiring admin browser sessions.
-- The browser receives only a random token; password hashes never leave the Worker.
CREATE TABLE IF NOT EXISTS wolf_admin_sessions (
  token_hash TEXT PRIMARY KEY,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_wolf_admin_sessions_expiry
  ON wolf_admin_sessions(expires_at);
