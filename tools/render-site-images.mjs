// Renders the banner / lookbook / journal images:  node tools/render-site-images.mjs [--only=hero,look-1]
import fs from 'node:fs';
import path from 'node:path';
import { openBrowser } from './art/core.mjs';
import * as C from './art/compose.mjs';

const out = path.resolve(import.meta.dirname, '..', 'public', 'img', 'site');
fs.mkdirSync(out, { recursive: true });
const only = (process.argv.find((a) => a.startsWith('--only=')) || '').split('=')[1]?.split(',') || [];
const jobs = [['hero', C.hero], ['banner-new', C.bannerNew], ['banner-kit', C.bannerKit], ['story', C.story],
  ...[0, 1, 2, 3, 4, 5].map((i) => [`look-${i + 1}`, () => C.look(i)]), ...[0, 1, 2].map((i) => [`journal-${i + 1}`, () => C.journal(i)])];

const browser = await openBrowser();
try {
  for (const [name, fn] of jobs) {
    if (only.length && !only.includes(name)) continue;
    const { html, w, h } = fn();
    fs.writeFileSync(path.join(out, `${name}.jpg`), await browser.shot(html, { width: w, height: h, quality: 85 }));
    console.log(name, `${w}x${h}`);
  }
} finally { await browser.close(); }
