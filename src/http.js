// Minimal HTTP toolkit: router, JSON bodies, cookie sessions, static files, gzip.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { get, run } from './db.js';
import { HttpError, ROOT, randomToken, sha } from './util.js';

export const PUBLIC_DIR = path.join(ROOT, 'public');
const COOKIE = 'nv_sid';
const SESSION_DAYS = 14;

export class Raw { constructor(type, body, headers = {}) { this.type = type; this.body = body; this.headers = headers; } }

export function createRouter() {
  const routes = [];
  return {
    add(method, pattern, handler, auth = null) {
      const keys = [];
      const re = new RegExp('^' + pattern.replace(/:([a-z_]+)/gi, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
      routes.push({ method, re, keys, handler, auth });
    },
    match(method, pathname) {
      for (const r of routes) {
        if (r.method !== method) continue;
        const m = r.re.exec(pathname);
        if (m) return { route: r, params: Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])) };
      }
      return null;
    },
  };
}

// ---- sessions -------------------------------------------------------------
const parseCookies = (h = '') => Object.fromEntries(h.split(';').map((c) => c.trim().split('=')).filter((p) => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));

export function userFromRequest(req) {
  const tok = parseCookies(req.headers.cookie)[COOKIE];
  if (!tok) return null;
  const s = get('SELECT user_id, expires_at FROM sessions WHERE token = ?', sha(tok));
  if (!s) return null;
  if (s.expires_at < Date.now()) { run('DELETE FROM sessions WHERE token = ?', sha(tok)); return null; }
  const u = get('SELECT id, name, email, phone, role, blocked FROM users WHERE id = ?', s.user_id);
  return u && !u.blocked ? u : null;
}

export function startSession(res, userId) {
  const tok = randomToken(32);
  run('DELETE FROM sessions WHERE expires_at < ?', Date.now());
  run('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)', sha(tok), userId, Date.now() + SESSION_DAYS * 864e5);
  res.setHeader('Set-Cookie', `${COOKIE}=${tok}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_DAYS * 86400}`);
}

export function endSession(req, res) {
  const tok = parseCookies(req.headers.cookie)[COOKIE];
  if (tok) run('DELETE FROM sessions WHERE token = ?', sha(tok));
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
}

// ---- request body ---------------------------------------------------------
export function readBody(req, limit = 6 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(new HttpError(413, 'Request too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      if (!size) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new HttpError(400, 'Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

// ---- responses ------------------------------------------------------------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
};
const COMPRESSIBLE = /^(text\/|application\/json|image\/svg)/;

export function send(req, res, status, body, type, headers = {}) {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(body);
  const h = { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'SAMEORIGIN', ...headers };
  if (buf.length > 1024 && COMPRESSIBLE.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
    const z = zlib.gzipSync(buf); h['Content-Encoding'] = 'gzip'; h['Vary'] = 'Accept-Encoding'; h['Content-Length'] = z.length;
    res.writeHead(status, h); return res.end(req.method === 'HEAD' ? undefined : z);
  }
  h['Content-Length'] = buf.length;
  res.writeHead(status, h);
  res.end(req.method === 'HEAD' ? undefined : buf);
}

export const sendJSON = (req, res, status, data) => send(req, res, status, JSON.stringify(data), MIME['.json'], { 'Cache-Control': 'no-store' });

export function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/') rel = '/index.html';
  if (rel === '/admin') rel = '/admin.html';
  const file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR + path.sep) && file !== PUBLIC_DIR) return send(req, res, 403, 'Forbidden', 'text/plain');
  let st;
  try { st = fs.statSync(file); } catch { return send(req, res, 404, 'Not found', 'text/plain'); }
  if (st.isDirectory()) return send(req, res, 404, 'Not found', 'text/plain');
  const ext = path.extname(file).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  const etag = `"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
  const longLived = /^\/(img|fonts|uploads)\//.test(rel);
  const cc = longLived ? 'public, max-age=604800' : 'no-cache';
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, { ETag: etag, 'Cache-Control': cc }); return res.end(); }
  send(req, res, 200, fs.readFileSync(file), type, { ETag: etag, 'Cache-Control': cc });
}
