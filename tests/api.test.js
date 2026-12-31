// Run with:  npm test      (starts its own server + throw-away database, nothing in /data is touched)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 3300 + Math.floor(Math.random() * 400);
const BASE = `http://localhost:${PORT}`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'norvik-test-'));
let server;

class Client {
  constructor() { this.cookie = ''; }
  async call(method, url, body) {
    const res = await fetch(BASE + url, { method, headers: { 'Content-Type': 'application/json', Cookie: this.cookie }, body: body ? JSON.stringify(body) : undefined });
    const set = res.headers.get('set-cookie');
    if (set) this.cookie = set.split(';')[0];
    const type = res.headers.get('content-type') || '';
    const data = type.includes('json') ? await res.json() : await res.text();
    return { status: res.status, data, headers: res.headers };
  }
  get = (u) => this.call('GET', u);
  post = (u, b) => this.call('POST', u, b || {});
  put = (u, b) => this.call('PUT', u, b || {});
  patch = (u, b) => this.call('PATCH', u, b || {});
  del = (u) => this.call('DELETE', u);
}

const address = { name: 'Test Buyer', phone: '9876501234', email: 'buyer@example.com', line1: '21 Park Lane', line2: '', city: 'Bengaluru', state: 'Karnataka', pincode: '560001' };
const guest = new Client(), admin = new Client(), cust = new Client();
const stockOf = async (slug) => (await guest.get(`/api/products/${slug}`)).data.product.stock;

before(async () => {
  server = spawn(process.execPath, ['server.js'], { cwd: path.resolve(import.meta.dirname, '..'), env: { ...process.env, PORT: String(PORT), NORVIK_DATA: tmp }, stdio: 'pipe' });
  for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE + '/api/config')).ok) return; } catch {} await new Promise((r) => setTimeout(r, 250)); }
  throw new Error('server did not start');
});
after(async () => {
  if (server) { const gone = new Promise((r) => server.once('exit', r)); server.kill(); await gone; }
  try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); } catch { /* Windows may keep the file locked briefly; it is only a temp folder */ }
});

test('catalogue: list, filter, sort, search, detail', async () => {
  const all = (await guest.get('/api/products?limit=60')).data;
  assert.equal(all.total, 25);
  const shirts = (await guest.get('/api/products?cat=shirts')).data;
  assert.equal(shirts.total, 4);
  const cheap = (await guest.get('/api/products?sort=price-asc&limit=3')).data.items;
  assert.ok(cheap[0].price <= cheap[1].price && cheap[1].price <= cheap[2].price);
  assert.ok((await guest.get('/api/products?q=linen')).data.total >= 3);
  assert.equal((await guest.get('/api/products?color=black')).data.items[0].color_family, 'black');
  const d = (await guest.get('/api/products/oxford-button-down-shirt')).data;
  assert.equal(d.product.images.length, 8);
  assert.ok(d.reviews.length >= 3 && d.related.length === 4);
  assert.equal((await guest.get('/api/products/nope')).status, 404);
});

test('auth: register, login, logout, wrong password, duplicates', async () => {
  const r = await cust.post('/api/auth/register', { name: 'Test User', email: 'tester@example.com', password: 'secret1' });
  assert.equal(r.status, 200);
  assert.equal((await cust.get('/api/auth/me')).data.user.email, 'tester@example.com');
  await cust.post('/api/auth/logout');
  assert.equal((await cust.get('/api/auth/me')).data.user, null);
  assert.equal((await new Client().post('/api/auth/login', { email: 'tester@example.com', password: 'wrong' })).status, 401);
  assert.equal((await new Client().post('/api/auth/register', { name: 'Dup', email: 'TESTER@example.com', password: 'secret1' })).status, 409);
  assert.equal((await new Client().post('/api/auth/register', { name: 'Short', email: 'x@example.com', password: '123' })).status, 400);
  assert.equal((await cust.post('/api/auth/login', { email: 'tester@example.com', password: 'secret1' })).status, 200);
  assert.equal((await admin.post('/api/auth/login', { email: 'admin@norvik.com', password: 'admin123' })).data.user.role, 'admin');
});

test('PIN codes and COD rules', async () => {
  const ok = (await guest.get('/api/pincode/560001')).data;
  assert.equal(ok.state, 'Karnataka'); assert.equal(ok.cod, true); assert.ok(ok.express);
  const remote = (await guest.get('/api/pincode/744101')).data;
  assert.equal(remote.cod, false); assert.equal(remote.express, false);
  assert.equal((await guest.get('/api/pincode/12345')).status, 400);
  const items = [{ id: 1, size: 'M', qty: 1 }];
  const q = (await guest.post('/api/checkout/quote', { items, method: 'COD', pincode: '560001' })).data;
  assert.equal(q.cod_fee, 49); assert.equal(q.total, q.subtotal + q.shipping + 49);
  assert.equal((await guest.post('/api/checkout/quote', { items, method: 'COD', pincode: '744101' })).status, 400);
  assert.equal((await guest.post('/api/checkout/quote', { items, method: 'UPI', pincode: '744101', delivery: 'express' })).status, 400);
  const big = (await guest.post('/api/checkout/quote', { items: [{ id: 12, size: '38', qty: 3 }, { id: 14, size: '38', qty: 1 }], method: 'COD', pincode: '560001' }));
  assert.equal(big.status, 400); assert.match(big.data.error, /up to/);
});

test('pricing: coupons, shipping threshold, server ignores client prices', async () => {
  const items = [{ id: 1, size: 'M', qty: 1, price: 1 }];   // client-sent price must be ignored
  const base = (await guest.post('/api/cart/price', { items })).data;
  assert.equal(base.lines[0].price, 2299); assert.equal(base.shipping, 0);              // 2299 >= 1999 -> free shipping
  const cheap = (await guest.post('/api/cart/price', { items: [{ id: 5, size: 'M', qty: 1 }] })).data;
  assert.equal(cheap.shipping, 99);
  const w = (await guest.post('/api/cart/price', { items, coupon: 'welcome10' })).data;
  assert.equal(w.discount, 230); assert.equal(w.coupon.code, 'WELCOME10');
  assert.match((await guest.post('/api/cart/price', { items: [{ id: 5, size: 'M', qty: 1 }], coupon: 'NORVIK20' })).data.coupon_error, /more/);
  assert.match((await guest.post('/api/cart/price', { items, coupon: 'BOGUS' })).data.coupon_error, /not valid/);
  const lenient = (await guest.post('/api/cart/price', { items: [{ id: 1, size: 'XXXL', qty: 1 }, { id: 5, size: 'M', qty: 2 }] })).data;
  assert.equal(lenient.lines.length, 1); assert.equal(lenient.issues.length, 1);
});

test('COD: guest order, stock, tracking, cancel restores stock', async () => {
  const before = await stockOf('stretch-chinos');
  const o = await guest.post('/api/orders', { items: [{ id: 17, size: '32', qty: 2 }], method: 'COD', delivery: 'standard', address });
  assert.equal(o.status, 200);
  const no = o.data.order_no;
  assert.match(no, /^NV\d+$/);
  assert.equal(await stockOf('stretch-chinos'), before - 2);
  const view = (await guest.get(`/api/orders/${no}?t=${o.data.token}`)).data.order;
  assert.equal(view.payment_method, 'COD'); assert.equal(view.payment_status, 'PENDING'); assert.equal(view.status, 'placed');
  assert.equal(view.cod_fee, 49); assert.equal(view.total, view.subtotal - view.discount + view.shipping + 49);
  assert.equal((await guest.get(`/api/orders/${no}`)).status, 404);                      // no token, not the owner
  assert.equal((await guest.get(`/api/orders/${no}?t=bad`)).status, 404);
  assert.equal((await guest.post('/api/track', { order_no: no, contact: '9876501234' })).status, 200);
  assert.equal((await guest.post('/api/track', { order_no: no, contact: 'BUYER@example.com' })).status, 200);
  assert.equal((await guest.post('/api/track', { order_no: no, contact: '9000000000' })).status, 404);
  const c = await guest.post(`/api/orders/${no}/cancel?t=${o.data.token}`, { reason: 'changed my mind' });
  assert.equal(c.data.order.status, 'cancelled'); assert.equal(c.data.order.payment_status, 'VOID');
  assert.equal(await stockOf('stretch-chinos'), before);
  assert.equal((await guest.post(`/api/orders/${no}/cancel?t=${o.data.token}`)).status, 400);
});

test('order validation: bad address, bad size, over-stock, empty bag', async () => {
  const items = [{ id: 1, size: 'M', qty: 1 }];
  assert.equal((await guest.post('/api/orders', { items, method: 'COD', address: { ...address, phone: '12345' } })).status, 400);
  assert.equal((await guest.post('/api/orders', { items, method: 'COD', address: { ...address, pincode: '999999' } })).status, 400);
  assert.equal((await guest.post('/api/orders', { items, method: 'COD', address: { ...address, state: 'Narnia' } })).status, 400);
  assert.equal((await guest.post('/api/orders', { items: [{ id: 1, size: 'Z', qty: 1 }], method: 'COD', address })).status, 400);
  assert.equal((await guest.post('/api/orders', { items: [{ id: 1, size: 'M', qty: 999 }], method: 'COD', address })).status, 400);
  assert.equal((await guest.post('/api/orders', { items: [], method: 'COD', address })).status, 400);
  assert.equal((await guest.post('/api/orders', { items, method: 'CARD', address })).status, 400);
});

test('UPI gateway: no order until approved; decline, bank failure, retry, success', async () => {
  const stock0 = await stockOf('pima-pocket-tee');
  const o = await guest.post('/api/orders', { items: [{ id: 6, size: 'L', qty: 1 }], method: 'UPI', address });
  const pid = o.data.payment_id;
  assert.ok(pid.startsWith('pay_')); assert.equal(o.data.order_no, undefined);
  assert.equal(await stockOf('pima-pocket-tee'), stock0);                                   // nothing reserved yet
  assert.equal((await guest.post('/api/pay/verify-vpa', { upi_id: 'not a upi' })).data.valid, false);
  assert.equal((await guest.post('/api/pay/verify-vpa', { upi_id: 'raj@nosuchbank' })).data.valid, false);
  assert.equal((await guest.post('/api/pay/verify-vpa', { upi_id: 'raj@okaxis' })).data.app, 'Google Pay');
  assert.equal((await guest.post(`/api/pay/${pid}/respond`, { action: 'approve' })).status, 400);   // nothing was requested
  assert.equal((await guest.post(`/api/pay/${pid}/collect`, { upi_id: 'bad' })).status, 400);
  assert.equal((await guest.post(`/api/pay/${pid}/collect`, { upi_id: 'raj@okaxis' })).data.payment.status, 'AWAITING_APPROVAL');
  assert.equal((await guest.post(`/api/pay/${pid}/respond`, { action: 'decline' })).data.payment.status, 'FAILED');
  // bank failure test id
  await guest.post(`/api/pay/${pid}/collect`, { upi_id: 'fail@norpay' });
  const f = (await guest.post(`/api/pay/${pid}/respond`, { action: 'approve' })).data.payment;
  assert.equal(f.status, 'FAILED'); assert.match(f.failure_reason, /insufficient/);
  assert.equal((await admin.get('/api/admin/orders?q=Test Buyer')).data.items.filter((x) => x.payment_method === 'UPI').length, 0);   // still no order
  // retry with a good id
  await guest.post(`/api/pay/${pid}/collect`, { upi_id: 'raj@okaxis' });
  const s = await guest.post(`/api/pay/${pid}/respond`, { action: 'approve' });
  assert.equal(s.data.payment.status, 'SUCCESS'); assert.ok(s.data.payment.order_no); assert.ok(s.data.token);
  assert.equal(await stockOf('pima-pocket-tee'), stock0 - 1);
  const order = (await guest.get(`/api/orders/${s.data.payment.order_no}?t=${s.data.token}`)).data.order;
  assert.equal(order.payment_status, 'PAID'); assert.equal(order.payment_method, 'UPI'); assert.equal(order.cod_fee, 0);
  assert.ok(order.upi_id.includes('*') && order.upi_id.endsWith('@okaxis'));               // the UPI ID is masked in responses
  // approving twice does not create a second order or take stock twice
  const again = await guest.post(`/api/pay/${pid}/respond`, { action: 'approve' });
  assert.equal(again.data.payment.order_no, s.data.payment.order_no);
  assert.equal(await stockOf('pima-pocket-tee'), stock0 - 1);
  // cancelling a paid UPI order refunds it
  const c = await guest.post(`/api/orders/${order.order_no}/cancel?t=${s.data.token}`);
  assert.equal(c.data.order.payment_status, 'REFUNDED'); assert.equal(await stockOf('pima-pocket-tee'), stock0);
});

test('last unit: two buyers cannot both get it', async () => {
  const slug = 'wool-blend-overcoat';
  const left = await stockOf(slug);
  // one bag line holds at most 10 units, so split the remaining stock over two sizes
  const lines = [{ id: 14, size: '40', qty: Math.min(left, 6) }, ...(left > 6 ? [{ id: 14, size: '38', qty: left - 6 }] : [])];
  const first = await guest.post('/api/orders', { items: lines, method: 'UPI', address });
  const second = await guest.post('/api/orders', { items: lines, method: 'UPI', address });
  assert.equal(first.status, 200); assert.equal(second.status, 200);          // both may start paying...
  for (const p of [first, second]) await guest.post(`/api/pay/${p.data.payment_id}/collect`, { upi_id: 'abc@ybl' });
  assert.equal((await guest.post(`/api/pay/${first.data.payment_id}/respond`, { action: 'approve' })).data.payment.status, 'SUCCESS');
  const lost = (await guest.post(`/api/pay/${second.data.payment_id}/respond`, { action: 'approve' })).data.payment;
  assert.equal(lost.status, 'FAILED'); assert.match(lost.failure_reason, /stock|left/i);   // ...but only one succeeds
  assert.equal(await stockOf(slug), 0);
});

test('reviews, wishlist and addresses need an account', async () => {
  assert.equal((await guest.post('/api/products/stretch-chinos/reviews', { rating: 5, body: 'great trousers really' })).status, 401);
  const r = await cust.post('/api/products/stretch-chinos/reviews', { rating: 5, title: 'Great', body: 'These fit really well and look sharp.' });
  assert.equal(r.status, 200);
  assert.equal((await cust.post('/api/products/stretch-chinos/reviews', { rating: 4, body: 'a second review of the same item' })).status, 409);
  assert.equal((await cust.post('/api/products/stretch-chinos/reviews', { rating: 9, body: 'a long enough review text' })).status, 400);
  assert.ok((await guest.get('/api/products/stretch-chinos')).data.reviews.some((x) => x.title === 'Great'));
  assert.equal((await guest.get('/api/wishlist')).status, 401);
  await cust.post('/api/wishlist', { product_id: 17 });
  assert.deepEqual((await cust.get('/api/wishlist')).data.ids, [17]);
  await cust.del('/api/wishlist/17');
  assert.deepEqual((await cust.get('/api/wishlist')).data.ids, []);
  const a = await cust.post('/api/addresses', { ...address, label: 'Office' });
  assert.equal(a.data.item.is_default, true);
  assert.equal((await cust.get('/api/addresses')).data.items.length, 1);
  await cust.del(`/api/addresses/${a.data.item.id}`);
  assert.equal((await cust.get('/api/addresses')).data.items.length, 0);
});

test('signed-in order shows in history; other users cannot read it', async () => {
  const o = await cust.post('/api/orders', { items: [{ id: 1, size: 'L', qty: 1 }], method: 'COD', address, save_address: true });
  const mine = (await cust.get('/api/orders')).data.items;
  assert.equal(mine[0].order_no, o.data.order_no);
  assert.equal((await cust.get(`/api/orders/${o.data.order_no}`)).status, 200);          // owner needs no token
  const other = new Client(); await other.post('/api/auth/register', { name: 'Other', email: 'other@example.com', password: 'secret1' });
  assert.equal((await other.get(`/api/orders/${o.data.order_no}`)).status, 404);
  assert.equal((await cust.get('/api/addresses')).data.items.length, 1);                  // saved at checkout
});

test('admin: auth, status flow, COD paid on delivery, CSV, coupons', async () => {
  assert.equal((await guest.get('/api/admin/stats')).status, 401);
  assert.equal((await cust.get('/api/admin/stats')).status, 403);
  const o = await guest.post('/api/orders', { items: [{ id: 5, size: 'M', qty: 1 }], method: 'COD', address });
  const no = o.data.order_no;
  assert.equal((await admin.patch(`/api/admin/orders/${no}`, { status: 'packed' })).data.order.status, 'packed');
  assert.equal((await admin.patch(`/api/admin/orders/${no}`, { status: 'bogus' })).status, 400);
  let d = (await admin.patch(`/api/admin/orders/${no}`, { status: 'delivered', note: 'Handed over' })).data.order;
  assert.equal(d.status, 'delivered'); assert.equal(d.payment_status, 'PAID');             // cash collected on delivery
  assert.ok(d.history.length >= 3);
  assert.equal((await admin.patch(`/api/admin/orders/${no}`, { status: 'cancelled' })).status, 400);
  const csv = (await admin.get('/api/admin/export/orders.csv'));
  assert.match(csv.headers.get('content-type'), /csv/); assert.ok(csv.data.includes(no));
  assert.equal((await admin.post('/api/admin/coupons', { code: 'tenoff', kind: 'flat', value: 10, label: 'x' })).status, 200);
  assert.equal((await guest.post('/api/cart/price', { items: [{ id: 1, size: 'M', qty: 1 }], coupon: 'TENOFF' })).data.discount, 10);
  await admin.del('/api/admin/coupons/TENOFF');
  const st = (await admin.get('/api/admin/stats')).data;
  assert.equal(st.daily.length, 14); assert.ok(st.revenue > 0 && st.top_products.length > 0);
});

test('admin: product create / edit / upload / delete, validation', async () => {
  assert.equal((await admin.post('/api/admin/products', { name: 'x' })).status, 400);
  const p = await admin.post('/api/admin/products', { name: 'Test Tee <b>', category: 'tees-polos', price: 500, mrp: 700, stock: 5, size_type: 'top', color_family: 'black', images: ['/img/p/x/1.jpg', 'http://evil.example/x.jpg'] });
  assert.equal(p.status, 200);
  const id = p.data.item.id;
  assert.deepEqual(p.data.item.images, ['/img/p/x/1.jpg']);                                 // external URLs rejected
  assert.equal((await guest.get(`/api/products/${p.data.item.slug}`)).status, 200);
  assert.equal((await admin.put(`/api/admin/products/${id}`, { ...p.data.item, price: 400, active: false })).data.item.price, 400);
  assert.equal((await guest.get(`/api/products/${p.data.item.slug}`)).status, 404);        // inactive = hidden
  assert.equal((await admin.put(`/api/admin/products/${id}`, { ...p.data.item, price: 900, mrp: 100 })).status, 400);
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const up = await admin.post('/api/admin/upload', { data: png });
  assert.match(up.data.url, /^\/uploads\/u-[0-9a-f]+\.png$/);
  assert.equal((await guest.get(up.data.url)).status, 200);
  fs.rmSync(path.resolve(import.meta.dirname, '..', 'public', up.data.url.slice(1)), { force: true });
  assert.equal((await admin.post('/api/admin/upload', { data: 'data:image/png;base64,AAAA' })).status, 400);   // not a real PNG
  assert.equal((await admin.del(`/api/admin/products/${id}`)).status, 200);
});

test('contact form, newsletter, rate limit and static safety', async () => {
  assert.equal((await guest.post('/api/contact', { name: 'A', email: 'bad', message: 'x' })).status, 400);
  assert.equal((await guest.post('/api/contact', { name: 'Asha', email: 'asha@example.com', subject: 'Hi', message: 'Do you ship to Mysuru?' })).status, 200);
  assert.ok((await admin.get('/api/admin/messages')).data.items.some((m) => m.name === 'Asha'));
  assert.equal((await guest.post('/api/newsletter', { email: 'new@example.com' })).data.already, false);
  assert.equal((await guest.post('/api/newsletter', { email: 'new@example.com' })).data.already, true);
  assert.equal((await guest.post('/api/newsletter', { email: 'nope' })).status, 400);
  const bad = new Client(); let last;
  for (let i = 0; i < 10; i++) last = await bad.post('/api/auth/login', { email: 'ratelimit@example.com', password: 'x' });
  assert.equal(last.status, 429);
  const trav = await fetch(`${BASE}/..%2F..%2Fsrc%2Fdb.js`);
  assert.ok([403, 404].includes(trav.status));
  const trav2 = await fetch(`${BASE}/%2e%2e/package.json`);
  assert.ok([403, 404].includes(trav2.status));
  assert.equal((await fetch(`${BASE}/data/norvik.db`)).status, 404);
});
