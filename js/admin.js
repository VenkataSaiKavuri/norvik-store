// norvik admin dashboard (single-page, hash routed). Talks to /api/admin/*; requires an admin session.
import { h, raw, icon, money, api, qstr, toast, openLayer, confirmBox, setBusy, fmtDate, fmtDateTime, esc, formData, fieldError, clearErrors, debounce, actions } from './lib.js';

const app = document.getElementById('app');
let me = null, cfg = null, timer = null;
const NAV = [['dashboard', 'dashboard', 'grid'], ['orders', 'orders', 'package'], ['products', 'products', 'tag'], ['coupons', 'coupons', 'gift'], ['customers', 'customers', 'user'], ['inbox', 'inbox', 'mail'], ['subscribers', 'newsletter', 'sparkle']];
const STATUSES = [['placed', 'Order placed'], ['confirmed', 'Confirmed'], ['packed', 'Packed'], ['shipped', 'Shipped'], ['out_for_delivery', 'Out for delivery'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled']];
const STATUS_LABEL = Object.fromEntries(STATUSES);
const PAY = { PAID: 'paid', PENDING: 'pending', REFUNDED: 'refunded', VOID: 'void', FAILED: 'failed' };
const stChip = (s) => h`<span class="status st-${s}">${STATUS_LABEL[s] || s}</span>`;
const payChip = (s) => h`<span class="chip-pay p-${s}">${PAY[s] || s}</span>`;
const methodTag = (m) => h`<span class="mtag m-${m}">${icon(m === 'COD' ? 'cash' : 'upi', 14)} ${m}</span>`;

// ------------------------------------------------------------------ boot + login
async function boot() {
  try { cfg = await api.get('/api/config'); me = (await api.get('/api/auth/me')).user; } catch (e) { app.innerHTML = String(h`<div class="state-card"><h1>admin unavailable</h1><p>${e.message}</p></div>`); return; }
  if (me?.role === 'admin') shell(); else login(me ? 'This account does not have admin access.' : '');
}

function login(msg = '') {
  app.innerHTML = String(h`<div class="adm-login"><form class="adm-login-card" id="lf" novalidate>
    <div class="brand">norvik<i></i></div><h1>admin <em>sign in</em></h1><p class="muted">Manage products, orders, customers and more.</p>
    ${msg ? h`<p class="err">${msg}</p>` : ''}
    <div class="field"><label for="l-e">email</label><input id="l-e" name="email" type="email" autocomplete="username" value="admin@norvik.com"></div>
    <div class="field"><label for="l-p">password</label><input id="l-p" name="password" type="password" autocomplete="current-password" placeholder="admin123 (demo)"></div>
    <button class="btn btn-primary btn-block btn-lg" id="l-b">sign in</button><p class="muted sm center" style="margin-top:18px"><a class="link" href="./">← back to the store</a></p></form></div>`);
  const f = app.querySelector('#lf');
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); clearErrors(f);
    const btn = f.querySelector('#l-b'); setBusy(btn, true, 'signing in');
    try {
      const r = await api.post('/api/auth/login', formData(f));
      if (r.user.role !== 'admin') { await api.post('/api/auth/logout'); setBusy(btn, false); return fieldError(f, 'password', 'This account does not have admin access.'); }
      me = r.user; shell();
    } catch (err) { setBusy(btn, false); fieldError(f, 'password', err.message); }
  });
}

// ------------------------------------------------------------------ shell
function shell() {
  app.innerHTML = String(h`<div class="adm" id="adm">
    <aside class="adm-side" id="adm-side"><a class="brand" href="#/dashboard">norvik<i></i><span class="adm-tag">admin</span></a>
      <nav aria-label="Admin">${NAV.map(([k, l, ic]) => h`<a href="#/${k}" data-nav="${k}">${icon(ic, 19)} <span>${l}</span><em class="n" id="n-${k}" hidden></em></a>`)}</nav>
      <div class="adm-foot"><a href="./" target="_blank" rel="noopener" class="adm-store">${icon('eye', 18)} view store</a><div class="adm-me"><div class="avatar">${me.name[0]}</div><div><b>${me.name}</b><span>${me.email}</span></div></div><button class="btn btn-ghost btn-sm btn-block" data-act="adm-logout">${icon('logout', 16)} sign out</button></div></aside>
    <div class="adm-scrim" data-act="adm-menu"></div>
    <div class="adm-main"><header class="adm-top"><button class="icon-btn adm-burger" data-act="adm-menu" aria-label="Menu">${icon('menu', 22)}</button><h1 id="adm-title">dashboard</h1><div class="adm-top-r"><span class="muted sm hide-sm" id="adm-clock"></span></div></header><main id="view" class="adm-view"></main></div></div>`);
  const clock = () => { const el = document.getElementById('adm-clock'); if (el) el.textContent = new Date().toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); };
  clock(); setInterval(clock, 30000);
  window.addEventListener('hashchange', route);
  route(); badges();
}
actions['adm-menu'] = () => document.getElementById('adm')?.classList.toggle('open');
actions['adm-logout'] = async () => { await api.post('/api/auth/logout'); location.href = 'admin.html'; };

async function badges() {
  try {
    const s = await api.get('/api/admin/stats');
    const set = (k, n) => { const el = document.getElementById('n-' + k); if (el) { el.textContent = n; el.hidden = !n; } };
    set('orders', s.pending); set('inbox', s.unread_messages);
  } catch { /* ignore */ }
}

async function route() {
  const k = (location.hash.slice(2).split('?')[0] || 'dashboard');
  const name = NAV.some((n) => n[0] === k) ? k : 'dashboard';
  document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === name));
  document.getElementById('adm')?.classList.remove('open');
  document.getElementById('adm-title').textContent = NAV.find((n) => n[0] === name)[1];
  document.title = `${NAV.find((n) => n[0] === name)[1]} — norvik admin`;
  clearInterval(timer);
  const v = document.getElementById('view');
  v.innerHTML = '<div class="boot"><span class="spinner"></span></div>';
  try { await ({ dashboard, orders, products, coupons, customers, inbox, subscribers })[name](v); }
  catch (e) { if (e.status === 401 || e.status === 403) { me = null; login('Your session expired — please sign in again.'); return; } v.innerHTML = String(h`<div class="state-card"><div class="empty-ic">${icon('alert', 32)}</div><h3>could not load this page</h3><p>${e.message}</p></div>`); }
}

const card = (label, value, sub = '', ic = 'sparkle', tone = '') => h`<div class="kpi ${tone}"><div class="kpi-ic">${icon(ic, 22)}</div><div><span>${label}</span><b>${value}</b>${sub ? h`<small>${sub}</small>` : ''}</div></div>`;

// ------------------------------------------------------------------ dashboard
async function dashboard(v) {
  const s = await api.get('/api/admin/stats');
  const max = Math.max(1, ...s.daily.map((d) => d.revenue));
  const nice = Math.ceil(max / 1000) * 1000 || 1000;
  const W = 720, H = 300, pad = { l: 56, r: 10, t: 14, b: 30 }, bw = (W - pad.l - pad.r) / s.daily.length;
  const y = (n) => pad.t + (H - pad.t - pad.b) * (1 - n / nice);
  const short = (n) => (n >= 1000 ? `₹${(n / 1000).toFixed(n % 1000 ? 1 : 0)}k` : `₹${n}`);
  const chart = h`<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Revenue for the last 14 days">${[0, 1, 2, 3, 4].map((i) => { const val = (nice / 4) * i; return h`<g><line x1="${pad.l}" x2="${W - pad.r}" y1="${y(val)}" y2="${y(val)}" stroke="#e8e1d2" stroke-dasharray="${i ? '4 4' : '0'}"/><text x="${pad.l - 10}" y="${y(val) + 4}" text-anchor="end">${short(val)}</text></g>`; })}
    ${s.daily.map((d, i) => { const x = pad.l + i * bw + bw * 0.18, w = bw * 0.64, top = y(d.revenue); return h`<g class="bar"><rect x="${x}" y="${top}" width="${w}" height="${Math.max(0, H - pad.b - top)}" rx="6"/><text x="${x + w / 2}" y="${H - 10}" text-anchor="middle">${d.date.slice(8)}</text><title>${fmtDate(d.date)} — ${money(d.revenue)} from ${d.orders} order${d.orders === 1 ? '' : 's'}</title></g>`; })}</svg>`;
  const total = s.by_method.reduce((a, m) => a + m.n, 0) || 1;
  const upi = s.by_method.find((m) => m.method === 'UPI'), cod = s.by_method.find((m) => m.method === 'COD');
  v.innerHTML = String(h`
    <div class="kpis">${card('revenue (excl. cancelled)', money(s.revenue), `${s.orders} orders`, 'receipt', 'k1')}${card('today', money(s.today_revenue), `${s.today_orders} order${s.today_orders === 1 ? '' : 's'}`, 'clock')}${card('to fulfil', s.pending, 'placed · confirmed · packed', 'package', s.pending ? 'warn' : '')}${card('COD to collect', money(s.cod_pending), `${s.cod_pending_orders} open cash on delivery order${s.cod_pending_orders === 1 ? '' : 's'}`, 'cash')}
      ${card('collected online (UPI)', money(s.collected), 'paid orders', 'upi')}${card('customers', s.customers, '', 'user')}${card('active products', s.products, `${s.low_stock.length} low on stock`, 'tag', s.low_stock.length ? 'warn' : '')}${card('unread messages', s.unread_messages, '', 'mail', s.unread_messages ? 'warn' : '')}</div>
    <div class="dash-grid">
      <section class="panel wide"><div class="panel-h"><h2>revenue · last 14 days</h2><span class="muted sm">${money(s.daily.reduce((a, d) => a + d.revenue, 0))} total</span></div>${chart}</section>
      <section class="panel"><div class="panel-h"><h2>payment mix</h2></div><div class="mix"><div class="mix-bar"><i class="u" style="width:${((upi?.n || 0) / total) * 100}%"></i><i class="c" style="width:${((cod?.n || 0) / total) * 100}%"></i></div>
        <ul><li><span class="dot u"></span><b>UPI</b><em>${upi?.n || 0} orders</em><strong>${money(upi?.v || 0)}</strong></li><li><span class="dot c"></span><b>Cash on delivery</b><em>${cod?.n || 0} orders</em><strong>${money(cod?.v || 0)}</strong></li></ul></div>
        <div class="panel-h" style="margin-top:22px"><h2>order status</h2></div><ul class="st-list">${STATUSES.map(([k, l]) => { const n = s.by_status.find((x) => x.status === k)?.n || 0; return h`<li><span>${l}</span><div class="bar"><i style="width:${(n / (s.orders + (s.by_status.find((x) => x.status === 'cancelled')?.n || 0) || 1)) * 100}%"></i></div><b>${n}</b></li>`; })}</ul></section>
      <section class="panel half"><div class="panel-h"><h2>top sellers</h2></div><ul class="rank">${s.top_products.map((p, i) => h`<li><span class="rk">${i + 1}</span><img src="${p.image}" alt="" width="40" height="50"><div><b>${p.name}</b><small>${p.qty} sold</small></div><strong>${money(p.revenue)}</strong></li>`)}</ul></section>
      <section class="panel half"><div class="panel-h"><h2>low stock</h2><a class="link sm" href="#/products">manage</a></div>${s.low_stock.length ? h`<ul class="rank">${s.low_stock.map((p) => h`<li><span class="rk ${p.stock <= 3 ? 'red' : ''}">${p.stock}</span><div><b>${p.name}</b><small>${p.stock ? `${p.stock} left` : 'out of stock'}</small></div></li>`)}</ul>` : h`<p class="muted">Everything is well stocked.</p>`}</section>
      <section class="panel full"><div class="panel-h"><h2>recent orders</h2><a class="link sm" href="#/orders">view all</a></div>${ordersTable(s.recent)}</section></div>`);
  bindOrderRows(v);
}

// ------------------------------------------------------------------ orders
function ordersTable(items) {
  if (!items.length) return h`<p class="muted pad">No orders match.</p>`;
  return h`<div class="tbl-wrap"><table class="tbl adm-tbl"><thead><tr><th>order</th><th>date</th><th>customer</th><th>items</th><th>total</th><th>payment</th><th>status</th></tr></thead><tbody>${items.map((o) => h`<tr class="row" data-order="${o.order_no}" tabindex="0"><td><b class="mono">${o.order_no}</b></td><td>${fmtDateTime(o.created_at)}</td><td><b>${o.address.name}</b><small>${o.address.city}</small></td><td>${o.items.reduce((a, i) => a + i.qty, 0)}</td><td><b>${money(o.total)}</b></td><td>${methodTag(o.payment_method)} ${payChip(o.payment_status)}</td><td>${stChip(o.status)}</td></tr>`)}</tbody></table></div>`;
}
function bindOrderRows(scope) {
  scope.querySelectorAll('[data-order]').forEach((r) => { const go = () => openOrder(r.dataset.order); r.addEventListener('click', go); r.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); }); });
}

async function orders(v) {
  const F = { q: '', status: '', method: '', payment: '', page: 1 };
  v.innerHTML = String(h`<div class="toolbar adm-tools"><div class="search-in">${icon('search', 18)}<input id="o-q" placeholder="Search order no., name, email, phone" aria-label="Search orders"></div>
    <select id="o-st" aria-label="Status"><option value="">all statuses</option>${STATUSES.map(([k, l]) => h`<option value="${k}">${l}</option>`)}</select>
    <select id="o-m" aria-label="Payment method"><option value="">all payments</option><option value="UPI">UPI</option><option value="COD">Cash on delivery</option></select>
    <select id="o-p" aria-label="Payment status"><option value="">any payment status</option>${Object.entries(PAY).map(([k, l]) => h`<option value="${k}">${l}</option>`)}</select>
    <a class="btn btn-ghost btn-sm" id="o-csv" href="/api/admin/export/orders.csv">${icon('receipt', 16)} export CSV</a></div><div id="o-out"></div>`);
  const out = v.querySelector('#o-out');
  async function load() {
    const r = await api.get('/api/admin/orders' + qstr({ ...F, limit: 15 }));
    v.querySelector('#o-csv').href = '/api/admin/export/orders.csv' + qstr({ q: F.q, status: F.status, method: F.method, payment: F.payment });
    out.innerHTML = String(h`<section class="panel flush">${ordersTable(r.items)}</section>${pager(r)}`);
    bindOrderRows(out);
    out.querySelectorAll('[data-pg]').forEach((b) => b.addEventListener('click', () => { F.page = Number(b.dataset.pg); load(); window.scrollTo({ top: 0 }); }));
  }
  const reset = () => { F.page = 1; load(); };
  v.querySelector('#o-q').addEventListener('input', debounce((e) => { F.q = e.target.value.trim(); reset(); }, 300));
  v.querySelector('#o-st').addEventListener('change', (e) => { F.status = e.target.value; reset(); });
  v.querySelector('#o-m').addEventListener('change', (e) => { F.method = e.target.value; reset(); });
  v.querySelector('#o-p').addEventListener('change', (e) => { F.payment = e.target.value; reset(); });
  await load();
  window.__reloadOrders = load;
}
const pager = (r) => (r.pages > 1 ? h`<div class="pager"><button class="btn btn-ghost btn-sm" data-pg="${r.page - 1}" ${raw(r.page <= 1 ? 'disabled' : '')}>previous</button><span>page ${r.page} of ${r.pages} · ${r.total} orders</span><button class="btn btn-ghost btn-sm" data-pg="${r.page + 1}" ${raw(r.page >= r.pages ? 'disabled' : '')}>next</button></div>` : h`<p class="muted sm center pad">${r.total} order${r.total === 1 ? '' : 's'}</p>`);

async function openOrder(no) {
  const m = openLayer(h`<div class="spinner-wrap"><span class="spinner"></span></div>`, { kind: 'drawer', cls: 'adm-drawer', label: `Order ${no}` });
  const draw = async () => {
    const { order: o } = await api.get(`/api/admin/orders/${no}`);
    const a = o.address, cod = o.payment_method === 'COD', done = ['delivered', 'cancelled'].includes(o.status);
    m.el.innerHTML = String(h`<div class="od-wrap"><div class="bag-head"><div><h2 class="mono" style="font-size:1.4rem">${o.order_no}</h2><span class="muted sm">${fmtDateTime(o.created_at)}</span></div><button class="icon-btn" data-close aria-label="Close">${icon('x', 22)}</button></div>
      <div class="od-scroll"><div class="od-chips">${stChip(o.status)} ${methodTag(o.payment_method)} ${payChip(o.payment_status)}</div>
      <section class="od-sec"><h3>items</h3><ul class="od-items sm">${o.items.map((i) => h`<li><img src="${i.image}" alt="" width="48" height="60"><div><b>${i.name}</b><small>Size ${i.size} · Qty ${i.qty}</small></div><span>${money(i.price * i.qty)}</span></li>`)}</ul>
        <dl class="totals"><div><dt>Subtotal</dt><dd>${money(o.subtotal)}</dd></div>${o.discount ? h`<div class="disc"><dt>Discount ${o.coupon ? `(${o.coupon})` : ''}</dt><dd>-${money(o.discount)}</dd></div>` : ''}<div><dt>Shipping (${o.delivery})</dt><dd>${money(o.shipping)}</dd></div>${o.cod_fee ? h`<div><dt>COD fee</dt><dd>${money(o.cod_fee)}</dd></div>` : ''}<div class="grand"><dt>Total</dt><dd>${money(o.total)}</dd></div></dl></section>
      <section class="od-sec two"><div><h3>ship to</h3><address><b>${a.name}</b><br>${a.line1}${a.line2 ? ', ' + a.line2 : ''}<br>${a.city}, ${a.state} ${a.pincode}<br>${a.phone}<br>${a.email}</address>${o.note ? h`<p class="muted sm">Note: ${o.note}</p>` : ''}</div>
        <div><h3>payment</h3><p class="sm">${cod ? 'Cash on delivery' : 'UPI'}<br>${o.upi_id ? h`<span class="mono">${o.upi_id}</span><br>` : ''}${o.payment_ref ? h`Ref <span class="mono">${o.payment_ref}</span>` : ''}</p>${cod && o.status !== 'cancelled' ? (o.payment_status === 'PAID' ? h`<button class="btn btn-ghost btn-sm" data-pay="PENDING">mark as unpaid</button>` : h`<button class="btn btn-primary btn-sm" data-pay="PAID">${icon('cash', 16)} mark cash collected</button>`) : ''}</div></section>
      ${done ? '' : h`<section class="od-sec"><h3>update status</h3><form id="stf" class="stf"><select name="status" aria-label="New status">${STATUSES.filter(([k]) => k !== o.status).map(([k, l]) => h`<option value="${k}">${l}</option>`)}</select><input name="note" placeholder="Note (optional, shown to the customer)" maxlength="200"><button class="btn btn-primary btn-sm">update</button></form></section>`}
      <section class="od-sec"><h3>history</h3><ol class="hist-l">${[...o.history].reverse().map((x) => h`<li><b>${x.note || STATUS_LABEL[x.status]}</b><span>${fmtDateTime(x.at)}</span></li>`)}</ol></section></div>
      <div class="od-foot"><a class="btn btn-ghost btn-sm" href="./#/invoice/${o.order_no}" target="_blank" rel="noopener">${icon('receipt', 16)} invoice</a><a class="btn btn-ghost btn-sm" href="./#/order/${o.order_no}?t=${o.token}" target="_blank" rel="noopener">customer view</a></div></div>`);
    m.el.querySelector('#stf')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = formData(e.target), btn = e.target.querySelector('.btn');
      if (d.status === 'cancelled' && !(await confirmBox({ title: 'Cancel this order?', text: cod ? 'Stock is returned to the shelf.' : 'Stock is returned and the UPI payment is marked refunded.', ok: 'Cancel order', cancel: 'Keep', danger: true }))) return;
      setBusy(btn, true, 'updating');
      try { await api.patch(`/api/admin/orders/${no}`, d); toast('Order updated'); await draw(); window.__reloadOrders?.(); badges(); } catch (err) { setBusy(btn, false); toast(err.message, 'err'); }
    });
    m.el.querySelectorAll('[data-pay]').forEach((b) => b.addEventListener('click', async () => {
      setBusy(b, true, 'saving');
      try { await api.patch(`/api/admin/orders/${no}`, { payment_status: b.dataset.pay, note: b.dataset.pay === 'PAID' ? 'Cash collected' : '' }); toast('Payment status updated'); await draw(); window.__reloadOrders?.(); } catch (err) { setBusy(b, false); toast(err.message, 'err'); }
    }));
  };
  try { await draw(); } catch (e) { m.close(); toast(e.message, 'err'); }
}

// ------------------------------------------------------------------ products
async function products(v) {
  const { items, categories, size_sets } = await api.get('/api/admin/products');
  let list = items, q = '', cat = '';
  const catName = (id) => categories.find((c) => c.id === id)?.name || id;
  const draw = () => {
    const rows = list.filter((p) => (!cat || p.category === cat) && (!q || p.name.toLowerCase().includes(q)));
    v.querySelector('#p-out').innerHTML = String(h`<section class="panel flush"><div class="tbl-wrap"><table class="tbl adm-tbl"><thead><tr><th>product</th><th>category</th><th>price</th><th>stock</th><th>status</th><th></th></tr></thead><tbody>${rows.map((p) => h`<tr><td><div class="pcell"><img src="${p.images[0] || ''}" alt="" width="44" height="55"><div><b>${p.name}</b><small>${p.color} · ${p.sold} sold${p.badge ? ` · ${p.badge}` : ''}</small></div></div></td><td>${catName(p.category)}</td><td><b>${money(p.price)}</b>${p.mrp > p.price ? h`<small><s>${money(p.mrp)}</s></small>` : ''}</td>
      <td><input class="stock-in ${p.stock <= 5 ? 'low' : ''}" type="number" min="0" value="${p.stock}" data-stock="${p.id}" aria-label="Stock for ${p.name}"></td><td><label class="switch"><input type="checkbox" data-active="${p.id}" ${raw(p.active ? 'checked' : '')} aria-label="Active"><i></i></label></td>
      <td class="acts"><button class="icon-btn sm" data-edit="${p.id}" aria-label="Edit ${p.name}">${icon('edit', 17)}</button><button class="icon-btn sm danger" data-del="${p.id}" aria-label="Delete ${p.name}">${icon('trash', 17)}</button></td></tr>`)}</tbody></table></div>${rows.length ? '' : h`<p class="muted center pad">No products match.</p>`}</section><p class="muted sm center">${rows.length} of ${list.length} products</p>`);
    const out = v.querySelector('#p-out');
    out.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => editor(list.find((p) => p.id === Number(b.dataset.edit)))));
    out.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      const p = list.find((x) => x.id === Number(b.dataset.del));
      if (!(await confirmBox({ title: `Delete “${p.name}”?`, text: 'It disappears from the store and customer wishlists. Past orders keep their record. This cannot be undone.', ok: 'Delete', danger: true }))) return;
      try { await api.del(`/api/admin/products/${p.id}`); list = list.filter((x) => x.id !== p.id); toast('Product deleted'); draw(); } catch (e) { toast(e.message, 'err'); }
    }));
    out.querySelectorAll('[data-stock]').forEach((i) => i.addEventListener('change', () => quick(Number(i.dataset.stock), { stock: Math.max(0, Number(i.value) || 0) })));
    out.querySelectorAll('[data-active]').forEach((i) => i.addEventListener('change', () => quick(Number(i.dataset.active), { active: i.checked })));
  };
  async function quick(id, patch) {
    const p = list.find((x) => x.id === id);
    try { const r = await api.put(`/api/admin/products/${id}`, { ...p, ...patch }); Object.assign(p, r.item); toast('Saved', 'ok', 1400); draw(); } catch (e) { toast(e.message, 'err'); draw(); }
  }
  function editor(p) {
    const isNew = !p;
    const d = p ? JSON.parse(JSON.stringify(p)) : { name: '', category: categories[0].id, price: '', mrp: '', stock: 20, badge: '', color: '', color_hex: '#8a8a8a', color_family: 'grey', size_type: 'top', fabric: '', fit: '', description: '', highlights: [], care: '', images: [], tags: [], active: true };
    const m = openLayer(h`<div class="pe"></div>`, { cls: 'layer-lg adm-modal', label: isNew ? 'Add product' : 'Edit product' });
    const box = m.el.querySelector('.pe');
    const paint = () => {
      box.innerHTML = String(h`<div class="pe-head"><h2>${isNew ? 'add product' : 'edit product'}</h2><button class="icon-btn" data-close aria-label="Close">${icon('x', 22)}</button></div>
      <form id="pf" novalidate><div class="pe-body"><div class="pe-col">
        <div class="field"><label for="e-name">name</label><input id="e-name" name="name" value="${d.name}" maxlength="120"></div>
        <div class="grid-2"><div class="field"><label for="e-cat">category</label><select id="e-cat" name="category">${categories.map((c) => h`<option value="${c.id}" ${raw(d.category === c.id ? 'selected' : '')}>${c.name}</option>`)}</select></div>
          <div class="field"><label for="e-badge">badge</label><select id="e-badge" name="badge">${['', 'new', 'best seller', 'sale'].map((b) => h`<option value="${b}" ${raw(d.badge === b ? 'selected' : '')}>${b || 'none'}</option>`)}</select></div></div>
        <div class="grid-3"><div class="field"><label for="e-price">price (₹)</label><input id="e-price" name="price" type="number" min="1" value="${d.price}"></div><div class="field"><label for="e-mrp">MRP (₹)</label><input id="e-mrp" name="mrp" type="number" min="1" value="${d.mrp}"></div><div class="field"><label for="e-stock">stock</label><input id="e-stock" name="stock" type="number" min="0" value="${d.stock}"></div></div>
        <div class="grid-3"><div class="field"><label for="e-col">colour name</label><input id="e-col" name="color" value="${d.color}" maxlength="40"></div><div class="field"><label for="e-hex">swatch</label><input id="e-hex" name="color_hex" type="color" value="${d.color_hex}" style="padding:4px 8px"></div>
          <div class="field"><label for="e-fam">colour family</label><select id="e-fam" name="color_family">${['black', 'white', 'grey', 'blue', 'green', 'brown', 'beige', 'red'].map((c) => h`<option ${raw(d.color_family === c ? 'selected' : '')}>${c}</option>`)}</select></div></div>
        <div class="grid-2"><div class="field"><label for="e-st">sizes</label><select id="e-st" name="size_type">${Object.entries(size_sets).map(([k, s]) => h`<option value="${k}" ${raw(d.size_type === k ? 'selected' : '')}>${k}: ${s.join(', ')}</option>`)}</select></div><div class="field"><label for="e-fit">fit</label><input id="e-fit" name="fit" value="${d.fit}" maxlength="80"></div></div>
        <div class="field"><label for="e-fab">fabric</label><input id="e-fab" name="fabric" value="${d.fabric}" maxlength="160"></div>
      </div><div class="pe-col">
        <div class="field"><label for="e-desc">description</label><textarea id="e-desc" name="description" maxlength="1500" style="min-height:96px">${d.description}</textarea></div>
        <div class="field"><label for="e-hl">highlights <span class="muted">(one per line)</span></label><textarea id="e-hl" name="highlights" style="min-height:96px">${(d.highlights || []).join('\n')}</textarea></div>
        <div class="field"><label for="e-care">care</label><input id="e-care" name="care" value="${d.care}" maxlength="400"></div>
        <div class="field"><label for="e-tags">tags <span class="muted">(comma separated)</span></label><input id="e-tags" name="tags" value="${(d.tags || []).join(', ')}"></div>
        <label class="check"><input type="checkbox" name="active" ${raw(d.active ? 'checked' : '')}> visible in the store</label></div></div>
      <div class="pe-imgs"><div class="pe-imgs-h"><b>photos</b><span class="muted sm">The first image is the main photo; the second shows on hover. Portrait 4:5 (e.g. 900×1125) looks best. Replace the illustrations with real photos any time.</span></div>
        <ul class="img-list" id="img-list">${d.images.map((src, i) => h`<li draggable="false"><img src="${src}" alt="" width="90" height="112"><span class="no">${i + 1}</span><div><button type="button" data-mv="${i}" data-d="-1" ${raw(i ? '' : 'disabled')} aria-label="Move earlier">${icon('left', 14)}</button><button type="button" data-mv="${i}" data-d="1" ${raw(i < d.images.length - 1 ? '' : 'disabled')} aria-label="Move later">${icon('right', 14)}</button><button type="button" data-rm="${i}" aria-label="Remove image">${icon('x', 14)}</button></div></li>`)}
          <li class="img-add"><label>${icon('plus', 22)}<span>upload</span><input type="file" id="img-file" accept="image/png,image/jpeg,image/webp" multiple hidden></label></li></ul>
        <div class="img-path"><input id="img-path" placeholder="…or paste an image path, e.g. /img/p/my-shirt/1.jpg"><button type="button" class="btn btn-ghost btn-sm" id="img-add">add</button></div></div>
      <div class="pe-foot"><button type="button" class="btn btn-ghost" data-close>cancel</button><button class="btn btn-primary" id="pf-save">${isNew ? 'add product' : 'save changes'}</button></div></form>`);
      wire();
    };
    const read = () => { const f = box.querySelector('#pf'), g = (n) => f.elements[n].value; Object.assign(d, { name: g('name'), category: g('category'), badge: g('badge'), price: g('price'), mrp: g('mrp'), stock: g('stock'), color: g('color'), color_hex: g('color_hex'), color_family: g('color_family'), size_type: g('size_type'), fit: g('fit'), fabric: g('fabric'), description: g('description'), highlights: g('highlights').split('\n').map((x) => x.trim()).filter(Boolean), care: g('care'), tags: g('tags').split(',').map((x) => x.trim()).filter(Boolean), active: f.elements.active.checked }); };
    function wire() {
      const f = box.querySelector('#pf');
      box.querySelector('#img-list').addEventListener('click', (e) => {
        const mv = e.target.closest('[data-mv]'), rm = e.target.closest('[data-rm]');
        if (mv) { read(); const i = Number(mv.dataset.mv), j = i + Number(mv.dataset.d); [d.images[i], d.images[j]] = [d.images[j], d.images[i]]; paint(); }
        if (rm) { read(); d.images.splice(Number(rm.dataset.rm), 1); paint(); }
      });
      box.querySelector('#img-file').addEventListener('change', async (e) => {
        read();
        for (const file of e.target.files) {
          if (file.size > 4 * 1024 * 1024) { toast(`${file.name} is over 4 MB`, 'err'); continue; }
          const data = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(file); });
          try { d.images.push((await api.post('/api/admin/upload', { data })).url); } catch (err) { toast(err.message, 'err'); }
        }
        paint();
      });
      box.querySelector('#img-add').addEventListener('click', () => { read(); const v2 = box.querySelector('#img-path').value.trim(); if (v2) { d.images.push(v2); paint(); } });
      f.addEventListener('submit', async (e) => {
        e.preventDefault(); read(); clearErrors(f);
        const btn = box.querySelector('#pf-save'); setBusy(btn, true, 'saving');
        try {
          const r = isNew ? await api.post('/api/admin/products', d) : await api.put(`/api/admin/products/${p.id}`, d);
          if (isNew) list.unshift(r.item); else list = list.map((x) => (x.id === p.id ? r.item : x));
          m.close(); toast(isNew ? 'Product added' : 'Product saved'); draw();
        } catch (err) { setBusy(btn, false); toast(err.message, 'err'); }
      });
    }
    paint();
  }
  v.innerHTML = String(h`<div class="toolbar adm-tools"><div class="search-in">${icon('search', 18)}<input id="p-q" placeholder="Search products" aria-label="Search products"></div><select id="p-c" aria-label="Category"><option value="">all categories</option>${categories.map((c) => h`<option value="${c.id}">${c.name}</option>`)}</select><button class="btn btn-primary btn-sm" id="p-new">${icon('plus', 16)} add product</button></div><div id="p-out"></div>`);
  v.querySelector('#p-q').addEventListener('input', debounce((e) => { q = e.target.value.trim().toLowerCase(); draw(); }, 200));
  v.querySelector('#p-c').addEventListener('change', (e) => { cat = e.target.value; draw(); });
  v.querySelector('#p-new').addEventListener('click', () => editor(null));
  draw();
}

// ------------------------------------------------------------------ coupons
async function coupons(v) {
  const draw = async () => {
    const { items } = await api.get('/api/admin/coupons');
    v.innerHTML = String(h`<div class="toolbar adm-tools"><span class="muted">${items.length} coupons</span><button class="btn btn-primary btn-sm" id="c-new">${icon('plus', 16)} add coupon</button></div>
      <section class="panel flush"><div class="tbl-wrap"><table class="tbl adm-tbl"><thead><tr><th>code</th><th>offer</th><th>min. order</th><th>used</th><th>expires</th><th>status</th><th></th></tr></thead><tbody>${items.map((c) => h`<tr><td><b class="mono">${c.code}</b></td><td>${c.kind === 'percent' ? `${c.value}% off${c.max_discount ? ` (max ${money(c.max_discount)})` : ''}` : c.kind === 'flat' ? `${money(c.value)} off` : 'Free standard shipping'}<small>${c.label}</small></td><td>${c.min_order ? money(c.min_order) : '—'}</td><td>${c.uses}</td><td>${c.expires_at ? fmtDate(c.expires_at) : 'never'}</td><td>${c.active ? h`<span class="chip-pay p-PAID">active</span>` : h`<span class="chip-pay p-VOID">off</span>`}</td><td class="acts"><button class="icon-btn sm" data-edit="${c.code}" aria-label="Edit ${c.code}">${icon('edit', 17)}</button><button class="icon-btn sm danger" data-del="${c.code}" aria-label="Delete ${c.code}">${icon('trash', 17)}</button></td></tr>`)}</tbody></table></div></section>`);
    v.querySelector('#c-new').addEventListener('click', () => form(null));
    v.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => form(items.find((c) => c.code === b.dataset.edit))));
    v.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => { if (await confirmBox({ title: `Delete ${b.dataset.del}?`, text: 'Customers will no longer be able to use this code.', ok: 'Delete', danger: true })) { await api.del(`/api/admin/coupons/${b.dataset.del}`); toast('Coupon deleted'); draw(); } }));
  };
  function form(c) {
    const d = c || { code: '', kind: 'percent', value: 10, min_order: 0, max_discount: 0, label: '', active: 1, expires_at: '' };
    const m = openLayer(h`<button class="layer-x" data-close aria-label="Close">${icon('x', 20)}</button><h3>${c ? 'edit coupon' : 'add coupon'}</h3><form id="cf" novalidate style="margin-top:18px">
      <div class="grid-2"><div class="field"><label for="k-code">code</label><input id="k-code" name="code" value="${d.code}" maxlength="20" ${raw(c ? 'readonly' : '')} style="text-transform:uppercase"></div><div class="field"><label for="k-kind">type</label><select id="k-kind" name="kind"><option value="percent" ${raw(d.kind === 'percent' ? 'selected' : '')}>percent off</option><option value="flat" ${raw(d.kind === 'flat' ? 'selected' : '')}>flat amount off</option><option value="ship" ${raw(d.kind === 'ship' ? 'selected' : '')}>free shipping</option></select></div></div>
      <div class="grid-3"><div class="field"><label for="k-val">value</label><input id="k-val" name="value" type="number" min="0" value="${d.value}"></div><div class="field"><label for="k-min">min. order (₹)</label><input id="k-min" name="min_order" type="number" min="0" value="${d.min_order}"></div><div class="field"><label for="k-max">max discount (₹)</label><input id="k-max" name="max_discount" type="number" min="0" value="${d.max_discount}"></div></div>
      <div class="field"><label for="k-label">description shown to customers</label><input id="k-label" name="label" value="${d.label}" maxlength="100"></div>
      <div class="grid-2"><div class="field"><label for="k-exp">expires on <span class="muted">(optional)</span></label><input id="k-exp" name="expires_at" type="date" value="${d.expires_at || ''}"></div><label class="check" style="align-self:center;margin-top:8px"><input type="checkbox" name="active" ${raw(d.active ? 'checked' : '')}> active</label></div>
      <button class="btn btn-primary btn-block">${c ? 'save coupon' : 'add coupon'}</button></form>`, { cls: 'layer-md', label: 'Coupon' });
    const f = m.el.querySelector('#cf');
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); clearErrors(f);
      const body = { ...formData(f), active: f.elements.active.checked }, btn = f.querySelector('.btn'); setBusy(btn, true, 'saving');
      try { c ? await api.put(`/api/admin/coupons/${c.code}`, body) : await api.post('/api/admin/coupons', body); m.close(); toast('Coupon saved'); draw(); } catch (err) { setBusy(btn, false); toast(err.message, 'err'); }
    });
  }
  await draw();
}

// ------------------------------------------------------------------ customers / inbox / newsletter
async function customers(v) {
  const draw = async () => {
    const { items } = await api.get('/api/admin/customers');
    v.innerHTML = String(h`<div class="toolbar adm-tools"><span class="muted">${items.length} customers</span></div><section class="panel flush"><div class="tbl-wrap"><table class="tbl adm-tbl"><thead><tr><th>customer</th><th>phone</th><th>joined</th><th>orders</th><th>spent</th><th>account</th></tr></thead><tbody>${items.map((c) => h`<tr><td><div class="pcell"><div class="avatar">${c.name[0]}</div><div><b>${c.name}</b><small>${c.email}</small></div></div></td><td>${c.phone || '—'}</td><td>${fmtDate(c.created_at)}</td><td>${c.orders}</td><td><b>${money(c.spent)}</b></td><td><label class="switch" title="${c.blocked ? 'Blocked' : 'Active'}"><input type="checkbox" data-block="${c.id}" ${raw(c.blocked ? '' : 'checked')} aria-label="Account active for ${c.name}"><i></i></label></td></tr>`)}</tbody></table></div></section>`);
    v.querySelectorAll('[data-block]').forEach((i) => i.addEventListener('change', async () => { try { await api.patch(`/api/admin/customers/${i.dataset.block}`, { blocked: !i.checked }); toast(i.checked ? 'Account re-enabled' : 'Account blocked'); } catch (e) { toast(e.message, 'err'); draw(); } }));
  };
  await draw();
}

async function inbox(v) {
  const draw = async () => {
    const { items } = await api.get('/api/admin/messages');
    v.innerHTML = String(h`<div class="toolbar adm-tools"><span class="muted">${items.length} messages · ${items.filter((m) => !m.is_read).length} unread</span></div>${items.length ? h`<div class="msgs">${items.map((m) => h`<details class="msg ${m.is_read ? '' : 'unread'}" data-id="${m.id}"><summary><span class="dot ${m.is_read ? '' : 'u'}"></span><b>${m.name}</b><span class="subj">${m.subject || '(no subject)'}</span><small>${fmtDateTime(m.created_at)}</small></summary><div class="msg-body"><p>${m.message}</p><div class="msg-acts"><a class="btn btn-primary btn-sm" href="mailto:${m.email}?subject=${encodeURIComponent('Re: ' + (m.subject || 'your message'))}">${icon('mail', 15)} reply by email</a><button class="btn btn-ghost btn-sm" data-read="${m.id}" data-v="${m.is_read ? 0 : 1}">mark ${m.is_read ? 'unread' : 'read'}</button><button class="btn btn-ghost btn-sm danger-o" data-del="${m.id}">delete</button></div><small class="muted">${m.email}</small></div></details>`)}</div>` : h`<div class="state-card"><div class="empty-ic">${icon('mail', 32)}</div><h3>inbox zero</h3><p>Messages from the contact form appear here.</p></div>`}`);
    v.querySelectorAll('.msg').forEach((el) => el.addEventListener('toggle', async () => { if (el.open && el.classList.contains('unread')) { await api.patch(`/api/admin/messages/${el.dataset.id}`, { is_read: true }); el.classList.remove('unread'); el.querySelector('.dot').classList.remove('u'); badges(); } }));
    v.querySelectorAll('[data-read]').forEach((b) => b.addEventListener('click', async () => { await api.patch(`/api/admin/messages/${b.dataset.read}`, { is_read: b.dataset.v === '1' }); badges(); draw(); }));
    v.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => { if (await confirmBox({ title: 'Delete message?', text: 'This cannot be undone.', ok: 'Delete', danger: true })) { await api.del(`/api/admin/messages/${b.dataset.del}`); badges(); draw(); } }));
  };
  await draw();
}

async function subscribers(v) {
  const draw = async () => {
    const { items } = await api.get('/api/admin/subscribers');
    v.innerHTML = String(h`<div class="toolbar adm-tools"><span class="muted">${items.length} subscribers</span><a class="btn btn-ghost btn-sm" href="/api/admin/export/subscribers.csv">${icon('receipt', 16)} export CSV</a></div><section class="panel flush"><div class="tbl-wrap"><table class="tbl adm-tbl"><thead><tr><th>email</th><th>subscribed</th><th></th></tr></thead><tbody>${items.map((s) => h`<tr><td><b>${s.email}</b></td><td>${fmtDate(s.created_at)}</td><td class="acts"><button class="icon-btn sm danger" data-del="${s.email}" aria-label="Remove ${s.email}">${icon('trash', 17)}</button></td></tr>`)}</tbody></table></div>${items.length ? '' : h`<p class="muted center pad">No subscribers yet.</p>`}</section>`);
    v.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => { if (await confirmBox({ title: 'Remove subscriber?', text: b.dataset.del, ok: 'Remove', danger: true })) { await api.del(`/api/admin/subscribers/${encodeURIComponent(b.dataset.del)}`); draw(); } }));
  };
  await draw();
}

document.addEventListener('click', (e) => { const el = e.target.closest('[data-act]'); if (el && actions[el.dataset.act]) actions[el.dataset.act](el, e); });
boot();
