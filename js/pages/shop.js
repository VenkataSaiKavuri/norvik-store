import { h, raw, icon, api, qstr, setTitle, openLayer, actions, money, debounce } from '../lib.js';
import { productGrid } from '../components.js';
import { state } from '../state.js';

const SWATCH = { black: '#1f2124', white: '#f3f1ea', grey: '#74777b', blue: '#3a4e75', green: '#2f4a3a', brown: '#8a5a34', beige: '#d3c7ad', red: '#a8512c' };
const SORTS = [['featured', 'featured'], ['new', 'newest'], ['popular', 'best selling'], ['price-asc', 'price: low to high'], ['price-desc', 'price: high to low'], ['rating', 'top rated'], ['discount', 'biggest discount']];
const RANGES = [['', '', 'any price'], ['', '1499', 'under ₹1,500'], ['1500', '2999', '₹1,500 – ₹2,999'], ['3000', '5999', '₹3,000 – ₹5,999'], ['6000', '', '₹6,000 & above']];
const SIZE_ORDER = ['S', 'M', 'L', 'XL', 'XXL', '28', '30', '32', '34', '36', '38', '40', '42', '44', 'UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11', 'One size'];
const PAGE = 12;

export default async function shop({ root, query }) {
  const f = {
    cat: query.cat || '', q: query.q || '', sort: query.sort || 'featured', min: query.min || '', max: query.max || '',
    color: query.color ? query.color.split(',') : [], size: query.size ? query.size.split(',') : [],
    sale: query.sale === '1', instock: query.instock === '1', badge: query.badge || '',
  };
  let facets = null, shown = [], total = 0, page = 1, token = 0, filterLayer = null;
  const cats = state.config.categories;

  const params = (extra = {}) => ({ cat: f.cat, q: f.q, sort: f.sort === 'featured' ? '' : f.sort, min: f.min, max: f.max, color: f.color.join(','), size: f.size.join(','), sale: f.sale ? 1 : '', instock: f.instock ? 1 : '', badge: f.badge, ...extra });
  const syncUrl = () => history.replaceState(null, '', '#/shop' + qstr(params()));

  const title = () => {
    const c = cats.find((k) => k.id === f.cat);
    if (f.q) return h`results for <em>“${f.q}”</em>`;
    if (f.sale) return raw('the <em>sale</em>');
    if (f.badge === 'new') return raw('new <em>arrivals</em>');
    if (f.badge === 'best seller') return raw('best <em>sellers</em>');
    if (c) { const [a, ...rest] = c.name.split(' '); return h`${a} <em>${rest.join(' ') || 'edit'}</em>`; }
    return raw('all <em>products</em>');
  };
  const blurb = () => (cats.find((k) => k.id === f.cat)?.blurb) || (f.q ? '' : 'Everything in the line — filter by size, colour and price.');
  const activeCount = () => (f.min || f.max ? 1 : 0) + f.color.length + f.size.length + (f.sale ? 1 : 0) + (f.instock ? 1 : 0);

  function filtersHtml() {
    const sizes = Object.keys(facets.sizes).sort((a, b) => SIZE_ORDER.indexOf(a) - SIZE_ORDER.indexOf(b));
    const rangeOn = (r) => r[0] === f.min && r[1] === f.max;
    return h`<form class="filters" data-filters onsubmit="return false">
      <fieldset><legend>price</legend>${RANGES.map((r, i) => h`<label class="check"><input type="radio" name="range" value="${i}" ${raw(rangeOn(r) ? 'checked' : '')}> ${r[2]}</label>`)}</fieldset>
      <fieldset><legend>colour</legend><div class="swatches">${Object.entries(facets.colors).sort().map(([c, n]) => h`<button type="button" class="swatch ${f.color.includes(c) ? 'on' : ''}" data-color="${c}" title="${c} (${n})" aria-pressed="${f.color.includes(c)}" aria-label="${c}"><i style="background:${SWATCH[c] || '#999'}"></i><span>${c}</span></button>`)}</div></fieldset>
      <fieldset><legend>size</legend><div class="chips sm">${sizes.map((s) => h`<button type="button" class="chip ${f.size.includes(s) ? 'on' : ''}" data-size="${s}" aria-pressed="${f.size.includes(s)}">${s}</button>`)}</div></fieldset>
      <fieldset><legend>availability</legend><label class="check"><input type="checkbox" name="sale" ${raw(f.sale ? 'checked' : '')}> on sale</label><label class="check"><input type="checkbox" name="instock" ${raw(f.instock ? 'checked' : '')}> in stock only</label></fieldset>
      ${activeCount() ? h`<button type="button" class="btn btn-ghost btn-block" data-clear>clear filters (${activeCount()})</button>` : ''}
    </form>`;
  }

  function chipsHtml() {
    const active = [];
    if (f.min || f.max) active.push(['range', RANGES.find((r) => r[0] === f.min && r[1] === f.max)?.[2] || `${f.min ? money(f.min) : ''} – ${f.max ? money(f.max) : ''}`]);
    f.color.forEach((c) => active.push(['color:' + c, c])); f.size.forEach((s) => active.push(['size:' + s, 'size ' + s]));
    if (f.sale) active.push(['sale', 'on sale']); if (f.instock) active.push(['instock', 'in stock']);
    return active.length ? h`<div class="active-f">${active.map(([k, l]) => h`<button class="chip sm on" data-rm="${k}">${l} ${icon('x', 14)}</button>`)}<button class="link" data-clear>clear all</button></div>` : '';
  }

  const shell = () => h`
    <section class="wrap shop-head"><nav class="crumbs" aria-label="Breadcrumb"><a href="#/">home</a><span>/</span><a href="#/shop">shop</a>${f.cat ? h`<span>/</span><b>${cats.find((k) => k.id === f.cat)?.name}</b>` : ''}</nav>
      <h1 id="s-title">${title()}</h1><p class="muted" id="s-blurb">${blurb()}</p></section>
    <section class="wrap shop">
      <div class="cat-row" role="tablist" aria-label="Categories"><button class="chip ${f.cat ? '' : 'on'}" data-cat="">all</button>${cats.map((k) => h`<button class="chip ${f.cat === k.id ? 'on' : ''}" data-cat="${k.id}">${k.name}</button>`)}</div>
      <div class="toolbar"><span class="muted" id="s-count" aria-live="polite">&nbsp;</span>
        <div class="tools"><button class="btn btn-ghost btn-sm filter-btn" data-open-filters>${icon('filter', 17)} filters<span id="f-badge"></span></button>
          <label class="sort"><span class="sr">sort by</span><select id="s-sort" aria-label="Sort products">${SORTS.map(([v, l]) => h`<option value="${v}" ${raw(f.sort === v ? 'selected' : '')}>${l}</option>`)}</select></label></div></div>
      <div id="s-active"></div>
      <div class="shop-layout"><aside class="filters-side" id="s-filters"></aside><div class="shop-main"><div id="s-grid" class="grid-wrap"></div><div class="more" id="s-more"></div></div></div>
    </section>`;

  root.innerHTML = String(shell());
  setTitle(f.q ? `Search: ${f.q}` : cats.find((k) => k.id === f.cat)?.name || 'Shop');
  const $ = (s) => root.querySelector(s);

  async function load(reset = true) {
    const my = ++token;
    if (reset) { page = 1; shown = []; $('#s-grid').innerHTML = String(h`<div class="pgrid">${Array.from({ length: 8 }, () => h`<div class="pcard sk"><div class="pc-media"></div><div class="sk-line"></div><div class="sk-line s"></div></div>`)}</div>`); }
    let res;
    try { res = await api.get('/api/products' + qstr({ ...params(), page, limit: PAGE })); } catch (e) { $('#s-grid').innerHTML = String(h`<div class="state-card"><p>${e.message}</p></div>`); return; }
    if (my !== token) return;
    facets = res.facets; total = res.total; shown = shown.concat(res.items);
    paint();
  }

  function paint() {
    $('#s-count').textContent = total ? `showing ${shown.length} of ${total} product${total === 1 ? '' : 's'}` : '';
    $('#s-active').innerHTML = String(chipsHtml());
    $('#s-filters').innerHTML = String(filtersHtml());
    const n = activeCount(); $('#f-badge').textContent = n ? ` · ${n}` : '';
    root.querySelectorAll('[data-cat]').forEach((b) => b.classList.toggle('on', b.dataset.cat === f.cat));
    $('#s-title').innerHTML = String(title()); $('#s-blurb').textContent = blurb();
    $('#s-grid').innerHTML = String(total ? productGrid(shown) : h`<div class="state-card"><div class="empty-ic">${icon('search', 32)}</div><h3>nothing matches those filters</h3><p>Try removing a filter or searching for something else.</p><button class="btn btn-primary" data-clear>clear all filters</button></div>`);
    $('#s-more').innerHTML = String(shown.length < total ? h`<button class="btn btn-ghost btn-lg" data-more>load more (${total - shown.length} left)</button>` : '');
    if (filterLayer) filterLayer.el.querySelector('.fl-body').innerHTML = String(filtersHtml());
  }

  const change = (fn) => { fn(); syncUrl(); load(true); };

  const onClick = (e) => {
    const t = e.target;
    const cat = t.closest('[data-cat]'); if (cat && root.contains(cat)) return change(() => { f.cat = cat.dataset.cat; });
    if (t.closest('[data-more]')) { page++; return load(false); }
    if (t.closest('[data-clear]')) return change(() => { Object.assign(f, { min: '', max: '', color: [], size: [], sale: false, instock: false, badge: '' }); });
    const rm = t.closest('[data-rm]');
    if (rm) { const [k, v] = rm.dataset.rm.split(':'); return change(() => { if (k === 'range') { f.min = ''; f.max = ''; } else if (k === 'color') f.color = f.color.filter((x) => x !== v); else if (k === 'size') f.size = f.size.filter((x) => x !== v); else f[k] = false; }); }
    const col = t.closest('[data-color]'); if (col) return change(() => { const c = col.dataset.color; f.color = f.color.includes(c) ? f.color.filter((x) => x !== c) : [...f.color, c]; });
    const sz = t.closest('[data-size]'); if (sz) return change(() => { const s = sz.dataset.size; f.size = f.size.includes(s) ? f.size.filter((x) => x !== s) : [...f.size, s]; });
    if (t.closest('[data-open-filters]')) {
      filterLayer = openLayer(h`<div class="fl"><div class="bag-head"><h2>filters</h2><button class="icon-btn" data-close aria-label="Close filters">${icon('x', 22)}</button></div><div class="fl-body">${filtersHtml()}</div><div class="fl-foot"><button class="btn btn-primary btn-block btn-lg" data-close>show ${total} result${total === 1 ? '' : 's'}</button></div></div>`, { kind: 'drawer', cls: 'filter-drawer', label: 'Filters', onClose: () => { filterLayer = null; } });
      filterLayer.el.addEventListener('click', onClick); filterLayer.el.addEventListener('change', onChange);
    }
  };
  const onChange = (e) => {
    const t = e.target;
    if (t.name === 'range') return change(() => { const r = RANGES[Number(t.value)]; f.min = r[0]; f.max = r[1]; });
    if (t.name === 'sale') return change(() => { f.sale = t.checked; });
    if (t.name === 'instock') return change(() => { f.instock = t.checked; });
    if (t.id === 's-sort') return change(() => { f.sort = t.value; });
  };
  root.addEventListener('click', onClick); root.addEventListener('change', onChange);
  await load(true);
  return () => { root.removeEventListener('click', onClick); root.removeEventListener('change', onChange); filterLayer?.close(); };
}
