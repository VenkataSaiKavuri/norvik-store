// App state: signed-in user, bag, coupon and wishlist. The bag lives in localStorage; the server re-prices it at checkout.
import { api, toast } from './lib.js';

const LS = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};

export const state = {
  user: null, config: null,
  cart: LS.get('nv_cart', []), coupon: LS.get('nv_coupon', ''),
  wish: new Set(LS.get('nv_wish', [])), recent: LS.get('nv_recent', []),
  pin: LS.get('nv_pin', ''),
};

const listeners = {};
export const on = (ev, fn) => { (listeners[ev] ||= []).push(fn); };
export const emit = (ev, d) => { (listeners[ev] || []).forEach((f) => f(d)); };

export async function boot() {
  const [config, me] = await Promise.all([api.get('/api/config'), api.get('/api/auth/me')]);
  state.config = config; state.user = me.user;
  if (state.user) await loadWishlist();
}

// ---- bag ---------------------------------------------------------------------------------
const saveCart = () => { LS.set('nv_cart', state.cart); emit('cart'); };
export const cartCount = () => state.cart.reduce((s, i) => s + i.qty, 0);
export function addToCart(id, size, qty = 1) {
  const line = state.cart.find((l) => l.id === id && l.size === size);
  if (line) line.qty = Math.min(10, line.qty + qty); else state.cart.push({ id, size, qty: Math.min(10, qty) });
  saveCart();
}
export function setQty(id, size, qty) {
  const line = state.cart.find((l) => l.id === id && l.size === size);
  if (!line) return;
  if (qty < 1) return removeFromCart(id, size);
  line.qty = Math.min(10, qty); saveCart();
}
export function removeFromCart(id, size) { state.cart = state.cart.filter((l) => !(l.id === id && l.size === size)); saveCart(); }
export function clearCart() { state.cart = []; state.coupon = ''; LS.set('nv_coupon', ''); saveCart(); }
export function setCoupon(code) { state.coupon = (code || '').toUpperCase(); LS.set('nv_coupon', state.coupon); emit('cart'); }
export function setPin(pin) { state.pin = pin; LS.set('nv_pin', pin); }

/** Prices the bag on the server (forgiving: reports issues instead of failing). Also tidies the local bag. */
export async function priceBag(extra = {}) {
  if (!state.cart.length) return { lines: [], subtotal: 0, discount: 0, shipping: 0, total: 0, count: 0, issues: [], free_ship_remaining: state.config?.freeShippingMin || 0 };
  const res = await api.post('/api/cart/price', { items: state.cart, coupon: state.coupon, pincode: state.pin, ...extra });
  let changed = false;
  for (const iss of res.issues || []) {
    const line = state.cart.find((l) => l.id === iss.id && l.size === iss.size);
    if (!line) continue;
    if (iss.remove) state.cart = state.cart.filter((l) => l !== line); else if (iss.max != null) line.qty = iss.max;
    toast(iss.message, 'info', 4500); changed = true;
  }
  if (res.coupon_error && state.coupon) { toast(res.coupon_error, 'info', 4500); state.coupon = ''; LS.set('nv_coupon', ''); changed = true; }
  if (changed) { LS.set('nv_cart', state.cart); emit('cart', { silent: true }); }
  return res;
}

// ---- wishlist ----------------------------------------------------------------------------
const saveWish = () => { LS.set('nv_wish', [...state.wish]); emit('wish'); };
async function loadWishlist() {
  // merge anything saved as a guest into the account, then trust the server
  try {
    for (const id of state.wish) await api.post('/api/wishlist', { product_id: id }).catch(() => {});
    state.wish = new Set((await api.get('/api/wishlist')).ids);
    LS.set('nv_wish', [...state.wish]);
  } catch { /* keep local list */ }
}
export async function toggleWish(id) {
  const on_ = !state.wish.has(id);
  on_ ? state.wish.add(id) : state.wish.delete(id);
  saveWish();
  if (state.user) { try { on_ ? await api.post('/api/wishlist', { product_id: id }) : await api.del(`/api/wishlist/${id}`); } catch { /* local copy stays */ } }
  return on_;
}

// ---- auth ----------------------------------------------------------------------------------
export async function setUser(user) { state.user = user; await loadWishlist(); emit('auth'); emit('wish'); }
export async function logout() {
  await api.post('/api/auth/logout').catch(() => {});
  state.user = null; state.wish = new Set(); LS.set('nv_wish', []);
  emit('auth'); emit('wish');
}

// ---- recently viewed -------------------------------------------------------------------------
export function pushRecent(id) {
  state.recent = [id, ...state.recent.filter((x) => x !== id)].slice(0, 10);
  LS.set('nv_recent', state.recent);
}
