// Admin API — every route here requires a signed-in user with role "admin".
import fs from './node-stub.js';
import path from './node-stub.js';
import { all, get, run, tx } from './db.js';
import { Raw } from './http.js';
import { PUBLIC_DIR } from './http.js';
import { router, serializeProduct } from './api.js';
import { CATEGORIES, SIZE_SETS } from './catalog.js';
import { changeStatus, getOrder, serializeOrder, STATUS_FLOW } from './orders.js';
import { bad, clean, cleanMultiline, int, notFound, parseJSON, randomToken, slugify } from './util.js';

const route = (m, p, h) => router.add(m, p, h, 'admin');
const IST = "'+330 minutes'";

// ---- dashboard -------------------------------------------------------------------
route('GET', '/api/admin/stats', () => {
  const live = "status != 'cancelled'";
  const one = (sql, ...p) => get(sql, ...p) || {};
  const totals = one(`SELECT COUNT(*) AS orders, COALESCE(SUM(total),0) AS revenue FROM orders WHERE ${live}`);
  const collected = one("SELECT COALESCE(SUM(total),0) AS v FROM orders WHERE payment_status = 'PAID'").v;
  const codPending = one("SELECT COALESCE(SUM(total),0) AS v, COUNT(*) AS n FROM orders WHERE payment_method = 'COD' AND payment_status = 'PENDING' AND status != 'cancelled'");
  const today = one(`SELECT COUNT(*) AS n, COALESCE(SUM(total),0) AS v FROM orders WHERE ${live} AND date(created_at, ${IST}) = date('now', ${IST})`);
  const pending = one("SELECT COUNT(*) AS n FROM orders WHERE status IN ('placed','confirmed','packed')").n;

  const days = [];
  for (let i = 13; i >= 0; i--) days.push(new Date(Date.now() + 330 * 60e3 - i * 864e5).toISOString().slice(0, 10));
  const byDay = Object.fromEntries(all(`SELECT date(created_at, ${IST}) AS d, COUNT(*) AS n, SUM(total) AS v FROM orders WHERE ${live} GROUP BY d`).map((r) => [r.d, r]));
  const daily = days.map((d) => ({ date: d, orders: byDay[d]?.n || 0, revenue: byDay[d]?.v || 0 }));

  return {
    revenue: totals.revenue, orders: totals.orders, collected, cod_pending: codPending.v, cod_pending_orders: codPending.n,
    today_orders: today.n, today_revenue: today.v, pending,
    customers: one("SELECT COUNT(*) AS n FROM users WHERE role = 'customer'").n,
    products: one('SELECT COUNT(*) AS n FROM products WHERE active = 1').n,
    unread_messages: one('SELECT COUNT(*) AS n FROM messages WHERE is_read = 0').n,
    daily,
    by_status: all('SELECT status, COUNT(*) AS n FROM orders GROUP BY status'),
    by_method: all(`SELECT payment_method AS method, COUNT(*) AS n, COALESCE(SUM(total),0) AS v FROM orders WHERE ${live} GROUP BY payment_method`),
    top_products: all(`SELECT oi.name, oi.slug, oi.image, SUM(oi.qty) AS qty, SUM(oi.qty * oi.price) AS revenue FROM order_items oi JOIN orders o ON o.id = oi.order_id
      WHERE o.status != 'cancelled' GROUP BY oi.name, oi.slug, oi.image ORDER BY qty DESC LIMIT 5`),
    low_stock: all('SELECT id, name, slug, stock FROM products WHERE active = 1 AND stock <= 8 ORDER BY stock, name LIMIT 8'),
    recent: all('SELECT * FROM orders ORDER BY id DESC LIMIT 8').map((o) => serializeOrder(o, { admin: true })),
  };
});

// ---- orders ----------------------------------------------------------------------------
function orderFilter(q) {
  const where = [], p = [];
  if (q.status) { where.push('status = ?'); p.push(q.status); }
  if (q.method) { where.push('payment_method = ?'); p.push(q.method); }
  if (q.payment) { where.push('payment_status = ?'); p.push(q.payment); }
  if (q.q) { const s = `%${clean(q.q, 60)}%`; where.push('(order_no LIKE ? OR ship_name LIKE ? OR email LIKE ? OR phone LIKE ?)'); p.push(s, s, s, s); }
  return { sql: where.length ? 'WHERE ' + where.join(' AND ') : '', p };
}

route('GET', '/api/admin/orders', ({ query: q }) => {
  const { sql, p } = orderFilter(q);
  const limit = Math.min(Math.max(int(q.limit, 15), 1), 100), page = Math.max(int(q.page, 1), 1);
  const total = get(`SELECT COUNT(*) AS n FROM orders ${sql}`, ...p).n;
  const rows = all(`SELECT * FROM orders ${sql} ORDER BY id DESC LIMIT ? OFFSET ?`, ...p, limit, (page - 1) * limit);
  return { items: rows.map((o) => serializeOrder(o, { admin: true })), total, page, pages: Math.max(1, Math.ceil(total / limit)) };
});

route('GET', '/api/admin/orders/:no', ({ params }) => {
  const o = getOrder(params.no);
  if (!o) throw notFound('Order not found');
  return { order: serializeOrder(o, { admin: true }) };
});

route('PATCH', '/api/admin/orders/:no', ({ params, body }) => {
  const o = getOrder(params.no);
  if (!o) throw notFound('Order not found');
  if (body.status && body.status !== o.status) changeStatus(o, body.status, clean(body.note, 200), 'store');
  else if (clean(body.note, 200)) {
    const history = parseJSON(o.history, []);
    history.push({ status: o.status, at: new Date().toISOString(), note: clean(body.note, 200) });
    run("UPDATE orders SET history = ?, updated_at = datetime('now') WHERE id = ?", JSON.stringify(history), o.id);
  }
  if (body.payment_status) {
    const fresh = getOrder(params.no);
    if (!['PAID', 'PENDING'].includes(body.payment_status) || fresh.payment_method !== 'COD' || fresh.status === 'cancelled') throw bad('Only an open Cash on Delivery order can be marked paid or unpaid');
    run("UPDATE orders SET payment_status = ?, updated_at = datetime('now') WHERE id = ?", body.payment_status, fresh.id);
  }
  return { order: serializeOrder(getOrder(params.no), { admin: true }) };
});

const csvCell = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
route('GET', '/api/admin/export/orders.csv', ({ query: q }) => {
  const { sql, p } = orderFilter(q);
  const head = ['Order', 'Date', 'Customer', 'Email', 'Phone', 'City', 'State', 'PIN', 'Items', 'Subtotal', 'Discount', 'Shipping', 'COD fee', 'Total', 'Payment', 'Payment status', 'Status'];
  const lines = [head.map(csvCell).join(',')];
  for (const o of all(`SELECT * FROM orders ${sql} ORDER BY id DESC`, ...p)) {
    const a = parseJSON(o.ship_address, {});
    const items = all('SELECT name, size, qty FROM order_items WHERE order_id = ?', o.id).map((i) => `${i.qty}x ${i.name} (${i.size})`).join('; ');
    lines.push([o.order_no, o.created_at.slice(0, 10), o.ship_name, o.email, o.phone, a.city, a.state, a.pincode, items, o.subtotal, o.discount, o.shipping, o.cod_fee, o.total, o.payment_method, o.payment_status, o.status].map(csvCell).join(','));
  }
  return new Raw('text/csv; charset=utf-8', '\ufeff' + lines.join('\r\n'), { 'Content-Disposition': 'attachment; filename="norvik-orders.csv"' });
});

// ---- products ----------------------------------------------------------------------------
route('GET', '/api/admin/products', () => ({ items: all('SELECT * FROM products ORDER BY id DESC').map((p) => serializeProduct(p, true)), categories: CATEGORIES, size_sets: SIZE_SETS }));

const okImage = (s) => typeof s === 'string' && /^\/(img|uploads)\/[\w\-./]+\.(jpe?g|png|webp|svg)$/i.test(s) && !s.includes('..');

function readProduct(b) {
  const name = clean(b.name, 120);
  if (name.length < 3) throw bad('Please enter a product name');
  if (!CATEGORIES.some((c) => c.id === b.category)) throw bad('Please choose a category');
  const price = int(b.price), mrp = int(b.mrp) || price;
  if (price < 1) throw bad('Enter a selling price');
  if (mrp < price) throw bad('MRP cannot be lower than the selling price');
  const sizeType = SIZE_SETS[b.size_type] ? b.size_type : 'top';
  let sizes = Array.isArray(b.sizes) ? b.sizes.map((s) => clean(s, 12)).filter(Boolean) : SIZE_SETS[sizeType];
  if (!sizes.length) sizes = SIZE_SETS[sizeType];
  const images = (Array.isArray(b.images) ? b.images : []).filter(okImage).slice(0, 12);
  const hex = /^#[0-9a-f]{6}$/i.test(b.color_hex || '') ? b.color_hex : '#999999';
  return {
    name, category: b.category, price, mrp, color: clean(b.color, 40), color_hex: hex, color_family: clean(b.color_family, 20).toLowerCase(),
    size_type: sizeType, sizes: JSON.stringify(sizes), fabric: clean(b.fabric, 160), fit: clean(b.fit, 80), description: cleanMultiline(b.description, 1500),
    highlights: JSON.stringify((Array.isArray(b.highlights) ? b.highlights : String(b.highlights || '').split('\n')).map((h) => clean(h, 140)).filter(Boolean).slice(0, 8)),
    care: cleanMultiline(b.care, 400), images: JSON.stringify(images), badge: ['', 'new', 'best seller', 'sale'].includes(b.badge) ? b.badge : '',
    stock: Math.max(0, int(b.stock)), tags: JSON.stringify((Array.isArray(b.tags) ? b.tags : String(b.tags || '').split(',')).map((t) => clean(t, 24).toLowerCase()).filter(Boolean).slice(0, 12)),
    active: b.active === false || b.active === 0 ? 0 : 1,
  };
}
const uniqueSlug = (name, exceptId = 0) => {
  const base = slugify(name) || 'product';
  let slug = base, n = 2;
  while (get('SELECT 1 FROM products WHERE slug = ? AND id != ?', slug, exceptId)) slug = `${base}-${n++}`;
  return slug;
};

route('POST', '/api/admin/products', ({ body }) => {
  const p = readProduct(body);
  const { lastInsertRowid } = run(
    `INSERT INTO products (slug, name, category, price, mrp, color, color_hex, color_family, size_type, sizes, fabric, fit, description, highlights, care, images, badge, stock, tags, active)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    uniqueSlug(p.name), p.name, p.category, p.price, p.mrp, p.color, p.color_hex, p.color_family, p.size_type, p.sizes, p.fabric, p.fit, p.description, p.highlights, p.care, p.images, p.badge, p.stock, p.tags, p.active);
  return { item: serializeProduct(get('SELECT * FROM products WHERE id = ?', lastInsertRowid), true) };
});

route('PUT', '/api/admin/products/:id', ({ params, body }) => {
  const id = int(params.id), cur = get('SELECT * FROM products WHERE id = ?', id);
  if (!cur) throw notFound('Product not found');
  const p = readProduct(body);
  run(`UPDATE products SET name=?, category=?, price=?, mrp=?, color=?, color_hex=?, color_family=?, size_type=?, sizes=?, fabric=?, fit=?, description=?, highlights=?, care=?, images=?, badge=?, stock=?, tags=?, active=? WHERE id=?`,
    p.name, p.category, p.price, p.mrp, p.color, p.color_hex, p.color_family, p.size_type, p.sizes, p.fabric, p.fit, p.description, p.highlights, p.care, p.images, p.badge, p.stock, p.tags, p.active, id);
  return { item: serializeProduct(get('SELECT * FROM products WHERE id = ?', id), true) };
});

route('DELETE', '/api/admin/products/:id', ({ params }) => { run('DELETE FROM products WHERE id = ?', int(params.id)); return { ok: true }; });

// Image upload (JSON body with a data URL — keeps the server dependency-free).
route('POST', '/api/admin/upload', ({ body }) => {
  const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(body.data || ''));
  if (!m) throw bad('Please upload a JPG, PNG or WebP image');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 4 * 1024 * 1024) throw bad('Images must be under 4 MB');
  const sig = { png: buf.subarray(0, 4).toString('hex') === '89504e47', jpeg: buf.subarray(0, 2).toString('hex') === 'ffd8', webp: buf.subarray(8, 12).toString() === 'WEBP' };
  if (!sig[m[1]]) throw bad('That file does not look like a valid image');
  const dir = path.join(PUBLIC_DIR, 'uploads');
  fs.mkdirSync(dir, { recursive: true });
  const name = `u-${randomToken(6)}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
  fs.writeFileSync(path.join(dir, name), buf);
  return { url: `/uploads/${name}` };
});

// ---- coupons ------------------------------------------------------------------------------------
function readCoupon(b) {
  const code = clean(b.code, 20).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 3) throw bad('Coupon codes need at least 3 letters or numbers');
  if (!['percent', 'flat', 'ship'].includes(b.kind)) throw bad('Choose a coupon type');
  const value = int(b.value);
  if (b.kind === 'percent' && (value < 1 || value > 90)) throw bad('Percent must be between 1 and 90');
  if (b.kind === 'flat' && value < 1) throw bad('Enter the amount off');
  return { code, kind: b.kind, value: b.kind === 'ship' ? 0 : value, min_order: Math.max(0, int(b.min_order)), max_discount: Math.max(0, int(b.max_discount)), label: clean(b.label, 100), active: b.active === false ? 0 : 1, expires_at: /^\d{4}-\d{2}-\d{2}$/.test(b.expires_at || '') ? b.expires_at : null };
}
route('GET', '/api/admin/coupons', () => ({ items: all('SELECT * FROM coupons ORDER BY code') }));
route('POST', '/api/admin/coupons', ({ body }) => {
  const c = readCoupon(body);
  if (get('SELECT 1 FROM coupons WHERE code = ?', c.code)) throw bad('A coupon with this code already exists');
  run('INSERT INTO coupons (code, kind, value, min_order, max_discount, label, active, expires_at) VALUES (?,?,?,?,?,?,?,?)', c.code, c.kind, c.value, c.min_order, c.max_discount, c.label, c.active, c.expires_at);
  return { ok: true };
});
route('PUT', '/api/admin/coupons/:code', ({ params, body }) => {
  const c = readCoupon({ ...body, code: params.code });
  run('UPDATE coupons SET kind=?, value=?, min_order=?, max_discount=?, label=?, active=?, expires_at=? WHERE code = ?', c.kind, c.value, c.min_order, c.max_discount, c.label, c.active, c.expires_at, c.code);
  return { ok: true };
});
route('DELETE', '/api/admin/coupons/:code', ({ params }) => { run('DELETE FROM coupons WHERE code = ?', params.code); return { ok: true }; });

// ---- customers, inbox, newsletter ----------------------------------------------------------------
route('GET', '/api/admin/customers', () => ({
  items: all(`SELECT u.id, u.name, u.email, u.phone, u.created_at, u.blocked, COUNT(o.id) AS orders,
      COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN o.total END), 0) AS spent
    FROM users u LEFT JOIN orders o ON o.user_id = u.id WHERE u.role = 'customer' GROUP BY u.id ORDER BY u.id DESC`).map((c) => ({ ...c, blocked: !!c.blocked })),
}));
route('PATCH', '/api/admin/customers/:id', ({ params, body }) => { run("UPDATE users SET blocked = ? WHERE id = ? AND role = 'customer'", body.blocked ? 1 : 0, int(params.id)); if (body.blocked) run('DELETE FROM sessions WHERE user_id = ?', int(params.id)); return { ok: true }; });

route('GET', '/api/admin/messages', () => ({ items: all('SELECT * FROM messages ORDER BY id DESC').map((m) => ({ ...m, is_read: !!m.is_read })) }));
route('PATCH', '/api/admin/messages/:id', ({ params, body }) => { run('UPDATE messages SET is_read = ? WHERE id = ?', body.is_read ? 1 : 0, int(params.id)); return { ok: true }; });
route('DELETE', '/api/admin/messages/:id', ({ params }) => { run('DELETE FROM messages WHERE id = ?', int(params.id)); return { ok: true }; });

route('GET', '/api/admin/subscribers', () => ({ items: all('SELECT email, created_at FROM subscribers ORDER BY created_at DESC') }));
route('DELETE', '/api/admin/subscribers/:email', ({ params }) => { run('DELETE FROM subscribers WHERE email = ?', params.email); return { ok: true }; });
route('GET', '/api/admin/export/subscribers.csv', () => new Raw('text/csv; charset=utf-8', '\ufeff' + ['Email,Subscribed', ...all('SELECT email, created_at FROM subscribers ORDER BY created_at DESC').map((s) => `${csvCell(s.email)},${csvCell(s.created_at)}`)].join('\r\n'), { 'Content-Disposition': 'attachment; filename="norvik-subscribers.csv"' }));

export { STATUS_FLOW };
