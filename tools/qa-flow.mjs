// End-to-end UI check against a running server:  node tools/qa-flow.mjs [baseUrl] [shotDir]
// Drives a real (headless) browser: bag -> checkout -> COD, then bag -> checkout -> UPI gateway, sign-in and account.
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
const shot = async (name, o = {}) => { if (SHOTS) fs.writeFileSync(path.join(SHOTS, name + '.jpg'), await b.capture(o)); };
const setVal = (sel, v) => $(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.value = ${JSON.stringify(v)}; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
const click = (sel) => $(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); return true; })()`);
const go = async (hash, ms = 1300) => { await $(`location.hash = ${JSON.stringify(hash)}`); await sleep(ms); };
const errors = [];

try {
  await b.goto(BASE + '/', { width: 1280, height: 900 });
  await sleep(1500);
  await $('localStorage.clear()');
  await b.goto(BASE + '/', { width: 1280, height: 900 }); await sleep(1500);
  await $(`window.addEventListener('error', (e) => (window.__errs ||= []).push(e.message)); window.addEventListener('unhandledrejection', (e) => (window.__errs ||= []).push(String(e.reason)))`);

  console.log('— storefront');
  ok('home renders hero + 7 category tiles', await $(`!!document.querySelector('.hero') && document.querySelectorAll('.tile').length === 8`));
  await go('/shop?cat=footwear');
  ok('shop lists 3 footwear products', (await $(`document.querySelectorAll('.pcard').length`)) === 3);
  await go('/shop?q=linen');
  ok('search for "linen" finds products', (await $(`document.querySelectorAll('.pcard').length`)) >= 3);

  console.log('— product page + bag');
  await go('/product/oxford-button-down-shirt', 1800);
  ok('gallery has 8 thumbnails', (await $(`document.querySelectorAll('.g-thumb').length`)) === 8);
  await click('#add-btn'); await sleep(300);
  ok('add to bag without a size is blocked', (await $(`JSON.parse(localStorage.getItem('nv_cart') || '[]').length`)) === 0);
  await click('[data-size="M"]'); await click('.g-arrow.next'); await sleep(500);
  ok('gallery next arrow changes the image', (await $(`document.getElementById('g-count').textContent`)).startsWith('2 /'));
  await setVal('input[name="pin"]', '560001'); await $(`document.getElementById('pin-form').requestSubmit()`); await sleep(900);
  ok('delivery check shows COD available', (await $(`document.getElementById('pin-out').textContent`)).includes('Cash on Delivery available'));
  await setVal('input[name="pin"]', '744101'); await $(`document.getElementById('pin-form').requestSubmit()`); await sleep(900);
  ok('remote PIN says COD not available', (await $(`document.getElementById('pin-out').textContent`)).includes('not available'));
  await shot('product', { fullPage: false });
  await click('#add-btn'); await sleep(900);
  ok('add to bag stores the line', JSON.stringify(await $(`JSON.parse(localStorage.getItem('nv_cart'))`)) === '[{"id":1,"size":"M","qty":1}]');
  ok('bag drawer opens with the item', await $(`!!document.querySelector('.layer-drawer.in .bag-line')`));
  await shot('bag');
  await click('.layer-drawer [data-act="bag-qty"][data-d="1"]'); await sleep(900);
  ok('quantity stepper works', (await $(`document.querySelector('.layer-drawer .stepper span').textContent`)) === '2');
  await click('.layer-drawer [data-act="bag-qty"][data-d="-1"]'); await sleep(700);

  console.log('— checkout (cash on delivery)');
  await click('.layer-drawer a[href="#/checkout"]'); await sleep(1800);
  ok('checkout page loads', await $(`!!document.querySelector('.co-grid')`));
  await shot('checkout', { fullPage: true });
  await click('#place-btn'); await sleep(500);
  ok('empty form is rejected with inline error', await $(`!!document.querySelector('.field.has-error')`));
  await setVal('#f-name', 'Test Buyer'); await setVal('#f-phone', '9876501234'); await setVal('#f-email', 'qa@example.com');
  await setVal('#f-line1', '21 Park Lane, Indiranagar'); await setVal('#f-pincode', '560001'); await sleep(1200);
  ok('PIN code auto-fills the state', (await $(`document.getElementById('f-state').value`)) === 'Karnataka');
  await setVal('#f-city', 'Bengaluru');
  await click('input[name="method"][value="COD"]'); await sleep(900);
  ok('COD adds the ₹49 handling fee', (await $(`document.getElementById('sum').textContent`)).includes('COD handling fee') && (await $(`document.getElementById('place-btn').textContent`)).includes('on delivery'));
  await shot('checkout_cod', { fullPage: false });
  await click('#place-btn'); await sleep(2200);
  const codHash = await $('location.hash');
  ok('COD order is placed and confirmation opens', /^#\/order\/NV\d+\?t=/.test(codHash), codHash);
  ok('confirmation says pay on delivery', (await $(`document.body.innerText`)).toLowerCase().includes('pay on delivery'));
  ok('bag is emptied after ordering', (await $(`JSON.parse(localStorage.getItem('nv_cart') || '[]').length`)) === 0);
  await shot('order_cod', { fullPage: true });

  console.log('— checkout (UPI via the sample gateway)');
  await go('/product/stretch-chinos', 1800);
  await click('[data-size="32"]'); await click('#add-btn'); await sleep(700);
  await go('/checkout', 1800);
  await setVal('#f-name', 'Test Buyer'); await setVal('#f-phone', '9876501234'); await setVal('#f-email', 'qa@example.com');
  await setVal('#f-line1', '21 Park Lane'); await setVal('#f-pincode', '110001'); await sleep(1100); await setVal('#f-city', 'New Delhi');
  ok('UPI is the default payment', (await $(`document.querySelector('input[name="method"]:checked').value`)) === 'UPI');
  await click('#place-btn'); await sleep(1500);
  ok('gateway modal opens', await $(`!!document.querySelector('.gw-layer .gw')`));
  ok('no order exists yet (payment pending)', !(await $('location.hash')).startsWith('#/order/'));
  await setVal('#gw-upi', 'abc@nosuchbank'); await sleep(900);
  ok('unknown UPI handle is rejected', (await $(`document.getElementById('gw-msg').textContent`)).includes('could not find'));
  ok('pay button stays disabled', await $(`document.getElementById('gw-pay').disabled`));
  await setVal('#gw-upi', 'fail@norpay'); await sleep(900);
  await $(`document.querySelector('[data-gw-form]').requestSubmit()`); await sleep(1200);
  ok('collect request screen shows with countdown', await $(`!!document.getElementById('gw-timer') && !!document.querySelector('.phone')`));
  await shot('gateway_wait');
  await click('[data-gw="approve"]'); await sleep(1200);
  ok('bank decline shows a failure with the reason', (await $(`document.querySelector('.gw-result.bad')?.textContent || ''`)).includes('insufficient funds'));
  await shot('gateway_fail');
  await click('[data-gw="retry"]'); await sleep(500);
  await setVal('#gw-upi', 'test@okaxis'); await sleep(900);
  ok('valid UPI ID is verified', (await $(`document.getElementById('gw-msg').textContent`)).includes('Verified'));
  await shot('gateway_enter');
  await $(`document.querySelector('[data-gw-form]').requestSubmit()`); await sleep(1200);
  await click('[data-gw="approve"]'); await sleep(900);
  ok('approval shows payment successful', (await $(`document.body.innerText`)).includes('payment successful'));
  await sleep(2600);
  const upiHash = await $('location.hash');
  ok('order opens after the payment succeeds', /^#\/order\/NV\d+\?t=/.test(upiHash), upiHash);
  ok('order shows UPI + paid', (await $(`document.querySelector('.chip-pay')?.textContent`)) === 'paid');
  await shot('order_upi', { fullPage: true });

  console.log('— account');
  await go('/login', 1200);
  await click('[data-fill^="demo@"]'); await $(`document.getElementById('auth-form').requestSubmit()`); await sleep(1800);
  ok('demo user signs in', (await $('location.hash')).startsWith('#/account'));
  ok('order history lists orders', (await $(`document.querySelectorAll('.ord').length`)) >= 3);
  await shot('account', { fullPage: false });
  await go('/account/addresses', 1200);
  ok('saved address is shown', (await $(`document.querySelectorAll('.addr-tile').length`)) >= 1);

  console.log('— other pages');
  for (const [hash, sel] of [['/lookbook', '.look'], ['/journal', '.post'], ['/about', '.values'], ['/contact', '#cf'], ['/track', '#tf'], ['/policy/cod', '.prose'], ['/wishlist', '.sec'], ['/journal/the-fit-guide', '.prose']]) {
    await go(hash, 1100); ok(`${hash} renders`, await $(`!!document.querySelector(${JSON.stringify(sel)})`));
  }
  const errs = await $('window.__errs || []');
  ok('no uncaught script errors', errs.length === 0, JSON.stringify(errs));
} catch (e) { fail++; console.log('  ✖ CRASH', e.message); } finally { await b.close(); }
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
