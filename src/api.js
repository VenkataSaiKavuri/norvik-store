// Storefront + customer API.
import { all, get, run, tx } from './db.js';
import { Raw, createRouter, endSession, startSession } from './http.js';
import { CATEGORIES, LOOKS, SIZE_CHARTS } from './catalog.js';
import { CONFIG, STATES, deliveryDates, listCoupons, pincodeInfo, priceCart } from './pricing.js';
import { canAccess, changeStatus, createOrder, getOrder, serializeOrder, validateAddress } from './orders.js';
import { checkVpa, collect, createPayment, getPayment, publicPayment, respond } from './gateway.js';
import { HttpError, bad, clean, cleanMultiline, hashPassword, int, isEmail, isPhone, notFound, parseJSON, sign, verifyPassword } from './util.js';

export const router = createRouter();
const route = (m, p, h, auth) => router.add(m, p, h, auth);

// ---- tiny in-memory rate limiter ------------------------------------------
const hits = new Map();
export function rateLimit(key, max, windowMs, message = 'Too many attempts. Please try again in a little while.') {
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (list.length >= max) throw new HttpError(429, message);
  list.push(now); hits.set(key, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > windowMs) hits.delete(k);
}

// ---- serialisers -----------------------------------------------------------
export function serializeProduct(p, full = false) {
  const images = parseJSON(p.images, []);
  const out = {
    id: p.id, slug: p.slug, name: p.name, category: p.category, price: p.price, mrp: p.mrp,
    discount: p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0,
    color: p.color, color_hex: p.color_hex, color_family: p.color_family, size_type: p.size_type, sizes: parseJSON(p.sizes, []),
    badge: p.badge, stock: p.stock, rating: p.rating, rating_count: p.rating_count, sold: p.sold, fabric: p.fabric, fit: p.fit,
    images: full ? images : images.slice(0, 2), tags: parseJSON(p.tags, []), created_at: p.created_at,
  };
  if (full) { out.description = p.description; out.highlights = parseJSON(p.highlights, []); out.care = p.care; out.active = !!p.active; }
  return out;
}
const publicUser = (u) => (u ? { id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role } : null);

// ---- config ------------------------------------------------------------------
route('GET', '/api/config', () => {
  const counts = Object.fromEntries(all('SELECT category, COUNT(*) AS n FROM products WHERE active = 1 GROUP BY category').map((r) => [r.category, r.n]));
  return {
    ...CONFIG, states: STATES, size_charts: SIZE_CHARTS, coupons: listCoupons(), looks: LOOKS,
    categories: CATEGORIES.map((c) => ({ ...c, count: counts[c.id] || 0 })),
    gateway: { name: 'NorPay Sandbox', test_ids: ['test@okaxis', '9876543210@ybl', 'fail@norpay'] },
  };
});

// ---- products ----------------------------------------------------------------
const SORTS = {
  featured: (a, b) => (b.badge === 'best seller') - (a.badge === 'best seller') || b.sold - a.sold,
  new: (a, b) => b.id - a.id,
  popular: (a, b) => b.sold - a.sold,
  'price-asc': (a, b) => a.price - b.price,
  'price-desc': (a, b) => b.price - a.price,
  rating: (a, b) => b.rating - a.rating || b.rating_count - a.rating_count,
  discount: (a, b) => (b.mrp - b.price) / b.mrp - (a.mrp - a.price) / a.mrp,
};

route('GET', '/api/products', ({ query: q }) => {
  let rows = all('SELECT * FROM products WHERE active = 1');
  if (q.ids) { const ids = new Set(String(q.ids).split(',').map(Number)); rows = rows.filter((p) => ids.has(p.id)); }
  if (q.q) {
    const tokens = clean(q.q, 80).toLowerCase().split(' ').filter(Boolean);
    rows = rows.filter((p) => { const hay = `${p.name} ${p.category} ${p.color} ${p.fabric} ${p.tags} ${p.description}`.toLowerCase(); return tokens.every((t) => hay.includes(t)); });
  }
  // facets are computed before the other filters so the sidebar always shows what is available
  const facets = {
    categories: Object.fromEntries(CATEGORIES.map((c) => [c.id, rows.filter((p) => p.category === c.id).length])),
    colors: {}, sizes: {}, min: rows.length ? Math.min(...rows.map((p) => p.price)) : 0, max: rows.length ? Math.max(...rows.map((p) => p.price)) : 0,
  };
  for (const p of rows) { facets.colors[p.color_family] = (facets.colors[p.color_family] || 0) + 1; for (const s of parseJSON(p.sizes, [])) facets.sizes[s] = (facets.sizes[s] || 0) + 1; }
  if (q.cat) rows = rows.filter((p) => p.category === q.cat);
  if (q.badge) rows = rows.filter((p) => p.badge === q.badge);
  if (q.sale === '1') rows = rows.filter((p) => p.mrp > p.price);
  if (q.instock === '1') rows = rows.filter((p) => p.stock > 0);
  if (q.min) rows = rows.filter((p) => p.price >= int(q.min));
  if (q.max) rows = rows.filter((p) => p.price <= int(q.max));
  if (q.color) { const c = new Set(String(q.color).split(',')); rows = rows.filter((p) => c.has(p.color_family)); }
  if (q.size) { const s = new Set(String(q.size).split(',')); rows = rows.filter((p) => parseJSON(p.sizes, []).some((x) => s.has(x))); }
  rows.sort(SORTS[q.sort] || SORTS.featured);
  const limit = Math.min(Math.max(int(q.limit, 12), 1), 60), page = Math.max(int(q.page, 1), 1);
  const total = rows.length;
  return { items: rows.slice((page - 1) * limit, page * limit).map((p) => serializeProduct(p)), total, page, pages: Math.max(1, Math.ceil(total / limit)), facets };
});

route('GET', '/api/products/:slug', ({ params }) => {
  const p = get('SELECT * FROM products WHERE slug = ? AND active = 1', params.slug);
  if (!p) throw notFound('This product could not be found');
  const reviews = all(
    `SELECT r.id, r.name, r.rating, r.title, r.body, r.created_at,
       EXISTS (SELECT 1 FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.user_id = r.user_id AND oi.product_id = r.product_id AND o.status != 'cancelled') AS verified
     FROM reviews r WHERE r.product_id = ? ORDER BY r.id DESC`, p.id);
  const dist = [0, 0, 0, 0, 0, 0];
  for (const r of reviews) dist[r.rating]++;
  const related = all('SELECT * FROM products WHERE active = 1 AND id != ? ORDER BY (category = ?) DESC, sold DESC LIMIT 4', p.id, p.category);
  return {
    product: serializeProduct(p, true), reviews: reviews.map((r) => ({ ...r, verified: !!r.verified })),
    summary: { avg: p.rating, count: p.rating_count, dist: dist.slice(1).reverse() }, related: related.map((x) => serializeProduct(x)),
  };
});

route('POST', '/api/products/:slug/reviews', ({ params, body, user }) => {
  const p = get('SELECT id FROM products WHERE slug = ? AND active = 1', params.slug);
  if (!p) throw notFound();
  const rating = int(body.rating), title = clean(body.title, 80), text = cleanMultiline(body.body, 1000);
  if (rating < 1 || rating > 5) throw bad('Please choose a star rating');
  if (text.length < 10) throw bad('Please write at least a short sentence about the product');
  if (get('SELECT 1 FROM reviews WHERE product_id = ? AND user_id = ?', p.id, user.id)) throw new HttpError(409, 'You have already reviewed this product');
  tx(() => {
    run('INSERT INTO reviews (product_id, user_id, name, rating, title, body) VALUES (?,?,?,?,?,?)', p.id, user.id, user.name, rating, title, text);
    const a = get('SELECT AVG(rating) AS avg, COUNT(*) AS n FROM reviews WHERE product_id = ?', p.id);
    run('UPDATE products SET rating = ?, rating_count = ? WHERE id = ?', Math.round(a.avg * 10) / 10, a.n, p.id);
  });
  return { ok: true };
}, 'user');

// ---- auth ----------------------------------------------------------------------
route('POST', '/api/auth/register', ({ body, res, ip }) => {
  rateLimit(`reg:${ip}`, 10, 3600e3);
  const name = clean(body.name, 80), email = clean(body.email, 120).toLowerCase(), phone = clean(body.phone, 15).replace(/^(\+?91|0)/, '').replace(/\s|-/g, '');
  if (name.length < 2) throw bad('Please enter your name');
  if (!isEmail(email)) throw bad('Enter a valid email address');
  if (phone && !isPhone(phone)) throw bad('Enter a valid 10-digit mobile number');
  if (String(body.password || '').length < 6) throw bad('Password must be at least 6 characters');
  if (get('SELECT 1 FROM users WHERE email = ?', email)) throw new HttpError(409, 'An account with this email already exists. Try signing in.');
  const { salt, hash } = hashPassword(String(body.password));
  const { lastInsertRowid } = run('INSERT INTO users (name, email, phone, pass_salt, pass_hash) VALUES (?,?,?,?,?)', name, email, phone, salt, hash);
  startSession(res, lastInsertRowid);
  return { user: publicUser(get('SELECT * FROM users WHERE id = ?', lastInsertRowid)) };
});

route('POST', '/api/auth/login', ({ body, res, ip }) => {
  const email = clean(body.email, 120).toLowerCase();
  rateLimit(`login:${ip}:${email}`, 8, 10 * 60e3, 'Too many sign-in attempts. Please wait a few minutes and try again.');
  const u = get('SELECT * FROM users WHERE email = ?', email);
  if (!u || !verifyPassword(String(body.password || ''), u.pass_salt, u.pass_hash)) throw new HttpError(401, 'Incorrect email or password');
  if (u.blocked) throw new HttpError(403, 'This account has been disabled. Please contact support.');
  startSession(res, u.id);
  return { user: publicUser(u) };
});

route('POST', '/api/auth/logout', ({ req, res }) => { endSession(req, res); return { ok: true }; });
route('GET', '/api/auth/me', ({ user }) => ({ user: publicUser(user) }));

route('PUT', '/api/auth/profile', ({ body, user }) => {
  const name = clean(body.name, 80), phone = clean(body.phone, 15).replace(/^(\+?91|0)/, '').replace(/\s|-/g, '');
  if (name.length < 2) throw bad('Please enter your name');
  if (phone && !isPhone(phone)) throw bad('Enter a valid 10-digit mobile number');
  run('UPDATE users SET name = ?, phone = ? WHERE id = ?', name, phone, user.id);
  return { user: publicUser(get('SELECT * FROM users WHERE id = ?', user.id)) };
}, 'user');

route('PUT', '/api/auth/password', ({ body, user }) => {
  const u = get('SELECT * FROM users WHERE id = ?', user.id);
  if (!verifyPassword(String(body.current || ''), u.pass_salt, u.pass_hash)) throw bad('Your current password is incorrect');
  if (String(body.next || '').length < 6) throw bad('New password must be at least 6 characters');
  const { salt, hash } = hashPassword(String(body.next));
  run('UPDATE users SET pass_salt = ?, pass_hash = ? WHERE id = ?', salt, hash, user.id);
  return { ok: true };
}, 'user');

// ---- wishlist ----------------------------------------------------------------------
route('GET', '/api/wishlist', ({ user }) => ({ ids: all('SELECT product_id FROM wishlist WHERE user_id = ?', user.id).map((r) => r.product_id) }), 'user');
route('POST', '/api/wishlist', ({ body, user }) => {
  const id = int(body.product_id);
  if (!get('SELECT 1 FROM products WHERE id = ?', id)) throw notFound();
  run('INSERT OR IGNORE INTO wishlist (user_id, product_id) VALUES (?, ?)', user.id, id);
  return { ok: true };
}, 'user');
route('DELETE', '/api/wishlist/:id', ({ params, user }) => { run('DELETE FROM wishlist WHERE user_id = ? AND product_id = ?', user.id, int(params.id)); return { ok: true }; }, 'user');

// ---- addresses ----------------------------------------------------------------------
const addrOut = (a) => ({ ...a, is_default: !!a.is_default });
route('GET', '/api/addresses', ({ user }) => ({ items: all('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC', user.id).map(addrOut) }), 'user');

function saveAddress(user, body, id = null) {
  const a = validateAddress({ ...body, email: user.email });
  const label = clean(body.label, 20) || 'Home';
  return tx(() => {
    const first = !get('SELECT 1 FROM addresses WHERE user_id = ?', user.id);
    const makeDefault = first || !!body.is_default;
    if (makeDefault) run('UPDATE addresses SET is_default = 0 WHERE user_id = ?', user.id);
    if (id) run('UPDATE addresses SET label=?, name=?, phone=?, line1=?, line2=?, city=?, state=?, pincode=?, is_default = CASE WHEN ? THEN 1 ELSE is_default END WHERE id = ? AND user_id = ?',
      label, a.name, a.phone, a.line1, a.line2, a.city, a.state, a.pincode, makeDefault, id, user.id);
    else id = run('INSERT INTO addresses (user_id, label, name, phone, line1, line2, city, state, pincode, is_default) VALUES (?,?,?,?,?,?,?,?,?,?)',
      user.id, label, a.name, a.phone, a.line1, a.line2, a.city, a.state, a.pincode, makeDefault).lastInsertRowid;
    return addrOut(get('SELECT * FROM addresses WHERE id = ?', id));
  });
}
route('POST', '/api/addresses', ({ body, user }) => ({ item: saveAddress(user, body) }), 'user');
route('PUT', '/api/addresses/:id', ({ params, body, user }) => {
  if (!get('SELECT 1 FROM addresses WHERE id = ? AND user_id = ?', int(params.id), user.id)) throw notFound();
  return { item: saveAddress(user, body, int(params.id)) };
}, 'user');
route('DELETE', '/api/addresses/:id', ({ params, user }) => { run('DELETE FROM addresses WHERE id = ? AND user_id = ?', int(params.id), user.id); return { ok: true }; }, 'user');

// ---- delivery / pricing ---------------------------------------------------------------
route('GET', '/api/pincode/:pin', ({ params }) => {
  const info = pincodeInfo(params.pin);
  if (!info.ok) throw bad(info.message);
  return { ...info, standard_dates: deliveryDates(info, 'standard'), express_dates: info.express ? deliveryDates(info, 'express') : null,
    codMax: CONFIG.codMax, codFee: CONFIG.codFee };
});

// bag drawer: forgiving (reports issues instead of failing)
route('POST', '/api/cart/price', ({ body }) => priceCart({ items: body.items || [], coupon: body.coupon, delivery: body.delivery, pincode: body.pincode, lenient: true }));
// checkout: strict (400 when COD is not allowed, stock is short, ...)
route('POST', '/api/checkout/quote', ({ body }) => priceCart({ items: body.items, coupon: body.coupon, delivery: body.delivery, method: body.method === 'COD' ? 'COD' : 'UPI', pincode: String(body.pincode || '') }));

// ---- orders ---------------------------------------------------------------------------------
route('POST', '/api/orders', ({ body, user, ip }) => {
  rateLimit(`order:${ip}`, 20, 3600e3);
  const method = body.method === 'COD' ? 'COD' : body.method === 'UPI' ? 'UPI' : null;
  if (!method) throw bad('Please choose a payment method');
  const address = validateAddress(body.address);
  const pricing = priceCart({ items: body.items, coupon: body.coupon, delivery: body.delivery, method, pincode: address.pincode });
  const note = clean(body.note, 300);

  if (user && body.save_address && !get('SELECT 1 FROM addresses WHERE user_id = ? AND line1 = ? AND pincode = ?', user.id, address.line1, address.pincode)) {
    run('INSERT INTO addresses (user_id, label, name, phone, line1, line2, city, state, pincode, is_default) VALUES (?,?,?,?,?,?,?,?,?,?)',
      user.id, 'Home', address.name, address.phone, address.line1, address.line2, address.city, address.state, address.pincode, get('SELECT 1 FROM addresses WHERE user_id = ?', user.id) ? 0 : 1);
  }

  if (method === 'COD') {
    const orderNo = createOrder({ userId: user?.id ?? null, address, pricing, method: 'COD', paymentStatus: 'PENDING', note });
    return { order_no: orderNo, token: sign(orderNo) };
  }
  // UPI: nothing is created until the sample gateway reports success
  const items = pricing.lines.map((l) => ({ id: l.id, size: l.size, qty: l.qty }));
  const paymentId = createPayment({ userId: user?.id ?? null, amount: pricing.total, payload: { items, coupon: pricing.coupon?.code || '', delivery: pricing.delivery, address, note } });
  return { payment_id: paymentId, amount: pricing.total };
});

route('GET', '/api/orders', ({ user }) => ({ items: all('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC', user.id).map((o) => serializeOrder(o)) }), 'user');

route('GET', '/api/orders/:no', ({ params, query, user }) => {
  const o = getOrder(params.no);
  if (!canAccess(o, user, query.t)) throw notFound('We could not find that order');
  return { order: serializeOrder(o) };
});

route('POST', '/api/orders/:no/cancel', ({ params, query, body, user }) => {
  const o = getOrder(params.no);
  if (!canAccess(o, user, query.t || body.t)) throw notFound('We could not find that order');
  if (!['placed', 'confirmed'].includes(o.status)) throw bad('This order has already been packed or shipped, so it can no longer be cancelled. You can return it after delivery.');
  changeStatus(o, 'cancelled', clean(body.reason, 150) ? `Cancelled by you — ${clean(body.reason, 150)}` : 'Cancelled by you', 'customer');
  return { order: serializeOrder(getOrder(params.no)) };
});

route('POST', '/api/track', ({ body, ip }) => {
  rateLimit(`track:${ip}`, 20, 600e3);
  const o = getOrder(clean(body.order_no, 20).toUpperCase());
  const c = clean(body.contact, 120).toLowerCase().replace(/\s|-/g, '').replace(/^(\+?91)/, '');
  if (!o || !c || (c !== o.email.toLowerCase() && c !== o.phone)) throw notFound('We could not find an order with those details');
  return { order: serializeOrder(o) };
});

// ---- sample UPI gateway ------------------------------------------------------------------------
route('POST', '/api/pay/verify-vpa', ({ body }) => checkVpa(body.upi_id));
route('GET', '/api/pay/:id', ({ params }) => ({ payment: publicPayment(getPayment(params.id)) }));
route('POST', '/api/pay/:id/collect', ({ params, body }) => ({ payment: collect(params.id, body.upi_id) }));
route('POST', '/api/pay/:id/respond', ({ params, body }) => {
  const payment = respond(params.id, body.action);
  const out = { payment };
  if (payment.status === 'SUCCESS') out.token = sign(payment.order_no);
  return out;
});

// ---- contact + newsletter ------------------------------------------------------------------------
route('POST', '/api/contact', ({ body, ip }) => {
  rateLimit(`contact:${ip}`, 5, 3600e3);
  const name = clean(body.name, 80), email = clean(body.email, 120), subject = clean(body.subject, 120), message = cleanMultiline(body.message, 2000);
  if (name.length < 2) throw bad('Please enter your name');
  if (!isEmail(email)) throw bad('Enter a valid email address');
  if (message.length < 10) throw bad('Please write a short message (at least 10 characters)');
  run('INSERT INTO messages (name, email, subject, message) VALUES (?,?,?,?)', name, email, subject, message);
  return { ok: true };
});

route('POST', '/api/newsletter', ({ body, ip }) => {
  rateLimit(`news:${ip}`, 10, 3600e3);
  const email = clean(body.email, 120).toLowerCase();
  if (!isEmail(email)) throw bad('Enter a valid email address');
  const fresh = !get('SELECT 1 FROM subscribers WHERE email = ?', email);
  run('INSERT OR IGNORE INTO subscribers (email) VALUES (?)', email);
  return { ok: true, already: !fresh };
});
