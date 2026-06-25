const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'marketplace.db'));
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS presets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    seller_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    category TEXT,
    price_cents INTEGER NOT NULL,
    preview_image TEXT,
    file_path TEXT NOT NULL,
    file_name TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (seller_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS purchases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    buyer_id INTEGER NOT NULL,
    preset_id INTEGER NOT NULL,
    stripe_session_id TEXT UNIQUE,
    amount_cents INTEGER,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (buyer_id) REFERENCES users(id),
    FOREIGN KEY (preset_id) REFERENCES presets(id)
  );
`);

module.exports = db;
