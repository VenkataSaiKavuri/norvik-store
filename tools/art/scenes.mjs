// Scene composition: backdrops, shadows, hanger / arch styling, and the zoomed "detail" views.
import { Svg, W, H, backdrop, grain, groundShadow, dropShadow, mix, lum, rgb, page } from './core.mjs';
import { GARMENTS } from './garments.mjs';
import { OBJECTS } from './objects.mjs';

const TINT = { shirts: '#d7c9b0', 'tees-polos': '#c9d0cd', knitwear: '#d9c8b2', outerwear: '#cfd2d0', trousers: '#d8d0c2', footwear: '#d9d4cc', accessories: '#cfc6b8' };
const isGarment = (p) => !!GARMENTS[p.art.shape];
// tops are drawn slim; a gentle horizontal stretch gives them natural body proportions (buttons are counter-scaled)
export const SX = { tee: 1.14, shirt: 1.14, polo: 1.14, sweater: 1.14, hoodie: 1.12, blazer: 1.12, overcoat: 1.12, jacket: 1.14, trousers: 1.08, jeans: 1.08, shorts: 1.08 };
export const KS = { shorts: 1.28 };   // shorts are drawn small; scale them up about the waistline
export const SXMAP = SX;
export const stretch = (S, sx, fn, k = 1) => { S.sx = sx * k; S.sy = k; S.add(`<g transform="translate(450 150) scale(${sx * k} ${k}) translate(-450 -150)">`); fn(); S.add('</g>'); S.sx = 1; S.sy = 1; };

export function studioBg(p) {
  const l = lum(p.art.fill);
  const base = l > 0.72 ? '#a9b3b8' : l < 0.32 ? '#ebe6dc' : '#ddd6ca';
  return mix(base, TINT[p.category] || '#d8d0c2', 0.25);
}
function hue(c) {
  const [r, g, b] = rgb(c).map((v) => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mx === mn) return -1;
  const d = mx - mn, h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}
/** a wall / arch colour that flatters the product */
export function accent(p) {
  const h = hue(p.art.fill), l = lum(p.art.fill);
  if (h >= 0 && ((h < 50 && l < 0.6) || h > 340)) return '#8fa28f';
  if (h >= 190 && h < 260) return '#cf9d78';
  if (h >= 70 && h < 170) return '#d8b99a';
  return l > 0.6 ? '#7f93a0' : '#cda47f';
}

// ------------------------------------------------------------------ props
export const wood = (S) => S.grad('wood', [[0, '#c59a68'], [0.5, '#a97a49'], [1, '#85592f']], { x1: 0, y1: 0, x2: 0, y2: 1 });
export function hanger(S, y, halfW) {
  const w = wood(S);
  const arm = `M450 ${y - 16} C395 ${y - 8} 300 ${y + 24} ${450 - halfW} ${y + 62} L${450 - halfW} ${y + 74} C300 ${y + 40} 395 ${y + 4} 450 ${y + 2}Z`;
  S.add(`<path d="${arm}" fill="url(#${w})" stroke="rgba(0,0,0,.4)"/><path d="${arm.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, a, b) => `${W - a} ${b}`)}" fill="url(#${w})" stroke="rgba(0,0,0,.4)"/>`);
  S.add(`<rect x="440" y="${y - 26}" width="20" height="14" rx="4" fill="#7e7e82"/><path d="M450 ${y - 26} L450 ${y - 56} C450 ${y - 82} 490 ${y - 82} 490 ${y - 56} C490 ${y - 40} 472 ${y - 38} 468 ${y - 48}" fill="none" stroke="#2c2c30" stroke-width="7" stroke-linecap="round"/><path d="M450 ${y - 26} L450 ${y - 56} C450 ${y - 82} 490 ${y - 82} 490 ${y - 56}" fill="none" stroke="#b8bcc2" stroke-width="2.4" stroke-linecap="round" transform="translate(-1.5 0)"/>`);
}
export function trouserBar(S) {
  const w = wood(S);
  S.add(`<rect x="262" y="104" width="376" height="20" rx="8" fill="url(#${w})" stroke="rgba(0,0,0,.4)"/><rect x="440" y="76" width="20" height="30" rx="4" fill="#7e7e82"/><path d="M450 80 L450 52 C450 28 490 28 490 52 C490 66 474 68 470 60" fill="none" stroke="#2c2c30" stroke-width="7" stroke-linecap="round"/>`);
  for (const x of [304, 596]) S.add(`<path d="M${x - 10} 122 L${x + 10} 122 L${x + 8} 170 L${x - 8} 170Z" fill="#9a9ea4" stroke="rgba(0,0,0,.45)"/><rect x="${x - 14}" y="152" width="28" height="12" rx="3" fill="#6e7278"/>`);
}

// ------------------------------------------------------------------ views
/** Full HTML page for one rendered view of a product. view: front | back | alt | detailA | detailB | styled */
export function productScene(p, view) {
  const garment = isGarment(p), art = p.art;
  const make = (S, v) => (garment ? GARMENTS[art.shape](S, art, v) : OBJECTS[art.shape](S, art, v, p));
  const S = new Svg();

  if (view === 'styled') return page(styled(S, p, garment, make).toString());

  const bg = studioBg(p);
  backdrop(S, bg, { glow: view.startsWith('detail') ? 0.3 : 0.42 });

  if (view === 'detailA' || view === 'detailB') {
    let info;
    const sx = garment ? SX[art.shape] || 1 : 1;
    const k = garment ? KS[art.shape] || 1 : 1;
    dropShadow(S, () => stretch(S, sx, () => { info = make(S, 'front'); }, k), { dy: 10, blur: 12, a: 0.2 });
    let [cx, cy, w] = view === 'detailA' ? info.zoomA : info.zoomB;
    cx = 450 + (cx - 450) * sx * k; cy = 150 + (cy - 150) * k; w *= sx * k;
    const h = w * (H / W);
    S.viewBox = `${cx - w / 2} ${cy - h / 2} ${w} ${h}`;
    return page(S.toString());
  }

  if (garment) {
    groundShadow(S, 450, art.shape === 'shorts' ? 900 : 1030, art.shape === 'shorts' ? 260 : 300, 26, 0.22);
    dropShadow(S, () => stretch(S, SX[art.shape] || 1, () => make(S, view === 'back' ? 'back' : 'front'), KS[art.shape] || 1), { dy: 20, blur: 18, a: 0.3 });
  } else {
    const v = view === 'alt' ? 'alt' : 'front';
    const fit = make(new Svg(), v).fit || { s: 1, tx: 0, ty: 0 };
    S.g(`transform="translate(${fit.tx} ${fit.ty}) scale(${fit.s})"`, () => make(S, v));
  }
  grain(S, 0.05);
  return page(S.toString());
}

function styled(S, p, garment, make) {
  const art = p.art, bg = studioBg(p), acc = accent(p), wall = mix(bg, acc, 0.35);
  backdrop(S, wall, { glow: 0.5, cy: 0.35 });
  const beam = S.grad('beam', [[0, '#fff', 0.5], [1, '#fff', 0]], { x1: 0, y1: 0, x2: 1, y2: 1 });
  S.add(`<g opacity=".9" filter="url(#${S.blur(18)})"><path d="M-40 -40 L420 -40 L900 760 L330 1000Z" fill="url(#${beam})"/></g>`);
  S.add(`<g opacity=".32" filter="url(#${S.blur(6)})"><path d="M120 -40 L168 -40 L610 1130 L560 1130Z" fill="#fff"/><path d="M250 -40 L298 -40 L740 1130 L690 1130Z" fill="#fff"/></g>`);

  if (garment) {
    const probe = GARMENTS[art.shape](new Svg(), art, 'front');
    const bar = ['trousers', 'jeans', 'shorts'].includes(art.shape);
    S.g('transform="translate(45 74) scale(.9)"', () => {
      stretch(S, SX[art.shape] || 1, () => {
        S.add(`<path d="${probe.d}" transform="translate(70 38)" fill="#1b1308" opacity=".2" filter="url(#${S.blur(14)})"/>`);
        if (bar) trouserBar(S); else hanger(S, probe.hang[0], probe.hang[1]);
        dropShadow(S, () => make(S, 'front'), { dy: 14, blur: 14, a: 0.26 });
      }, KS[art.shape] || 1);
    });
    grain(S, 0.05);
    return S;
  }

  const info = make(new Svg(), 'front');
  // arch + floor
  const gArch = S.grad('arch', [[0, '#fff', 0.22], [0.5, '#fff', 0], [1, '#000', 0.2]], { x1: 0, y1: 0, x2: 1, y2: 1 });
  S.add(`<path d="M110 1020 V430 A340 340 0 0 1 790 430 V1020Z" fill="#000" opacity=".18" filter="url(#${S.blur(16)})" transform="translate(16 18)"/><path d="M110 1020 V430 A340 340 0 0 1 790 430 V1020Z" fill="${acc}"/><path d="M110 1020 V430 A340 340 0 0 1 790 430 V1020Z" fill="url(#${gArch})"/>`);
  const floor = S.grad('floor', [[0, mix(wall, '#000', 0.08), 0.0], [0.08, mix(wall, '#000', 0.16), 1], [1, mix(wall, '#000', 0.3), 1]], { x1: 0, y1: 0, x2: 0, y2: 1 });
  S.add(`<rect x="-100" y="950" width="1100" height="260" fill="url(#${floor})"/>`);

  if (info.stage === 'plinth') {
    S.g('transform="translate(45 96) scale(.9)"', () => {
      const [gx, gy, rx] = info.ground;
      const pc = mix(acc, '#fff', 0.5), gp = S.grad('plinth', [[0, mix(pc, '#fff', 0.25)], [0.55, pc], [1, mix(pc, '#000', 0.28)]]);
      S.add(`<ellipse cx="${gx}" cy="${gy + 470}" rx="${rx - 10}" ry="40" fill="#000" opacity=".3" filter="url(#${S.blur(14)})"/><path d="M${gx - rx + 20} ${gy + 6} L${gx - rx + 20} ${gy + 440} A${rx - 20} 40 0 0 0 ${gx + rx - 20} ${gy + 440} L${gx + rx - 20} ${gy + 6}Z" fill="url(#${gp})"/><ellipse cx="${gx}" cy="${gy + 6}" rx="${rx - 20}" ry="34" fill="${mix(pc, '#fff', 0.35)}"/><ellipse cx="${gx}" cy="${gy + 6}" rx="${rx - 20}" ry="34" fill="none" stroke="rgba(0,0,0,.18)"/>`);
      make(S, 'front');
    });
  } else {
    S.g(`transform="translate(450 560) rotate(${art.shape === 'wallet' ? -8 : -12}) scale(${art.shape === 'wallet' ? 0.86 : 0.74}) translate(-450 -565)"`, () => make(S, 'front'));
  }
  grain(S, 0.05);
  return S;
}
