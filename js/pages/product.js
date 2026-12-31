import { h, raw, icon, stars, money, api, qstr, toast, setTitle, openLayer, actions, fmtDate, shortDate, esc, setBusy, productUrl } from '../lib.js';
import { productCard, productGrid, sectionHead, carousel } from '../components.js';
import { state, addToCart, pushRecent, setPin } from '../state.js';
import { openBag } from '../bag.js';

const LABELS = ['front', 'back', 'close-up', 'fabric detail', 'styled', 'size guide', 'the details', 'care & delivery'];
const ALT_LABELS = ['front', 'pair', 'close-up', 'detail', 'styled', 'size guide', 'the details', 'care & delivery'];
const GARMENT_CATS = ['shirts', 'tees-polos', 'knitwear', 'outerwear', 'trousers'];

export default async function product({ root, params }) {
  let data;
  try { data = await api.get(`/api/products/${params.slug}`); } catch (e) {
    setTitle('Product not found');
    root.innerHTML = String(h`<section class="wrap narrow state-card"><div class="big-num">404</div><h1>that piece <em>sold out of existence</em></h1><p>${e.message}</p><a class="btn btn-primary" href="#/shop">browse the shop</a></section>`);
    return;
  }
  let { product: p, reviews, summary, related } = data;
  pushRecent(p.id);
  setTitle(p.name);
  const labels = GARMENT_CATS.includes(p.category) ? LABELS : ALT_LABELS;
  const cat = state.config.categories.find((c) => c.id === p.category);
  let size = '', idx = 0;
  const chart = state.config.size_charts[p.size_type];
  const one = p.sizes.length === 1;
  if (one) size = p.sizes[0];

  const recentIds = state.recent.filter((id) => id !== p.id).slice(0, 8);
  const recent = recentIds.length ? (await api.get('/api/products' + qstr({ ids: recentIds.join(','), limit: 8 })).catch(() => ({ items: [] }))).items : [];

  const jsonLd = { '@context': 'https://schema.org', '@type': 'Product', name: p.name, image: p.images.slice(0, 5).map((i) => new URL(i, location.href).href), description: p.description, brand: 'norvik', offers: { '@type': 'Offer', priceCurrency: 'INR', price: p.price, availability: p.stock > 0 ? 'InStock' : 'OutOfStock' } };

  const gallery = () => h`<div class="gallery">
    <div class="g-thumbs" role="tablist" aria-label="Product images">${p.images.map((src, i) => h`<button class="g-thumb ${i === idx ? 'on' : ''}" role="tab" aria-selected="${i === idx}" aria-label="${labels[i]}" data-i="${i}"><img src="${src}" alt="" width="76" height="95" loading="${i < 6 ? 'eager' : 'lazy'}"></button>`)}</div>
    <div class="g-main"><div class="g-stage" id="g-stage" tabindex="0" aria-label="${p.name}, ${labels[idx]}. Use the arrow keys to change images."><img id="g-img" src="${p.images[idx]}" alt="${p.name} — ${labels[idx]}" width="900" height="1125" fetchpriority="high"><span class="g-zoomhint">${icon('expand', 16)} click to enlarge</span></div>
      <button class="g-arrow prev" data-g="-1" aria-label="Previous image">${icon('left', 22)}</button><button class="g-arrow next" data-g="1" aria-label="Next image">${icon('right', 22)}</button>
      <span class="g-count" id="g-count">${idx + 1} / ${p.images.length}</span><span class="g-label" id="g-label">${labels[idx]}</span>
      <div class="g-dots" id="g-dots">${p.images.map((_, i) => h`<i class="${i === idx ? 'on' : ''}"></i>`)}</div></div></div>`;

  const priceBlock = h`<div class="p-price"><b>${money(p.price)}</b>${p.mrp > p.price ? h`<s>${money(p.mrp)}</s><span class="off">${p.discount}% off</span>` : ''}</div><div class="muted sm">Inclusive of all taxes</div>`;

  const reviewList = () => h`${reviews.length ? reviews.map((r) => h`<article class="review"><div class="rv-top"><div class="avatar">${r.name[0]}</div><div><b>${r.name}</b>${r.verified ? h` <span class="verified">${icon('check', 13)} verified buyer</span>` : ''}<div class="rv-meta">${stars(r.rating, 14)} <span>${fmtDate(r.created_at)}</span></div></div></div>${r.title ? h`<h4>${r.title}</h4>` : ''}<p>${r.body}</p></article>`) : h`<p class="muted">No reviews yet — be the first to share how it fits.</p>`}`;

  const reviewsHtml = () => h`<section class="wrap pdp-reviews" id="reviews"><div class="rv-grid">
    <div class="rv-sum"><h2>customer <em>reviews</em></h2>
      <div class="rv-avg"><b>${summary.count ? summary.avg.toFixed(1) : '–'}</b><div>${stars(summary.avg, 20)}<span class="muted sm">${summary.count} review${summary.count === 1 ? '' : 's'}</span></div></div>
      <ul class="rv-bars">${summary.dist.map((n, i) => h`<li><span>${5 - i} ★</span><div class="bar"><i style="width:${summary.count ? Math.round((n / summary.count) * 100) : 0}%"></i></div><em>${n}</em></li>`)}</ul>
      ${state.user ? h`<button class="btn btn-ghost" data-act="write-review">${icon('edit', 17)} write a review</button>` : h`<a class="btn btn-ghost" href="#/login?next=${encodeURIComponent('/product/' + p.slug)}">sign in to write a review</a>`}</div>
    <div class="rv-list" id="rv-list">${reviewList()}</div></div></section>`;

  const accordion = (title, body, open = false) => h`<details class="acc" ${raw(open ? 'open' : '')}><summary>${title}${icon('down', 18)}</summary><div class="acc-body">${body}</div></details>`;

  root.innerHTML = String(h`
  <script type="application/ld+json">${raw(JSON.stringify(jsonLd).replace(/</g, '\\u003c'))}</script>
  <section class="wrap pdp">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="#/">home</a><span>/</span><a href="#/shop">shop</a><span>/</span><a href="#/shop?cat=${p.category}">${cat?.name}</a><span>/</span><b>${p.name}</b></nav>
    <div class="pdp-grid">
      <div id="gal">${gallery()}</div>
      <div class="pdp-info">
        <div class="p-badges">${p.badge ? h`<span class="badge b-${p.badge.replace(/\W+/g, '-')}">${p.badge}</span>` : ''}${p.stock > 0 && p.stock <= 5 ? h`<span class="badge b-off">only ${p.stock} left</span>` : ''}</div>
        <h1>${p.name}</h1>
        <a class="p-rating" href="#reviews" data-act="goto-reviews">${stars(p.rating, 17)}<span>${p.rating_count ? `${p.rating.toFixed(1)} · ${p.rating_count} review${p.rating_count === 1 ? '' : 's'}` : 'no reviews yet'}</span></a>
        ${priceBlock}
        <p class="p-desc">${p.description}</p>
        <div class="p-opt"><div class="p-opt-h"><span class="lbl">colour</span><b>${p.color}</b></div><div class="p-color"><i style="background:${p.color_hex}"></i><span>${p.color}</span><small>as shown in the photos</small></div></div>
        <div class="p-opt" id="size-box"><div class="p-opt-h"><span class="lbl">${one ? 'size' : 'select size'}</span>${chart ? h`<button class="link-btn" data-act="size-guide">${icon('ruler', 16)} size guide</button>` : h`<b>${p.sizes[0]}</b>`}</div>
          ${one ? '' : h`<div class="chips" role="radiogroup" aria-label="Size">${p.sizes.map((s) => h`<button type="button" class="chip" role="radio" aria-checked="false" data-size="${s}">${s}</button>`)}</div><div class="err" id="size-err" hidden>Please choose a size to continue</div>`}</div>
        <div class="p-cta">${p.stock > 0 ? h`<button class="btn btn-primary btn-lg" id="add-btn">${icon('bag', 19)} add to bag</button><button class="btn btn-dark btn-lg" id="buy-btn">buy now</button>` : h`<button class="btn btn-lg btn-ghost" disabled>sold out</button>`}<button class="btn-heart ${state.wish.has(p.id) ? 'on' : ''}" data-act="wish" data-id="${p.id}" aria-label="Add to wishlist" aria-pressed="${state.wish.has(p.id)}">${icon('heart', 22)}</button></div>
        <div class="p-delivery"><div class="pd-h">${icon('truck', 20)}<b>delivery &amp; cash on delivery</b></div>
          <form class="pin-form" id="pin-form"><input name="pin" inputmode="numeric" maxlength="6" placeholder="enter PIN code" value="${state.pin || ''}" aria-label="PIN code"><button class="btn btn-ghost btn-sm">check</button></form><div id="pin-out" class="pin-out" aria-live="polite"></div></div>
        <div class="p-offers"><div class="pd-h">${icon('tag', 20)}<b>offers for you</b></div>${state.config.coupons.slice(0, 3).map((c) => h`<div class="offer-row"><span><b>${c.code}</b> — ${c.label}</span><button class="link" data-act="copy" data-code="${c.code}">copy</button></div>`)}</div>
        <ul class="p-trust"><li>${icon('truck', 20)}<span>free shipping<br>over ${money(state.config.freeShippingMin)}</span></li><li>${icon('return', 20)}<span>${state.config.returnDays}-day<br>easy returns</span></li><li>${icon('upi', 20)}<span>UPI &amp;<br>cash on delivery</span></li><li>${icon('shield', 20)}<span>secure<br>checkout</span></li></ul>
        <div class="p-acc">
          ${accordion('description &amp; highlights', raw(`<p>${esc(p.description)}</p><ul class="ticks">${p.highlights.map((x) => `<li>${icon('check', 16)}<span>${esc(x)}</span></li>`).join('')}</ul>`), true)}
          ${accordion('fabric, fit &amp; care', raw(`<dl class="specs"><div><dt>fabric</dt><dd>${esc(p.fabric)}</dd></div><div><dt>fit</dt><dd>${esc(p.fit)}</dd></div><div><dt>colour</dt><dd>${esc(p.color)}</dd></div><div><dt>care</dt><dd>${esc(p.care)}</dd></div></dl>`))}
          ${accordion('shipping, returns &amp; payment', raw(`<ul class="ticks"><li>${icon('truck', 16)}<span>Free standard shipping over ${money(state.config.freeShippingMin)}; otherwise ${money(state.config.shipping.standard)}. Express delivery is ${money(state.config.shipping.express)}.</span></li><li>${icon('return', 16)}<span>${state.config.returnDays}-day returns and exchanges on unworn items with tags.</span></li><li>${icon('upi', 16)}<span>Pay with any UPI ID — the sample gateway approves the request instantly.</span></li><li>${icon('cash', 16)}<span>Cash on Delivery: ${money(state.config.codFee)} handling fee, orders up to ${money(state.config.codMax)}.</span></li></ul>`))}
        </div>
      </div></div></section>
  ${reviewsHtml()}
  <section class="sec wrap">${sectionHead('you may also <em>like</em>')}${productGrid(related)}</section>
  ${recent.length ? h`<section class="sec wrap tight">${sectionHead('recently <em>viewed</em>')}${carousel(recent.map((x) => productCard(x)))}</section>` : ''}
  ${p.stock > 0 ? h`<div class="sticky-buy" id="sticky-buy"><div><b>${money(p.price)}</b>${p.mrp > p.price ? h`<s>${money(p.mrp)}</s>` : ''}</div><button class="btn btn-primary" id="add-btn-2">${icon('bag', 18)} add to bag</button></div>` : ''}`);

  // ---------------------------------------------------------------- gallery behaviour
  const $ = (s) => root.querySelector(s);
  function setImage(i) {
    idx = (i + p.images.length) % p.images.length;
    const img = $('#g-img');
    img.style.opacity = 0.35;
    const next = new Image(); next.onload = () => { img.src = p.images[idx]; img.alt = `${p.name} — ${labels[idx]}`; img.style.opacity = 1; };
    next.src = p.images[idx];
    $('#g-count').textContent = `${idx + 1} / ${p.images.length}`; $('#g-label').textContent = labels[idx];
    root.querySelectorAll('.g-thumb').forEach((t, k) => { t.classList.toggle('on', k === idx); t.setAttribute('aria-selected', k === idx); });
    root.querySelectorAll('#g-dots i').forEach((d, k) => d.classList.toggle('on', k === idx));
    const on = $('.g-thumb.on'); on?.scrollIntoView?.({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }

  function lightbox() {
    let i = idx;
    const m = openLayer(h`<div class="lb"><button class="layer-x" data-close aria-label="Close">${icon('x', 20)}</button><div class="lb-stage"><button class="g-arrow prev" data-lb="-1" aria-label="Previous">${icon('left', 22)}</button><img id="lb-img" src="${p.images[i]}" alt="${p.name}"><button class="g-arrow next" data-lb="1" aria-label="Next">${icon('right', 22)}</button></div><div class="lb-bar"><span id="lb-cap">${labels[i]} · ${i + 1}/${p.images.length}</span><div class="lb-thumbs">${p.images.map((s, k) => h`<button data-lbi="${k}" class="${k === i ? 'on' : ''}" aria-label="${labels[k]}"><img src="${s}" alt="" width="56" height="70"></button>`)}</div></div></div>`, { cls: 'layer-lg lightbox', label: 'Image viewer' });
    const go = (n) => {
      i = (n + p.images.length) % p.images.length;
      m.el.querySelector('#lb-img').src = p.images[i]; m.el.querySelector('#lb-cap').textContent = `${labels[i]} · ${i + 1}/${p.images.length}`;
      m.el.querySelectorAll('[data-lbi]').forEach((b, k) => b.classList.toggle('on', k === i)); setImage(i);
    };
    m.el.addEventListener('click', (e) => { const a = e.target.closest('[data-lb]'), t = e.target.closest('[data-lbi]'); if (a) go(i + Number(a.dataset.lb)); if (t) go(Number(t.dataset.lbi)); });
    const key = (e) => { if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1); };
    document.addEventListener('keydown', key);
    new MutationObserver((_, o) => { if (!document.body.contains(m.el)) { document.removeEventListener('keydown', key); o.disconnect(); } }).observe(document.getElementById('overlays'), { childList: true });
  }

  // ---------------------------------------------------------------- events
  const onClick = (e) => {
    const t = e.target;
    const th = t.closest('.g-thumb'); if (th) return setImage(Number(th.dataset.i));
    const ar = t.closest('[data-g]'); if (ar) return setImage(idx + Number(ar.dataset.g));
    if (t.closest('#g-stage')) return lightbox();
    const sz = t.closest('[data-size]');
    if (sz) { size = sz.dataset.size; root.querySelectorAll('[data-size]').forEach((c) => { const on = c === sz; c.classList.toggle('on', on); c.setAttribute('aria-checked', on); }); $('#size-err').hidden = true; $('#size-box').classList.remove('shake'); return; }
  };
  const need = () => {
    if (size) return true;
    $('#size-err').hidden = false; const b = $('#size-box'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); b.scrollIntoView({ block: 'center', behavior: 'smooth' });
    toast('Please select a size first', 'err'); return false;
  };
  const add = () => { if (!need()) return false; addToCart(p.id, size, 1); return true; };
  const onAdd = () => { if (add()) { toast(`${p.name} (${size}) added to your bag`); openBag(); } };
  const onBuy = () => { if (add()) location.hash = '/checkout'; };
  root.addEventListener('click', onClick);
  $('#add-btn')?.addEventListener('click', onAdd); $('#add-btn-2')?.addEventListener('click', onAdd); $('#buy-btn')?.addEventListener('click', onBuy);

  // hover zoom (mouse only)
  const stage = $('#g-stage'), gimg = $('#g-img');
  const mm = (e) => { if (idx > 4 || e.pointerType === 'touch') return; const r = stage.getBoundingClientRect(); gimg.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`; gimg.style.transform = 'scale(1.9)'; };
  stage.addEventListener('pointermove', mm); stage.addEventListener('pointerleave', () => { gimg.style.transform = ''; });
  stage.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') setImage(idx + 1); if (e.key === 'ArrowLeft') setImage(idx - 1); if (e.key === 'Enter') lightbox(); });
  // swipe on touch
  let sx = null;
  stage.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40) { setImage(idx + (dx < 0 ? 1 : -1)); e.preventDefault?.(); } sx = null; }, { passive: false });

  // delivery check
  async function checkPin(pin) {
    const out = $('#pin-out');
    if (!/^[1-8]\d{5}$/.test(pin)) { out.innerHTML = String(h`<p class="err">Enter a valid 6-digit PIN code.</p>`); return; }
    out.innerHTML = '<span class="spinner sm" style="border-top-color:var(--forest)"></span>';
    try {
      const r = await api.get(`/api/pincode/${pin}`);
      setPin(pin);
      out.innerHTML = String(h`<ul class="pin-res">
        <li class="ok">${icon('check', 17)}<span>Deliver to <b>${pin}${r.state ? `, ${r.state}` : ''}</b></span></li>
        <li>${icon('truck', 17)}<span>Standard: <b>${shortDate(r.standard_dates.from)} – ${shortDate(r.standard_dates.to)}</b></span></li>
        <li>${icon('clock', 17)}<span>${r.express ? h`Express: <b>${shortDate(r.express_dates.from)} – ${shortDate(r.express_dates.to)}</b>` : 'Express delivery is not available here'}</span></li>
        <li class="${r.cod ? 'ok' : 'no'}">${icon(r.cod ? 'cash' : 'alert', 17)}<span>${r.cod ? h`<b>Cash on Delivery available</b> (${money(r.codFee)} fee, up to ${money(r.codMax)})` : h`<b>Cash on Delivery not available</b> for this PIN — pay with UPI`}</span></li></ul>`);
    } catch (e) { out.innerHTML = String(h`<p class="err">${e.message}</p>`); }
  }
  $('#pin-form').addEventListener('submit', (e) => { e.preventDefault(); checkPin(new FormData(e.target).get('pin').trim()); });
  if (state.pin) checkPin(state.pin);

  // reviews + guide + misc actions
  actions['goto-reviews'] = () => document.getElementById('reviews').scrollIntoView({ behavior: 'smooth' });
  actions.copy = async (el) => { try { await navigator.clipboard.writeText(el.dataset.code); } catch { /* clipboard blocked */ } toast(`${el.dataset.code} copied — apply it in your bag`, 'ok', 2200); };
  actions['size-guide'] = () => {
    const rows = Object.entries(chart.rows);
    openLayer(h`<button class="layer-x" data-close aria-label="Close">${icon('x', 20)}</button><h3>size guide</h3><p class="muted">${p.name} · ${p.fit}. ${chart.unit === 'in' ? 'Measurements are in inches.' : ''}</p>
      <div class="table-wrap"><table class="tbl"><thead><tr><th>size</th>${chart.cols.map((c) => h`<th>${c}</th>`)}</tr></thead><tbody>${rows.map(([s, v]) => h`<tr class="${s === size ? 'hi' : ''}"><td><b>${s}</b></td>${v.map((x) => h`<td>${x}</td>`)}</tr>`)}</tbody></table></div>
      <p class="muted sm" style="margin-top:14px">Between sizes? ${p.size_type === 'shoes' ? 'Go up one size for a roomier fit.' : 'Size up for a relaxed fit, or stay true to size for a sharper one.'} Not sure? Our ${state.config.returnDays}-day exchange policy has you covered.</p>
      <button class="btn btn-ghost btn-block" data-close data-g-guide>see the full size-guide image</button>`, { cls: 'layer-md', label: 'Size guide' }).el.querySelector('[data-g-guide]').addEventListener('click', () => setImage(5));
  };
  actions['write-review'] = () => {
    let rating = 0;
    const m = openLayer(h`<button class="layer-x" data-close aria-label="Close">${icon('x', 20)}</button><h3>review ${p.name}</h3>
      <form id="rv-form" novalidate><div class="field"><span class="lbl">your rating</span><div class="rate-in" role="radiogroup" aria-label="Rating">${[1, 2, 3, 4, 5].map((n) => h`<button type="button" data-r="${n}" role="radio" aria-checked="false" aria-label="${n} stars">${raw('★')}</button>`)}</div></div>
      <div class="field"><label for="rv-t">title</label><input id="rv-t" name="title" maxlength="80" placeholder="Sum it up in a few words"></div>
      <div class="field"><label for="rv-b">your review</label><textarea id="rv-b" name="body" maxlength="1000" placeholder="How does it fit? What do you think of the fabric?"></textarea></div>
      <button class="btn btn-primary btn-block">submit review</button></form>`, { cls: 'layer-sm', label: 'Write a review' });
    m.el.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (!b) return; rating = Number(b.dataset.r); m.el.querySelectorAll('[data-r]').forEach((x) => { const on = Number(x.dataset.r) <= rating; x.classList.toggle('on', on); x.setAttribute('aria-checked', Number(x.dataset.r) === rating); }); });
    m.el.querySelector('#rv-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!rating) return toast('Please choose a star rating', 'err');
      const f = new FormData(e.target), btn = e.target.querySelector('.btn');
      setBusy(btn, true, 'submitting');
      try {
        await api.post(`/api/products/${p.slug}/reviews`, { rating, title: f.get('title'), body: f.get('body') });
        const fresh = await api.get(`/api/products/${p.slug}`); reviews = fresh.reviews; summary = fresh.summary; p = fresh.product;
        $('#reviews').outerHTML = String(reviewsHtml()); m.close(); toast('Thank you — your review is live!');
      } catch (err) { setBusy(btn, false); toast(err.message, 'err'); }
    });
  };

  const sticky = $('#sticky-buy'); let io;
  if (sticky && 'IntersectionObserver' in window) { io = new IntersectionObserver(([en]) => sticky.classList.toggle('show', !en.isIntersecting && en.boundingClientRect.top < 0), { threshold: 0 }); io.observe($('.p-cta')); }
  return () => { root.removeEventListener('click', onClick); io?.disconnect(); };
}
