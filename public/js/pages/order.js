// Order confirmation / tracking page and printable invoice.
import { h, raw, icon, money, api, toast, setTitle, fmtDate, fmtDateTime, shortDate, confirmBox, setBusy, esc, qstr } from '../lib.js';
import { state, addToCart } from '../state.js';
import { openBag } from '../bag.js';

const STEPS = [['placed', 'order placed', 'package'], ['confirmed', 'confirmed', 'check'], ['packed', 'packed', 'gift'], ['shipped', 'shipped', 'truck'], ['out_for_delivery', 'out for delivery', 'pin'], ['delivered', 'delivered', 'sparkle']];
const PAY_LABEL = { PAID: 'paid', PENDING: 'pay on delivery', REFUNDED: 'refunded', VOID: 'not charged', FAILED: 'failed' };

export async function loadOrder(no, token) {
  return (await api.get(`/api/orders/${encodeURIComponent(no)}${qstr({ t: token })}`)).order;
}

export default async function order({ root, path, params, query }) {
  let o;
  try { o = await loadOrder(params.no, query.t); } catch (e) {
    setTitle('Order not found');
    root.innerHTML = String(h`<section class="wrap narrow state-card"><div class="empty-ic">${icon('package', 34)}</div><h1>we couldn't <em>find that order</em></h1><p>${e.message}. If you ordered as a guest, use the link from your confirmation page or <a class="link" href="#/track">track it with your phone or email</a>.</p><a class="btn btn-primary" href="#/shop">continue shopping</a></section>`);
    return;
  }
  if (path.startsWith('/invoice')) return invoice(root, o);
  setTitle(`Order ${o.order_no}`);
  const isNew = query.new === '1';
  const t = query.t;

  const draw = () => {
    const cancelled = o.status === 'cancelled';
    const idx = STEPS.findIndex((s) => s[0] === o.status);
    const when = (st) => o.history.filter((x) => x.status === st).map((x) => fmtDateTime(x.at))[0] || '';
    const a = o.address;
    const cod = o.payment_method === 'COD';
    root.innerHTML = String(h`<section class="wrap od">
      ${isNew && !cancelled ? h`<div class="od-hero"><svg class="check-anim" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" fill="none" stroke="currentColor" stroke-width="3"/><path d="M15 27l8 8 15-17" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <h1>thank you, <em>${a.name.split(' ')[0]}!</em></h1><p>${cod ? h`Your order is confirmed. Please keep <b>${money(o.total)}</b> ready — pay in cash or UPI when it arrives.` : h`Payment received — your order is placed and on its way to being packed.`}</p>
        <div class="od-no">order number <b>${o.order_no}</b><button class="icon-btn sm" data-copy="${o.order_no}" aria-label="Copy order number">${icon('copy', 16)}</button></div></div>`
        : h`<div class="od-top"><div><nav class="crumbs"><a href="#/">home</a><span>/</span>${state.user ? h`<a href="#/account/orders">my orders</a>` : h`<a href="#/track">track order</a>`}<span>/</span><b>${o.order_no}</b></nav><h1>order <em>${o.order_no}</em></h1><p class="muted">Placed on ${fmtDateTime(o.created_at)}</p></div><span class="status st-${o.status}">${o.status_label}</span></div>`}

      <div class="od-card tl-card">
        ${cancelled ? h`<div class="cancelled">${icon('alert', 22)}<div><b>This order was cancelled</b><span>${o.history.at(-1)?.note || ''}</span></div></div>` : h`
        <div class="tl-eta">${o.status === 'delivered' ? h`${icon('check', 20)} <b>Delivered</b> on ${when('delivered')}` : o.estimated ? h`${icon('truck', 20)} <span>Estimated delivery <b>${shortDate(o.estimated.from)} – ${shortDate(o.estimated.to)}</b></span>` : ''}</div>
        <ol class="tl" aria-label="Order progress">${STEPS.map(([k, l, ic], i) => h`<li class="${i < idx ? 'done' : i === idx ? 'now' : ''}"><span class="dot">${icon(i < idx ? 'check' : ic, 18)}</span><b>${l}</b><small>${when(k) || ''}</small></li>`)}</ol>`}
        <details class="hist"><summary>full status history ${icon('down', 16)}</summary><ul>${[...o.history].reverse().map((x) => h`<li><b>${x.note || x.status}</b><span>${fmtDateTime(x.at)}</span></li>`)}</ul></details>
      </div>

      <div class="od-grid">
        <div class="od-card"><h2>items <span>(${o.items.reduce((s, i) => s + i.qty, 0)})</span></h2>
          <ul class="od-items">${o.items.map((i) => h`<li><a href="#/product/${i.slug}"><img src="${i.image}" alt="" width="72" height="90"></a><div><a href="#/product/${i.slug}"><b>${i.name}</b></a><small>Size ${i.size} · Qty ${i.qty}</small></div><div class="od-p">${money(i.price * i.qty)}</div></li>`)}</ul>
          <dl class="totals"><div><dt>Subtotal</dt><dd>${money(o.subtotal)}</dd></div>${o.discount ? h`<div class="disc"><dt>Discount ${o.coupon ? `(${o.coupon})` : ''}</dt><dd>-${money(o.discount)}</dd></div>` : ''}<div><dt>Shipping (${o.delivery})</dt><dd>${o.shipping ? money(o.shipping) : h`<span class="ok">Free</span>`}</dd></div>${o.cod_fee ? h`<div><dt>COD handling fee</dt><dd>${money(o.cod_fee)}</dd></div>` : ''}<div class="grand"><dt>${cod && o.payment_status === 'PENDING' ? 'To pay on delivery' : 'Total'}</dt><dd>${money(o.total)}</dd></div></dl></div>
        <div class="od-side">
          <div class="od-card"><h2>payment</h2><div class="pay-box2"><div class="opt-ic ${cod ? 'cod' : 'upi'}">${icon(cod ? 'cash' : 'upi', 22)}</div><div><b>${cod ? 'cash on delivery' : 'UPI'}</b><span class="chip-pay p-${o.payment_status}">${PAY_LABEL[o.payment_status] || o.payment_status}</span></div></div>
            ${cod ? h`<p class="muted sm">${o.payment_status === 'PENDING' ? `Pay ${money(o.total)} in cash or UPI to the delivery partner when your parcel arrives.` : o.payment_status === 'PAID' ? 'Cash collected on delivery — thank you!' : 'No payment was collected.'}</p>` : h`<p class="muted sm">${o.upi_id ? h`Paid from <span class="mono">${o.upi_id}</span>` : ''}${o.payment_ref ? h`<br>Reference <span class="mono">${o.payment_ref}</span>` : ''}${o.payment_status === 'REFUNDED' ? h`<br>Refund initiated — it reaches your UPI account in 3–5 working days.` : ''}</p>`}</div>
          <div class="od-card"><h2>delivering to</h2><address><b>${a.name}</b><br>${a.line1}${a.line2 ? h`<br>${a.line2}` : ''}<br>${a.city}, ${a.state} ${a.pincode}<br><span class="muted">${icon('phone', 14)} ${a.phone}<br>${icon('mail', 14)} ${a.email}</span></address>${o.note ? h`<p class="muted sm">Note: ${o.note}</p>` : ''}</div>
          <div class="od-actions"><a class="btn btn-ghost btn-block" href="#/invoice/${o.order_no}${qstr({ t })}">${icon('receipt', 18)} view invoice</a>
            ${o.can_cancel ? h`<button class="btn btn-ghost btn-block danger-o" id="cancel-btn">${icon('x', 18)} cancel order</button>` : ''}
            <button class="btn btn-ghost btn-block" id="again-btn">${icon('return', 18)} buy again</button>
            <a class="btn btn-primary btn-block" href="#/shop">continue shopping</a></div>
        </div></div></section>`);
    root.querySelector('[data-copy]')?.addEventListener('click', async (e) => { try { await navigator.clipboard.writeText(e.currentTarget.dataset.copy); } catch { /* blocked */ } toast('Order number copied', 'ok', 1600); });
    root.querySelector('#again-btn')?.addEventListener('click', () => buyAgain(o));
    root.querySelector('#cancel-btn')?.addEventListener('click', async (e) => {
      const ok = await confirmBox({ title: 'Cancel this order?', text: cod ? 'The order will be cancelled and nothing will be charged.' : 'The order will be cancelled and your payment refunded to your UPI account.', ok: 'Yes, cancel order', cancel: 'Keep order', danger: true });
      if (!ok) return;
      setBusy(e.currentTarget, true, 'cancelling');
      try { o = (await api.post(`/api/orders/${o.order_no}/cancel${qstr({ t })}`, {})).order; toast('Order cancelled'); draw(); } catch (err) { toast(err.message, 'err'); draw(); }
    });
  };
  draw();
  // keep the status fresh while the customer has the page open
  const timer = setInterval(async () => { try { const fresh = await loadOrder(o.order_no, t); if (fresh.status !== o.status || fresh.payment_status !== o.payment_status) { o = fresh; draw(); } } catch { /* ignore */ } }, 20000);
  return () => clearInterval(timer);
}

async function buyAgain(o) {
  try {
    const { items } = await api.get('/api/products' + qstr({ ids: o.items.map((i) => i.product_id).filter(Boolean).join(','), limit: 20 }));
    let added = 0;
    for (const it of o.items) { const p = items.find((x) => x.id === it.product_id); if (p && p.sizes.includes(it.size) && p.stock > 0) { addToCart(p.id, it.size, it.qty); added++; } }
    toast(added ? `${added} item${added > 1 ? 's' : ''} added to your bag` : 'Those items are no longer available', added ? 'ok' : 'err');
    if (added) openBag();
  } catch (e) { toast(e.message, 'err'); }
}
export { buyAgain };

function invoice(root, o) {
  setTitle(`Invoice ${o.order_no}`);
  const c = state.config, a = o.address;
  root.innerHTML = String(h`<section class="wrap narrow inv-wrap"><div class="inv-bar no-print"><a class="link-arrow" href="#/order/${o.order_no}${qstr({ t: o.token })}">${icon('left', 16)} back to order</a><button class="btn btn-primary btn-sm" onclick="window.print()">${icon('receipt', 16)} print / save as PDF</button></div>
    <article class="inv"><header><div><div class="brand">norvik<i></i></div><p>${c.address}<br>${c.email} · ${c.phone}</p></div><div class="inv-meta"><h1>invoice</h1><p><b>${o.order_no}</b><br>${fmtDate(o.created_at, true)}</p></div></header>
      <div class="inv-cols"><div><h4>billed &amp; shipped to</h4><p><b>${a.name}</b><br>${a.line1}${a.line2 ? ', ' + a.line2 : ''}<br>${a.city}, ${a.state} ${a.pincode}<br>${a.phone} · ${a.email}</p></div><div><h4>payment</h4><p>${o.payment_method === 'COD' ? 'Cash on Delivery' : 'UPI'} — <b>${PAY_LABEL[o.payment_status] || o.payment_status}</b>${o.payment_ref ? h`<br>Ref ${o.payment_ref}` : ''}<br>Delivery: ${o.delivery}</p></div></div>
      <table class="tbl inv-tbl"><thead><tr><th>item</th><th>size</th><th>qty</th><th>price</th><th>amount</th></tr></thead><tbody>${o.items.map((i) => h`<tr><td>${i.name}</td><td>${i.size}</td><td>${i.qty}</td><td>${money(i.price)}</td><td>${money(i.price * i.qty)}</td></tr>`)}</tbody></table>
      <dl class="totals inv-tot"><div><dt>Subtotal</dt><dd>${money(o.subtotal)}</dd></div>${o.discount ? h`<div><dt>Discount</dt><dd>-${money(o.discount)}</dd></div>` : ''}<div><dt>Shipping</dt><dd>${o.shipping ? money(o.shipping) : 'Free'}</dd></div>${o.cod_fee ? h`<div><dt>COD handling fee</dt><dd>${money(o.cod_fee)}</dd></div>` : ''}<div class="grand"><dt>Total</dt><dd>${money(o.total)}</dd></div></dl>
      <footer><p>All prices are inclusive of GST. Returns accepted within ${c.returnDays} days of delivery. This is a sample invoice from a demo store.</p></footer></article></section>`);
}
