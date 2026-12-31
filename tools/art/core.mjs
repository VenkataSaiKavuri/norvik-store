// Art engine: an SVG builder with fabric textures + a tiny Chrome-DevTools client that captures scenes as JPEGs.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const W = 900, H = 1125;

// ---------------------------------------------------------------- colour helpers
export const rgb = (h) => { let x = h.replace('#', ''); if (x.length === 3) x = x.replace(/./g, (c) => c + c); const n = parseInt(x, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t); };
export const lighten = (c, t) => mix(c, '#ffffff', t);
export const darken = (c, t) => mix(c, '#000000', t);
export const lum = (c) => { const [r, g, b] = rgb(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };

// ---------------------------------------------------------------- path helpers
export function bbox(d) {
  const n = d.match(/-?\d+(\.\d+)?/g).map(Number);
  const xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
const mx = (p) => [W - p[0], p[1]];
const P = (p) => `${p[0]} ${p[1]}`;
/** Builds a closed, left/right-symmetric outline from its left half (top-centre -> bottom-centre). */
export function outline(start, segs) {
  const pts = [start, ...segs.map((s) => s.p)];
  let d = `M${P(start)}`;
  for (const s of segs) d += s.t === 'L' ? `L${P(s.p)}` : s.t === 'Q' ? `Q${P(s.c)} ${P(s.p)}` : `C${P(s.c1)} ${P(s.c2)} ${P(s.p)}`;
  for (let i = segs.length - 1; i >= 0; i--) {
    const s = segs[i], to = mx(pts[i]);
    d += s.t === 'L' ? `L${P(to)}` : s.t === 'Q' ? `Q${P(mx(s.c))} ${P(to)}` : `C${P(mx(s.c2))} ${P(mx(s.c1))} ${P(to)}`;
  }
  return d + 'Z';
}
export const L = (x, y) => ({ t: 'L', p: [x, y] });
export const Q = (cx, cy, x, y) => ({ t: 'Q', c: [cx, cy], p: [x, y] });
export const C = (a, b, c, d, x, y) => ({ t: 'C', c1: [a, b], c2: [c, d], p: [x, y] });
/** mirrors an absolute path made only of M/L/C/Q/Z commands about the vertical centre line */
export function mirrorD(d) {
  return d.replace(/(-?\d+(?:\.\d+)?)[ ,](-?\d+(?:\.\d+)?)/g, (_, x, y) => `${+(W - Number(x)).toFixed(2)} ${y}`);
}

// ---------------------------------------------------------------- SVG builder
export class Svg {
  constructor() { this.defs = []; this.out = []; this.n = 0; this.cache = new Map(); }
  id(p = 'i') { return `${p}${++this.n}`; }
  def(key, make) { if (this.cache.has(key)) return this.cache.get(key); const id = this.id('d'); this.defs.push(make(id)); this.cache.set(key, id); return id; }
  add(s) { this.out.push(s); return this; }
  g(attrs, fn) { this.out.push(`<g ${attrs}>`); fn(); this.out.push('</g>'); }
  blur(std) { return this.def('blur' + std, (id) => `<filter id="${id}" filterUnits="userSpaceOnUse" x="-600" y="-600" width="2400" height="2600"><feGaussianBlur stdDeviation="${std}"/></filter>`); }
  grad(key, stops, { x1 = 0, y1 = 0, x2 = 1, y2 = 0, units = 'objectBoundingBox' } = {}) {
    return this.def('g' + key, (id) => `<linearGradient id="${id}" gradientUnits="${units}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`);
  }
  radial(key, stops, { cx = 0.5, cy = 0.5, r = 0.5, fx, fy } = {}) {
    return this.def('r' + key, (id) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}" ${fx != null ? `fx="${fx}" fy="${fy}"` : ''}>${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`);
  }
  noise(f = 0.9, oct = 2, seed = 1, mode = 'dark') {
    return this.def(`n${f}|${oct}|${seed}|${mode}`, (id) => `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${f}" numOctaves="${oct}" seed="${seed}" stitchTiles="stitch"/><feColorMatrix type="matrix" values="${mode === 'dark' ? '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.9 0 0 0 -0.7' : '0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  -1.9 0 0 0 1.2'}"/></filter>`);
  }
  pattern(key, w, h, body, rot = 0) {
    return this.def('p' + key, (id) => `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse" ${rot ? `patternTransform="rotate(${rot})"` : ''}>${body}</pattern>`);
  }
  toString() { const w = this.w || W, h = this.h || H; return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${this.viewBox || `0 0 ${w} ${h}`}"><defs>${this.defs.join('')}</defs>${this.out.join('')}</svg>`; }
}

// ---------------------------------------------------------------- fabric textures
const nz = (S, b, o) => {
  const [x0, y0, x1, y1] = b, r = `x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}"`;
  let s = '';
  if (o.dark) s += `<rect ${r} filter="url(#${S.noise(o.f, o.oct ?? 2, o.seed ?? 3, 'dark')})" opacity="${o.dark}"/>`;
  if (o.light) s += `<rect ${r} filter="url(#${S.noise(o.f, o.oct ?? 2, (o.seed ?? 3) + 7, 'light')})" opacity="${o.light}"/>`;
  return s;
};
const pat = (S, b, id) => `<rect x="${b[0]}" y="${b[1]}" width="${b[2] - b[0]}" height="${b[3] - b[1]}" fill="url(#${id})"/>`;

export function texture(S, name, b, o = {}) {
  switch (name) {
    case 'oxford': return pat(S, b, S.pattern('ox', 5, 5, '<rect width="2.5" height="2.5" fill="#fff" opacity=".16"/><rect x="2.5" y="2.5" width="2.5" height="2.5" fill="#000" opacity=".10"/>')) + nz(S, b, { f: 0.85, dark: 0.1, light: 0.1 });
    case 'poplin': return pat(S, b, S.pattern('po', 3, 3, '<rect width="1" height="3" fill="#000" opacity=".045"/><rect x="1" width="1" height="3" fill="#fff" opacity=".06"/>')) + nz(S, b, { f: 0.9, dark: 0.06, light: 0.06 });
    case 'linen': return nz(S, b, { f: '0.02 0.55', oct: 3, seed: 4, dark: 0.34, light: 0.3 }) + nz(S, b, { f: '0.5 0.02', oct: 3, seed: 9, dark: 0.2, light: 0.16 }) + pat(S, b, S.pattern('li', 4, 4, '<rect width="2" height="2" fill="#000" opacity=".06"/><rect x="2" y="2" width="2" height="2" fill="#fff" opacity=".1"/>'));
    case 'jersey': return pat(S, b, S.pattern('je', 4, 4, '<rect x="1" width="1.2" height="4" fill="#000" opacity=".09"/><rect x="2.6" width="1" height="4" fill="#fff" opacity=".07"/>')) + nz(S, b, { f: 0.8, dark: 0.1, light: 0.08 });
    case 'pique': return pat(S, b, S.pattern('pq', 7, 7, '<path d="M0 3.5 L3.5 0 L7 3.5 L3.5 7Z" fill="none" stroke="#000" stroke-opacity=".16" stroke-width=".9"/><circle cx="3.5" cy="3.5" r="1.1" fill="#fff" fill-opacity=".14"/>')) + nz(S, b, { f: 0.7, dark: 0.08, light: 0.06 });
    case 'knit': return pat(S, b, S.pattern('kn', 7, 9, '<path d="M0 0 L3.5 7 L7 0" fill="none" stroke="#000" stroke-opacity=".24" stroke-width="1.5"/><path d="M0 1.6 L3.5 8.6 L7 1.6" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="1.2"/>')) + nz(S, b, { f: 0.6, dark: 0.1, light: 0.1 });
    case 'cable': return pat(S, b, S.pattern('kc', 9, 11, '<path d="M0 0 L4.5 9 L9 0" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="1.8"/><path d="M0 2 L4.5 11 L9 2" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="1.5"/>')) + nz(S, b, { f: 0.5, dark: 0.12, light: 0.12 });
    case 'wool': return pat(S, b, S.pattern('wo', 4, 4, '<path d="M-1 1 L1 -1 M0 4 L4 0 M3 5 L5 3" stroke="#000" stroke-opacity=".10" stroke-width="1"/><path d="M-1 2 L2 -1 M1 5 L5 1" stroke="#fff" stroke-opacity=".08" stroke-width=".8"/>')) + nz(S, b, { f: 0.55, oct: 3, dark: 0.16, light: 0.12 });
    case 'twill': return pat(S, b, S.pattern('tw', 5, 5, '<path d="M-1 1 L1 -1 M0 5 L5 0 M4 6 L6 4" stroke="#000" stroke-opacity=".10" stroke-width="1.1"/><path d="M-1 3 L3 -1 M2 6 L6 2" stroke="#fff" stroke-opacity=".09" stroke-width=".9"/>')) + nz(S, b, { f: 0.8, dark: 0.1, light: 0.08 });
    case 'denim': return pat(S, b, S.pattern('de', 6, 6, '<path d="M-1 1 L1 -1 M0 6 L6 0 M5 7 L7 5" stroke="#000" stroke-opacity=".20" stroke-width="1.5"/><path d="M-1 4 L4 -1 M2 7 L7 2" stroke="#fff" stroke-opacity=".12" stroke-width="1"/>')) + nz(S, b, { f: 0.7, oct: 3, seed: 5, dark: 0.18, light: 0.22 }) + nz(S, b, { f: '0.01 0.35', oct: 2, seed: 11, dark: 0.12, light: 0.14 });
    case 'canvas': return pat(S, b, S.pattern('cv', 3.2, 3.2, '<rect width="1.6" height="3.2" fill="#000" opacity=".10"/><rect width="3.2" height="1.6" fill="#fff" opacity=".10"/>')) + nz(S, b, { f: 0.9, dark: 0.12, light: 0.1 });
    case 'suede': return nz(S, b, { f: 0.9, oct: 3, seed: 2, dark: 0.22, light: 0.28 }) + nz(S, b, { f: '0.08 0.6', oct: 2, seed: 6, dark: 0.1, light: 0.12 });
    case 'leather': {
      const id = S.def('leather', (i) => `<filter id="${i}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.11" numOctaves="3" seed="8" result="t"/><feDiffuseLighting in="t" lighting-color="#fff" surfaceScale="1.2"><feDistantLight azimuth="235" elevation="58"/></feDiffuseLighting></filter>`);
      return `<rect x="${b[0]}" y="${b[1]}" width="${b[2] - b[0]}" height="${b[3] - b[1]}" filter="url(#${id})" style="mix-blend-mode:multiply" opacity="${o.leather ?? 0.35}"/>` + nz(S, b, { f: 0.9, dark: 0.04, light: 0.04 });
    }
    case 'metal': return nz(S, b, { f: '0.002 0.9', oct: 2, seed: 4, dark: 0.14, light: 0.2 });
    case 'plaid': {
      const [dk, lt] = o.plaid || ['#222', '#eee'];
      const id = S.pattern('pl' + dk + lt, 130, 130, `<rect y="14" width="130" height="30" fill="${dk}" opacity=".55"/><rect x="14" width="30" height="130" fill="${dk}" opacity=".55"/><rect y="26" width="130" height="3.5" fill="${lt}" opacity=".6"/><rect x="26" width="3.5" height="130" fill="${lt}" opacity=".6"/><rect y="84" width="130" height="2" fill="${lt}" opacity=".35"/><rect x="84" width="2" height="130" fill="${lt}" opacity=".35"/>`, 0);
      return pat(S, b, id) + texture(S, 'twill', b) + nz(S, b, { f: 0.35, oct: 3, dark: 0.1, light: 0.1 });
    }
    default: return nz(S, b, { f: 0.8, dark: 0.08, light: 0.06 });
  }
}

// ---------------------------------------------------------------- painting primitives
/**
 * Paints a shape as fabric: base colour + texture + light/shade + soft folds, clipped to the shape, with an outline.
 * o.folds: [{ d, w, a, blur, c }]   (shadow folds by default, c:'#fff' for highlights)
 */
export function fabric(S, d, o) {
  const b = o.bbox || bbox(d);
  const clip = S.id('c');
  const shade = o.shade ?? 1;
  const hx = S.grad('shadeH', [[0, '#000', 0.34], [0.1, '#000', 0.1], [0.36, '#fff', 0.1], [0.62, '#fff', 0], [0.9, '#000', 0.12], [1, '#000', 0.38]]);
  const vx = S.grad('shadeV', [[0, '#fff', 0.12], [0.3, '#fff', 0], [0.75, '#000', 0.04], [1, '#000', 0.2]], { x1: 0, y1: 0, x2: 0, y2: 1 });
  const r = `x="${b[0]}" y="${b[1]}" width="${b[2] - b[0]}" height="${b[3] - b[1]}"`;
  let s = `<clipPath id="${clip}"><path d="${d}"/></clipPath><g clip-path="url(#${clip})"><path d="${d}" fill="${o.fill}"/>`;
  if (o.tex !== false) s += texture(S, o.tex || 'twill', b, o);
  if (o.under) s += o.under;
  s += `<rect ${r} fill="url(#${hx})" opacity="${shade}"/><rect ${r} fill="url(#${vx})" opacity="${shade}"/>`;
  for (const f of o.folds || []) s += `<path d="${f.d}" fill="none" stroke="${f.c || '#000'}" stroke-opacity="${f.a ?? 0.16}" stroke-width="${f.w ?? 12}" stroke-linecap="round" filter="url(#${S.blur(f.blur ?? 5)})"/>`;
  if (o.over) s += o.over;
  s += '</g>';
  if (o.stroke !== false) s += `<path d="${d}" fill="none" stroke="${o.stroke || 'rgba(0,0,0,.42)'}" stroke-width="${o.sw ?? 1.6}" stroke-linejoin="round"/>`;
  S.add(s);
}

export function stitch(S, d, { c = 'rgba(255,255,255,.5)', w = 1.6, dash = '7 5', op = 1 } = {}) {
  S.add(`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-dasharray="${dash}" stroke-linecap="round" opacity="${op}"/>`);
}

export function button(S, x, y, r = 9, tone = '#efe8d8', holes = 4) {
  const k = S.sx || 1, ky = S.sy || 1;
  if (k !== 1 || ky !== 1) S.add(`<g transform="translate(${x} ${y}) scale(${1 / k} ${1 / ky}) translate(${-x} ${-y})">`);
  const g = S.radial('btn' + tone, [[0, lighten(tone, 0.5)], [0.6, tone], [1, darken(tone, 0.25)]], { cx: 0.38, cy: 0.32, r: 0.8 });
  let s = `<circle cx="${x}" cy="${y + r * 0.18}" r="${r}" fill="#000" opacity=".28" filter="url(#${S.blur(2)})"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${g})" stroke="${darken(tone, 0.4)}" stroke-width="1"/><circle cx="${x}" cy="${y}" r="${r * 0.72}" fill="none" stroke="${darken(tone, 0.22)}" stroke-width="1" opacity=".7"/>`;
  const hole = darken(tone, 0.7), o = r * 0.26, hr = r * 0.13;
  if (holes === 4) s += [[-o, -o], [o, -o], [-o, o], [o, o]].map(([a, c]) => `<circle cx="${x + a}" cy="${y + c}" r="${hr}" fill="${hole}"/>`).join('') + `<path d="M${x - o} ${y - o}L${x + o} ${y + o}M${x + o} ${y - o}L${x - o} ${y + o}" stroke="${mix(tone, '#fff', 0.5)}" stroke-width=".9" opacity=".8"/>`;
  if (holes === 2) s += [[-o, 0], [o, 0]].map(([a, c]) => `<circle cx="${x + a}" cy="${y + c}" r="${hr}" fill="${hole}"/>`).join('');
  S.add(s);
  if (k !== 1 || ky !== 1) S.add('</g>');
}

export function dropShadow(S, fn, { dy = 22, blur = 20, a = 0.3, dx = 0 } = {}) {
  const id = S.def(`ds${dy}|${blur}|${a}|${dx}`, (i) => `<filter id="${i}" filterUnits="userSpaceOnUse" x="-300" y="-300" width="1500" height="1800"><feDropShadow dx="${dx}" dy="${dy}" stdDeviation="${blur}" flood-color="#2a1d10" flood-opacity="${a}"/></filter>`);
  S.add(`<g filter="url(#${id})">`); fn(); S.add('</g>');
}

export function groundShadow(S, cx, cy, rx, ry, a = 0.35) {
  S.add(`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#1a1208" opacity="${a}" filter="url(#${S.blur(Math.max(8, ry * 0.55))})"/>`);
}

// ---------------------------------------------------------------- backdrops
export function backdrop(S, bg, o = {}) {
  S.add(`<rect x="-1500" y="-1500" width="3900" height="4400" fill="${bg}"/>`);
  const g = S.radial('bg' + bg + (o.cy ?? 0.4), [[0, '#fff', o.glow ?? 0.42], [0.55, '#fff', 0], [1, '#000', 0.2]], { cx: 0.5, cy: o.cy ?? 0.4, r: 0.78 });
  S.add(`<rect x="0" y="0" width="${W}" height="${H}" fill="url(#${g})"/>`);
}
export function grain(S, a = 0.06) {
  S.add(`<rect x="-100" y="-100" width="${W + 200}" height="${H + 200}" filter="url(#${S.noise(0.9, 2, 21, 'dark')})" opacity="${a}"/>`);
}

// ---------------------------------------------------------------- headless Chrome/Edge capture (DevTools protocol, no dependencies)
const BROWSERS = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'];

export async function openBrowser() {
  const exe = BROWSERS.find((p) => fs.existsSync(p));
  if (!exe) throw new Error('Edge or Chrome is needed to render the images');
  const port = 9300 + Math.floor(Math.random() * 500);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'norvik-art-'));
  const proc = spawn(exe, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--force-device-scale-factor=1', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
  let page;
  for (let i = 0; i < 80 && !page; i++) {
    try { page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page'); } catch { /* not up yet */ }
    if (!page) await new Promise((r) => setTimeout(r, 250));
  }
  if (!page) throw new Error('browser did not start');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pending = new Map(), waiters = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) { const { res, rej } = pending.get(msg.id); pending.delete(msg.id); msg.error ? rej(new Error(msg.error.message)) : res(msg.result); }
    else if (msg.method) for (const w of [...waiters]) if (w.method === msg.method) { waiters.splice(waiters.indexOf(w), 1); w.res(msg.params); }
  };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const once = (method) => new Promise((res) => waiters.push({ method, res }));
  await send('Page.enable');
  const tmp = path.join(profile, 'scene.html');
  let counter = 0;
  return {
    /** html -> Buffer (jpeg). Size defaults to the product canvas. */
    async shot(html, { width = W, height = H, quality = 86, format = 'jpeg' } = {}) {
      fs.writeFileSync(tmp, html);
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      const loaded = once('Page.loadEventFired');
      await send('Page.navigate', { url: `file:///${tmp.replace(/\\/g, '/')}?n=${++counter}` });
      await loaded;
      await send('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))', awaitPromise: true });
      const r = await send('Page.captureScreenshot', { format, quality, clip: { x: 0, y: 0, width, height, scale: 1 } });
      return Buffer.from(r.data, 'base64');
    },
    /** QA helpers: open a URL at an exact viewport, run page scripts, capture (optionally the full page). */
    async goto(url, { width = 1280, height = 800, mobile = false, dpr = 1 } = {}) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile });
      const loaded = once('Page.loadEventFired');
      await send('Page.navigate', { url });
      // a fragment-only navigation (#/route) never fires a load event, so don't wait forever
      await Promise.race([loaded, new Promise((r) => setTimeout(r, 8000))]);
      this._vp = { width, height, dpr, mobile };
    },
    async eval(expression) {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    },
    async capture({ fullPage = false, quality = 78 } = {}) {
      const vp = this._vp || { width: 1280, height: 800, dpr: 1, mobile: false };
      let height = vp.height;
      if (fullPage) {
        height = Math.min(9000, Math.ceil(await this.eval('Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)')));
        await send('Emulation.setDeviceMetricsOverride', { width: vp.width, height, deviceScaleFactor: vp.dpr, mobile: vp.mobile });
        await new Promise((r) => setTimeout(r, 350));
      }
      const r = await send('Page.captureScreenshot', { format: 'jpeg', quality, clip: { x: 0, y: 0, width: vp.width, height, scale: 1 } });
      if (fullPage) await send('Emulation.setDeviceMetricsOverride', { width: vp.width, height: vp.height, deviceScaleFactor: vp.dpr, mobile: vp.mobile });
      return Buffer.from(r.data, 'base64');
    },
    async close() { try { ws.close(); } catch {} proc.kill(); await new Promise((r) => setTimeout(r, 400)); try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {} },
  };
}

// Local fonts are inlined so every captured page renders identically, online or offline.
let fontCss = null;
function fonts() {
  if (fontCss) return fontCss;
  const dir = path.resolve(import.meta.dirname, '..', '..', 'public', 'fonts');
  const face = (file, family, weight, style = 'normal') => {
    const f = path.join(dir, file);
    return fs.existsSync(f) ? `@font-face{font-family:'${family}';font-weight:${weight};font-style:${style};src:url(data:font/woff2;base64,${fs.readFileSync(f).toString('base64')}) format('woff2')}` : '';
  };
  fontCss = [face('Poppins-300.woff2', 'Poppins', 300), face('Poppins-400.woff2', 'Poppins', 400), face('Poppins-500.woff2', 'Poppins', 500), face('Poppins-600.woff2', 'Poppins', 600),
    face('InstrumentSerif-400.woff2', 'Instrument Serif', 400), face('InstrumentSerif-400i.woff2', 'Instrument Serif', 400, 'italic')].join('');
  return fontCss;
}
export const page = (body, extra = '') => `<!doctype html><meta charset="utf-8"><style>${fonts()}html,body{margin:0;background:#000;overflow:hidden}svg{display:block}${extra}</style>${body}`;
