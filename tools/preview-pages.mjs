// Serves dist/ the way GitHub Pages does: from a sub-folder, static files only.
//   npm run preview:pages   ->  http://localhost:4173/norvik-store/
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const DIST = path.resolve(import.meta.dirname, '..', 'dist');
const PREFIX = '/norvik-store';
const PORT = Number(process.env.PORT) || 4173;
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };

http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  if (pathname === PREFIX) { res.writeHead(301, { Location: `${PREFIX}/` }); return res.end(); }
  const notFound = () => { res.writeHead(404); res.end('Not found'); };
  if (!pathname.startsWith(`${PREFIX}/`)) return notFound();
  let file = path.join(DIST, decodeURIComponent(pathname.slice(PREFIX.length)));
  if (file !== DIST && !file.startsWith(DIST + path.sep)) return notFound();
  if (pathname.endsWith('/')) file = path.join(file, 'index.html');
  else if (!path.extname(file) && fs.existsSync(`${file}.html`)) file += '.html';
  if (!fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return notFound();
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log(`Pages preview -> http://localhost:${PORT}${PREFIX}/`));
