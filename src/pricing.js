// Store rules (shipping, COD, PIN codes) and the single place where a bag is priced.
// The server always re-prices from the database — the browser's numbers are never trusted.
import { all, get } from './db.js';
import { bad, int, parseJSON, isPin } from './util.js';

export const CONFIG = {
  brand: 'norvik',
  tagline: 'menswear, made to move',
  email: 'hello@norvik.example',
  phone: '+91 98765 43210',
  address: '14 Residency Road, Bengaluru, Karnataka 560025',
  freeShippingMin: 1999,       // free standard shipping at or above this (after discount)
  shipping: { standard: 99, express: 199 },
  codFee: 49,                  // Cash on Delivery handling fee
  codMax: 25000,               // highest order value allowed for COD
  returnDays: 7,
  maxQtyPerLine: 10,
};

// First two digits of an Indian PIN code identify the postal circle — good enough for a demo.
const STATE_BY_PREFIX = [
  [[11], 'Delhi'], [[12, 13], 'Haryana'], [[14, 15, 16], 'Punjab'], [[17], 'Himachal Pradesh'],
  [[18, 19], 'Jammu & Kashmir'], [[20, 21, 22, 23, 24, 25, 26, 27, 28], 'Uttar Pradesh'],
  [[30, 31, 32, 33, 34], 'Rajasthan'], [[36, 37, 38, 39], 'Gujarat'], [[40, 41, 42, 43, 44], 'Maharashtra'],
  [[45, 46, 47, 48], 'Madhya Pradesh'], [[49], 'Chhattisgarh'], [[50], 'Telangana'], [[51, 52, 53], 'Andhra Pradesh'],
  [[56, 57, 58, 59], 'Karnataka'], [[60, 61, 62, 63, 64], 'Tamil Nadu'], [[67, 68, 69], 'Kerala'],
  [[70, 71, 72, 73, 74], 'West Bengal'], [[75, 76, 77], 'Odisha'], [[78], 'Assam'], [[79], 'Arunachal Pradesh'],
  [[80, 81, 82], 'Bihar'], [[83, 84, 85], 'Jharkhand'],
];
export const STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jammu & Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh',
  'Uttarakhand', 'West Bengal', 'Chandigarh', 'Puducherry', 'Andaman & Nicobar Islands', 'Lakshadweep', 'Ladakh'];

// A few remote PIN ranges where we deliver slowly and do not offer COD (shows the COD rule working).
const NO_COD_PREFIX = ['744', '6825'];
const METRO_PREFIX = ['110', '400', '401', '411', '500', '560', '600', '700', '380', '122', '201'];

export function pincodeInfo(pin) {
  if (!isPin(pin)) return { ok: false, message: 'Enter a valid 6-digit PIN code' };
  const p2 = Number(pin.slice(0, 2));
  let state = STATE_BY_PREFIX.find(([list]) => list.includes(p2))?.[1] || '';
  if (pin.startsWith('403')) state = 'Goa';
  if (pin.startsWith('605')) state = 'Puducherry';
  if (pin.startsWith('737')) state = 'Sikkim';
  if (pin.startsWith('744')) state = 'Andaman & Nicobar Islands';
  if (pin.startsWith('682') && pin.startsWith('6825')) state = 'Lakshadweep';
  if (pin.startsWith('160')) state = 'Chandigarh';
  if (/^24[4-9]|^26[3-4]/.test(pin)) state = 'Uttarakhand';
  const remote = NO_COD_PREFIX.some((x) => pin.startsWith(x));
  const metro = METRO_PREFIX.some((x) => pin.startsWith(x));
  const std = remote ? [8, 12] : metro ? [2, 4] : [3, 6];
  const exp = remote ? null : metro ? [1, 2] : [2, 3];
  return { ok: true, pincode: pin, state, cod: !remote, express: !!exp, standardDays: std, expressDays: exp, remote };
}

function addDays(n) { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }

export function deliveryDates(info, delivery) {
  const r = delivery === 'express' && info.express ? info.expressDays : info.standardDays;
  return { from: addDays(r[0]), to: addDays(r[1]) };
}

const rowToLine = (p, size, qty) => ({
  id: p.id, slug: p.slug, name: p.name, size, qty, price: p.price, mrp: p.mrp,
  image: parseJSON(p.images, [])[0] || '', stock: p.stock, line_total: p.price * qty,
});

/**
 * Prices a bag. Throws a 400 for anything that cannot be bought (unknown product, bad size, out of stock).
 * `method` is 'UPI' | 'COD' | null (null = no payment fee yet, used by the bag drawer).
 */
export function priceCart({ items, coupon = '', delivery = 'standard', method = null, pincode = '', lenient = false }) {
  if (!Array.isArray(items) || (!items.length && !lenient)) throw bad('Your bag is empty');
  if (items.length > 40) throw bad('Too many items in the bag');
  const lines = [];
  const issues = [];
  const perProduct = new Map();
  // Strict mode (checkout) throws on the first problem; lenient mode (bag drawer) skips or trims the line and reports it.
  const problem = (message, extra) => { if (!lenient) throw bad(message, extra); issues.push({ message, ...extra }); };
  for (const it of items) {
    const id = int(it.id), size = String(it.size ?? '');
    let qty = int(it.qty);
    if (qty < 1 || qty > CONFIG.maxQtyPerLine) {
      if (!lenient) throw bad(`Quantity must be between 1 and ${CONFIG.maxQtyPerLine}`);
      qty = Math.min(Math.max(qty, 1), CONFIG.maxQtyPerLine);
    }
    const p = get('SELECT * FROM products WHERE id = ? AND active = 1', id);
    if (!p) { problem('An item in your bag is no longer available', { id, size, remove: true }); continue; }
    if (!parseJSON(p.sizes, []).includes(size)) { problem(`Please choose a valid size for ${p.name}`, { id, size, remove: true }); continue; }
    const already = perProduct.get(id) || 0;
    const room = p.stock - already;
    if (qty > room) {
      problem(room > 0 ? `Only ${p.stock} left of ${p.name}` : `${p.name} is out of stock`, { id, size, remove: room <= 0, max: Math.max(room, 0) });
      if (room <= 0) continue;
      qty = room;
    }
    perProduct.set(id, already + qty);
    const existing = lines.find((l) => l.id === id && l.size === size);
    if (existing) { existing.qty += qty; existing.line_total = existing.price * existing.qty; }
    else lines.push(rowToLine(p, size, qty));
  }
  if (!lines.length && !lenient) throw bad('Your bag is empty');
  const subtotal = lines.reduce((s, l) => s + l.line_total, 0);

  let discount = 0, freeShip = false, couponInfo = null, couponError = '';
  const code = String(coupon || '').trim();
  if (code) {
    const c = get('SELECT * FROM coupons WHERE code = ?', code);
    if (!c || !c.active) couponError = 'This coupon code is not valid';
    else if (c.expires_at && c.expires_at < new Date().toISOString().slice(0, 10)) couponError = 'This coupon has expired';
    else if (subtotal < c.min_order) couponError = `Add ₹${(c.min_order - subtotal).toLocaleString('en-IN')} more to use ${c.code}`;
    else {
      if (c.kind === 'percent') { discount = Math.round((subtotal * c.value) / 100); if (c.max_discount) discount = Math.min(discount, c.max_discount); }
      else if (c.kind === 'flat') discount = Math.min(c.value, subtotal);
      else if (c.kind === 'ship') freeShip = true;
      couponInfo = { code: c.code, label: c.label, kind: c.kind };
    }
  }

  const afterDiscount = subtotal - discount;
  const express = delivery === 'express';
  let shipping = express ? CONFIG.shipping.express : (afterDiscount >= CONFIG.freeShippingMin || freeShip ? 0 : CONFIG.shipping.standard);

  const info = pincodeInfo(pincode);
  if (express && info.ok && !info.express) throw bad('Express delivery is not available for this PIN code');

  let codFee = 0;
  if (method === 'COD') {
    if (info.ok && !info.cod) throw bad('Cash on Delivery is not available for this PIN code. Please pay with UPI.');
    if (afterDiscount + shipping > CONFIG.codMax) throw bad(`Cash on Delivery is available up to ₹${CONFIG.codMax.toLocaleString('en-IN')}. Please pay with UPI.`);
    codFee = CONFIG.codFee;
  }
  const total = afterDiscount + shipping + codFee;
  const toFree = Math.max(0, CONFIG.freeShippingMin - afterDiscount);
  return {
    lines, issues, subtotal, discount, shipping: lines.length ? shipping : 0, cod_fee: codFee, total: lines.length ? total : 0, coupon: couponInfo, coupon_error: couponError,
    delivery: express ? 'express' : 'standard', free_ship_remaining: toFree,
    savings: lines.reduce((s, l) => s + (l.mrp - l.price) * l.qty, 0) + discount,
    count: lines.reduce((s, l) => s + l.qty, 0),
  };
}

export const listCoupons = () => all("SELECT code, label, kind, value, min_order FROM coupons WHERE active = 1 AND (expires_at IS NULL OR expires_at >= date('now')) ORDER BY min_order");
