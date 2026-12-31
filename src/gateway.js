// "NorPay Sandbox" — a sample UPI payment gateway.
//
// It behaves like a real collect-request flow, but no money moves:
//   1. checkout creates a payment (the cart is frozen inside it; NO order exists yet)
//   2. the customer enters a UPI ID -> the gateway validates it and "sends a collect request"
//   3. the customer approves/declines the request in their (simulated) UPI app
//   4. only after approval does the server create the order and mark it PAID
// Test UPI IDs: any valid ID succeeds (e.g. test@okaxis); an ID starting with "fail" is declined by the "bank".
import { get, run } from './db.js';
import { createOrder } from './orders.js';
import { priceCart } from './pricing.js';
import { HttpError, bad, isUpi, parseJSON, randomToken } from './util.js';

const REQUEST_TTL_MS = 5 * 60 * 1000;

const HANDLES = {
  okaxis: 'Google Pay', okhdfcbank: 'Google Pay', okicici: 'Google Pay', oksbi: 'Google Pay',
  ybl: 'PhonePe', ibl: 'PhonePe', axl: 'PhonePe', paytm: 'Paytm', apl: 'Amazon Pay', yapl: 'Amazon Pay',
  upi: 'BHIM', norpay: 'NorPay Test Bank', sbi: 'SBI', hdfcbank: 'HDFC Bank', icici: 'ICICI Bank', axisbank: 'Axis Bank',
  kotak: 'Kotak Bank', pnb: 'PNB', barodampay: 'Bank of Baroda', fbl: 'Federal Bank', idfcbank: 'IDFC FIRST Bank', indus: 'IndusInd Bank',
  yesbank: 'YES Bank', rbl: 'RBL Bank', cnrb: 'Canara Bank', unionbank: 'Union Bank', aubank: 'AU Small Finance Bank', freecharge: 'Freecharge', jupiteraxis: 'Jupiter',
};

export function checkVpa(raw) {
  const vpa = String(raw || '').trim().toLowerCase();
  if (!isUpi(vpa)) return { valid: false, message: 'Enter a valid UPI ID, like name@okaxis' };
  const handle = vpa.split('@')[1];
  if (!HANDLES[handle]) return { valid: false, message: `We could not find "@${handle}". Check the UPI ID and try again.` };
  return { valid: true, vpa, app: HANDLES[handle] };
}

const row = (id) => get('SELECT * FROM payments WHERE id = ?', id);

function expireIfNeeded(p) {
  if (p && p.status === 'AWAITING_APPROVAL' && p.expires_at < Date.now()) {
    run("UPDATE payments SET status = 'EXPIRED', failure_reason = 'The payment request timed out', updated_at = ? WHERE id = ?", Date.now(), p.id);
    return row(p.id);
  }
  return p;
}

export function publicPayment(p) {
  return {
    id: p.id, status: p.status, amount: p.amount, upi_id: p.upi_id, failure_reason: p.failure_reason,
    order_no: p.order_no, expires_at: p.expires_at, txn_ref: p.status === 'SUCCESS' ? p.txn_ref : '',
  };
}

export function createPayment({ userId, amount, payload }) {
  const id = 'pay_' + randomToken(10);
  const now = Date.now();
  run("INSERT INTO payments (id, user_id, amount, method, status, payload, created_at, updated_at) VALUES (?,?,?,'UPI','CREATED',?,?,?)", id, userId, amount, JSON.stringify(payload), now, now);
  return id;
}

export function getPayment(id) {
  const p = expireIfNeeded(row(id));
  if (!p) throw new HttpError(404, 'Payment not found');
  return p;
}

export function collect(id, vpaRaw) {
  const p = getPayment(id);
  if (p.status === 'SUCCESS') throw bad('This payment is already complete');
  const v = checkVpa(vpaRaw);
  if (!v.valid) throw bad(v.message);
  const now = Date.now();
  run("UPDATE payments SET status = 'AWAITING_APPROVAL', upi_id = ?, failure_reason = '', expires_at = ?, updated_at = ? WHERE id = ?", v.vpa, now + REQUEST_TTL_MS, now, id);
  return { ...publicPayment(row(id)), app: v.app };
}

/** Stands in for the customer's UPI app: approve = PIN entered and bank accepted; decline = user rejected the request. */
export function respond(id, action) {
  let p = getPayment(id);
  if (p.status === 'SUCCESS') return publicPayment(p);
  if (p.status !== 'AWAITING_APPROVAL') throw bad(p.status === 'EXPIRED' ? 'The payment request timed out. Please try again.' : 'There is no pending request for this payment');
  const now = Date.now();
  const fail = (reason) => { run("UPDATE payments SET status = 'FAILED', failure_reason = ?, updated_at = ? WHERE id = ?", reason, now, id); return publicPayment(row(id)); };
  if (action === 'decline') return fail('You declined the payment request');
  if (action !== 'approve') throw bad('Unknown action');
  if (/^fail/i.test(p.upi_id)) return fail('Declined by your bank — insufficient funds');

  // The cart is re-priced now: if a price or the stock changed while the customer was paying, the payment fails safely.
  const payload = parseJSON(p.payload, {});
  try {
    const pricing = priceCart({ items: payload.items, coupon: payload.coupon, delivery: payload.delivery, method: 'UPI', pincode: payload.address.pincode });
    if (pricing.total !== p.amount) return fail('Prices changed while you were paying. No money was taken — please review your bag.');
    const txn = 'NP' + Date.now().toString(36).toUpperCase() + randomToken(3).toUpperCase();
    const orderNo = createOrder({
      userId: p.user_id, address: payload.address, pricing, method: 'UPI', paymentStatus: 'PAID', paymentRef: txn, upiId: p.upi_id, note: payload.note,
    });
    run("UPDATE payments SET status = 'SUCCESS', order_no = ?, txn_ref = ?, updated_at = ? WHERE id = ?", orderNo, txn, now, id);
    return publicPayment(row(id));
  } catch (e) {
    if (e instanceof HttpError) return fail(e.message + ' No money was taken.');
    throw e;
  }
}
