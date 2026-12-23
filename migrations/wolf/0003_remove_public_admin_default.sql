-- Remove only the previously published default admin password hash.
-- Custom passwords already stored by an owner are preserved unchanged.
DELETE FROM settings
WHERE key = 'panel_password'
  AND value = '56d380eb8ce1e957d07ac516af7a02d02d594cccb4e44e64584773d8b766890f';
