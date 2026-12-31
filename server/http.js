import { get, run } from './db.js';
import { randomToken, sha } from './util.js';
export const PUBLIC_DIR = '';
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

