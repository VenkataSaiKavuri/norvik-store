export { hashPassword, randomToken, sha, sign, verifyPassword } from './crypto.js';
export class HttpError extends Error {
  constructor(status, message, extra) { super(message); this.status = status; this.extra = extra; }
}
export const bad = (m, extra) => new HttpError(400, m, extra);
export const notFound = (m = 'Not found') => new HttpError(404, m);


// Strip control characters and cap length — used on every free-text field.
export const clean = (v, max = 200) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
export const cleanMultiline = (v, max = 2000) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max);

export const isEmail = (s) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(s);
export const isPhone = (s) => /^[6-9]\d{9}$/.test(s);
export const isPin = (s) => /^[1-8]\d{5}$/.test(s);
// UPI ID (VPA): handle@provider, e.g. name@okaxis, 9876543210@ybl
export const isUpi = (s) => /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,49}@[a-zA-Z][a-zA-Z0-9]{1,29}$/.test(s);

export const int = (v, d = 0) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? n : d; };
export const parseJSON = (s, d = null) => { try { return JSON.parse(s); } catch { return d; } };
export const slugify = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
