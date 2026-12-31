// The slide-out shopping bag.
import { h, raw, icon, money, api, toast, openLayer, actions, productUrl, esc } from './lib.js';
import { state, on, priceBag, setQty, removeFromCart, setCoupon, cartCount } from './state.js';

let layer = null;

export function openBag() {
  if (layer) return;
  layer = openLayer(h`<div class="bag-wrap"><div class="spinner-wrap"><span class="spinner"></span></div></div>`, { kind: 'drawer', cls: 'bag', label: 'Shopping bag', onClose: () => { layer = null; } });
  renderBag();
}

export async function renderBag() {
  if (!layer) return;
  const box = layer.el;
  let r;
  try { r = await priceBag(); } catch (e) { box.innerHTML = String(h`<div class="empty"><p>${e.message}</p></div>`); return; }
  if (!layer) return;
  const cfg = state.config;
  const pct = Math.min(100, Math.round(((cfg.freeShippingMin - r.free_ship_remaining) / cfg.freeShippingMin) * 100));
  const head = h`<div class="bag-head"><h2>your bag <span>(${cartCount()})</span></h2><button class="icon-btn" data-close aria-label="Close bag">${icon('x', 22)}</button></div>`;
  if (!r.lines.length) {
    box.innerHTML = String(h`<div class="bag-wrap">${head}<div class="empty"><div class="empty-ic">${icon('bag', 34)}</div><h3>your bag is empty</h3><p>Looks like you haven't added anything yet.</p><a class="btn btn-primary" href="#/shop" data-close>start shopping</a></div></div>`);
    return;
  }
  const offers = cfg.coupons.filter((c) => !r.coupon || c.code !== r.coupon.code).slice(0, 3);
  box.innerHTML = String(h`<div class="bag-wrap">${head}
    <div class="bag-ship ${r.free_ship_remaining ? '' : 'ok'}">
      <p>${r.free_ship_remaining ? h`Add <b>${money(r.free_ship_remaining)}</b> more for <b>free shipping</b>` : h`${icon('check', 16)} You've unlocked <b>free shipping</b>`}</p>
      <div class="bar"><i style="width:${pct}%"></i></div>
    </div>
    <ul class="bag-lines">${r.lines.map((l) => h`<li class="bag-line">
      <a href="#/product/${l.slug}" data-close class="bl-img"><img src="${l.image}" alt="${l.name}" width="84" height="105"></a>
      <div class="bl-body">
        <div class="bl-top"><a href="#/product/${l.slug}" data-close class="bl-name">${l.name}</a><button class="icon-btn sm" data-act="bag-remove" data-id="${l.id}" data-size="${l.size}" aria-label="Remove ${l.name}">${icon('trash', 17)}</button></div>
        <div class="muted sm">Size ${l.size}</div>
        <div class="bl-bottom">
          <div class="stepper" role="group" aria-label="Quantity"><button data-act="bag-qty" data-id="${l.id}" data-size="${l.size}" data-d="-1" aria-label="Decrease">${icon('minus', 14)}</button><span>${l.qty}</span><button data-act="bag-qty" data-id="${l.id}" data-size="${l.size}" data-d="1" aria-label="Increase" ${l.qty >= Math.min(10, l.stock) ? 'disabled' : ''}>${icon('plus', 14)}</button></div>
          <div class="bl-price"><b>${money(l.line_total)}</b>${l.mrp > l.price ? h`<s>${money(l.mrp * l.qty)}</s>` : ''}</div>
        </div>
        ${l.stock <= 3 ? h`<div class="low">Only ${l.stock} left</div>` : ''}
      </div></li>`)}</ul>
    <div class="bag-foot">
      <form class="coupon" data-form="bag-coupon">
        ${r.coupon ? h`<div class="coupon-on">${icon('tag', 16)} <b>${r.coupon.code}</b> applied <button type="button" class="link" data-act="bag-coupon-remove">remove</button></div>` : h`<input name="code" placeholder="Coupon code" aria-label="Coupon code" autocomplete="off" maxlength="20"><button class="btn btn-ghost btn-sm">apply</button>`}
      </form>
      ${!r.coupon && offers.length ? h`<div class="offers">${offers.map((c) => h`<button type="button" class="offer" data-act="bag-offer" data-code="${c.code}" title="${c.label}">${c.code}</button>`)}</div>` : ''}
      <dl class="totals">
        <div><dt>Subtotal</dt><dd>${money(r.subtotal)}</dd></div>
        ${r.discount ? h`<div class="disc"><dt>Discount</dt><dd>-${money(r.discount)}</dd></div>` : ''}
        <div><dt>Shipping</dt><dd>${r.shipping ? money(r.shipping) : h`<span class="ok">Free</span>`}</dd></div>
        <div class="grand"><dt>Total</dt><dd>${money(r.total)}</dd></div>
      </dl>
      <p class="muted sm center">Inclusive of all taxes · COD and UPI available at checkout</p>
      <a class="btn btn-primary btn-block btn-lg" href="#/checkout" data-close>checkout · ${money(r.total)}</a>
    </div></div>`);
}

on('cart', (d) => { if (layer) renderBag(); });

actions.bag = () => openBag();
actions['bag-qty'] = (el) => {
  const l = state.cart.find((x) => x.id === Number(el.dataset.id) && x.size === el.dataset.size);
  if (l) setQty(l.id, l.size, l.qty + Number(el.dataset.d));
};
actions['bag-remove'] = (el) => removeFromCart(Number(el.dataset.id), el.dataset.size);
actions['bag-coupon-remove'] = () => setCoupon('');
actions['bag-offer'] = (el) => applyCoupon(el.dataset.code);

export async function applyCoupon(code) {
  code = code.trim().toUpperCase();
  if (!code) return;
  try {
    const r = await api.post('/api/cart/price', { items: state.cart, coupon: code, pincode: state.pin });
    if (r.coupon_error) return toast(r.coupon_error, 'err', 4200);
    setCoupon(code); toast(`${code} applied — you saved ${money(r.discount || 0)}`);
  } catch (e) { toast(e.message, 'err'); }
}

document.addEventListener('submit', (e) => {
  const f = e.target.closest('[data-form="bag-coupon"]');
  if (!f) return;
  e.preventDefault();
  applyCoupon(new FormData(f).get('code') || '');
});
