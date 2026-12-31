// Layout audit at four screen widths:  node tools/qa-responsive.mjs [baseUrl] [shotDir] [--shots=home,product]
// For every page it checks for horizontal overflow / elements poking out of the viewport and (optionally) saves screenshots.
import fs from 'node:fs';
import path from 'node:path';
import { openBrowser } from './art/core.mjs';

const argv = process.argv.slice(2);
const BASE = argv.find((a) => a.startsWith('http')) || 'http://localhost:3000';
const SHOTS = argv.find((a) => !a.startsWith('http') && !a.startsWith('--')) || '';
const want = (argv.find((a) => a.startsWith('--shots=')) || '').split('=')[1]?.split(',') || [];
const ADMIN = argv.includes('--admin');
const CREDS = JSON.stringify(ADMIN ? { email: 'admin@norvik.com', password: 'admin123' } : { email: 'demo@norvik.com', password: 'demo123' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const WIDTHS = [[1440, 900, false], [1024, 768, false], [768, 1024, false], [390, 844, true]];
const ADMIN_PAGES = ['dashboard', 'orders', 'products', 'coupons', 'customers', 'inbox', 'subscribers'].map((k) => [k, '/' + k]);
const PAGES = ADMIN ? ADMIN_PAGES : [['home', '/'], ['shop', '/shop'], ['shop-shirts', '/shop?cat=shirts'], ['product', '/product/oxford-button-down-shirt'], ['product-shoes', '/product/leather-court-sneakers'], ['wishlist', '/wishlist'],
  ['checkout', '/checkout'], ['login', '/login'], ['register', '/register'], ['account', '/account/orders'], ['addresses', '/account/addresses'], ['lookbook', '/lookbook'], ['journal', '/journal'], ['article', '/journal/the-fit-guide'],
  ['about', '/about'], ['contact', '/contact'], ['track', '/track'], ['policy', '/policy/cod'], ['order', '__ORDER__']];

const AUDIT = `(() => {
  const vw = document.documentElement.clientWidth, bad = [];
  const scrolls = (el) => { for (let p = el; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if ((o === 'auto' || o === 'scroll' || o === 'hidden') && p !== document.documentElement) return true; } return false; };
  for (const e of document.querySelectorAll('body *')) {
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
    if ((r.right > vw + 1.5 || r.left < -1.5) && !scrolls(e) && getComputedStyle(e).position !== 'fixed' && !e.closest('.skip, .sr')) bad.push((e.tagName + '.' + String(e.className).split(' ')[0] + (e.id ? '#' + e.id : '')).slice(0, 50) + ' [' + Math.round(r.left) + '→' + Math.round(r.right) + ']');
  }
  const tiny = [...document.querySelectorAll('a,button')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && (r.height < 24 || r.width < 24) && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.sr, .skip, .strip') && e.offsetParent; }).length;
  return { vw, scrollW: document.documentElement.scrollWidth, overflow: document.documentElement.scrollWidth > vw + 1, bad: [...new Set(bad)].slice(0, 4), imgsBroken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0).length, tiny };
})()`;

const b = await openBrowser();
let problems = 0;
try {
  await b.goto(BASE + (ADMIN ? '/admin' : '/'), { width: 1280, height: 800 }); await sleep(1500);
  // a signed-in customer with a bag, and one of their orders for the order page
  const orderNo = await b.eval(`(async () => { await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: ${JSON.stringify(CREDS)} }); localStorage.setItem('nv_cart', JSON.stringify([{ id: 1, size: 'M', qty: 1 }, { id: 17, size: '32', qty: 1 }])); const r = await (await fetch('/api/orders')).json(); return r.items?.[0]?.order_no; })()`);
  for (const [w, h, mobile] of WIDTHS) {
    console.log(`\n=== ${w}px ===`);
    await b.goto(BASE + (ADMIN ? '/admin' : '/'), { width: w, height: h, mobile }); await sleep(1600);
    for (const [name, p] of PAGES) {
      await b.eval(`location.hash = ${JSON.stringify(p === '__ORDER__' ? `/order/${orderNo}` : p)}`);
      await sleep(1400);
      await b.eval(`(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } scrollTo(0, 0); await new Promise((r) => setTimeout(r, 300)); })()`);
      const a = await b.eval(AUDIT);
      const flag = a.overflow || a.bad.length || a.imgsBroken;
      if (flag) problems++;
      console.log(`${flag ? '✖' : '✔'} ${name.padEnd(14)} scrollW=${a.scrollW}/${a.vw}${a.bad.length ? '  out: ' + a.bad.join(' | ') : ''}${a.imgsBroken ? '  broken images: ' + a.imgsBroken : ''}${a.tiny > 3 ? '  (small tap targets: ' + a.tiny + ')' : ''}`);
      if (SHOTS && want.includes(name)) fs.writeFileSync(path.join(SHOTS, `${name}_${w}.jpg`), await b.capture({ fullPage: true, quality: 70 }));
    }
  }
} catch (e) { problems++; console.log('CRASH', e.message); } finally { await b.close(); }
console.log(`\n${problems ? problems + ' page(s) with layout problems' : 'No layout problems found at any width'}`);
process.exit(problems ? 1 : 0);
