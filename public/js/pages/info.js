// Lookbook, journal, about, contact, track-order and policy pages.
import { h, raw, icon, money, api, qstr, setTitle, toast, setBusy, fieldError, clearErrors, formData, openLayer, fmtDate, esc } from '../lib.js';
import { productGrid, sectionHead } from '../components.js';
import { state, addToCart } from '../state.js';
import { openBag } from '../bag.js';
import { ARTICLES, FAQ, POLICIES } from '../content.js';

export default async function info(ctx) {
  const p = ctx.path;
  if (p === '/lookbook') return lookbook(ctx);
  if (p === '/journal') return journalList(ctx);
  if (p.startsWith('/journal/')) return article(ctx);
  if (p === '/about') return about(ctx);
  if (p === '/contact') return contact(ctx);
  if (p === '/track') return track(ctx);
  if (p.startsWith('/policy/')) return policy(ctx);
}

const head = (title, sub = '') => h`<div class="page-head"><h1>${raw(title)}</h1>${sub ? h`<p>${sub}</p>` : ''}</div>`;
const faq = () => h`<div class="faq">${FAQ.map(([q, a], i) => h`<details class="acc" ${raw(i === 0 ? 'open' : '')}><summary>${q}${icon('down', 18)}</summary><div class="acc-body"><p>${a}</p></div></details>`)}</div>`;

// ---------------------------------------------------------------- lookbook
async function lookbook({ root }) {
  setTitle('Lookbook');
  const { items } = await api.get('/api/products' + qstr({ limit: 60 }));
  const by = Object.fromEntries(items.map((p) => [p.slug, p]));
  const looks = state.config.looks.map((l, i) => ({ ...l, i, products: l.slugs.map((s) => by[s]).filter(Boolean) }));
  root.innerHTML = String(h`<section class="wrap sec tight" style="padding-top:clamp(24px,4vw,56px)">
    ${head('the <em>lookbook</em>', 'Six outfits, built from pieces in the shop. Pick a look and add the whole thing to your bag in one tap.')}
    <div class="looks">${looks.map((l) => h`<article class="look"><button class="look-img" data-look="${l.i}" aria-label="Shop the look: ${l.name}"><img src="/img/site/look-${l.i + 1}.jpg" alt="${l.name}: ${l.products.map((p) => p.name).join(', ')}" width="900" height="1125" loading="lazy"><span class="look-cta">shop this look ${icon('arrow', 16)}</span></button>
      <div class="look-info"><div><h3>${l.name}</h3><p>${l.tagline}</p></div><b>${money(l.products.reduce((s, p) => s + p.price, 0))}</b></div></article>`)}</div></section>`);
  root.querySelectorAll('[data-look]').forEach((b) => b.addEventListener('click', () => openLook(looks[Number(b.dataset.look)])));
}

function openLook(l) {
  const defaultSize = (p) => (p.sizes.includes('M') ? 'M' : p.sizes.includes('32') ? '32' : p.sizes.includes('40') ? '40' : p.sizes.includes('UK 9') ? 'UK 9' : p.sizes[0]);
  const sel = Object.fromEntries(l.products.map((p) => [p.id, defaultSize(p)]));
  const m = openLayer(h`<button class="layer-x" data-close aria-label="Close">${icon('x', 20)}</button><div class="look-modal"><img src="/img/site/look-${l.i + 1}.jpg" alt="${l.name}" width="900" height="1125"><div class="lm-body"><h2>${l.name}</h2><p class="muted">${l.tagline}</p>
    <ul class="lm-items">${l.products.map((p) => h`<li><a href="#/product/${p.slug}" data-close><img src="${p.images[0]}" alt="" width="64" height="80"></a><div><a href="#/product/${p.slug}" data-close><b>${p.name}</b></a><span>${money(p.price)}</span></div>${p.stock > 0 ? h`<select data-p="${p.id}" aria-label="Size for ${p.name}">${p.sizes.map((s) => h`<option ${raw(s === sel[p.id] ? 'selected' : '')}>${s}</option>`)}</select>` : h`<em class="muted">sold out</em>`}</li>`)}</ul>
    <div class="lm-foot"><div><span class="muted">complete look</span><b>${money(l.products.filter((p) => p.stock > 0).reduce((s, p) => s + p.price, 0))}</b></div><button class="btn btn-primary btn-lg" data-add>${icon('bag', 18)} add look to bag</button></div></div></div>`, { cls: 'layer-lg', label: l.name });
  m.el.addEventListener('change', (e) => { if (e.target.dataset.p) sel[e.target.dataset.p] = e.target.value; });
  m.el.querySelector('[data-add]').addEventListener('click', () => {
    const ok = l.products.filter((p) => p.stock > 0); ok.forEach((p) => addToCart(p.id, sel[p.id], 1));
    m.close(); toast(`${ok.length} pieces from “${l.name}” added to your bag`); openBag();
  });
}

// ---------------------------------------------------------------- journal
async function journalList({ root }) {
  setTitle('Journal');
  root.innerHTML = String(h`<section class="wrap sec tight" style="padding-top:clamp(24px,4vw,56px)">${head('the <em>journal</em>', 'Style notes, fit guides and care tips from the norvik team.')}
    <div class="posts">${ARTICLES.map((a, i) => h`<a class="post ${i === 0 ? 'big' : ''}" href="#/journal/${a.slug}"><div class="post-img"><img src="${a.img}" alt="" width="1200" height="800" loading="${i ? 'lazy' : 'eager'}"></div><div class="post-t"><span class="pill">${a.tag}</span><h3>${raw(a.title)}</h3><p>${a.excerpt}</p><small>${fmtDate(a.date)} · ${a.read} min read</small></div></a>`)}</div></section>`);
}

async function article({ root, params }) {
  const a = ARTICLES.find((x) => x.slug === params.slug);
  if (!a) { root.innerHTML = String(h`<section class="wrap narrow state-card"><h1>article not found</h1><a class="btn btn-primary" href="#/journal">back to the journal</a></section>`); return; }
  setTitle(a.title.replace(/<[^>]+>/g, ''));
  const by = (await api.get('/api/products' + qstr({ limit: 60 }))).items;
  const prods = a.products.map((s) => by.find((p) => p.slug === s)).filter(Boolean);
  root.innerHTML = String(h`<article class="wrap narrow art"><nav class="crumbs"><a href="#/">home</a><span>/</span><a href="#/journal">journal</a></nav><span class="pill">${a.tag}</span><h1>${raw(a.title)}</h1><p class="muted">${fmtDate(a.date, true)} · ${a.read} min read</p>
    <img class="art-img" src="${a.img}" alt="" width="1200" height="800">
    <div class="prose">${a.body.map(([t, x]) => (t === 'h' ? h`<h3>${x}</h3>` : h`<p>${x}</p>`))}</div></article>
    <section class="sec wrap tight">${sectionHead('shop the <em>story</em>')}${productGrid(prods)}</section>`);
}

// ---------------------------------------------------------------- about
async function about({ root }) {
  setTitle('Our story');
  const c = state.config;
  root.innerHTML = String(h`<section class="wrap sec tight" style="padding-top:clamp(24px,4vw,56px)">
    <div class="about-hero"><div><span class="pill"><i></i>our story</span><h1>menswear that works <em>as hard as you do</em></h1><p>norvik is a small menswear label from Bengaluru. We make shirts, tailoring, knitwear, denim and footwear with one rule: if it won't survive a real week, it doesn't ship.</p><a class="btn btn-primary" href="#/shop">shop the collection</a></div><img src="/img/site/story.jpg" alt="" width="900" height="1100" loading="eager"></div>
    <div class="values">${[['honest fabrics', 'Organic cotton, European linen, merino and full-grain leather — no mystery blends, and every fabric is listed on the product page.', 'sparkle'], ['cut to move', 'Soft shoulders, room in the chest, trousers that sit right. We fit-test on real people before anything goes on sale.', 'ruler'], ['fair prices', 'We skip the middlemen and the markup theatre. Free shipping over ' + money(c.freeShippingMin) + ', and easy 7-day returns.', 'tag']].map(([t, x, ic]) => h`<div class="value"><div class="empty-ic" style="margin:0 0 18px">${icon(ic, 28)}</div><h3>${t}</h3><p>${x}</p></div>`)}</div>
    <div class="about-note"><h2>a note on <em>this demo</em></h2><p>This store is a working demonstration: a real Node.js and SQLite backend, accounts, orders, a sample UPI payment gateway and Cash on Delivery. Product pictures are illustrations created for the demo, and no real orders are shipped or payments taken.</p></div></section>`);
}

// ---------------------------------------------------------------- contact
async function contact({ root }) {
  setTitle('Contact');
  const c = state.config, u = state.user;
  root.innerHTML = String(h`<section class="wrap sec tight" style="padding-top:clamp(24px,4vw,56px)">${head('say <em>hello</em>', 'Questions about sizing, an order, or a bulk enquiry? We usually reply within a working day.')}
    <div class="contact-grid"><form class="co-card" id="cf" novalidate><div class="grid-2"><div class="field"><label for="c-name">your name</label><input id="c-name" name="name" value="${u?.name || ''}" maxlength="80" autocomplete="name"></div><div class="field"><label for="c-email">email</label><input id="c-email" name="email" type="email" value="${u?.email || ''}" maxlength="120" autocomplete="email"></div></div>
      <div class="field"><label for="c-sub">subject</label><input id="c-sub" name="subject" maxlength="120" placeholder="Order number, sizing, something else…"></div>
      <div class="field"><label for="c-msg">message</label><textarea id="c-msg" name="message" maxlength="2000" placeholder="How can we help?"></textarea></div><button class="btn btn-primary btn-lg">send message</button></form>
      <aside class="contact-side"><div class="co-card"><h3>reach us</h3><ul class="ticks" style="margin-top:18px"><li>${icon('mail', 18)}<span>${c.email}</span></li><li>${icon('phone', 18)}<span>${c.phone}</span></li><li>${icon('pin', 18)}<span>${c.address}</span></li><li>${icon('clock', 18)}<span>Mon–Sat, 10am – 7pm IST</span></li></ul></div>
      <div class="co-card"><h3>track an order</h3><p class="muted">Have your order number? See where it is right now.</p><a class="btn btn-ghost btn-block" href="#/track">track order</a></div></aside></div>
    <div class="faq-wrap"><h2>common <em>questions</em></h2>${faq()}</div></section>`);
  const f = root.querySelector('#cf');
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); clearErrors(f);
    const d = formData(f), btn = f.querySelector('.btn');
    if (d.name.trim().length < 2) return fieldError(f, 'name', 'Please enter your name');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) return fieldError(f, 'email', 'Enter a valid email address');
    if (d.message.trim().length < 10) return fieldError(f, 'message', 'Please write a short message (at least 10 characters)');
    setBusy(btn, true, 'sending');
    try { await api.post('/api/contact', d); f.reset(); toast('Message sent — we will get back to you soon'); } catch (err) { toast(err.message, 'err'); }
    setBusy(btn, false);
  });
}

// ---------------------------------------------------------------- track order
async function track({ root, navigate }) {
  setTitle('Track order');
  root.innerHTML = String(h`<section class="wrap narrow sec tight" style="padding-top:clamp(24px,4vw,56px)">${head('track your <em>order</em>', 'Enter your order number and the phone number or email you used at checkout.')}
    <form class="co-card" id="tf" novalidate><div class="field"><label for="t-no">order number</label><input id="t-no" name="order_no" placeholder="NV12345678" maxlength="20" autocomplete="off" style="text-transform:uppercase"></div>
      <div class="field"><label for="t-c">phone or email</label><input id="t-c" name="contact" placeholder="10-digit mobile or email" maxlength="120" autocomplete="off"></div><button class="btn btn-primary btn-lg btn-block">track order</button></form>
    ${state.user ? h`<p class="center muted" style="margin-top:20px">Signed in? See all your orders in <a class="link" href="#/account/orders">my account</a>.</p>` : ''}</section>`);
  const f = root.querySelector('#tf');
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); clearErrors(f);
    const d = formData(f), btn = f.querySelector('.btn');
    if (!d.order_no.trim()) return fieldError(f, 'order_no', 'Enter your order number');
    if (!d.contact.trim()) return fieldError(f, 'contact', 'Enter the phone number or email used at checkout');
    setBusy(btn, true, 'looking up');
    try { const r = await api.post('/api/track', d); navigate(`/order/${r.order.order_no}?t=${r.order.token}`); } catch (err) { setBusy(btn, false); fieldError(f, 'contact', err.message); }
  });
}

// ---------------------------------------------------------------- policies
async function policy({ root, params }) {
  const pol = POLICIES[params.slug];
  if (!pol) { root.innerHTML = String(h`<section class="wrap narrow state-card"><h1>page not found</h1><a class="btn btn-primary" href="#/">back home</a></section>`); return; }
  setTitle(pol.title.replace(/<[^>]+>|&amp;/g, (m) => (m === '&amp;' ? '&' : '')));
  root.innerHTML = String(h`<section class="wrap sec tight pol" style="padding-top:clamp(24px,4vw,56px)"><aside><nav aria-label="Policies">${Object.entries(POLICIES).map(([k, v]) => h`<a href="#/policy/${k}" class="${k === params.slug ? 'on' : ''}">${raw(v.title.replace(/<[^>]+>/g, ''))}</a>`)}<a href="#/contact">contact us</a></nav></aside>
    <article class="prose"><h1>${raw(pol.title)}</h1>${pol.body.map(([t, x]) => (t === 'h' ? h`<h3>${x}</h3>` : h`<p>${x}</p>`))}</article></section>`);
}
