// Order creation, serialisation and status changes — used by COD checkout, the payment gateway and the admin.
import { all, get, run, tx } from './db.js';
import { CONFIG, deliveryDates, pincodeInfo, STATES } from './pricing.js';
import { HttpError, bad, clean, int, isEmail, isPhone, isPin, parseJSON, randomToken, sign } from './util.js';

export const STATUS_FLOW = ['placed', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered'];
export const STATUS_LABEL = {
  placed: 'Order placed', confirmed: 'Confirmed', packed: 'Packed', shipped: 'Shipped',
  out_for_delivery: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled',
};
const nowISO = () => new Date().toISOString();

export function validateAddress(a = {}) {
  const out = {
    name: clean(a.name, 80), phone: clean(a.phone, 15).replace(/^(\+?91|0)/, '').replace(/\s|-/g, ''), email: clean(a.email, 120).toLowerCase(),
    line1: clean(a.line1, 120), line2: clean(a.line2, 120), city: clean(a.city, 60), state: clean(a.state, 60), pincode: clean(a.pincode, 6),
  };
  if (out.name.length < 2) throw bad('Please enter the recipient name', { field: 'name' });
  if (!isPhone(out.phone)) throw bad('Enter a valid 10-digit mobile number', { field: 'phone' });
  if (!isEmail(out.email)) throw bad('Enter a valid email address', { field: 'email' });
  if (out.line1.length < 4) throw bad('Please enter the house / street address', { field: 'line1' });
  if (out.city.length < 2) throw bad('Please enter the city', { field: 'city' });
  if (!STATES.includes(out.state)) throw bad('Please choose a state', { field: 'state' });
  if (!isPin(out.pincode)) throw bad('Enter a valid 6-digit PIN code', { field: 'pincode' });
  return out;
}

function newOrderNo() {
  for (let i = 0; i < 20; i++) {
    const no = 'NV' + String(Math.floor(10000000 + Math.random() * 89999999));
    if (!get('SELECT 1 FROM orders WHERE order_no = ?', no)) return no;
  }
  return 'NV' + Date.now();
}

/**
 * Writes the order, its lines, decrements stock and counts the coupon — all in one transaction.
 * `pricing` must come from priceCart(). Throws if stock ran out in the meantime.
 */
export function createOrder({ userId = null, address, pricing, method, paymentStatus, paymentRef = '', upiId = '', note = '', createdAt = null, status = 'placed' }) {
  return tx(() => {
    for (const l of pricing.lines) {
      const p = get('SELECT stock, name FROM products WHERE id = ?', l.id);
      const wanted = pricing.lines.filter((x) => x.id === l.id).reduce((s, x) => s + x.qty, 0);
      if (!p || p.stock < wanted) throw bad(`${p?.name || 'An item'} just went out of stock`);
    }
    const orderNo = newOrderNo();
    const at = createdAt || nowISO();
    const history = [{ status: 'placed', at, note: method === 'COD' ? 'Order placed — pay on delivery' : 'Order placed — payment received' }];
    const { lastInsertRowid } = run(
      `INSERT INTO orders (order_no, user_id, email, phone, ship_name, ship_address, subtotal, discount, shipping, cod_fee, total, coupon, delivery,
        payment_method, payment_status, payment_ref, upi_id, status, history, note, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      orderNo, userId, address.email, address.phone, address.name, JSON.stringify(address), pricing.subtotal, pricing.discount, pricing.shipping, pricing.cod_fee,
      pricing.total, pricing.coupon?.code || '', pricing.delivery, method, paymentStatus, paymentRef, upiId, status, JSON.stringify(history), clean(note, 300), at, at,
    );
    for (const l of pricing.lines) {
      run('INSERT INTO order_items (order_id, product_id, name, slug, image, size, qty, price) VALUES (?,?,?,?,?,?,?,?)', lastInsertRowid, l.id, l.name, l.slug, l.image, l.size, l.qty, l.price);
      run('UPDATE products SET stock = stock - ?, sold = sold + ? WHERE id = ?', l.qty, l.qty, l.id);
    }
    if (pricing.coupon) run('UPDATE coupons SET uses = uses + 1 WHERE code = ?', pricing.coupon.code);
    return orderNo;
  });
}

export function serializeOrder(o, { admin = false } = {}) {
  if (!o) return null;
  const items = all('SELECT product_id, name, slug, image, size, qty, price FROM order_items WHERE order_id = ? ORDER BY id', o.id);
  const address = parseJSON(o.ship_address, {});
  const history = parseJSON(o.history, []);
  const info = pincodeInfo(address.pincode || '');
  const dates = info.ok ? deliveryDates(info, o.delivery) : null;
  const created = new Date(o.created_at.includes('T') ? o.created_at : o.created_at.replace(' ', 'T') + 'Z');
  const est = dates ? { from: shiftDate(created, o.delivery === 'express' ? info.expressDays?.[0] ?? 2 : info.standardDays[0]), to: shiftDate(created, o.delivery === 'express' ? info.expressDays?.[1] ?? 3 : info.standardDays[1]) } : null;
  const out = {
    order_no: o.order_no, status: o.status, status_label: STATUS_LABEL[o.status] || o.status, created_at: o.created_at,
    email: o.email, phone: o.phone, address, items, history, estimated: est,
    subtotal: o.subtotal, discount: o.discount, shipping: o.shipping, cod_fee: o.cod_fee, total: o.total, coupon: o.coupon, delivery: o.delivery,
    payment_method: o.payment_method, payment_status: o.payment_status, payment_ref: o.payment_ref,
    upi_id: maskUpi(o.upi_id), note: o.note,
    can_cancel: ['placed', 'confirmed'].includes(o.status), token: sign(o.order_no),
  };
  if (admin) { out.id = o.id; out.user_id = o.user_id; out.upi_id = o.upi_id; out.updated_at = o.updated_at; }
  return out;
}

function shiftDate(d, days) { const x = new Date(d); x.setDate(x.getDate() + days); return x.toISOString().slice(0, 10); }

export function maskUpi(v) {
  if (!v) return '';
  const [n, h] = v.split('@');
  return n.length <= 3 ? `${n[0]}**@${h}` : `${n.slice(0, 2)}${'*'.repeat(Math.max(2, n.length - 3))}${n.slice(-1)}@${h}`;
}

export const getOrder = (orderNo) => get('SELECT * FROM orders WHERE order_no = ?', orderNo);

/** Is this viewer allowed to see/modify the order? Owner, admin, or a holder of the signed link token. */
export function canAccess(order, user, token) {
  if (!order) return false;
  if (user?.role === 'admin') return true;
  if (user && order.user_id === user.id) return true;
  return !!token && token === sign(order.order_no);
}

/** Applies a status change (and the side effects that go with it). `actor` is shown in the history. */
export function changeStatus(order, status, note = '', actor = 'store') {
  if (status !== 'cancelled' && !STATUS_FLOW.includes(status)) throw bad('Unknown status');
  if (order.status === status) return;
  if (order.status === 'delivered') throw bad('A delivered order cannot be changed');
  if (order.status === 'cancelled') throw bad('A cancelled order cannot be changed');
  tx(() => {
    const history = parseJSON(order.history, []);
    history.push({ status, at: nowISO(), note: clean(note, 200) || (status === 'cancelled' ? `Cancelled by ${actor}` : STATUS_LABEL[status]) });
    let paymentStatus = order.payment_status;
    if (status === 'cancelled') {
      for (const it of all('SELECT product_id, qty FROM order_items WHERE order_id = ?', order.id)) {
        if (it.product_id) run('UPDATE products SET stock = stock + ?, sold = MAX(0, sold - ?) WHERE id = ?', it.qty, it.qty, it.product_id);
      }
      if (order.coupon) run('UPDATE coupons SET uses = MAX(0, uses - 1) WHERE code = ?', order.coupon);
      paymentStatus = order.payment_status === 'PAID' ? 'REFUNDED' : 'VOID';
      if (paymentStatus === 'REFUNDED') history[history.length - 1].note += ' — refund initiated to your UPI ID (3–5 working days)';
    }
    if (status === 'delivered' && order.payment_method === 'COD') paymentStatus = 'PAID';
    run("UPDATE orders SET status = ?, payment_status = ?, history = ?, updated_at = datetime('now') WHERE id = ?", status, paymentStatus, JSON.stringify(history), order.id);
  });
}

export const orderQuery = `SELECT * FROM orders`;
