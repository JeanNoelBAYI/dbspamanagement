const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(path.join(DATA_DIR, 'solene.sqlite3'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = OFF');

const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
db.exec(schema);

// `CREATE TABLE IF NOT EXISTS` above only helps on a fresh database — for a
// database created before the users table grew these columns, add them here.
const userColumns = db.prepare("PRAGMA table_info(users)").all().map(c => c.name);
if (!userColumns.includes('provider')) db.exec('ALTER TABLE users ADD COLUMN provider TEXT');
if (!userColumns.includes('provider_id')) db.exec('ALTER TABLE users ADD COLUMN provider_id TEXT');
if (!userColumns.includes('email_verified')) db.exec('ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0');
db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_users_provider_identity
  ON users(provider, provider_id) WHERE provider IS NOT NULL`);

module.exports = db;
