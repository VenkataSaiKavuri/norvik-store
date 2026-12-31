// Builds the static version of the store for GitHub Pages into dist/.
//   npm run build:pages
// The frontend comes from public/, the server code from src/, and pages/ supplies the few browser
// replacements. Nothing in public/ or src/ is modified.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const SERVER = path.join(DIST, 'server');
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8').replace(/\r\n/g, '\n');
const emit = (name, text) => fs.writeFileSync(path.join(SERVER, name), text);

/** Text between two markers; fails loudly if the source no longer looks as expected. */
function section(source, from, to, label) {
  const start = source.indexOf(from), end = to ? source.indexOf(to, start) : source.length;
  if (start < 0 || end < 0) throw new Error(`build-pages: could not find the expected code in ${label} (${from})`);
  return source.slice(start, end);
}

fs.rmSync(DIST, { recursive: true, force: true });
fs.cpSync(path.join(ROOT, 'public'), DIST, { recursive: true, filter: (src) => path.relative(path.join(ROOT, 'public'), src) !== 'uploads' });
fs.mkdirSync(SERVER);

// ---- server code ---------------------------------------------------------------
for (const name of ['api.js', 'orders.js', 'pricing.js', 'gateway.js', 'seed.js', 'catalog.js']) emit(name, read('src', name));

let nodeImports = 0;
emit('admin.js', read('src', 'admin.js').replace(/from 'node:(fs|path)';/g, () => { nodeImports++; return "from './node-stub.js';"; }));
if (nodeImports !== 2) throw new Error('build-pages: expected src/admin.js to import node:fs and node:path');
emit('node-stub.js', '// Only the upload route uses these, and pages/upload.js replaces that route.\nexport default {};\n');

const util = read('src', 'util.js');
emit('util.js', [
  "export { hashPassword, randomToken, sha, sign, verifyPassword } from './crypto.js';",
  section(util, 'export class HttpError', '// A per-install secret', 'src/util.js'),
  section(util, '// Strip control characters', null, 'src/util.js'),
].join('\n'));

emit('http.js', [
  "import { get, run } from './db.js';",
  "import { randomToken, sha } from './util.js';",
  "export const PUBLIC_DIR = '';",
  section(read('src', 'http.js'), 'const COOKIE', '// ---- request body', 'src/http.js'),
].join('\n'));

const schema = /db\.exec\(`(\s*CREATE TABLE[\s\S]*?)`\);/.exec(read('src', 'db.js'))?.[1];
if (!schema) throw new Error('build-pages: could not find the schema in src/db.js');
// A new catalogue or schema gets a new key, so returning visitors are re-seeded instead of seeing stale data.
const dataKey = createHash('sha256').update(schema + read('src', 'seed.js') + read('src', 'catalog.js')).digest('hex').slice(0, 8);
emit('schema.js', `export const DATA_KEY = '${dataKey}';\nexport const SCHEMA = ${JSON.stringify(schema)};\n`);

for (const name of ['boot.js', 'db.js', 'crypto.js', 'upload.js']) emit(name, read('pages', name));

// ---- frontend: make every path relative, because Pages serves from /<repo>/ -----------
function* files(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (full === SERVER) continue;
    if (entry.isDirectory()) yield* files(full); else yield full;
  }
}
const ROOTED = /(["'`])\/(img|fonts|css|js|uploads)\//g;
const leftovers = [];
let pages = 0;
for (const file of files(DIST)) {
  if (!/\.(html|js|json|webmanifest)$/.test(file)) continue;
  let text = fs.readFileSync(file, 'utf8')
    .replace(ROOTED, '$1$2/')
    .replaceAll('"/favicon.svg"', '"favicon.svg"')
    .replaceAll('href="/admin"', 'href="admin.html"')
    .replaceAll("location.href = '/admin'", "location.href = 'admin.html'")
    .replaceAll('href="/#/', 'href="./#/')
    .replaceAll('href="/"', 'href="./"')
    .replaceAll('location.origin + i)', 'new URL(i, location.href).href)');
  if (file.endsWith('.html')) {
    const app = /<script type="module" src="js\/(app|admin)\.js"><\/script>/;
    if (!app.test(text)) throw new Error(`build-pages: no app script found in ${path.basename(file)}`);
    text = text.replace(app, (tag) => `<script type="module" src="server/boot.js"></script>\n  ${tag}`);
    pages++;
  }
  if (/(href|src|action)=["']\/(?!\/|api\/)|location\.href = ['"]\//.test(text)) leftovers.push(path.relative(DIST, file));
  fs.writeFileSync(file, text);
}
if (leftovers.length) throw new Error(`build-pages: root-absolute links remain in ${leftovers.join(', ')}`);
if (pages !== 2) throw new Error(`build-pages: expected index.html and admin.html, found ${pages} page(s)`);

fs.writeFileSync(path.join(DIST, '.nojekyll'), '');
console.log(`Built dist/ (data key ${dataKey}).`);
