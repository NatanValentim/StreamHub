// Test-environment defaults. Runs before any test module is imported, so the
// singleton `db.mjs` opens an in-memory SQLite database instead of touching the
// on-disk `server/data/sessions.db`.
process.env.SESSION_DB = ':memory:';
