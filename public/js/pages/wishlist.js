import { h, icon, api, qstr, setTitle } from '../lib.js';
import { productGrid } from '../components.js';
import { state, on } from '../state.js';

export default async function wishlist({ root }) {
  setTitle('Wishlist');
  const ids = [...state.wish];
  let items = [];
  if (ids.length) items = (await api.get('/api/products' + qstr({ ids: ids.join(','), limit: 60 }))).items;
  root.innerHTML = String(h`<section class="wrap sec tight" style="padding-top:clamp(24px,4vw,56px)">
    <div class="sec-head"><div><h1 style="font-size:clamp(2.4rem,5vw,4rem)">your <em>wishlist</em></h1><p>${items.length ? `${items.length} saved piece${items.length > 1 ? 's' : ''}. Tap the heart again to remove one.` : 'Save the pieces you love and find them here later.'}</p></div></div>
    ${!state.user ? h`<p class="notice">${icon('info', 18)} <span>Your wishlist is saved on this device. <a class="link" href="#/login?next=${encodeURIComponent('/wishlist')}">Sign in</a> to keep it across devices.</span></p>` : ''}
    ${items.length ? productGrid(items) : h`<div class="state-card"><div class="empty-ic">${icon('heart', 34)}</div><h3>nothing saved yet</h3><p>Browse the shop and tap the heart on anything you like.</p><a class="btn btn-primary" href="#/shop">discover the collection</a></div>`}
  </section>`);
}
