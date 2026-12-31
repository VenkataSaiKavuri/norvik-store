// Browser stand-in for src/db.js: the same all/get/run/tx interface, backed by SQLite compiled to
// WebAssembly (sql.js). The build copies this next to the unchanged server modules.
import { SCHEMA } from './schema.js';

let db = null, dirty = false, depth = 0;

export function open(SQL, bytes) {
  db?.close();
  db = bytes ? new SQL.Database(bytes) : new SQL.Database();
  db.run('PRAGMA foreign_keys = ON');
  db.exec(SCHEMA);
  dirty = false;
}

export function snapshot() {
  const bytes = db.export();            // sql.js reopens the database here, which resets PRAGMAs
  db.run('PRAGMA foreign_keys = ON');
  dirty = false;
  return bytes;
}

export const isDirty = () => dirty;

const norm = (p) => p.map((v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v));

function query(sql, params, max = Infinity) {
  const statement = db.prepare(sql);
  try {
    if (params.length) statement.bind(norm(params));
    const rows = [];
    while (rows.length < max && statement.step()) rows.push(statement.getAsObject());
    return rows;
  } finally { statement.free(); }
}

export const all = (sql, ...p) => query(sql, p);
export const get = (sql, ...p) => query(sql, p, 1)[0];
export const run = (sql, ...p) => {
  query(sql, p);
  const changes = db.getRowsModified();
  if (changes) dirty = true;
  return { changes, lastInsertRowid: query('SELECT last_insert_rowid() AS id', [])[0].id };
};

// Re-entrant: a tx() inside another tx() simply joins the outer transaction.
export function tx(fn) {
  if (depth > 0) return fn();
  db.run('BEGIN IMMEDIATE');
  depth = 1;
  try { const r = fn(); db.run('COMMIT'); return r; }
  catch (e) { try { db.run('ROLLBACK'); } catch { /* already rolled back */ } throw e; }
  finally { depth = 0; }
}
