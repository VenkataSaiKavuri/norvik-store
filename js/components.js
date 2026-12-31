// Reusable pieces: product card, quick-add dialog, section headings, carousel controls.
import { h, raw, icon, stars, money, api, toast, openLayer, actions, productUrl, esc } from './lib.js';
import { state, toggleWish, addToCart } from './state.js';

export function productCard(p, { eager = false } = {}) {
  const wished = state.wish.has(p.id);
  const badge = p.badge ? h`<span class="badge b-${p.badge.replace(/\W+/g, '-')}">${p.badge}</span>` : '';
  return h`<article class="pcard" data-id="${p.id}">
    <a class="pc-media" href="${productUrl(p)}" aria-label="${p.name}">
      <img src="${p.images[0]}" alt="${p.name}" width="360" height="450" ${raw(eager ? '' : 'loading="lazy"')} decoding="async">
      ${p.images[1] ? h`<img class="alt" src="${p.images[1]}" alt="" width="360" height="450" loading="lazy" decoding="async">` : ''}
      <span class="pc-badges">${badge}${p.discount ? h`<span class="badge b-off">-${p.discount}%</span>` : ''}</span>
      ${p.stock <= 0 ? h`<span class="pc-sold">sold out</span>` : ''}
    </a>
    <button class="pc-wish ${wished ? 'on' : ''}" data-act="wish" data-id="${p.id}" aria-pressed="${wished}" aria-label="${wished ? 'Remove from' : 'Add to'} wishlist: ${p.name}">${icon('heart', 19)}</button>
    ${p.stock > 0 ? h`<button class="pc-add" data-act="quickadd" data-slug="${p.slug}" aria-label="Quick add ${p.name}">${icon('plus', 16)}<span>quick add</span></button>` : ''}
    <div class="pc-info">
      <div class="pc-row"><a class="pc-name" href="${productUrl(p)}">${p.name}</a>${p.rating_count ? h`<span class="pc-rate">${raw('★')} ${p.rating.toFixed(1)}</span>` : ''}</div>
      <div class="pc-sub">${p.color}</div>
      <div class="pc-price"><b>${money(p.price)}</b>${p.mrp > p.price ? h`<s>${money(p.mrp)}</s>` : ''}</div>
    </div>
  </article>`;
}

export const productGrid = (items, cls = '') => h`<div class="pgrid ${cls}">${items.map((p, i) => productCard(p, { eager: i < 4 }))}</div>`;

export const sectionHead = (title, { sub = '', link = '', linkText = 'view all' } = {}) => h`<div class="sec-head"><div><h2>${raw(title)}</h2>${sub ? h`<p>${sub}</p>` : ''}</div>${link ? h`<a class="link-arrow" href="${link}">${linkText} ${icon('arrow', 16)}</a>` : ''}</div>`;

/** Horizontal scroller with prev/next buttons (scroll-snap). */
export function carousel(items, { cls = '' } = {}) {
  return h`<div class="carousel ${cls}"><button class="car-btn prev" data-act="car" data-dir="-1" aria-label="Previous">${icon('left', 20)}</button><div class="car-track" tabindex="0">${items}</div><button class="car-btn next" data-act="car" data-dir="1" aria-label="Next">${icon('right', 20)}</button></div>`;
}

// ---- actions shared by every page ------------------------------------------------------------
actions.car = (el) => {
  const track = el.parentElement.querySelector('.car-track');
  track.scrollBy({ left: Number(el.dataset.dir) * track.clientWidth * 0.85, behavior: 'smooth' });
};

actions.wish = async (el) => {
  const id = Number(el.dataset.id);
  const now = await toggleWish(id);
  document.querySelectorAll(`[data-act="wish"][data-id="${id}"]`).forEach((b) => { b.classList.toggle('on', now); b.setAttribute('aria-pressed', now); });
  toast(now ? 'Saved to your wishlist' : 'Removed from wishlist', 'ok', 1800);
  if (location.hash.startsWith('#/wishlist') && !now) el.closest('.pcard')?.remove();
};

actions.quickadd = async (el) => {
  const m = openLayer(h`<div class="dlg"><div class="spinner-wrap"><span class="spinner"></span></div></div>`, { cls: 'layer-sm', label: 'Quick add' });
  try {
    const { product: p } = await api.get(`/api/products/${el.dataset.slug}`);
    let size = '';
    const render = () => {
      m.el.innerHTML = String(h`<button class="layer-x" data-close aria-label="Close">${icon('x', 20)}</button>
        <div class="qa"><img src="${p.images[0]}" alt="${p.name}" width="120" height="150"><div><h3>${p.name}</h3><div class="pc-price"><b>${money(p.price)}</b>${p.mrp > p.price ? h`<s>${money(p.mrp)}</s>` : ''}</div><p class="muted">${p.color} · ${p.fit}</p></div></div>
        <div class="qa-label">Select size</div>
        <div class="chips" role="radiogroup">${p.sizes.map((s) => h`<button type="button" class="chip ${s === size ? 'on' : ''}" role="radio" aria-checked="${s === size}" data-s="${s}">${s}</button>`)}</div>
        <button class="btn btn-primary btn-block" data-go>${icon('bag', 18)} add to bag</button>
        <a class="link-arrow center" href="${productUrl(p)}" data-close>view full details ${icon('arrow', 16)}</a>`);
    };
    render();
    m.el.addEventListener('click', (e) => {
      const c = e.target.closest('[data-s]');
      if (c) { size = c.dataset.s; render(); return; }
      if (e.target.closest('[data-go]')) {
        if (!size) { toast('Please choose a size', 'err'); return; }
        addToCart(p.id, size, 1); m.close(); toast(`${p.name} added to your bag`);
        import('./bag.js').then((b) => b.openBag());
      }
    });
  } catch (e) { m.close(); toast(e.message, 'err'); }
};
