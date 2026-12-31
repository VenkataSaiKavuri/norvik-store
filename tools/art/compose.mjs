// Multi-product compositions for the site: hero rail, banners, story rack, outfit flat-lays, journal covers.
import { Svg, bbox, dropShadow, groundShadow, mix, lighten, darken, page } from './core.mjs';
import { GARMENTS } from './garments.mjs';
import { OBJECTS } from './objects.mjs';
import { hanger, SX, KS, stretch, wood } from './scenes.mjs';
import { PRODUCTS, LOOKS } from '../../src/catalog.js';
import { slugify } from '../../src/util.js';

export const bySlug = (slug) => PRODUCTS.find((p) => slugify(p.name) === slug);
const ANCHOR = { sneaker: [455, 610], loafer: [460, 660], watch: [450, 580], sunglasses: [450, 545], wallet: [450, 565] };

/** Draw one product centred at (x, y). hang:true hangs it from a rail at height y. */
export function item(S, p, { x, y, s = 1, rot = 0, hang = false, shadow = { dy: 16, blur: 16, a: 0.3 } }) {
  const art = p.art, shape = art.shape, garment = !!GARMENTS[shape];
  const probe = garment ? GARMENTS[shape](new Svg(), art, 'front') : OBJECTS[shape](new Svg(), art, 'front', p);
  let ox = 450, oy;
  if (garment) { const b = bbox(probe.d); oy = (b[1] + b[3]) / 2; if (hang) oy = probe.hang[0] - 82; } else [ox, oy] = ANCHOR[shape];
  S.g(`transform="translate(${x} ${y}) rotate(${rot}) scale(${s}) translate(${-ox} ${-oy})"`, () => {
    if (garment) {
      stretch(S, SX[shape] || 1, () => {
        if (hang) hanger(S, probe.hang[0], probe.hang[1]);
        dropShadow(S, () => GARMENTS[shape](S, art, 'front'), shadow);
      }, KS[shape] || 1);
    } else dropShadow(S, () => OBJECTS[shape](S, art, 'front', p), { dy: 10, blur: 12, a: 0.22 });
  });
}

function wall(S, w, h, color, { glow = 0.5, floorY = null, floor = '#b99d78' } = {}) {
  S.w = w; S.h = h;
  S.add(`<rect width="${w}" height="${h}" fill="${color}"/>`);
  const g = S.radial('wall' + color, [[0, '#fff', glow], [0.6, '#fff', 0], [1, '#000', 0.18]], { cx: 0.55, cy: 0.35, r: 0.85 });
  S.add(`<rect width="${w}" height="${h}" fill="url(#${g})"/>`);
  const beam = S.grad('beam', [[0, '#fff', 0.5], [1, '#fff', 0]], { x1: 0, y1: 0, x2: 1, y2: 1 });
  S.add(`<g opacity=".8" filter="url(#${S.blur(24)})"><path d="M${w * 0.1} -40 L${w * 0.55} -40 L${w * 1.0} ${h * 0.85} L${w * 0.45} ${h * 1.05}Z" fill="url(#${beam})"/></g>`);
  S.add(`<g opacity=".28" filter="url(#${S.blur(7)})"><path d="M${w * 0.2} -40 L${w * 0.23} -40 L${w * 0.72} ${h * 1.1} L${w * 0.69} ${h * 1.1}Z M${w * 0.3} -40 L${w * 0.33} -40 L${w * 0.82} ${h * 1.1} L${w * 0.79} ${h * 1.1}Z" fill="#fff"/></g>`);
  if (floorY) {
    const f = S.grad('floor' + floor, [[0, darken(floor, 0.1)], [1, darken(floor, 0.32)]], { x1: 0, y1: 0, x2: 0, y2: 1 });
    S.add(`<rect y="${floorY}" width="${w}" height="${h - floorY}" fill="url(#${f})"/><rect y="${floorY - 3}" width="${w}" height="6" fill="#000" opacity=".12" filter="url(#${S.blur(3)})"/>`);
    for (let x = -40; x < w; x += 190) S.add(`<path d="M${x} ${floorY} L${x - 60} ${h}" stroke="#000" stroke-opacity=".08" stroke-width="2"/>`);
  }
}
function rail(S, x1, x2, y) {
  const g = S.grad('pipe', [[0, '#d8dadd'], [0.4, '#8c9096'], [1, '#4d5055']], { x1: 0, y1: 0, x2: 0, y2: 1 });
  S.add(`<rect x="${x1}" y="${y - 6}" width="${x2 - x1}" height="12" rx="6" fill="url(#${g})"/><rect x="${x1}" y="${y + 6}" width="${x2 - x1}" height="14" fill="#000" opacity=".12" filter="url(#${S.blur(5)})"/>`);
  for (const x of [x1 + 6, x2 - 6]) S.add(`<rect x="${x - 4}" y="-20" width="8" height="${y + 14}" fill="url(#${g})" opacity=".9"/><rect x="${x - 12}" y="${y - 12}" width="24" height="24" rx="6" fill="#6b6f75"/>`);
}
const grain = (S, w, h, a = 0.05) => S.add(`<rect width="${w}" height="${h}" filter="url(#${S.noise(0.9, 2, 21, 'dark')})" opacity="${a}"/>`);
const finish = (S, w, h) => { grain(S, w, h); return { html: page(S.toString()), w, h }; };

// ------------------------------------------------------------------ compositions
export function hero() {
  const S = new Svg(), w = 1600, h = 900;
  wall(S, w, h, '#dccbb0', { floorY: 790, floor: '#c0a47f' });
  rail(S, 640, 1640, 150);
  const rowItems = [['cable-knit', 850], ['oxford', 1030], ['unstructured', 1210], ['wool-blend-overcoat', 1395]];
  const names = { 'cable-knit': 'cable-knit-sweater', oxford: 'oxford-button-down-shirt', unstructured: 'unstructured-wool-blazer', 'wool-blend-overcoat': 'wool-blend-overcoat' };
  for (const [k, x] of rowItems) item(S, bySlug(names[k]), { x, y: 150, s: 0.52, hang: true });
  S.add(`<ellipse cx="1190" cy="838" rx="300" ry="22" fill="#000" opacity=".25" filter="url(#${S.blur(14)})"/>`);
  item(S, bySlug('leather-court-sneakers'), { x: 980, y: 800, s: 0.4 });
  item(S, bySlug('suede-penny-loafers'), { x: 1320, y: 806, s: 0.4 });
  return finish(S, w, h);
}

export function bannerNew() {
  const S = new Svg(), w = 900, h = 1000;
  wall(S, w, h, '#d8b89a', { floorY: 880, floor: '#b89870' });
  rail(S, 30, 870, 120);
  item(S, bySlug('linen-camp-collar-shirt'), { x: 210, y: 120, s: 0.62, hang: true });
  item(S, bySlug('pique-polo'), { x: 690, y: 120, s: 0.62, hang: true });
  item(S, bySlug('linen-summer-blazer'), { x: 450, y: 120, s: 0.66, hang: true });
  S.add(`<ellipse cx="450" cy="936" rx="260" ry="20" fill="#000" opacity=".25" filter="url(#${S.blur(12)})"/>`);
  item(S, bySlug('canvas-low-tops'), { x: 450, y: 905, s: 0.36 });
  return finish(S, w, h);
}

export function bannerKit() {
  const S = new Svg(), w = 900, h = 1000;
  wall(S, w, h, '#c9a98c', { glow: 0.45 });
  // arch panel
  const arch = S.grad('archk', [[0, '#fff', 0.2], [0.6, '#fff', 0], [1, '#000', 0.22]], { x1: 0, y1: 0, x2: 1, y2: 1 });
  S.add(`<path d="M120 1000 V400 A330 330 0 0 1 780 400 V1000Z" fill="#8fa28f"/><path d="M120 1000 V400 A330 330 0 0 1 780 400 V1000Z" fill="url(#${arch})"/>`);
  S.add(`<rect y="840" width="900" height="160" fill="#a98763" opacity=".85"/><rect y="836" width="900" height="8" fill="#000" opacity=".1" filter="url(#${S.blur(3)})"/>`);
  item(S, bySlug('leather-court-sneakers'), { x: 450, y: 560, s: 0.62 });
  item(S, bySlug('field-watch-40-mm'), { x: 190, y: 700, s: 0.46, rot: -16 });
  item(S, bySlug('leather-bifold-wallet'), { x: 715, y: 735, s: 0.5, rot: 10 });
  item(S, bySlug('aviator-sunglasses'), { x: 450, y: 800, s: 0.5 });
  return finish(S, w, h);
}

export function story() {
  const S = new Svg(), w = 900, h = 1100;
  wall(S, w, h, '#d4cbbc', { floorY: 1010, floor: '#b49c7a' });
  const rows = [[120, ['shirt:oxford-button-down-shirt', 'polo:pique-polo', 'tee:heavyweight-crew-tee', 'sw:merino-crewneck-sweater']], [560, ['hd:essential-zip-hoodie', 'bl:unstructured-wool-blazer', 'jk:washed-denim-trucker-jacket', 'sh:brushed-flannel-overshirt']]];
  for (const [y, list] of rows) {
    rail(S, 20, 880, y);
    list.forEach((e, i) => item(S, bySlug(e.split(':')[1]), { x: 150 + i * 200, y, s: 0.4, hang: true }));
  }
  S.add(`<ellipse cx="450" cy="1050" rx="330" ry="20" fill="#000" opacity=".25" filter="url(#${S.blur(12)})"/>`);
  item(S, bySlug('suede-penny-loafers'), { x: 250, y: 1020, s: 0.3 });
  item(S, bySlug('leather-court-sneakers'), { x: 640, y: 1016, s: 0.3 });
  return finish(S, w, h);
}

const LAYOUT = {
  A: [{ x: 450, y: 340, s: 0.64 }, { x: 450, y: 810, s: 0.56 }, { x: 175, y: 955, s: 0.34 }, { x: 775, y: 380, s: 0.4 }],
  B: [{ x: 330, y: 400, s: 0.66 }, { x: 650, y: 300, s: 0.5 }, { x: 600, y: 800, s: 0.55 }, { x: 200, y: 960, s: 0.36 }],
};
export function look(i) {
  const L = LOOKS[i], S = new Svg(), w = 900, h = 1125;
  wall(S, w, h, L.bg, { glow: 0.45 });
  const order = L.layout === 'A' ? [3, 0, 1, 2] : [0, 2, 1, 3];   // draw back-to-front
  const prods = L.slugs.map(bySlug);
  for (const k of order) item(S, prods[k], { ...LAYOUT[L.layout][k] });
  return finish(S, w, h);
}

function tape(S, x, y, len, rot) {
  const g = S.grad('tape', [[0, '#f6d44a'], [1, '#d6ac1c']], { x1: 0, y1: 0, x2: 0, y2: 1 });
  let ticks = '';
  for (let i = 0; i <= len / 8; i++) { const big = i % 10 === 0; ticks += `<path d="M${i * 8} 0 L${i * 8} ${big ? 22 : i % 5 === 0 ? 15 : 9}" stroke="#2a2410" stroke-width="${big ? 2 : 1}"/>${big && i < len / 8 ? `<text x="${i * 8 + 3}" y="38" font-family="Poppins" font-size="12" font-weight="600" fill="#2a2410">${i / 10 * 10}</text>` : ''}`; }
  S.add(`<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="0" y="6" width="${len}" height="46" fill="#000" opacity=".25" filter="url(#${S.blur(6)})"/><rect width="${len}" height="46" rx="3" fill="url(#${g})" stroke="rgba(0,0,0,.35)"/>${ticks}</g>`);
}
export function journal(n) {
  const S = new Svg(), w = 1200, h = 800;
  if (n === 0) {
    wall(S, w, h, '#b9c6b3', { floorY: 700, floor: '#b49872' });
    rail(S, 120, 1100, 120);
    ['linen-camp-collar-shirt', 'linen-summer-blazer', 'linen-drawstring-shorts', 'pima-pocket-tee'].forEach((s, i) => { const p = bySlug(s); if (GARMENTS[p.art.shape] && p.art.shape !== 'shorts') item(S, p, { x: 260 + i * 240, y: 120, s: 0.5, hang: true }); });
    item(S, bySlug('linen-drawstring-shorts'), { x: 960, y: 420, s: 0.5 });
  } else if (n === 1) {
    wall(S, w, h, '#d9ccb6');
    item(S, bySlug('oxford-button-down-shirt'), { x: 470, y: 420, s: 0.82 });
    tape(S, 120, 560, 980, -9);
    item(S, bySlug('field-watch-40-mm'), { x: 1040, y: 330, s: 0.42, rot: 12 });
  } else {
    wall(S, w, h, '#d2c3ad', { floorY: 640, floor: '#bba07c' });
    item(S, bySlug('cable-knit-sweater'), { x: 330, y: 360, s: 0.62 });
    item(S, bySlug('straight-fit-denim'), { x: 700, y: 380, s: 0.58 });
    item(S, bySlug('leather-court-sneakers'), { x: 1000, y: 600, s: 0.4 });
    item(S, bySlug('leather-bifold-wallet'), { x: 905, y: 330, s: 0.38, rot: -8 });
  }
  return finish(S, w, h);
}
