// Shared helpers: safe HTML templates, icons, API client, toasts, modals.

// ---------------------------------------------------------------- safe templates
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Safe(String(s ?? ''));
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const val = (v) => (v == null || v === false ? '' : Array.isArray(v) ? v.map(val).join('') : v instanceof Safe ? v.s : esc(v));
/** Tagged template: every interpolated value is HTML-escaped unless it came from another h`` or raw(). */
export const h = (strings, ...vals) => new Safe(strings.reduce((out, s, i) => out + s + (i < vals.length ? val(vals[i]) : ''), ''));
export const setHTML = (el, safe) => { el.innerHTML = String(safe); return el; };

// ---------------------------------------------------------------- formatting
export const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
export const fmtDate = (s, long = false) => {
  if (!s) return '';
  const d = new Date(String(s).includes('T') ? s : String(s).replace(' ', 'T') + 'Z');
  return d.toLocaleDateString('en-IN', long ? { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' });
};
export const fmtDateTime = (s) => {
  const d = new Date(String(s).includes('T') ? s : String(s).replace(' ', 'T') + 'Z');
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
};
export const shortDate = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
export const plural = (n, a, b = a + 's') => `${n} ${n === 1 ? a : b}`;
export const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
export const $ = (sel, el = document) => el.querySelector(sel);
export const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- icons (24x24 stroke icons)
const I = {
  bag: '<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  heart: '<path d="M12 20s-7-4.35-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.65-7 10-7 10z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1-4 4.5-6 8-6s7 2 8 6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>', down: '<path d="M5 9l7 7 7-7"/>', up: '<path d="M5 15l7-7 7 7"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  truck: '<path d="M3 6.5h11V16H3zM14 9.5h4l3 3V16h-7"/><circle cx="7" cy="17.5" r="2"/><circle cx="17" cy="17.5" r="2"/>',
  return: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12H9"/>',
  shield: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  phone: '<path d="M6 3h3l2 5-2.5 1.5a11 11 0 0 0 5 5L15 12l5 2v3a2 2 0 0 1-2 2A15 15 0 0 1 4 5a2 2 0 0 1 2-2z"/>',
  pin: '<path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
  package: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.5"/>',
  alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/>',
  cash: '<rect x="3" y="7" width="18" height="10" rx="2"/><circle cx="12" cy="12" r="2.4"/><path d="M6.5 12h.5M17 12h.5"/>',
  upi: '<path d="M8 4l-4 16"/><path d="M13 4l-4 16" opacity=".5"/><path d="M12 7l8 5-8 5"/>',
  edit: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>',
  logout: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  instagram: '<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.6"/><circle cx="17" cy="7" r=".6"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  ruler: '<path d="M3 16l13-13 5 5L8 21z"/><path d="M7 12l2 2M10 9l2 2M13 6l2 2"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  gift: '<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M3 9h18v-3H3zM12 6v14"/><path d="M12 6c-1-3-5-3-5-1s3 1 5 1zM12 6c1-3 5-3 5-1s-3 1-5 1z"/>',
};
export const icon = (name, size = 20, cls = '') => raw(`<svg class="i ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[name] || ''}</svg>`);
export const star = (fill = 1, size = 16) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="sg${Math.round(fill * 100)}"><stop offset="${fill * 100}%" stop-color="#d49a3a"/><stop offset="${fill * 100}%" stop-color="#d9d2c2"/></linearGradient></defs><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9 6.8 19.7l1-5.9L3.5 9.7l5.9-.8z" fill="url(#sg${Math.round(fill * 100)})"/></svg>`;
export const stars = (rating, size = 16) => raw(`<span class="stars" role="img" aria-label="${rating} out of 5">${[1, 2, 3, 4, 5].map((n) => star(Math.max(0, Math.min(1, rating - n + 1)), size)).join('')}</span>`);

// ---------------------------------------------------------------- API
export class ApiError extends Error { constructor(msg, status, data) { super(msg); this.status = status; this.data = data; } }
async function call(method, url, body) {
  let res;
  try {
    res = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  } catch { throw new ApiError('You appear to be offline. Please check your connection and try again.', 0); }
  let data = null;
  try { data = await res.json(); } catch { /* not json */ }
  if (!res.ok) throw new ApiError(data?.error || `Something went wrong (${res.status})`, res.status, data);
  return data;
}
export const api = { get: (u) => call('GET', u), post: (u, b = {}) => call('POST', u, b), put: (u, b = {}) => call('PUT', u, b), patch: (u, b = {}) => call('PATCH', u, b), del: (u) => call('DELETE', u) };
export const qstr = (o) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(o)) if (v !== '' && v != null && v !== false) p.set(k, v); const s = p.toString(); return s ? '?' + s : ''; };

// ---------------------------------------------------------------- toast
export function toast(msg, kind = 'ok', ms = 3200) {
  const box = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = `toast toast-${kind}`;
  el.innerHTML = `${String(icon(kind === 'err' ? 'alert' : kind === 'info' ? 'info' : 'check', 18))}<span>${esc(msg)}</span>`;
  box.appendChild(el);
  requestAnimationFrame(() => el.classList.add('in'));
  setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 300); }, ms);
}

// ---------------------------------------------------------------- modal / drawer
let openCount = 0;
/** kind: 'modal' | 'drawer'. Returns { el, close }. Esc and backdrop-click close it. */
export function openLayer(content, { kind = 'modal', cls = '', label = '', onClose, dismiss = true } = {}) {
  const root = document.getElementById('overlays');
  const wrap = document.createElement('div');
  wrap.className = `layer layer-${kind} ${cls}`;
  wrap.innerHTML = `<div class="layer-bg" ${dismiss ? 'data-close' : ''}></div><div class="layer-box" role="dialog" aria-modal="true" aria-label="${esc(label)}" tabindex="-1">${String(content)}</div>`;
  root.appendChild(wrap);
  openCount++; document.body.classList.add('no-scroll');
  const prev = document.activeElement;
  requestAnimationFrame(() => { wrap.classList.add('in'); wrap.querySelector('.layer-box').focus({ preventScroll: true }); });
  let closed = false;
  const close = () => {
    if (closed) return; closed = true;
    document.removeEventListener('keydown', onKey);
    wrap.classList.remove('in');
    setTimeout(() => { wrap.remove(); openCount--; if (!openCount) document.body.classList.remove('no-scroll'); }, 260);
    try { prev?.focus?.({ preventScroll: true }); } catch { /* element gone */ }
    onClose?.();
  };
  const onKey = (e) => { if (e.key === 'Escape' && dismiss && wrap === [...root.children].pop()) close(); };
  document.addEventListener('keydown', onKey);
  wrap.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });
  return { el: wrap.querySelector('.layer-box'), wrap, close };
}

export const confirmBox = ({ title, text, ok = 'Confirm', cancel = 'Cancel', danger = false }) => new Promise((resolve) => {
  const m = openLayer(h`<div class="dlg"><h3>${title}</h3><p>${text}</p><div class="dlg-actions"><button class="btn btn-ghost" data-close>${cancel}</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-ok>${ok}</button></div></div>`, { cls: 'layer-sm', label: title, onClose: () => resolve(false) });
  m.el.querySelector('[data-ok]').addEventListener('click', () => { resolve(true); m.close(); });
});

// ---------------------------------------------------------------- misc
export function formData(form) { return Object.fromEntries(new FormData(form).entries()); }
export function setBusy(btn, busy, label) {
  if (!btn) return;
  if (busy) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<span class="spinner sm"></span>${label ? `<span>${esc(label)}</span>` : ''}`; }
  else { btn.disabled = false; if (btn.dataset.label) btn.innerHTML = btn.dataset.label; }
}
export const fieldError = (form, field, msg) => {
  const el = form.elements[field];
  if (!el) return toast(msg, 'err');
  el.closest('.field')?.classList.add('has-error');
  let m = el.closest('.field')?.querySelector('.err');
  if (!m) { m = document.createElement('div'); m.className = 'err'; el.closest('.field')?.appendChild(m); }
  m.textContent = msg; el.focus();
};
export const clearErrors = (form) => { form.querySelectorAll('.has-error').forEach((f) => f.classList.remove('has-error')); form.querySelectorAll('.err').forEach((e) => e.remove()); };
export const productUrl = (p) => `#/product/${p.slug}`;
export const img = (src, alt = '', cls = '', extra = '') => h`<img src="${src}" alt="${alt}" class="${cls}" loading="lazy" decoding="async" ${raw(extra)}>`;

// Global click actions: any element with data-act="name" calls actions.name(el, event). Pages add their own.
export const actions = {};
export const setTitle = (t) => { document.title = t ? `${t} — norvik` : 'norvik — menswear, made to move'; };
