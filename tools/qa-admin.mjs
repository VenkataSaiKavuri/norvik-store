// Admin UI check against a running server:  node tools/qa-admin.mjs [baseUrl] [shotDir]
import fs from 'node:fs';
import path from 'node:path';
import { openBrowser } from './art/core.mjs';

const BASE = process.argv[2] || 'http://localhost:3000';
const SHOTS = process.argv[3] || '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? '  ✔' : '  ✖ FAIL'} ${name}${cond ? '' : ' ' + extra}`); };
const b = await openBrowser();
const $ = (code) => b.eval(code);
const setVal = (sel, v) => $(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.value = ${JSON.stringify(v)}; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
const click = (sel) => $(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); return true; })()`);
const go = async (hash, ms = 1300) => { await $(`location.hash = ${JSON.stringify(hash)}`); await sleep(ms); };
const shot = async (name, o = {}) => { if (SHOTS) fs.writeFileSync(path.join(SHOTS, name + '.jpg'), await b.capture(o)); };

try {
  await b.goto(BASE + '/admin', { width: 1440, height: 900 }); await sleep(1500);
  await $(`localStorage.clear(); fetch('/api/auth/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })`); await sleep(400);
  await b.goto(BASE + '/admin', { width: 1440, height: 900 }); await sleep(1500);
  await $(`window.addEventListener('unhandledrejection', (e) => (window.__errs ||= []).push(String(e.reason))); window.addEventListener('error', (e) => (window.__errs ||= []).push(e.message))`);

  console.log('— sign in');
  ok('sign-in screen is shown to visitors', await $(`!!document.querySelector('.adm-login-card')`));
  await setVal('#l-e', 'demo@norvik.com'); await setVal('#l-p', 'demo123'); await $(`document.getElementById('lf').requestSubmit()`); await sleep(1500);
  ok('a customer account is refused', (await $(`document.body.innerText`)).includes('does not have admin access'));
  await setVal('#l-e', 'admin@norvik.com'); await setVal('#l-p', 'wrong'); await $(`document.getElementById('lf').requestSubmit()`); await sleep(1200);
  ok('wrong password is refused', (await $(`document.body.innerText`)).includes('Incorrect email or password'));
  await setVal('#l-p', 'admin123'); await $(`document.getElementById('lf').requestSubmit()`); await sleep(2200);
  ok('admin signs in to the dashboard', await $(`!!document.querySelector('.adm') && !!document.querySelector('.kpis')`));

  console.log('— dashboard');
  ok('8 KPI cards', (await $(`document.querySelectorAll('.kpi').length`)) === 8);
  ok('14 bars in the revenue chart', (await $(`document.querySelectorAll('.chart .bar').length`)) === 14);
  ok('recent orders table has rows', (await $(`document.querySelectorAll('[data-order]').length`)) >= 5);
  await shot('admin_dashboard', { fullPage: true });

  console.log('— orders');
  await go('/orders', 1600);
  ok('orders list loads (15 per page)', (await $(`document.querySelectorAll('[data-order]').length`)) === 15);
  await setVal('#o-m', 'COD'); await sleep(1100);
  ok('filter: COD only', await $(`[...document.querySelectorAll('[data-order] .mtag')].every((t) => t.textContent.includes('COD'))`));
  await setVal('#o-st', 'placed'); await sleep(1100);
  const hasPlaced = (await $(`document.querySelectorAll('[data-order]').length`)) > 0;
  ok('filter: status "placed"', hasPlaced || (await $(`document.querySelector('.panel')?.textContent.includes('No orders')`)));
  await setVal('#o-st', ''); await setVal('#o-m', ''); await sleep(900);
  const codOrder = await $(`(async () => { const r = await (await fetch('/api/admin/orders?method=COD&status=shipped&limit=1')).json(); return r.items[0]?.order_no; })()`);
  await $(`document.querySelector('[data-order="${codOrder}"]')?.click()`); await sleep(500);
  if (!(await $(`!!document.querySelector('.adm-drawer')`))) { await setVal('#o-q', codOrder); await sleep(1000); await $(`document.querySelector('[data-order]')?.click()`); await sleep(900); }
  ok('order detail drawer opens', await $(`!!document.querySelector('.adm-drawer .od-wrap')`));
  await shot('admin_order');
  ok('COD order offers "mark cash collected"', await $(`!!document.querySelector('[data-pay="PAID"]')`));
  await click('[data-pay="PAID"]'); await sleep(1200);
  ok('cash collected marks the order paid', await $(`!!document.querySelector('.adm-drawer .p-PAID') && !!document.querySelector('[data-pay="PENDING"]')`));
  await setVal('.adm-drawer select[name="status"]', 'delivered'); await $(`document.getElementById('stf').requestSubmit()`); await sleep(1400);
  ok('status updated to delivered', (await $(`document.querySelector('.adm-drawer .od-chips').textContent`)).includes('Delivered'));
  ok('delivered order has no status form', !(await $(`!!document.getElementById('stf')`)));
  await click('.adm-drawer [data-close]'); await sleep(500);

  console.log('— products');
  await go('/products', 1500);
  ok('25 products listed', (await $(`document.querySelectorAll('[data-edit]').length`)) === 25);
  await setVal('#p-q', 'linen'); await sleep(500);
  ok('product search filters the list', (await $(`document.querySelectorAll('[data-edit]').length`)) >= 3 && (await $(`document.querySelectorAll('[data-edit]').length`)) < 8);
  await setVal('#p-q', ''); await sleep(300);
  await setVal('[data-stock="1"]', '33'); await sleep(1000);
  ok('inline stock edit saves', (await $(`(async () => (await (await fetch('/api/products/oxford-button-down-shirt')).json()).product.stock)()`)) === 33);
  await click('[data-edit="1"]'); await sleep(700);
  ok('product editor opens with 8 photos', (await $(`document.querySelectorAll('#img-list li:not(.img-add)').length`)) === 8);
  await shot('admin_product_edit');
  await click('.adm-modal [data-close]'); await sleep(400);
  await click('#p-new'); await sleep(600);
  await setVal('#e-name', 'QA Test Shirt'); await setVal('#e-price', '1500'); await setVal('#e-mrp', '1800'); await setVal('#e-stock', '9'); await setVal('#e-col', 'Teal'); await setVal('#e-desc', 'A test product');
  await $(`document.getElementById('pf').requestSubmit()`); await sleep(1400);
  const created = await $(`(async () => (await (await fetch('/api/products?q=QA Test Shirt')).json()).total)()`);
  ok('new product is created and visible in the store API', created === 1);
  await $(`(async () => { const l = (await (await fetch('/api/admin/products')).json()).items.find((p) => p.name === 'QA Test Shirt'); if (l) await fetch('/api/admin/products/' + l.id, { method: 'DELETE' }); })()`); await sleep(300);

  console.log('— coupons / customers / inbox / newsletter');
  await go('/coupons', 1300); ok('coupons table lists 4 codes', (await $(`document.querySelectorAll('[data-edit]').length`)) >= 4);
  await click('#c-new'); await sleep(500); ok('coupon form opens', await $(`!!document.getElementById('cf')`)); await click('.layer.in [data-close]'); await sleep(400);
  await go('/customers', 1300); ok('customers listed with spend', (await $(`document.querySelectorAll('[data-block]').length`)) >= 10);
  await go('/inbox', 1300); ok('inbox shows seeded messages', (await $(`document.querySelectorAll('.msg').length`)) >= 2);
  await go('/subscribers', 1300); ok('newsletter subscribers listed', (await $(`document.querySelectorAll('tbody tr').length`)) >= 4);
  await shot('admin_orders_page', { fullPage: false });
  const errs = await $('window.__errs || []'); ok('no uncaught script errors', errs.length === 0, JSON.stringify(errs));
} catch (e) { fail++; console.log('  ✖ CRASH', e.message); } finally { await b.close(); }
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
