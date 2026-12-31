// The three information images in every product gallery: size & fit, details, care & delivery.
// (Flipkart-style "infographic" frames — they are generated from the catalogue data.)
import { Svg, W, H, page, lighten, darken, mix } from './core.mjs';
import { GARMENTS } from './garments.mjs';
import { SXMAP } from './scenes.mjs';
import { SIZE_CHARTS, SIZE_SETS } from '../../src/catalog.js';
import { CONFIG } from '../../src/pricing.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (n) => '₹' + Number(n).toLocaleString('en-IN');

const CSS = `
*{box-sizing:border-box;margin:0}
body{width:900px;height:1125px;font-family:Poppins,Arial,sans-serif;position:relative;overflow:hidden}
.brand{position:absolute;left:64px;top:56px;font-weight:600;font-size:26px;letter-spacing:-.5px}
.tag{position:absolute;right:64px;top:62px;font-size:13px;letter-spacing:3px;text-transform:uppercase;opacity:.6}
h1{position:absolute;left:64px;top:118px;font-weight:500;font-size:64px;line-height:1.02;letter-spacing:-2px;text-transform:lowercase}
h1 em{font-family:'Instrument Serif',Georgia,serif;font-weight:400;font-style:italic;letter-spacing:-1px}
.sub{position:absolute;left:66px;top:262px;font-size:19px;opacity:.7;font-weight:400}
.card{position:absolute;background:#fff;border-radius:28px;box-shadow:0 14px 40px rgba(60,40,10,.10)}
`;

const html = (bg, fg, body) => page(`<body style="background:${bg};color:${fg}">${body}</body>`, CSS);

// ------------------------------------------------------------------ size & fit
function diagram(p) {
  const art = p.art, shape = art.shape, g = GARMENTS[shape];
  if (!g) return '';
  const S = new Svg(), info = g(S, art, 'front'), sx = SXMAP[shape] || 1;
  const X = (x) => 450 + (x - 450) * sx;
  const hemY = { tee: 916, shirt: 944, polo: 922, sweater: 962, hoodie: 952, blazer: 906, overcoat: 1012, jacket: 808, trousers: 1012, jeans: 1012, shorts: 700 }[shape];
  const ink = '#1d3a30', dim = (x1, y1, x2, y2, label) => {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    return `<g stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round"><path d="M${x1} ${y1} L${x2} ${y2}"/><path d="M${x1} ${y1} l${x2 > x1 ? 14 : 0} ${y2 > y1 ? 14 : 0} M${x1} ${y1} l${x2 > x1 ? 14 : 0} ${y2 > y1 ? -14 : 0}" opacity="0"/></g>` +
      `<g fill="${ink}"><circle cx="${x1}" cy="${y1}" r="6"/><circle cx="${x2}" cy="${y2}" r="6"/></g><circle cx="${mx}" cy="${my}" r="19" fill="${ink}"/><text x="${mx}" y="${my + 7}" text-anchor="middle" font-family="Poppins" font-weight="600" font-size="20" fill="#fff">${label}</text>`;
  };
  const bottom = ['trousers', 'jeans', 'shorts'].includes(shape);
  const marks = bottom
    ? dim(X(286), 176, X(614), 176, 'A') + dim(X(262), 400, X(638), 400, 'B') + dim(X(540) , 492, X(540), hemY - 6, 'C')
    : dim(X(270), 380, X(630), 380, 'A') + dim(X(700), 150, X(700), hemY, 'B') + dim(X(246), 182, X(654), 182, 'C');
  const fill = lighten(art.fill, 0.15);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="440" height="540" viewBox="50 90 800 ${800 * 540 / 440}" style="display:block"><g transform="translate(450 150) scale(${sx * (shape === 'shorts' ? 1.28 : 1)} ${shape === 'shorts' ? 1.28 : 1}) translate(-450 -150)"><path d="${info.d}" fill="${fill}" fill-opacity=".35" stroke="${ink}" stroke-width="${3 / sx}" stroke-linejoin="round"/></g>${marks}</svg>`;
}

function sizeSlide(p) {
  const type = p.size_type, chart = SIZE_CHARTS[type], sizes = SIZE_SETS[type] || [];
  const mid = sizes[Math.floor(sizes.length / 2)];
  const tips = {
    top: [['A', 'Chest', 'Lay flat and measure straight across from armpit to armpit, then double it.'], ['B', 'Length', 'From the highest point of the shoulder, straight down to the hem.'], ['C', 'Shoulder', 'Seam to seam across the back, at the widest point.']],
    jacket: [['A', 'Chest', 'Measure around the fullest part of your chest, under the arms.'], ['B', 'Length', 'From the base of the collar to the bottom hem.'], ['C', 'Shoulder', 'Across the back from one shoulder seam to the other.']],
    bottom: [['A', 'Waist', 'Around your natural waistline — where you would wear the trousers.'], ['B', 'Hip', 'Around the fullest part of your hips.'], ['C', 'Inseam', 'Crotch seam down to the hem along the inside of the leg.']],
  }[type] || [];
  let body = `<div class="brand">norvik</div><div class="tag">size &amp; fit</div><h1>find your<br><em>perfect</em> fit</h1><div class="sub">${esc(p.name)} · ${esc(p.fit)}</div>`;
  if (chart) {
    const rows = sizes.map((sz) => `<tr class="${sz === mid ? 'hi' : ''}"><td>${esc(sz)}</td>${chart.rows[sz].map((v) => `<td>${v}</td>`).join('')}</tr>`).join('');
    const d = diagram(p);
    body += `<style>table{width:100%;border-collapse:collapse;font-size:18px}th{font-weight:500;text-align:left;padding:10px 14px;font-size:13px;letter-spacing:2px;text-transform:uppercase;opacity:.55}td{padding:8px 14px;border-top:1px solid #eee7da}tr.hi td{background:#f3efe4;font-weight:600}td:first-child{font-weight:600}
      .tip{display:flex;gap:14px;margin-bottom:16px;font-size:15.5px;line-height:1.4}.tip b{flex:none;width:34px;height:34px;border-radius:50%;background:#1d3a30;color:#fff;display:flex;align-items:center;justify-content:center;font-size:16px}.tip i{font-style:normal;font-weight:600;display:block}</style>`;
    if (type === 'shoes') body += `<div class="card" style="left:64px;top:330px;width:772px;padding:28px 34px;height:330px"><div style="font-weight:600;font-size:22px;margin-bottom:16px">How to measure your foot</div>${[['1','Stand on a sheet of paper with your heel against a wall.'],['2','Mark the tip of your longest toe, then measure from the wall to the mark.'],['3','Match the length in cm to the chart below. Between sizes? Go up one size.']].map(([n, t]) => `<div class="tip" style="align-items:center"><b>${n}</b><div style="font-size:18px">${t}</div></div>`).join('')}</div>`;
    if (d) body += `<div class="card" style="left:64px;top:330px;width:380px;height:400px;display:flex;align-items:center;justify-content:center;overflow:hidden"><div style="transform:scale(.72);transform-origin:center">${d}</div></div>`;
    body += `<div style="position:absolute;left:480px;top:${tips.length ? 340 : 0}px;width:360px">${tips.map(([k, t, tx]) => `<div class="tip"><b>${k}</b><div><i>${t}</i>${tx}</div></div>`).join('')}<div style="font-size:13px;opacity:.55;margin-top:6px;${tips.length ? '' : 'display:none'}">Measurements in ${chart.unit === 'in' ? 'inches' : 'cm'} · ${type === 'jacket' || type === 'bottom' ? 'body measurements' : 'garment measurements'}</div></div>`;
    body += `<div class="card" style="left:64px;bottom:56px;width:772px;padding:12px 18px 8px"><table><tr><th>Size</th>${chart.cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>${rows}</table></div>`;
  } else {
    const rows = [['Material', p.fabric], ['Fit / size', p.fit], ['Colour', p.color], ['Free shipping', `Over ${money(CONFIG.freeShippingMin)}`]];
    body += `<style>.spec{display:flex;justify-content:space-between;gap:30px;padding:22px 0;border-top:1px solid #eee7da;font-size:20px}.spec:first-child{border-top:0}.spec span:first-child{opacity:.55;flex:none}.spec span:last-child{text-align:right;font-weight:500}</style>`;
    body += `<div class="card" style="left:64px;top:340px;width:772px;padding:18px 34px">${rows.map(([k, v]) => `<div class="spec"><span>${k}</span><span>${esc(v)}</span></div>`).join('')}</div>`;
    body += `<div style="position:absolute;left:66px;top:760px;width:760px;font-size:19px;line-height:1.6;opacity:.75">${esc(p.description)}</div>`;
  }
  return html('#f6f1e7', '#1c1c1a', body);
}

// ------------------------------------------------------------------ features
function featureSlide(p) {
  const bg = '#1f372d', fg = '#f4efe3';
  const items = p.highlights.slice(0, 4).map((h, i) => `<div style="display:flex;gap:26px;align-items:flex-start;padding:34px 0;border-top:1px solid rgba(255,255,255,.14)"><span style="font-family:'Instrument Serif',serif;font-style:italic;font-size:50px;line-height:1;color:#d9b27a;flex:none;width:72px">0${i + 1}</span><span style="font-size:26px;line-height:1.35;font-weight:400">${esc(h)}</span></div>`).join('');
  const body = `<div class="brand">norvik</div><div class="tag">the details</div>
    <h1 style="font-size:58px;width:760px;top:118px">${esc(p.name.replace(/(\S+)$/, '<em>$1</em>')).replace(/&lt;em&gt;/g, '<em>').replace(/&lt;\/em&gt;/g, '</em>')}</h1>
    <div style="position:absolute;left:66px;top:290px;display:flex;align-items:center;gap:12px;font-size:18px;opacity:.85"><span style="width:20px;height:20px;border-radius:50%;background:${p.color_hex};border:2px solid rgba(255,255,255,.5)"></span>${esc(p.color)} · ${esc(p.fit)}</div>
    <div style="position:absolute;left:64px;top:370px;width:772px">${items}</div>
    <div style="position:absolute;left:64px;bottom:64px;right:64px;display:flex;justify-content:space-between;align-items:flex-end;gap:30px"><div><div style="font-size:12px;letter-spacing:3px;text-transform:uppercase;opacity:.55;margin-bottom:8px">Fabric</div><div style="font-size:20px;line-height:1.4;max-width:520px">${esc(p.fabric)}</div></div><div style="text-align:right"><div style="font-family:'Instrument Serif',serif;font-style:italic;font-size:46px;line-height:1">${money(p.price)}</div>${p.mrp > p.price ? `<div style="font-size:16px;opacity:.6;text-decoration:line-through;margin-top:4px">${money(p.mrp)}</div>` : ''}</div></div>`;
  return html(bg, fg, body);
}

// ------------------------------------------------------------------ care & delivery
const ICON = {
  wash: '<path d="M6 8h28l-3 22a4 4 0 0 1-4 3H13a4 4 0 0 1-4-3L6 8z"/><path d="M12 18c3-3 5 3 8 0s5 3 8 0"/>',
  truck: '<path d="M3 10h20v16H3zM23 16h9l5 6v4H23z"/><circle cx="12" cy="29" r="4"/><circle cx="30" cy="29" r="4"/>',
  back: '<path d="M10 14h18a8 8 0 0 1 0 16H12"/><path d="M16 8l-6 6 6 6"/>',
  wallet: '<rect x="4" y="10" width="32" height="22" rx="4"/><path d="M4 16h32M28 24h4"/>',
};
const card = (x, y, icon, title, text) => `<div class="card" style="left:${x}px;top:${y}px;width:372px;height:262px;padding:30px"><svg width="46" height="46" viewBox="0 0 40 40" fill="none" stroke="#1d3a30" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${ICON[icon]}</svg><div style="font-weight:600;font-size:23px;margin:18px 0 8px">${title}</div><div style="font-size:16.5px;line-height:1.5;opacity:.72">${text}</div></div>`;
function careSlide(p) {
  const body = `<div class="brand">norvik</div><div class="tag">care &amp; delivery</div><h1>made to<br><em>last</em>, easy to love</h1>
    ${card(64, 330, 'wash', 'Care instructions', esc(p.care))}
    ${card(464, 330, 'truck', 'Fast delivery', `Free standard shipping over ${money(CONFIG.freeShippingMin)} (3–6 working days). Express delivery to most PIN codes in 1–3 days.`)}
    ${card(64, 620, 'back', `${CONFIG.returnDays}-day easy returns`, 'Not the right fit? Return or exchange within 7 days of delivery. Tags on, unworn.')}
    ${card(464, 620, 'wallet', 'Pay your way', `Pay securely with UPI, or choose Cash on Delivery (₹${CONFIG.codFee} handling fee, orders up to ${money(CONFIG.codMax)}).`)}
    <div style="position:absolute;left:64px;right:64px;bottom:60px;text-align:center;font-size:15px;letter-spacing:3px;text-transform:uppercase;opacity:.5">norvik · menswear, made to move</div>`;
  return html('#efe6d6', '#1c1c1a', body);
}

export function slideScene(p, kind) {
  return kind === 'size' ? sizeSlide(p) : kind === 'features' ? featureSlide(p) : careSlide(p);
}
