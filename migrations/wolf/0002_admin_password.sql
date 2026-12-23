-- MASTER YOUSEF WOLF: set the permanent default admin password.
-- The panel stores SHA-256(hex) of the password in settings.panel_password.
-- The plain password text is not stored here, only its SHA-256 hash.
INSERT OR REPLACE INTO settings (key, value)
VALUES ('panel_password', '56d380eb8ce1e957d07ac516af7a02d02d594cccb4e44e64584773d8b766890f');
