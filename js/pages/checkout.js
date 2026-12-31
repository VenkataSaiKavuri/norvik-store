import { h, raw, icon, money, api, toast, setTitle, shortDate, setBusy, fieldError, clearErrors, esc, debounce } from '../lib.js';
import { state, clearCart, priceBag, setPin } from '../state.js';
import { applyCoupon } from '../bag.js';
import { openGateway } from '../gateway.js';

const FIELDS = ['name', 'phone', 'email', 'line1', 'line2', 'pincode', 'city', 'state'];

export default async function checkout({ root, navigate }) {
  setTitle('Checkout');
  if (!state.cart.length) { empty(root); return; }
  let bag = await priceBag();
  if (!bag.lines.length) { empty(root); return; }

  const cfg = state.config, user = state.user;
  const saved = user ? (await api.get('/api/addresses').catch(() => ({ items: [] }))).items : [];
  const C = {
    addrId: saved.find((a) => a.is_default)?.id ?? saved[0]?.id ?? 'new',
    addr: { name: user?.name || '', phone: user?.phone || '', email: user?.email || '', line1: '', line2: '', city: '', state: '', pincode: state.pin || '' },
    saveAddr: !!user, delivery: 'standard', method: 'UPI', pinInfo: null, quote: null, quoteErr: '', codOk: true, codMsg: '', note: '', placing: false,
  };
  const chosen = () => (C.addrId === 'new' ? C.addr : saved.find((a) => a.id === C.addrId) || C.addr);

  function shell() {
    root.innerHTML = String(h`<section class="wrap co">
      <div class="co-head"><h1>checkout</h1><ol class="co-steps" aria-label="Progress"><li class="done"><span>1</span> bag</li><li class="on"><span>2</span> details &amp; payment</li><li><span>3</span> done</li></ol></div>
      <div class="co-grid">
        <form class="co-main" id="co-form" novalidate>
          <section class="co-card"><h2><span class="num">1</span> delivery address</h2>
            ${!user ? h`<p class="co-guest">${icon('user', 17)} Checking out as a guest. <a class="link" href="#/login?next=${encodeURIComponent('/checkout')}">Sign in</a> to use saved addresses and track orders.</p>` : ''}
            <div id="addr-box"></div></section>
          <section class="co-card"><h2><span class="num">2</span> delivery method</h2><div id="deliv-box" class="opts"></div></section>
          <section class="co-card"><h2><span class="num">3</span> payment</h2><div id="pay-box" class="opts"></div></section>
          <section class="co-card"><div class="field" style="margin:0"><label for="note">delivery instructions <span class="muted">(optional)</span></label><textarea id="note" name="note" maxlength="300" style="min-height:84px" placeholder="Gate code, landmark, preferred time…"></textarea></div></section>
          <div class="co-submit"><button class="btn btn-primary btn-lg btn-block" id="place-btn" type="submit"></button><p class="muted sm center" id="place-note"></p></div>
        </form>
        <aside class="co-side"><div class="sum" id="sum"></div></aside>
      </div></section>`);
  }

  // ---------------------------------------------------------------- address section
  function addrHtml() {
    const a = C.addr;
    const f = (name, label, attrs = '', cls = '') => h`<div class="field ${cls}"><label for="f-${name}">${label}</label><input id="f-${name}" name="${name}" value="${a[name]}" ${raw(attrs)}></div>`;
    const form = h`<div class="addr-form" ${raw(C.addrId !== 'new' ? 'hidden' : '')}>
      <div class="grid-2">${f('name', 'full name', 'autocomplete="name" maxlength="80"')}${f('phone', 'mobile number', 'autocomplete="tel-national" inputmode="numeric" maxlength="10" placeholder="10-digit number"')}</div>
      ${f('email', 'email', 'type="email" autocomplete="email" maxlength="120" placeholder="for your order updates"')}
      ${f('line1', 'house no., building, street', 'autocomplete="address-line1" maxlength="120"')}${f('line2', 'area, landmark (optional)', 'autocomplete="address-line2" maxlength="120"')}
      <div class="grid-3">${f('pincode', 'PIN code', 'autocomplete="postal-code" inputmode="numeric" maxlength="6"')}${f('city', 'city', 'autocomplete="address-level2" maxlength="60"')}
        <div class="field"><label for="f-state">state</label><select id="f-state" name="state" autocomplete="address-level1"><option value="">select</option>${cfg.states.map((s) => h`<option ${raw(a.state === s ? 'selected' : '')}>${s}</option>`)}</select></div></div>
      <div id="pin-hint" class="pin-hint" aria-live="polite"></div>
      ${user ? h`<label class="check"><input type="checkbox" name="save" ${raw(C.saveAddr ? 'checked' : '')}> save this address for next time</label>` : ''}</div>`;
    if (!saved.length) return form;
    return h`<div class="addr-list" role="radiogroup" aria-label="Saved addresses">${saved.map((s) => h`<label class="addr-card ${C.addrId === s.id ? 'on' : ''}"><input type="radio" name="addr" value="${s.id}" ${raw(C.addrId === s.id ? 'checked' : '')}><div><b>${s.name}</b> <span class="tag">${s.label}</span><p>${s.line1}${s.line2 ? ', ' + s.line2 : ''}, ${s.city}, ${s.state} ${s.pincode}</p><small>${s.phone}</small></div></label>`)}
      <label class="addr-card new ${C.addrId === 'new' ? 'on' : ''}"><input type="radio" name="addr" value="new" ${raw(C.addrId === 'new' ? 'checked' : '')}><div>${icon('plus', 18)} <b>use a different address</b></div></label></div>${form}`;
  }

  // ---------------------------------------------------------------- delivery + payment sections
  function delivHtml() {
    const pi = C.pinInfo, free = bag.free_ship_remaining <= 0 || bag.coupon?.kind === 'ship';
    const range = (r, d) => (r ? `${shortDate(r.from)} – ${shortDate(r.to)}` : d);
    const opt = (v, title, price, text, off) => h`<label class="opt ${C.delivery === v ? 'on' : ''} ${off ? 'off' : ''}"><input type="radio" name="delivery" value="${v}" ${raw(C.delivery === v ? 'checked' : '')} ${raw(off ? 'disabled' : '')}><div class="opt-ic">${icon(v === 'express' ? 'clock' : 'truck', 22)}</div><div class="opt-t"><b>${title}</b><span>${text}</span></div><div class="opt-p">${price}</div></label>`;
    return h`${opt('standard', 'standard delivery', free ? h`<span class="ok">free</span>` : money(cfg.shipping.standard), pi ? `Arrives ${range(pi.standard_dates)}` : '3–6 working days · enter your PIN for exact dates')}
      ${opt('express', 'express delivery', money(cfg.shipping.express), pi ? (pi.express ? `Arrives ${range(pi.express_dates)}` : 'Not available for this PIN code') : '1–3 working days in most cities', pi && !pi.express)}`;
  }

  function payHtml() {
    const base = C.quote ? C.quote.total - (C.quote.cod_fee || 0) : bag.total;
    return h`
      <label class="opt pay ${C.method === 'UPI' ? 'on' : ''}"><input type="radio" name="method" value="UPI" ${raw(C.method === 'UPI' ? 'checked' : '')}><div class="opt-ic upi">${icon('upi', 24)}</div>
        <div class="opt-t"><b>pay with UPI</b><span>Google Pay, PhonePe, Paytm, BHIM or any UPI ID — approve the request and your order is placed.</span>${C.method === 'UPI' ? h`<small class="opt-more">${icon('shield', 14)} Sample NorPay gateway · you'll enter your UPI ID in the next step</small>` : ''}</div><div class="opt-p">${money(base)}</div></label>
      <label class="opt pay ${C.method === 'COD' ? 'on' : ''} ${C.codOk ? '' : 'off'}"><input type="radio" name="method" value="COD" ${raw(C.method === 'COD' ? 'checked' : '')} ${raw(C.codOk ? '' : 'disabled')}><div class="opt-ic cod">${icon('cash', 24)}</div>
        <div class="opt-t"><b>cash on delivery</b><span>${C.codOk ? h`Pay in cash or UPI to the delivery partner at your doorstep. <b>${money(cfg.codFee)}</b> handling fee applies.` : C.codMsg}</span>${C.method === 'COD' && C.codOk ? h`<small class="opt-more">${icon('info', 14)} Keep exact change handy · COD is available up to ${money(cfg.codMax)}</small>` : ''}</div><div class="opt-p">${C.codOk ? money(base + cfg.codFee) : '—'}</div></label>`;
  }

  // ---------------------------------------------------------------- summary
  function sumHtml() {
    const q = C.quote || { ...bag, cod_fee: 0 };
    return h`<h2>order summary <span>(${bag.count})</span></h2>
      <ul class="sum-lines">${bag.lines.map((l) => h`<li><div class="sl-img"><img src="${l.image}" alt="" width="60" height="75"><span>${l.qty}</span></div><div class="sl-t"><b>${l.name}</b><small>Size ${l.size}</small></div><div class="sl-p">${money(l.line_total)}</div></li>`)}</ul>
      <form class="coupon sum-coupon" data-form="co-coupon">${bag.coupon ? h`<div class="coupon-on">${icon('tag', 16)} <b>${bag.coupon.code}</b> applied <button type="button" class="link" data-co="coupon-remove">remove</button></div>` : h`<input name="code" placeholder="Coupon code" aria-label="Coupon code" maxlength="20" autocomplete="off"><button class="btn btn-ghost btn-sm">apply</button>`}</form>
      <dl class="totals"><div><dt>Subtotal</dt><dd>${money(q.subtotal)}</dd></div>
        ${q.discount ? h`<div class="disc"><dt>Discount${q.coupon ? ` (${q.coupon.code})` : ''}</dt><dd>-${money(q.discount)}</dd></div>` : ''}
        <div><dt>Shipping</dt><dd>${q.shipping ? money(q.shipping) : h`<span class="ok">Free</span>`}</dd></div>
        ${q.cod_fee ? h`<div><dt>COD handling fee</dt><dd>${money(q.cod_fee)}</dd></div>` : ''}
        <div class="grand"><dt>${C.method === 'COD' ? 'Pay on delivery' : 'Total'}</dt><dd>${money(q.total)}</dd></div></dl>
      ${q.savings ? h`<p class="saved">${icon('sparkle', 16)} You're saving <b>${money(q.savings)}</b> on this order</p>` : ''}
      ${C.quoteErr ? h`<p class="err">${C.quoteErr}</p>` : ''}
      <ul class="sum-trust"><li>${icon('lock', 16)} secure checkout</li><li>${icon('return', 16)} ${cfg.returnDays}-day returns</li></ul>`;
  }

  const $ = (s) => root.querySelector(s);
  function paintAll() { $('#addr-box').innerHTML = String(addrHtml()); paintRest(); wirePinHint(); }
  function paintRest() {
    $('#deliv-box').innerHTML = String(delivHtml()); $('#pay-box').innerHTML = String(payHtml()); $('#sum').innerHTML = String(sumHtml()); paintButton();
  }
  function paintButton() {
    const b = $('#place-btn'), total = C.quote?.total ?? bag.total;
    if (C.placing) return;
    b.innerHTML = String(C.method === 'COD' ? h`${icon('package', 19)} place order · pay ${money(total)} on delivery` : h`${icon('upi', 19)} pay ${money(total)} with UPI`);
    $('#place-note').textContent = C.method === 'COD' ? 'Your order is confirmed immediately. Pay when it arrives.' : 'Your order is placed only after you approve the UPI request.';
  }

  // ---------------------------------------------------------------- pricing / eligibility
  async function requote() {
    const pin = chosen().pincode;
    const base = { items: state.cart, coupon: state.coupon, delivery: C.delivery, pincode: /^\d{6}$/.test(pin) ? pin : '' };
    C.quoteErr = '';
    try { C.quote = await api.post('/api/checkout/quote', { ...base, method: C.method }); }
    catch (e) {
      C.quote = null;
      if (C.method === 'COD') { C.method = 'UPI'; toast(e.message, 'info', 4200); return requote(); }
      C.quoteErr = e.message;
      if (e.message.includes('Express') && C.delivery === 'express') { C.delivery = 'standard'; return requote(); }
    }
    // is COD possible for this bag + address?
    try { await api.post('/api/checkout/quote', { ...base, method: 'COD' }); C.codOk = true; C.codMsg = ''; }
    catch (e) { C.codOk = false; C.codMsg = e.message; }
    paintRest();
  }

  async function lookupPin(pin) {
    const hint = $('#pin-hint');
    if (!/^[1-8]\d{5}$/.test(pin)) { C.pinInfo = null; if (hint) hint.innerHTML = ''; return requote(); }
    try {
      const r = await api.get(`/api/pincode/${pin}`); C.pinInfo = r; setPin(pin);
      // fill the state from the PIN — and keep following the PIN until the customer picks a state themselves
      if (C.addrId === 'new' && r.state && (!C.addr.state || C.stateAuto)) { C.addr.state = r.state; C.stateAuto = true; const sel = $('#f-state'); if (sel) sel.value = r.state; }
      if (hint) hint.innerHTML = String(h`${icon(r.cod ? 'check' : 'alert', 15)} <span>${r.state ? r.state + ' · ' : ''}${r.cod ? 'Cash on Delivery available' : 'Cash on Delivery not available here — UPI only'}${r.remote ? ' · extended delivery area' : ''}</span>`);
      if (hint) hint.className = `pin-hint ${r.cod ? 'ok' : 'no'}`;
    } catch (e) { C.pinInfo = null; if (hint) { hint.innerHTML = String(h`${icon('alert', 15)} <span>${e.message}</span>`); hint.className = 'pin-hint no'; } }
    requote();
  }
  const wirePinHint = () => { const p = chosen().pincode; if (p && /^\d{6}$/.test(p)) lookupPin(p); };

  // ---------------------------------------------------------------- events
  shell(); paintAll(); requote();
  const form = $('#co-form');
  const readAddr = () => { if (C.addrId === 'new') for (const n of FIELDS) { const el = form.elements[n]; if (el) C.addr[n] = el.value.trim(); } };

  const onInput = debounce((e) => { if (e.target.name === 'pincode') { C.addr.pincode = e.target.value.trim(); lookupPin(C.addr.pincode); } }, 300);
  form.addEventListener('input', (e) => { if (e.target.name && FIELDS.includes(e.target.name)) { C.addr[e.target.name] = e.target.value; } if (e.target.name === 'pincode') { e.target.value = e.target.value.replace(/\D/g, ''); onInput(e); } if (e.target.name === 'phone') e.target.value = e.target.value.replace(/\D/g, ''); });
  form.addEventListener('change', (e) => {
    const t = e.target;
    if (t.name === 'addr') { C.addrId = t.value === 'new' ? 'new' : Number(t.value); paintAll(); requote(); }
    else if (t.name === 'delivery') { C.delivery = t.value; requote(); }
    else if (t.name === 'method') { C.method = t.value; requote(); }
    else if (t.name === 'state') C.stateAuto = false;
    else if (t.name === 'save') C.saveAddr = t.checked;
    else if (t.name === 'note') C.note = t.value;
  });
  $('#note').addEventListener('input', (e) => { C.note = e.target.value; });

  const onSideClick = async (e) => {
    if (e.target.closest('[data-co="coupon-remove"]')) { const { setCoupon } = await import('../state.js'); setCoupon(''); await refreshBag(); }
  };
  async function refreshBag() { bag = await priceBag(); if (!bag.lines.length) return empty(root); await requote(); }
  root.addEventListener('click', onSideClick);
  const onSubmitCoupon = async (e) => {
    const f = e.target.closest('[data-form="co-coupon"]'); if (!f) return;
    e.preventDefault(); e.stopPropagation();
    await applyCoupon(new FormData(f).get('code') || ''); await refreshBag();
  };
  root.addEventListener('submit', onSubmitCoupon, true);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (C.placing) return;
    readAddr(); clearErrors(form);
    const a = chosen();
    if (C.addrId === 'new') {
      const bad = (f, m) => { fieldError(form, f, m); return true; };
      if (a.name.length < 2) return bad('name', 'Please enter the recipient name');
      if (!/^[6-9]\d{9}$/.test(a.phone)) return bad('phone', 'Enter a valid 10-digit mobile number');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(a.email)) return bad('email', 'Enter a valid email address');
      if (a.line1.length < 4) return bad('line1', 'Please enter your house / street address');
      if (!/^[1-8]\d{5}$/.test(a.pincode)) return bad('pincode', 'Enter a valid 6-digit PIN code');
      if (a.city.length < 2) return bad('city', 'Please enter your city');
      if (!a.state) return bad('state', 'Please select your state');
    }
    const body = { items: state.cart, coupon: state.coupon, delivery: C.delivery, method: C.method, note: C.note,
      save_address: !!user && C.addrId === 'new' && C.saveAddr, address: { name: a.name, phone: a.phone, email: a.email || user?.email, line1: a.line1, line2: a.line2 || '', city: a.city, state: a.state, pincode: a.pincode } };
    const btn = $('#place-btn');
    C.placing = true; setBusy(btn, true, C.method === 'COD' ? 'placing your order' : 'starting payment');
    try {
      const r = await api.post('/api/orders', body);
      if (C.method === 'COD') { done(r.order_no, r.token); return; }
      C.placing = false; setBusy(btn, false);
      openGateway({
        paymentId: r.payment_id, amount: r.amount,
        onSuccess: ({ order_no, token }) => done(order_no, token),
        onChooseCod: () => { if (C.codOk) { C.method = 'COD'; requote().then(() => toast('Switched to cash on delivery — review and place your order')); } else toast(C.codMsg, 'err'); },
      });
    } catch (err) {
      C.placing = false; setBusy(btn, false); paintButton();
      if (err.data?.field) fieldError(form, err.data.field, err.message); else toast(err.message, 'err', 5000);
      if (/stock|left|available/i.test(err.message)) refreshBag();
    }
  });
  function done(orderNo, token) { C.placing = true; clearCart(); navigate(`/order/${orderNo}?t=${token}&new=1`); }
  return () => { root.removeEventListener('click', onSideClick); root.removeEventListener('submit', onSubmitCoupon, true); };
}

function empty(root) {
  root.innerHTML = String(h`<section class="wrap narrow state-card"><div class="empty-ic">${icon('bag', 34)}</div><h1>your bag is <em>empty</em></h1><p>Add a few pieces and come back to check out.</p><a class="btn btn-primary" href="#/shop">start shopping</a></section>`);
}
