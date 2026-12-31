import { h, raw, icon, money, api, setTitle, qstr, stars } from '../lib.js';
import { productCard, productGrid, sectionHead, carousel } from '../components.js';
import { state } from '../state.js';

const TILE_IMG = {
  shirts: 'oxford-button-down-shirt', 'tees-polos': 'heavyweight-crew-tee', knitwear: 'cable-knit-sweater', outerwear: 'unstructured-wool-blazer',
  trousers: 'stretch-chinos', footwear: 'suede-penny-loafers', accessories: 'field-watch-40-mm',
};
const INSTA = [['oxford-button-down-shirt', 3], ['unstructured-wool-blazer', 3], ['straight-fit-denim', 3], ['leather-bifold-wallet', 4], ['field-watch-40-mm', 3], ['cable-knit-sweater', 3]];

export default async function home({ root }) {
  setTitle('');
  const [best, fresh] = await Promise.all([
    api.get('/api/products' + qstr({ badge: 'best seller', limit: 8, sort: 'popular' })),
    api.get('/api/products' + qstr({ sort: 'new', limit: 4, badge: 'new' })),
  ]);
  const c = state.config;
  const hero = best.items[0];
  const total = c.categories.reduce((s, k) => s + k.count, 0);

  root.innerHTML = String(h`
  <section class="wrap hero-wrap">
    <div class="hero">
      <img class="hero-img" src="/img/site/hero.jpg" alt="Menswear hanging on a rail: shirt, blazer, knitwear and coat" width="1600" height="900" fetchpriority="high">
      <div class="hero-copy">
        <span class="pill"><i></i>winter edit · 2026</span>
        <h1>dress sharp,<br><em>move easy.</em></h1>
        <p>Shirts, tailoring, denim and footwear cut from honest fabrics. Pay with UPI or cash on delivery — free shipping over ${money(c.freeShippingMin)}.</p>
        <div class="hero-cta"><a class="btn btn-primary btn-lg" href="#/shop">shop the edit</a><a class="btn btn-ghost btn-lg" href="#/lookbook">view lookbook</a></div>
      </div>
      ${hero ? h`<a class="hero-chip" href="#/product/${hero.slug}"><img src="${hero.images[0]}" alt="" width="64" height="80"><div><small>${hero.badge || 'featured'}</small><b>${hero.name}</b><span>${money(hero.price)}${hero.mrp > hero.price ? h` <s>${money(hero.mrp)}</s>` : ''}</span></div>${icon('arrow', 18)}</a>` : ''}
    </div>
  </section>

  <section class="wrap usp"><ul>
    <li>${icon('truck', 26)}<div><b>free shipping</b><span>on orders over ${money(c.freeShippingMin)}</span></div></li>
    <li>${icon('upi', 26)}<div><b>upi &amp; cash on delivery</b><span>pay online or at your door</span></div></li>
    <li>${icon('return', 26)}<div><b>${c.returnDays}-day returns</b><span>easy exchanges on every order</span></div></li>
    <li>${icon('shield', 26)}<div><b>quality promise</b><span>honest fabrics, checked twice</span></div></li>
  </ul></section>

  <section class="sec wrap">
    ${sectionHead('shop by <em>category</em>', { sub: 'Seven edits, one wardrobe. Start with the pieces you will wear the most.' })}
    <div class="tiles">${c.categories.map((k) => h`<a class="tile" href="#/shop?cat=${k.id}"><img src="/img/p/${TILE_IMG[k.id]}/5.jpg" alt="" width="420" height="525" loading="lazy"><span class="tile-label"><b>${k.name}</b><small>${k.count} pieces</small></span><span class="tile-go">${icon('arrow', 18)}</span></a>`)}
      <a class="tile tile-all" href="#/shop"><div><em>everything</em><b>${total} pieces</b><span class="btn btn-light btn-sm">shop all ${icon('arrow', 15)}</span></div></a></div>
  </section>

  <section class="sec wrap tight">
    ${sectionHead('our <em>best sellers</em>', { sub: 'The pieces our customers keep coming back for.', link: '#/shop?badge=best+seller', linkText: 'shop best sellers' })}
    ${carousel(best.items.map((p) => productCard(p)))}
  </section>

  <section class="wrap split">
    <a class="split-card" href="#/shop?badge=new"><img src="/img/site/banner-new.jpg" alt="" width="900" height="1000" loading="lazy"><div class="split-copy"><span class="pill light">new in</span><h3>linen, light &amp; <em>made for warm days</em></h3><span class="btn btn-light">shop new arrivals ${icon('arrow', 16)}</span></div></a>
    <a class="split-card" href="#/lookbook"><img src="/img/site/banner-kit.jpg" alt="" width="900" height="1000" loading="lazy"><div class="split-copy"><span class="pill light">lookbook</span><h3>the finishing <em>touches</em></h3><span class="btn btn-light">see the looks ${icon('arrow', 16)}</span></div></a>
  </section>

  <section class="sec wrap">
    ${sectionHead('fresh <em>arrivals</em>', { sub: 'Just landed — small batches, so grab your size.', link: '#/shop?sort=new', linkText: 'see what is new' })}
    ${productGrid(fresh.items)}
  </section>

  <section class="wrap story">
    <div class="story-img"><img src="/img/site/story.jpg" alt="A rail of folded and hanging menswear" width="900" height="1100" loading="lazy"></div>
    <div class="story-copy">
      <span class="pill"><i></i>our story</span>
      <h2>clothes that are <em>built to be worn</em>, not just photographed</h2>
      <p>norvik started with a simple frustration: good shirts shouldn't cost a fortune, and cheap ones shouldn't fall apart in three washes. So we pick better fabrics, cut them with room to move, and sell them at honest prices.</p>
      <ul class="stats"><li><b>${total}</b><span>pieces in the line</span></li><li><b>${c.returnDays}</b><span>day easy returns</span></li><li><b>${money(c.codFee)}</b><span>flat COD fee</span></li></ul>
      <a class="btn btn-primary" href="#/about">read our story ${icon('arrow', 16)}</a>
    </div>
  </section>

  <section class="sec wrap">
    ${sectionHead('closer <em>look</em>', { sub: 'Stitching, texture and the little details we obsess over.', link: '#/lookbook', linkText: 'open the lookbook' })}
    <div class="insta">${INSTA.map(([s, n]) => h`<a href="#/product/${s}" class="insta-item"><img src="/img/p/${s}/${n}.jpg" alt="" width="300" height="300" loading="lazy"><span>${icon('eye', 22)}</span></a>`)}</div>
  </section>

  <section class="wrap">
    <div class="cta-card">
      <div><h2>join the list, <em>get 10% off</em></h2><p>New drops, restocks and the occasional sale — no spam, unsubscribe any time.</p></div>
      <form data-form="newsletter" class="cta-form"><input type="email" name="email" placeholder="your email address" aria-label="Email address" required><button class="btn btn-light btn-lg">subscribe</button></form>
    </div>
  </section>`);
}
