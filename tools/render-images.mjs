// Renders the product galleries:  node tools/render-images.mjs [--only=slug,slug] [--views=front,back] [--out=dir]
// Needs Edge or Chrome installed (used headless to capture the artwork). The finished JPEGs are already in public/img/p,
// so you only need this if you change the catalogue artwork. To use real photos instead, just replace the files.
import fs from 'node:fs';
import path from 'node:path';
import { PRODUCTS } from '../src/catalog.js';
import { slugify } from '../src/util.js';
import { openBrowser } from './art/core.mjs';
import { productScene } from './art/scenes.mjs';
import { slideScene } from './art/slides.mjs';

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] || d;
const only = arg('only', '').split(',').filter(Boolean);
const out = path.resolve(arg('out', path.join(import.meta.dirname, '..', 'public', 'img', 'p')));
const GARMENT_VIEWS = ['front', 'back', 'detailA', 'detailB', 'styled'];
const OBJECT_VIEWS = ['front', 'alt', 'detailA', 'detailB', 'styled'];
const SLIDES = ['size', 'features', 'care'];
const GARMENTS = new Set(['tee', 'shirt', 'polo', 'sweater', 'hoodie', 'blazer', 'overcoat', 'jacket', 'trousers', 'jeans', 'shorts']);
const wanted = arg('views', '').split(',').filter(Boolean);

const browser = await openBrowser();
let n = 0;
try {
  for (const p of PRODUCTS) {
    const slug = slugify(p.name);
    if (only.length && !only.some((o) => slug.includes(o))) continue;
    const dir = path.join(out, slug);
    fs.mkdirSync(dir, { recursive: true });
    const views = GARMENTS.has(p.art.shape) ? GARMENT_VIEWS : OBJECT_VIEWS;
    const jobs = [...views.map((v, i) => ({ name: v, no: i + 1, html: () => productScene(p, v) })), ...SLIDES.map((v, i) => ({ name: v, no: 6 + i, html: () => slideScene(p, v) }))];
    for (const j of jobs) {
      if (wanted.length && !wanted.includes(j.name)) continue;
      const buf = await browser.shot(j.html());
      fs.writeFileSync(path.join(dir, `${j.no}.jpg`), buf);
      n++;
    }
    console.log(`${slug}  ✓`);
  }
} finally {
  await browser.close();
}
console.log(`rendered ${n} images -> ${out}`);
