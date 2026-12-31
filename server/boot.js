// GitHub Pages only serves static files, so this runs the store's server code inside the page:
// fetch('/api/…') is answered locally, and the database is saved in the browser (IndexedDB).
// Every visitor therefore gets a private copy of the shop — nothing is sent to the site owner.
import { router } from './api.js';
import { listUploads } from './upload.js';
import './admin.js';
import { Raw, userFromRequest } from './http.js';
import { isDirty, open, snapshot } from './db.js';
import { seedIfEmpty } from './seed.js';
import { HttpError } from './util.js';
import { DATA_KEY } from './schema.js';

const SQLJS = 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.17.0';
const SQLJS_HASH = 'sha384-p+gmDWz9RTxiyeXHi+fzFQMTkDZBCvBgtDYSwt4J7zgo/8wS3o5WXVKWIyBu+E0z';
const WASM_HASH = 'sha384-b2P1OTthx4V8B5/OadI7Wk+QdOLiRywJNk5VedSNeaBpiJXpD9iYRLyagv3EKH8i';
const SESSION_KEY = 'nv_demo_sid';
const IDB_NAME = `norvik-demo-${DATA_KEY}`;
const realFetch = window.fetch.bind(window);

// ---- saved database --------------------------------------------------------
const done = (request) => new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
let idb = null;
function openStore() {
  const request = indexedDB.open(IDB_NAME, 1);
  request.onupgradeneeded = () => request.result.createObjectStore('kv');
  return done(request);
}
const read = (key) => done(idb.transaction('kv').objectStore('kv').get(key));
function write(entries) {
  return new Promise((resolve, reject) => {
    const t = idb.transaction('kv', 'readwrite');
    for (const [key, value] of Object.entries(entries)) t.objectStore('kv').put(value, key);
    t.oncomplete = resolve;
    t.onerror = t.onabort = () => reject(t.error);
  });
}

let SQL = null, version = 0;
async function sync() {                       // another tab (e.g. the admin panel) may have saved a newer copy
  const saved = (await read('version')) || 0;
  if (saved !== version) { open(SQL, await read('db')); version = saved; }
}
async function save() {
  version += 1;
  await write({ db: snapshot(), version });
}
const locked = (fn) => navigator.locks.request(IDB_NAME, fn);

// ---- start up ----------------------------------------------------------------
function loadScript(src, integrity) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    Object.assign(s, { src, integrity, crossOrigin: 'anonymous', onload: resolve, onerror: () => reject(new Error('Could not load the database engine. Check your connection and reload.')) });
    document.head.append(s);
  });
}
async function start() {
  await loadScript(`${SQLJS}/sql-wasm.min.js`, SQLJS_HASH);
  const wasmBinary = await (await realFetch(`${SQLJS}/sql-wasm.wasm`, { integrity: WASM_HASH })).arrayBuffer();
  SQL = await window.initSqlJs({ wasmBinary });
  idb = await openStore();
  await locked(async () => {
    open(SQL);
    await sync();
    if (seedIfEmpty()) await save();
  });
}
const ready = start();
ready.catch((e) => console.error(e));

// ---- requests ------------------------------------------------------------------
const json = (status, data) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

// The site lives in a sub-folder, so image paths go out relative and come back root-relative.
function toPage(text) {
  let out = text.replaceAll('"/img/', '"img/');
  if (out.includes('"/uploads/')) for (const u of listUploads()) out = out.replaceAll(`"${u.path}"`, `"${u.data}"`);
  return out;
}
function fromPage(text, pathname) {
  let out = text.replaceAll('"img/', '"/img/');
  if (pathname !== '/api/admin/upload' && out.includes('"data:image/')) for (const u of listUploads()) out = out.replaceAll(`"${u.data}"`, `"${u.path}"`);
  return out;
}

function handle(method, url, rawBody) {
  const req = { method, headers: { cookie: localStorage.getItem(SESSION_KEY) || '' } };
  const res = { setHeader: (name, value) => { if (name === 'Set-Cookie') localStorage.setItem(SESSION_KEY, value.split(';')[0]); } };
  try {
    const hit = router.match(method === 'HEAD' ? 'GET' : method, url.pathname);
    if (!hit) throw new HttpError(404, 'Not found');
    const user = userFromRequest(req);
    const { auth, handler } = hit.route;
    if (auth && !user) throw new HttpError(401, 'Please sign in to continue');
    if (auth === 'admin' && user.role !== 'admin') throw new HttpError(403, 'Admin access only');
    const body = rawBody ? JSON.parse(fromPage(rawBody, url.pathname)) : {};
    const out = handler({ req, res, params: hit.params, query: Object.fromEntries(url.searchParams), body, user, ip: 'this-browser' });
    if (out instanceof Raw) return new Response(out.body, { headers: { 'Content-Type': out.type, ...out.headers } });
    const text = toPage(JSON.stringify(out ?? { ok: true }));
    return new Response(text, { headers: { 'Content-Type': 'application/json' } });
  } catch (e) {
    if (e instanceof HttpError) return json(e.status, { error: e.message, ...(e.extra || {}) });
    console.error(e);
    return json(500, { error: 'Something went wrong on our side. Please try again.' });
  }
}

window.fetch = async (input, options = {}) => {
  if (typeof input !== 'string' || !input.startsWith('/api/')) return realFetch(input, options);
  try {
    await ready;
    return await locked(async () => {
      await sync();
      const response = handle((options.method || 'GET').toUpperCase(), new URL(input, location.origin), options.body);
      if (isDirty()) await save();
      return response;
    });
  } catch (e) {
    console.error(e);
    return json(500, { error: e.message || 'The demo database could not be opened.' });
  }
};

// CSV export links point at the API, so build the download here.
document.addEventListener('click', async (e) => {
  const link = e.target.closest?.('a[href^="/api/"]');
  if (!link) return;
  e.preventDefault();
  const response = await window.fetch(link.getAttribute('href'));
  if (!response.ok) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await response.blob());
  a.download = /filename="([^"]+)"/.exec(response.headers.get('Content-Disposition') || '')?.[1] || 'export.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}, true);

// ---- "this is a demo" line + reset -------------------------------------------------
const footer = document.getElementById('footer');
if (footer) {
  const note = document.createElement('p');
  note.style.cssText = 'margin:0;padding:14px 20px;text-align:center;font-size:13px;opacity:.75';
  note.append('Everything you enter here stays in this browser. ');
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.textContent = 'Reset demo data';
  reset.style.cssText = 'font:inherit;text-decoration:underline;background:none;border:0;padding:0;cursor:pointer;color:inherit';
  reset.addEventListener('click', async () => {
    if (!confirm('Reset the demo? Your demo orders, accounts and bag in this browser will be erased.')) return;
    await ready;
    await locked(async () => { open(SQL); seedIfEmpty(); version = (await read('version')) || 0; await save(); });
    Object.keys(localStorage).filter((k) => k.startsWith('nv_') && k !== 'nv_demo_secret').forEach((k) => localStorage.removeItem(k));
    location.reload();
  });
  note.append(reset);
  footer.after(note);
}
