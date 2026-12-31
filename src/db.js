// SQLite (Node's built-in node:sqlite — no npm packages needed).
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { DATA_DIR } from './util.js';

export const DB_FILE = path.join(DATA_DIR, 'norvik.db');
export const db = new DatabaseSync(DB_FILE);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE, phone TEXT NOT NULL DEFAULT '',
  pass_salt TEXT NOT NULL, pass_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'customer',
  blocked INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS addresses (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Home', name TEXT NOT NULL, phone TEXT NOT NULL, line1 TEXT NOT NULL, line2 TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL, state TEXT NOT NULL, pincode TEXT NOT NULL, is_default INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, category TEXT NOT NULL,
  price INTEGER NOT NULL, mrp INTEGER NOT NULL, color TEXT NOT NULL DEFAULT '', color_hex TEXT NOT NULL DEFAULT '#999999',
  color_family TEXT NOT NULL DEFAULT '', size_type TEXT NOT NULL DEFAULT 'top', sizes TEXT NOT NULL DEFAULT '[]',
  fabric TEXT NOT NULL DEFAULT '', fit TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
  highlights TEXT NOT NULL DEFAULT '[]', care TEXT NOT NULL DEFAULT '', images TEXT NOT NULL DEFAULT '[]',
  badge TEXT NOT NULL DEFAULT '', stock INTEGER NOT NULL DEFAULT 0, sold INTEGER NOT NULL DEFAULT 0,
  rating REAL NOT NULL DEFAULT 0, rating_count INTEGER NOT NULL DEFAULT 0, tags TEXT NOT NULL DEFAULT '[]',
  active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL, name TEXT NOT NULL, rating INTEGER NOT NULL,
  title TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS wishlist (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE, PRIMARY KEY (user_id, product_id)
);
CREATE TABLE IF NOT EXISTS coupons (
  code TEXT PRIMARY KEY COLLATE NOCASE, kind TEXT NOT NULL, value INTEGER NOT NULL DEFAULT 0, min_order INTEGER NOT NULL DEFAULT 0,
  max_discount INTEGER NOT NULL DEFAULT 0, label TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1,
  expires_at TEXT, uses INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY, order_no TEXT NOT NULL UNIQUE, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  email TEXT NOT NULL, phone TEXT NOT NULL, ship_name TEXT NOT NULL, ship_address TEXT NOT NULL,
  subtotal INTEGER NOT NULL, discount INTEGER NOT NULL DEFAULT 0, shipping INTEGER NOT NULL DEFAULT 0, cod_fee INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL, coupon TEXT NOT NULL DEFAULT '', delivery TEXT NOT NULL DEFAULT 'standard',
  payment_method TEXT NOT NULL, payment_status TEXT NOT NULL, payment_ref TEXT NOT NULL DEFAULT '', upi_id TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'placed', history TEXT NOT NULL DEFAULT '[]', note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL, name TEXT NOT NULL, slug TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '', size TEXT NOT NULL DEFAULT '', qty INTEGER NOT NULL, price INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY, user_id INTEGER, amount INTEGER NOT NULL, method TEXT NOT NULL DEFAULT 'UPI',
  status TEXT NOT NULL, upi_id TEXT NOT NULL DEFAULT '', payload TEXT NOT NULL, order_no TEXT NOT NULL DEFAULT '',
  txn_ref TEXT NOT NULL DEFAULT '', failure_reason TEXT NOT NULL DEFAULT '',
  expires_at INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, subject TEXT NOT NULL DEFAULT '', message TEXT NOT NULL,
  is_read INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS subscribers (
  email TEXT PRIMARY KEY COLLATE NOCASE, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`);

// node:sqlite refuses undefined / boolean bindings, so normalise them here.
const norm = (p) => p.map((v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v));
export const all = (sql, ...p) => db.prepare(sql).all(...norm(p));
export const get = (sql, ...p) => db.prepare(sql).get(...norm(p));
export const run = (sql, ...p) => db.prepare(sql).run(...norm(p));

// Re-entrant: a tx() inside another tx() simply joins the outer transaction.
let depth = 0;
export function tx(fn) {
  if (depth > 0) return fn();
  db.exec('BEGIN IMMEDIATE');
  depth = 1;
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { try { db.exec('ROLLBACK'); } catch {} throw e; }
  finally { depth = 0; }
}
