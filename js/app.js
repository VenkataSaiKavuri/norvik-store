// App shell: router, header, footer, search, mobile menu.
import { h, raw, icon, money, api, toast, openLayer, actions, $, $$, debounce, qstr, setTitle, esc } from './lib.js';
import { state, boot, on, cartCount, logout } from './state.js';
import './components.js';
import { openBag } from './bag.js';

// ------------------------------------------------------------------ routes
const ROUTES = [
  ['/', 'home'], ['/shop', 'shop'], ['/product/:slug', 'product'], ['/wishlist', 'wishlist'], ['/checkout', 'checkout'],
  ['/order/:no', 'order'], ['/invoice/:no', 'order'], ['/account', 'account'], ['/account/:tab', 'account'], ['/login', 'auth'], ['/register', 'auth'],
  ['/lookbook', 'info'], ['/journal', 'info'], ['/journal/:slug', 'info'], ['/about', 'info'], ['/contact', 'info'], ['/track', 'info'], ['/policy/:slug', 'info'],
].map(([pattern, mod]) => {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
  return { re, keys, mod, pattern };
});

let cleanup = null, token = 0;
const root = () => document.getElementById('main');

async function route() {
  const my = ++token;
  const raw_ = location.hash.slice(1) || '/';
  const [path, qs] = raw_.split('?');
  const query = Object.fromEntries(new URLSearchParams(qs || ''));
  let hit = null, params = {};
  for (const r of ROUTES) { const m = r.re.exec(path); if (m) { hit = r; params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])); break; } }
  try { cleanup?.(); } catch { /* page already gone */ }
  cleanup = null;
  document.querySelectorAll('#overlays .layer .layer-bg[data-close]').forEach((bg) => bg.click());   // drawers/modals don't outlive the page they were opened on
  const el = root();
  document.body.dataset.page = hit ? hit.mod : '404';
  el.classList.remove('in');
  if (!hit) { notFound(el); return; }
  try {
    const mod = await import(`./pages/${hit.mod}.js`);
    if (my !== token) return;
    el.innerHTML = '<div class="boot"><span class="spinner"></span></div>';
    cleanup = (await mod.default({ root: el, path, params, query, navigate: (u) => { location.hash = u; } })) || null;
    if (my !== token) { cleanup?.(); cleanup = null; return; }
  } catch (e) {
    console.error(e);
    el.innerHTML = String(h`<section class="wrap narrow state-card"><div class="empty-ic">${icon('alert', 34)}</div><h1>something went wrong</h1><p>${e.message || 'We could not load this page.'}</p><a class="btn btn-primary" href="#/">back to home</a></section>`);
  }
  requestAnimationFrame(() => el.classList.add('in'));
  window.scrollTo({ top: 0, behavior: 'instant' });
  updateActiveNav();
}

function notFound(el) {
  setTitle('Page not found');
  el.innerHTML = String(h`<section class="wrap narrow state-card"><div class="big-num">404</div><h1>this page <em>wandered off</em></h1><p>The page you are looking for does not exist or has moved.</p><a class="btn btn-primary" href="#/shop">continue shopping</a></section>`);
  el.classList.add('in');
}

// ------------------------------------------------------------------ strip + header + footer
function renderStrip() {
  const c = state.config;
  const msg = [`free shipping over ${money(c.freeShippingMin)}`, 'pay with UPI or cash on delivery', `${c.returnDays}-day easy returns`, 'new winter edit is here', `use WELCOME10 for 10% off your first order`];
  const row = msg.map((m) => `<span>${esc(m)}</span><i aria-hidden="true">✦</i>`).join('');
  $('#strip').innerHTML = `<div class="strip-track">${row}${row}${row}${row}</div>`;
}

function renderHeader() {
  const c = state.config;
  $('#header').innerHTML = String(h`<div class="nav" id="nav">
    <a class="brand" href="#/" aria-label="norvik home">norvik<i></i></a>
    <nav class="nav-links" aria-label="Main">
      <div class="nav-item has-menu"><a href="#/shop" data-nav="shop">shop ${icon('down', 14)}</a>
        <div class="mega"><div class="mega-grid">${c.categories.map((k) => h`<a href="#/shop?cat=${k.id}"><b>${k.name}</b><span>${k.count} items</span></a>`)}</div>
          <div class="mega-foot"><a href="#/shop">view everything ${icon('arrow', 15)}</a><a href="#/shop?sale=1">sale</a><a href="#/shop?badge=new">new in</a></div></div></div>
      <a href="#/shop?badge=new" data-nav="new">new in</a>
      <a href="#/shop?sale=1" data-nav="sale">sale</a>
      <a href="#/lookbook" data-nav="lookbook">lookbook</a>
      <a href="#/journal" data-nav="journal">journal</a>
      <a href="#/about" data-nav="about">about</a>
    </nav>
    <div class="nav-actions">
      <button class="icon-btn" data-act="search" aria-label="Search">${icon('search', 21)}</button>
      <a class="icon-btn has-badge hide-sm" href="#/wishlist" aria-label="Wishlist">${icon('heart', 21)}<span class="count" id="wish-count" hidden></span></a>
      <a class="icon-btn hide-sm" id="acct-link" href="#/login" aria-label="Account">${icon('user', 21)}</a>
      <button class="icon-btn has-badge bag-btn" data-act="bag" aria-label="Open bag">${icon('bag', 21)}<span class="count" id="bag-count" hidden></span></button>
      <button class="icon-btn menu-btn" data-act="menu" aria-label="Menu">${icon('menu', 22)}</button>
    </div></div>`);
  updateBadges();
}

function updateBadges() {
  const bc = $('#bag-count'), wc = $('#wish-count');
  if (bc) { const n = cartCount(); bc.textContent = n; bc.hidden = !n; }
  if (wc) { wc.textContent = state.wish.size; wc.hidden = !state.wish.size; }
  const a = $('#acct-link');
  if (a) { a.href = state.user ? '#/account' : '#/login'; a.setAttribute('aria-label', state.user ? 'My account' : 'Sign in'); a.classList.toggle('signed', !!state.user); }
}
function updateActiveNav() {
  const hsh = location.hash;
  $$('.nav-links [data-nav]').forEach((a) => {
    const k = a.dataset.nav;
    const on_ = (k === 'shop' && /^#\/shop(\?(?!.*(badge=new|sale=1)).*)?$/.test(hsh)) || (k === 'new' && hsh.includes('badge=new')) || (k === 'sale' && hsh.includes('sale=1')) || (k !== 'shop' && k !== 'new' && k !== 'sale' && hsh.startsWith('#/' + k));
    a.classList.toggle('active', on_);
  });
}

function renderFooter() {
  const c = state.config;
  $('#footer').innerHTML = String(h`<div class="wrap">
    <div class="foot-top">
      <div class="foot-brand"><a class="brand" href="#/">norvik<i></i></a><p>Menswear, made to move. Honest fabrics, clean cuts and prices that make sense.</p>
        <form class="news" data-form="newsletter"><input type="email" name="email" placeholder="your email" aria-label="Email for newsletter" required><button class="btn btn-light">join</button></form>
        <small>Get 10% off your first order when you join.</small></div>
      <div><h4>shop</h4>${c.categories.slice(0, 7).map((k) => h`<a href="#/shop?cat=${k.id}">${k.name}</a>`)}</div>
      <div><h4>help</h4><a href="#/track">track your order</a><a href="#/policy/shipping">shipping &amp; delivery</a><a href="#/policy/returns">returns &amp; exchanges</a><a href="#/policy/cod">cash on delivery</a><a href="#/contact">contact us</a></div>
      <div><h4>company</h4><a href="#/about">our story</a><a href="#/journal">journal</a><a href="#/lookbook">lookbook</a><a href="#/policy/privacy">privacy</a><a href="#/policy/terms">terms</a></div>
      <div class="foot-contact"><h4>say hello</h4><p>${icon('mail', 16)} ${c.email}</p><p>${icon('phone', 16)} ${c.phone}</p><p>${icon('pin', 16)} ${c.address}</p></div>
    </div>
    <div class="foot-bot"><span>© ${new Date().getFullYear()} norvik. A demo store — no real orders or payments.</span>
      <span class="pay-badges" aria-label="Payment options"><b>${icon('upi', 15)} UPI</b><b>${icon('cash', 15)} Cash on delivery</b><b>${icon('lock', 15)} Secure checkout</b></span></div></div>`);
}

document.addEventListener('submit', async (e) => {
  const f = e.target.closest('[data-form="newsletter"]');
  if (!f) return;
  e.preventDefault();
  try {
    const r = await api.post('/api/newsletter', { email: new FormData(f).get('email') });
    toast(r.already ? 'You are already on the list — thank you!' : 'Welcome aboard! Use WELCOME10 on your first order.');
    f.reset();
  } catch (err) { toast(err.message, 'err'); }
});

// ------------------------------------------------------------------ search overlay + mobile menu
actions.search = () => {
  const m = openLayer(h`<div class="search">
    <form data-search-form class="search-box">${icon('search', 22)}<input name="q" placeholder="Search shirts, denim, sneakers…" autocomplete="off" aria-label="Search products" autofocus><button type="button" class="icon-btn" data-close aria-label="Close search">${icon('x', 22)}</button></form>
    <div class="search-body"><div class="sr-popular"><span>popular</span>${['linen', 'denim', 'blazer', 'sneakers', 'watch', 'hoodie'].map((t) => h`<a class="chip" href="#/shop?q=${t}" data-close>${t}</a>`)}</div><div class="sr-results" id="sr"></div></div></div>`, { cls: 'layer-search', label: 'Search' });
  const input = m.el.querySelector('input'), out = m.el.querySelector('#sr');
  input.focus();
  const run = debounce(async () => {
    const q = input.value.trim();
    if (q.length < 2) { out.innerHTML = ''; return; }
    try {
      const r = await api.get('/api/products' + qstr({ q, limit: 6 }));
      out.innerHTML = String(r.items.length ? h`${r.items.map((p) => h`<a class="sr-item" href="#/product/${p.slug}" data-close><img src="${p.images[0]}" alt="" width="56" height="70"><div><b>${p.name}</b><span>${p.color}</span></div><em>${money(p.price)}</em></a>`)}<a class="link-arrow center" href="#/shop?q=${q}" data-close>see all ${r.total} results ${icon('arrow', 16)}</a>` : h`<p class="muted center pad">No matches for “${q}”. Try “shirt” or “linen”.</p>`);
    } catch { /* ignore */ }
  }, 220);
  input.addEventListener('input', run);
  m.el.querySelector('[data-search-form]').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (q) { location.hash = '/shop' + qstr({ q }); m.close(); }
  });
};

actions.menu = () => {
  const c = state.config;
  openLayer(h`<div class="mmenu"><div class="bag-head"><a class="brand" href="#/" data-close>norvik<i></i></a><button class="icon-btn" data-close aria-label="Close menu">${icon('x', 22)}</button></div>
    <nav><a href="#/shop" data-close>shop all</a>${c.categories.map((k) => h`<a class="sub" href="#/shop?cat=${k.id}" data-close>${k.name} <span>${k.count}</span></a>`)}
    <a href="#/shop?badge=new" data-close>new in</a><a href="#/shop?sale=1" data-close>sale</a><a href="#/lookbook" data-close>lookbook</a><a href="#/journal" data-close>journal</a><a href="#/about" data-close>about</a><a href="#/wishlist" data-close>wishlist (${state.wish.size})</a><a href="#/track" data-close>track order</a><a href="#/contact" data-close>contact</a></nav>
    <div class="mmenu-foot">${state.user ? h`<a class="btn btn-ghost btn-block" href="#/account" data-close>${icon('user', 18)} ${state.user.name}</a>` : h`<a class="btn btn-primary btn-block" href="#/login" data-close>sign in / register</a>`}</div></div>`, { kind: 'drawer', cls: 'menu left', label: 'Menu' });
};

actions.logout = async () => { await logout(); toast('You have been signed out', 'info'); location.hash = '/'; };

// clear a field's error message as soon as the customer edits it
document.addEventListener('input', (e) => { const f = e.target.closest?.('.field.has-error'); if (f) { f.classList.remove('has-error'); f.querySelector('.err')?.remove(); } });
document.addEventListener('change', (e) => { const f = e.target.closest?.('.field.has-error'); if (f) { f.classList.remove('has-error'); f.querySelector('.err')?.remove(); } });

// global click delegation for data-act
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = actions[el.dataset.act];
  if (fn) { if (el.tagName === 'A') e.preventDefault(); fn(el, e); }
});

on('cart', updateBadges); on('wish', updateBadges); on('auth', updateBadges);
window.addEventListener('hashchange', route);
window.addEventListener('scroll', () => $('#nav')?.classList.toggle('scrolled', window.scrollY > 24), { passive: true });

// ------------------------------------------------------------------ start
(async function start() {
  try {
    await boot();
  } catch (e) {
    $('#main').innerHTML = String(h`<section class="wrap narrow state-card"><div class="empty-ic">${icon('alert', 34)}</div><h1>store is offline</h1><p>${e.message}</p><button class="btn btn-primary" onclick="location.reload()">try again</button></section>`);
    return;
  }
  renderStrip(); renderHeader(); renderFooter();
  route();
})();

export { openBag };
