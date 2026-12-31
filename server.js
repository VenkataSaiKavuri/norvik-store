// norvik — menswear store. Zero-dependency Node.js server (needs Node 22.5+ for the built-in SQLite).
//   node server.js           -> http://localhost:3000        (store)
//                               http://localhost:3000/admin  (admin dashboard)
import http from 'node:http';
import { Raw, readBody, send, sendJSON, serveStatic, userFromRequest } from './src/http.js';
import { router } from './src/api.js';
import './src/admin.js';
import { seedIfEmpty } from './src/seed.js';
import { HttpError } from './src/util.js';

if (seedIfEmpty()) console.log('Created the database with sample products, orders and demo accounts.');

const PORT = Number(process.env.PORT) || 3000;

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const { pathname } = url;
    if (!pathname.startsWith('/api/')) {
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(req, res, 405, 'Method not allowed', 'text/plain');
      return serveStatic(req, res, pathname);
    }

    const method = req.method === 'HEAD' ? 'GET' : req.method;
    const hit = router.match(method, pathname);
    if (!hit) throw new HttpError(404, 'Not found');
    const user = userFromRequest(req);
    const { auth, handler } = hit.route;
    if (auth && !user) throw new HttpError(401, 'Please sign in to continue');
    if (auth === 'admin' && user.role !== 'admin') throw new HttpError(403, 'Admin access only');

    let body = {};
    if (!['GET', 'HEAD'].includes(req.method)) {
      const origin = req.headers.origin;   // basic CSRF guard on top of SameSite cookies
      if (origin) { try { if (new URL(origin).host !== req.headers.host) throw 0; } catch { throw new HttpError(403, 'Cross-site request blocked'); } }
      body = await readBody(req);
    }
    const out = await handler({ req, res, params: hit.params, query: Object.fromEntries(url.searchParams), body, user, ip: req.socket.remoteAddress || '' });
    if (out instanceof Raw) return send(req, res, 200, out.body, out.type, { 'Cache-Control': 'no-store', ...out.headers });
    sendJSON(req, res, 200, out ?? { ok: true });
  } catch (e) {
    if (e instanceof HttpError) return sendJSON(req, res, e.status, { error: e.message, ...(e.extra || {}) });
    console.error(e);
    sendJSON(req, res, 500, { error: 'Something went wrong on our side. Please try again.' });
  }
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') console.error(`Port ${PORT} is already in use. Close the other program, or run with another port:  set PORT=3001 && node server.js`);
  else console.error(e);
  process.exit(1);
});

server.listen(PORT, () => {
  console.log(`\n  norvik store   ->  http://localhost:${PORT}`);
  console.log(`  admin panel    ->  http://localhost:${PORT}/admin`);
  console.log('  demo logins    ->  demo@norvik.com / demo123   |   admin@norvik.com / admin123\n');
});
