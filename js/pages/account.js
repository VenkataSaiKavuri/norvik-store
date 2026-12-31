// My account: orders, profile, addresses, password.
import { h, raw, icon, money, api, setTitle, toast, setBusy, fieldError, clearErrors, formData, fmtDate, openLayer, confirmBox, qstr } from '../lib.js';
import { state, setUser, logout } from '../state.js';
import { buyAgain } from './order.js';

const TABS = [['orders', 'my orders', 'package'], ['profile', 'profile', 'user'], ['addresses', 'addresses', 'pin'], ['password', 'password', 'lock']];

export default async function account({ root, params, navigate }) {
  if (!state.user) { navigate('/login?next=' + encodeURIComponent('/account' + (params.tab ? '/' + params.tab : ''))); return; }
  const tab = TABS.some((t) => t[0] === params.tab) ? params.tab : 'orders';
  const u = state.user;
  setTitle('My account');
  root.innerHTML = String(h`<section class="wrap acct">
    <aside class="acct-side"><div class="acct-me"><div class="avatar lg">${u.name[0]}</div><div><b>${u.name}</b><span>${u.email}</span></div></div>
      <nav aria-label="Account">${TABS.map(([k, l, ic]) => h`<a href="#/account/${k}" class="${k === tab ? 'on' : ''}">${icon(ic, 19)} ${l}</a>`)}<a href="#/wishlist">${icon('heart', 19)} wishlist <em class="n">${state.wish.size}</em></a>${u.role === 'admin' ? h`<a href="admin.html" target="_blank" rel="noopener">${icon('grid', 19)} admin panel</a>` : ''}<button data-act="logout">${icon('logout', 19)} sign out</button></nav></aside>
    <div class="acct-main" id="acct-main"><div class="boot"><span class="spinner"></span></div></div></section>`);
  const main = root.querySelector('#acct-main');
  await ({ orders, profile, addresses, password })[tab](main);
}

// ---------------------------------------------------------------- orders
async function orders(el) {
  const { items } = await api.get('/api/orders');
  el.innerHTML = String(h`<h1>my <em>orders</em></h1>${items.length ? h`<div class="ord-list">${items.map((o) => h`<article class="ord"><header><div><b>${o.order_no}</b><span>${fmtDate(o.created_at)}</span></div><span class="status st-${o.status}">${o.status_label}</span></header>
      <div class="ord-body"><div class="ord-thumbs">${o.items.slice(0, 4).map((i) => h`<img src="${i.image}" alt="${i.name}" width="56" height="70">`)}${o.items.length > 4 ? h`<span>+${o.items.length - 4}</span>` : ''}</div>
        <div class="ord-info"><p>${o.items.map((i) => `${i.name} (${i.size}) × ${i.qty}`).join(', ')}</p><small>${o.payment_method === 'COD' ? 'Cash on delivery' : 'UPI'} · <span class="chip-pay p-${o.payment_status}">${{ PAID: 'paid', PENDING: 'pay on delivery', REFUNDED: 'refunded', VOID: 'not charged' }[o.payment_status] || o.payment_status}</span></small></div><b class="ord-total">${money(o.total)}</b></div>
      <footer><a class="btn btn-primary btn-sm" href="#/order/${o.order_no}">${o.status === 'delivered' || o.status === 'cancelled' ? 'view details' : 'track order'}</a><button class="btn btn-ghost btn-sm" data-again="${o.order_no}">buy again</button><a class="btn btn-ghost btn-sm" href="#/invoice/${o.order_no}">invoice</a></footer></article>`)}</div>`
    : h`<div class="state-card"><div class="empty-ic">${icon('package', 34)}</div><h3>no orders yet</h3><p>When you place an order it will show up here.</p><a class="btn btn-primary" href="#/shop">start shopping</a></div>`}`);
  el.querySelectorAll('[data-again]').forEach((b) => b.addEventListener('click', () => buyAgain(items.find((o) => o.order_no === b.dataset.again))));
}

// ---------------------------------------------------------------- profile
async function profile(el) {
  const u = state.user;
  el.innerHTML = String(h`<h1>my <em>profile</em></h1><form class="card-form" id="pf" novalidate>
    <div class="field"><label for="p-name">full name</label><input id="p-name" name="name" value="${u.name}" maxlength="80" autocomplete="name"></div>
    <div class="field"><label for="p-email">email</label><input id="p-email" value="${u.email}" disabled><span class="hint">Email can't be changed.</span></div>
    <div class="field"><label for="p-phone">mobile number</label><input id="p-phone" name="phone" value="${u.phone || ''}" inputmode="numeric" maxlength="10" autocomplete="tel-national"></div>
    <button class="btn btn-primary">save changes</button></form>`);
  const f = el.querySelector('#pf');
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); clearErrors(f);
    const d = formData(f), btn = f.querySelector('.btn');
    if (d.name.trim().length < 2) return fieldError(f, 'name', 'Please enter your name');
    if (d.phone && !/^[6-9]\d{9}$/.test(d.phone)) return fieldError(f, 'phone', 'Enter a valid 10-digit mobile number');
    setBusy(btn, true, 'saving');
    try { const r = await api.put('/api/auth/profile', d); await setUser(r.user); toast('Profile updated'); } catch (err) { toast(err.message, 'err'); }
    setBusy(btn, false);
  });
}

// ---------------------------------------------------------------- addresses
async function addresses(el) {
  const draw = async () => {
    const { items } = await api.get('/api/addresses');
    el.innerHTML = String(h`<div class="acct-head"><h1>my <em>addresses</em></h1><button class="btn btn-primary btn-sm" data-edit="new">${icon('plus', 16)} add address</button></div>
      ${items.length ? h`<div class="addr-grid">${items.map((a) => h`<article class="addr-tile ${a.is_default ? 'def' : ''}"><div><span class="tag">${a.label}</span>${a.is_default ? h`<span class="tag ok">default</span>` : ''}</div><b>${a.name}</b><p>${a.line1}${a.line2 ? ', ' + a.line2 : ''}<br>${a.city}, ${a.state} ${a.pincode}</p><small>${icon('phone', 14)} ${a.phone}</small><footer><button class="link" data-edit="${a.id}">edit</button><button class="link danger" data-del="${a.id}">delete</button></footer></article>`)}</div>`
      : h`<div class="state-card"><div class="empty-ic">${icon('pin', 34)}</div><h3>no saved addresses</h3><p>Add one now to speed up checkout.</p></div>`}`);
    el.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => editor(b.dataset.edit === 'new' ? null : items.find((a) => a.id === Number(b.dataset.edit)), draw)));
    el.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => { if (await confirmBox({ title: 'Delete this address?', text: 'This cannot be undone.', ok: 'Delete', danger: true })) { await api.del(`/api/addresses/${b.dataset.del}`); toast('Address deleted'); draw(); } }));
  };
  await draw();
}

function editor(a, done) {
  const cfg = state.config, v = a || { label: 'Home', name: state.user.name, phone: state.user.phone || '', line1: '', line2: '', city: '', state: '', pincode: '', is_default: false };
  const m = openLayer(h`<button class="layer-x" data-close aria-label="Close">${icon('x', 20)}</button><h3>${a ? 'edit address' : 'add address'}</h3><form id="ae" novalidate style="margin-top:18px">
    <div class="grid-2"><div class="field"><label for="ae-name">full name</label><input id="ae-name" name="name" value="${v.name}" maxlength="80"></div><div class="field"><label for="ae-phone">mobile number</label><input id="ae-phone" name="phone" value="${v.phone}" inputmode="numeric" maxlength="10"></div></div>
    <div class="field"><label for="ae-l1">house no., building, street</label><input id="ae-l1" name="line1" value="${v.line1}" maxlength="120"></div><div class="field"><label for="ae-l2">area, landmark <span class="muted">(optional)</span></label><input id="ae-l2" name="line2" value="${v.line2}" maxlength="120"></div>
    <div class="grid-3"><div class="field"><label for="ae-pin">PIN code</label><input id="ae-pin" name="pincode" value="${v.pincode}" inputmode="numeric" maxlength="6"></div><div class="field"><label for="ae-city">city</label><input id="ae-city" name="city" value="${v.city}" maxlength="60"></div><div class="field"><label for="ae-st">state</label><select id="ae-st" name="state"><option value="">select</option>${cfg.states.map((s) => h`<option ${raw(v.state === s ? 'selected' : '')}>${s}</option>`)}</select></div></div>
    <div class="grid-2"><div class="field"><label for="ae-lb">label</label><select id="ae-lb" name="label">${['Home', 'Work', 'Other'].map((l) => h`<option ${raw(v.label === l ? 'selected' : '')}>${l}</option>`)}</select></div><label class="check" style="align-self:center;margin-top:10px"><input type="checkbox" name="is_default" ${raw(v.is_default ? 'checked' : '')}> make default</label></div>
    <button class="btn btn-primary btn-block">${a ? 'save address' : 'add address'}</button></form>`, { cls: 'layer-md', label: 'Address' });
  const f = m.el.querySelector('#ae');
  f.elements.pincode.addEventListener('blur', async () => { const p = f.elements.pincode.value; if (/^[1-8]\d{5}$/.test(p) && !f.elements.state.value) { try { const r = await api.get(`/api/pincode/${p}`); if (r.state) f.elements.state.value = r.state; } catch { /* ignore */ } } });
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); clearErrors(f);
    const d = formData(f); d.is_default = f.elements.is_default.checked;
    const btn = f.querySelector('.btn'); setBusy(btn, true, 'saving');
    try { a ? await api.put(`/api/addresses/${a.id}`, d) : await api.post('/api/addresses', d); m.close(); toast('Address saved'); done(); }
    catch (err) { setBusy(btn, false); err.data?.field ? fieldError(f, err.data.field, err.message) : toast(err.message, 'err'); }
  });
}

// ---------------------------------------------------------------- password
async function password(el) {
  el.innerHTML = String(h`<h1>change <em>password</em></h1><form class="card-form" id="pw" novalidate>
    <div class="field"><label for="w-cur">current password</label><input id="w-cur" name="current" type="password" autocomplete="current-password"></div>
    <div class="field"><label for="w-new">new password</label><input id="w-new" name="next" type="password" autocomplete="new-password" placeholder="at least 6 characters"></div>
    <button class="btn btn-primary">update password</button></form>`);
  const f = el.querySelector('#pw');
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); clearErrors(f);
    const d = formData(f), btn = f.querySelector('.btn');
    if (!d.current) return fieldError(f, 'current', 'Enter your current password');
    if (d.next.length < 6) return fieldError(f, 'next', 'Use at least 6 characters');
    setBusy(btn, true, 'updating');
    try { await api.put('/api/auth/password', d); toast('Password updated'); f.reset(); } catch (err) { err.status === 400 ? fieldError(f, 'current', err.message) : toast(err.message, 'err'); }
    setBusy(btn, false);
  });
}
