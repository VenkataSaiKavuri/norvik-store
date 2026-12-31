// "NorPay Sandbox" — the sample UPI payment gateway modal.
// Flow: enter UPI ID (verified live) -> collect request sent -> approve/decline in the simulated UPI app -> success / failure.
// The order is only created on the server after the payment is approved. No money moves.
import { h, raw, icon, money, api, openLayer, toast, debounce, esc, setBusy } from './lib.js';

const APPS = [['okaxis', 'Google Pay'], ['ybl', 'PhonePe'], ['paytm', 'Paytm'], ['oksbi', 'BHIM · SBI']];
const logo = raw('<svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="12" fill="#1f3a2f"/><path d="M12 29V11h4.6l7.4 11V11h4v18h-4.6L16 18v11z" fill="#f4efe3"/></svg>');

export function openGateway({ paymentId, amount, onSuccess, onClose, onChooseCod }) {
  let view = 'enter', upi = '', verified = null, timer = null, poll = null, finished = false, expiresAt = 0, busy = false;
  const layer = openLayer(h`<div class="gw"></div>`, { cls: 'layer-sm gw-layer', label: 'NorPay payment', dismiss: false, onClose: () => { stop(); if (!finished) onClose?.(); } });
  const box = layer.el.querySelector('.gw');
  const stop = () => { clearInterval(timer); clearInterval(poll); timer = poll = null; };

  const head = (closable = true) => h`<div class="gw-head"><div class="gw-brand">${logo}<div><b>NorPay</b><span>sandbox gateway</span></div></div>${closable ? h`<button class="icon-btn sm" data-gw="cancel" aria-label="Cancel payment">${icon('x', 20)}</button>` : ''}</div>
    <div class="gw-amount"><span>paying norvik</span><b>${money(amount)}</b></div>`;
  const foot = h`<p class="gw-foot">${icon('lock', 14)}<span>Sample gateway for demonstration — <b>no real money is moved</b>.</span></p>`;

  function render() {
    if (view === 'enter') {
      box.innerHTML = String(h`${head()}
        <form class="gw-form" data-gw-form novalidate>
          <label for="gw-upi" class="lbl">UPI ID</label>
          <div class="gw-input ${verified === true ? 'ok' : verified === false ? 'bad' : ''}"><input id="gw-upi" name="upi" value="${upi}" placeholder="yourname@okaxis" autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="email" maxlength="60" aria-describedby="gw-msg"><span class="gw-state" aria-hidden="true">${verified === true ? icon('check', 20) : ''}</span></div>
          <div id="gw-msg" class="gw-msg ${verified === true ? 'ok' : verified === false ? 'bad' : ''}" aria-live="polite">${verified === true ? `Verified · ${verified_app}` : verified === false ? verified_msg : 'Enter your UPI ID, or tap an app below to add its handle.'}</div>
          <div class="gw-apps" aria-label="Quick handles">${APPS.map(([hd, n]) => h`<button type="button" class="chip sm" data-handle="${hd}">${n}</button>`)}</div>
          <button class="btn btn-primary btn-block btn-lg" id="gw-pay" ${raw(verified === true ? '' : 'disabled')}>${icon('upi', 19)} pay ${money(amount)}</button>
          <details class="gw-test"><summary>test UPI IDs</summary><ul><li><code>test@okaxis</code> — approved</li><li><code>9876543210@ybl</code> — approved</li><li><code>fail@norpay</code> — declined by the bank</li><li>Anything with an unknown handle (e.g. <code>@abc</code>) is rejected.</li></ul></details>
        </form>${foot}`);
      const input = box.querySelector('#gw-upi'); input.focus(); input.setSelectionRange(input.value.length, input.value.length);
      return;
    }
    if (view === 'waiting') {
      box.innerHTML = String(h`${head()}
        <div class="gw-wait"><div class="pulse"><i></i><i></i>${icon('upi', 30)}</div>
          <h3>collect request sent</h3><p>We asked <b>${upi}</b> to approve <b>${money(amount)}</b>. Approve it in your UPI app within <b id="gw-timer" class="mono">5:00</b>.</p></div>
        <div class="phone" aria-label="Simulated UPI app"><div class="phone-bar"><span>${verified_app || 'UPI app'}</span><small>simulation</small></div>
          <div class="phone-body"><div class="ph-row"><span>from</span><b>norvik</b></div><div class="ph-row"><span>amount</span><b>${money(amount)}</b></div><div class="ph-row"><span>pay from</span><b class="mono">${upi}</b></div>
            <div class="ph-btns"><button class="btn btn-ghost btn-sm" data-gw="decline">decline</button><button class="btn btn-primary btn-sm" data-gw="approve">approve &amp; pay</button></div></div></div>
        <p class="gw-hint">In a real gateway this step happens inside your bank or UPI app — you would enter your UPI PIN there. Here, use the buttons above.</p>${foot}`);
      tick();
      return;
    }
    if (view === 'success') {
      box.innerHTML = String(h`<div class="gw-result ok"><svg class="check-anim" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" fill="none" stroke="currentColor" stroke-width="3"/><path d="M15 27l8 8 15-17" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <h3>payment successful</h3><p class="amount">${money(amount)}</p><p class="muted">Ref <span class="mono">${result.txn_ref}</span><br>Placing your order…</p><span class="spinner"></span></div>`);
      return;
    }
    // failed
    box.innerHTML = String(h`${head()}
      <div class="gw-result bad"><svg class="check-anim" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" fill="none" stroke="currentColor" stroke-width="3"/><path d="M18 18l16 16M34 18L18 34" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>
        <h3>payment ${failReason.includes('timed out') ? 'expired' : 'failed'}</h3><p class="muted">${failReason}</p><p class="sm muted">No order was placed and you have not been charged.</p></div>
      <div class="gw-actions"><button class="btn btn-primary btn-block" data-gw="retry">try again</button>${onChooseCod ? h`<button class="btn btn-ghost btn-block" data-gw="cod">pay with cash on delivery instead</button>` : ''}<button class="link center" data-gw="cancel">back to checkout</button></div>${foot}`);
  }
  let verified_app = '', verified_msg = '', result = null, failReason = '';

  function tick() {
    clearInterval(timer);
    const el = () => box.querySelector('#gw-timer');
    const upd = () => { const s = Math.max(0, Math.round((expiresAt - Date.now()) / 1000)); if (el()) el().textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (s <= 0) { stop(); sync(); } };
    upd(); timer = setInterval(upd, 1000);
    clearInterval(poll); poll = setInterval(sync, 3000);
  }
  async function sync() {
    if (view !== 'waiting') return;
    try {
      const { payment } = await api.get(`/api/pay/${paymentId}`);
      if (payment.status === 'FAILED' || payment.status === 'EXPIRED') fail(payment.failure_reason || 'The payment request timed out');
      else if (payment.status === 'SUCCESS') success({ payment });
    } catch { /* transient */ }
  }
  function fail(reason) { stop(); failReason = reason; view = 'failed'; render(); }
  function success(res) {
    stop(); finished = true; result = res.payment; view = 'success'; render();
    setTimeout(() => { layer.close(); onSuccess({ order_no: res.payment.order_no, token: res.token }); }, 1500);
  }

  const check = debounce(async (value) => {
    const v = value.trim().toLowerCase();
    if (v.length < 4 || !v.includes('@')) { verified = null; paint(); return; }
    try {
      const r = await api.post('/api/pay/verify-vpa', { upi_id: v });
      if (value.trim().toLowerCase() !== upi.trim().toLowerCase()) return;
      verified = r.valid; verified_app = r.app || ''; verified_msg = r.message || '';
    } catch { verified = null; }
    paint();
  }, 350);
  function paint() {   // update just the status bits so the input keeps focus
    const wrap = box.querySelector('.gw-input'), msg = box.querySelector('#gw-msg'), pay = box.querySelector('#gw-pay');
    if (!wrap) return;
    wrap.className = `gw-input ${verified === true ? 'ok' : verified === false ? 'bad' : ''}`;
    wrap.querySelector('.gw-state').innerHTML = verified === true ? String(icon('check', 20)) : '';
    msg.className = `gw-msg ${verified === true ? 'ok' : verified === false ? 'bad' : ''}`;
    msg.textContent = verified === true ? `Verified · ${verified_app}` : verified === false ? verified_msg : 'Enter your UPI ID, or tap an app below to add its handle.';
    pay.disabled = verified !== true;
  }

  layer.el.addEventListener('input', (e) => { if (e.target.id === 'gw-upi') { upi = e.target.value; verified = null; paint(); check(upi); } });
  layer.el.addEventListener('click', async (e) => {
    const handle = e.target.closest('[data-handle]');
    if (handle) { const input = box.querySelector('#gw-upi'); const name = input.value.split('@')[0]; upi = `${name}@${handle.dataset.handle}`; input.value = upi; input.focus(); verified = null; paint(); check(upi); return; }
    const a = e.target.closest('[data-gw]'); if (!a || busy) return;
    const act = a.dataset.gw;
    if (act === 'cancel') return layer.close();
    if (act === 'cod') { finished = true; layer.close(); return onChooseCod?.(); }
    if (act === 'retry') { view = 'enter'; verified = upi ? verified : null; render(); return; }
    if (act === 'approve' || act === 'decline') {
      busy = true; setBusy(a, true);
      try {
        const res = await api.post(`/api/pay/${paymentId}/respond`, { action: act });
        if (res.payment.status === 'SUCCESS') success(res); else fail(res.payment.failure_reason || 'The payment could not be completed');
      } catch (err) { toast(err.message, 'err'); setBusy(a, false); } finally { busy = false; }
    }
  });
  layer.el.addEventListener('submit', async (e) => {
    const f = e.target.closest('[data-gw-form]'); if (!f) return;
    e.preventDefault();
    if (verified !== true || busy) return;
    busy = true; const btn = box.querySelector('#gw-pay'); setBusy(btn, true, 'sending request');
    try {
      const { payment } = await api.post(`/api/pay/${paymentId}/collect`, { upi_id: upi.trim().toLowerCase() });
      expiresAt = payment.expires_at; upi = payment.upi_id; view = 'waiting'; render();
    } catch (err) { toast(err.message, 'err'); setBusy(btn, false); verified = null; paint(); } finally { busy = false; }
  });
  render();
  return layer;
}
