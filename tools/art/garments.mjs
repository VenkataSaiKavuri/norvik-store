// Garment drawings. Each function paints one garment into an Svg and returns
//   { d: silhouette path, zoomA: [cx, cy, width], zoomB: [cx, cy, width], hang: [y, halfWidth] }
import { Svg, fabric, stitch, button, bbox, outline, mirrorD, L, Q, C, mix, lighten, darken, lum, texture, W } from './core.mjs';

// ------------------------------------------------------------------ shared pieces
/** A band of fabric (rib, cuff, hem) painted along a stroke, clipped to the garment body. */
function band(S, bodyD, strokeD, w, fill, tex, o = {}) {
  const clip = S.id('c'), mask = S.id('m'), b0 = bbox(strokeD), b = [b0[0] - w, b0[1] - w, b0[2] + w, b0[3] + w];
  const hx = S.grad('shadeH', [[0, '#000', 0.34], [0.1, '#000', 0.1], [0.36, '#fff', 0.1], [0.62, '#fff', 0], [0.9, '#000', 0.12], [1, '#000', 0.38]]);
  S.add(`<clipPath id="${clip}"><path d="${bodyD}"/></clipPath><mask id="${mask}" maskUnits="userSpaceOnUse" x="-100" y="-100" width="1100" height="1300"><path d="${strokeD}" fill="none" stroke="#fff" stroke-width="${w}"/></mask>` +
    `<g clip-path="url(#${clip})"><g mask="url(#${mask})"><rect x="${b[0]}" y="${b[1]}" width="${b[2] - b[0]}" height="${b[3] - b[1]}" fill="${fill}"/>${texture(S, tex, b, o)}` +
    `<rect x="${b[0]}" y="${b[1]}" width="${b[2] - b[0]}" height="${b[3] - b[1]}" fill="url(#${hx})" opacity="${o.shade ?? 0.8}"/></g></g>`);
}
const sh = (S, d, c = '#000', a = 0.2, blur = 6) => S.add(`<path d="${d}" fill="${c}" opacity="${a}" filter="url(#${S.blur(blur)})"/>`);
const line = (S, d, c = 'rgba(0,0,0,.35)', w = 1.6) => S.add(`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`);

/** The dark inside/back of a neck opening, drawn before the collar. */
function innerNeck(S, ny, c1, c2, nx, nyTop, fill, rise = 28) {
  const m = (p) => [W - p[0], p[1]];
  const d = `M${nx} ${nyTop} Q450 ${nyTop - rise} ${W - nx} ${nyTop} C${m(c2).join(' ')} ${m(c1).join(' ')} 450 ${ny} C${c1.join(' ')} ${c2.join(' ')} ${nx} ${nyTop}Z`;
  fabric(S, d, { fill, tex: 'twill', shade: 0.9, stroke: 'rgba(0,0,0,.3)' });
  S.add(`<path d="${d}" fill="#000" opacity=".22"/>`);
}

const symFolds = (list) => list.flatMap((f) => [f, { ...f, d: mirrorD(f.d) }]);

// ------------------------------------------------------------------ TEE
export function tee(S, a, view = 'front') {
  const front = view === 'front', ny = front ? 210 : 172;
  const c1 = [420, ny], c2 = [394, ny - 20];
  const d = outline([450, ny], [C(...c1, ...c2, 385, 152), L(248, 192), L(120, 322), L(182, 392), L(270, 340), C(262, 480, 266, 700, 258, 905), Q(350, 915, 450, 916)]);
  const hem = 'M200 880 L700 880';
  if (front) innerNeck(S, ny, c1, c2, 385, 152, darken(a.fill, 0.35));
  else innerNeck(S, 160, [420, 160], [394, 150], 385, 152, darken(a.fill, 0.35), 8);
  fabric(S, d, {
    fill: a.fill, tex: a.pattern || 'jersey', shade: 1,
    folds: symFolds([{ d: 'M300 360 C330 450 340 560 332 700', w: 14, a: 0.12 }, { d: 'M205 345 C240 372 262 372 272 342', w: 10, a: 0.18 }, { d: 'M320 800 C380 820 520 820 580 800', w: 10, a: 0.1 }, { d: 'M312 470 C336 520 340 540 334 560', w: 10, c: '#fff', a: 0.1 }]),
  });
  // sleeve hems + body hem (turned and stitched)
  band(S, d, 'M120 322 L182 392', 46, a.fill, 'jersey', { shade: 0.7 }); band(S, d, mirrorD('M120 322 L182 392'), 46, a.fill, 'jersey', { shade: 0.7 });
  stitch(S, 'M138 336 L192 396', { c: 'rgba(255,255,255,.35)' }); stitch(S, mirrorD('M138 336 L192 396'), { c: 'rgba(255,255,255,.35)' });
  stitch(S, 'M259 882 Q350 892 450 893 Q550 892 641 882', { c: 'rgba(255,255,255,.35)' });
  stitch(S, 'M248 192 C262 240 268 300 270 340', { c: 'rgba(255,255,255,.28)' }); stitch(S, mirrorD('M248 192 C262 240 268 300 270 340'), { c: 'rgba(255,255,255,.28)' });
  // ribbed collar
  const neck = front ? `M385 152 C392 190 420 210 450 210 C480 210 508 190 515 152` : 'M385 152 C410 168 490 168 515 152';
  band(S, d, neck, 34, darken(a.fill, 0.06), 'jersey', { shade: 1 });
  stitch(S, front ? 'M385 168 C396 204 420 226 450 226 C480 226 504 204 515 168' : 'M388 170 C412 186 488 186 512 170', { c: 'rgba(255,255,255,.3)', dash: '5 4' });
  if (a.pocket && front) {
    const pd = 'M512 330 L596 330 L596 408 Q596 420 584 420 L524 420 Q512 420 512 408Z';
    sh(S, 'M516 340 L600 340 L600 424 L520 428Z', '#000', 0.25, 4);
    fabric(S, pd, { fill: a.fill, tex: a.pattern || 'jersey', shade: 0.6 });
    stitch(S, 'M518 336 L590 336 L590 406 Q590 414 582 414 L526 414 Q518 414 518 406Z', { c: 'rgba(255,255,255,.35)', dash: '4 3' });
  }
  if (!front) { stitch(S, 'M360 168 C420 190 480 190 540 168', { c: 'rgba(255,255,255,.2)' }); line(S, 'M388 156 C410 172 490 172 512 156', 'rgba(0,0,0,.25)', 1.2); }
  return { d, zoomA: [450, 240, 340], zoomB: [330, 880, 360], hang: [152, 200] };
}

// ------------------------------------------------------------------ SHIRT
export function shirt(S, a, view = 'front') {
  const front = view === 'front', camp = a.collar === 'camp', long = a.sleeves !== 'short';
  const ny = camp ? 252 : 204;
  const c1 = camp ? [432, ny] : [430, ny], c2 = camp ? [412, 206] : [404, 188];
  const sleeve = long
    ? [C(206, 300, 150, 520, 120, 768), L(200, 792), C(218, 650, 250, 490, 272, 352)]
    : [L(128, 334), L(198, 404), L(272, 352)];
  const d = outline([450, front ? ny : 178], [C(...(front ? c1 : [430, 178]), ...(front ? c2 : [404, 170]), 388, 156), L(252, 196), ...sleeve, C(266, 540, 270, 760, 264, 925), Q(340, 950, 450, 944)]);
  if (front) innerNeck(S, ny, c1, c2, 388, 156, darken(a.fill, 0.38), camp ? 26 : 24);
  const folds = symFolds([
    { d: 'M312 420 C336 520 340 600 328 720', w: 16, a: 0.11 }, { d: 'M300 760 C380 782 520 782 600 760', w: 12, a: 0.08 },
    { d: 'M322 520 C340 580 344 620 338 660', w: 12, c: '#fff', a: 0.09 }, { d: 'M258 380 C270 420 276 460 272 500', w: 12, a: 0.14 },
    ...(long ? [{ d: 'M200 420 C186 520 168 620 150 700', w: 18, a: 0.14 }, { d: 'M236 470 C226 540 208 600 190 640', w: 14, c: '#fff', a: 0.08 }, { d: 'M180 585 C198 600 214 604 232 596', w: 10, a: 0.16 }] : []),
  ]);
  fabric(S, d, { fill: a.fill, tex: a.pattern || 'poplin', plaid: a.plaid, shade: 1, folds });
  stitch(S, 'M252 196 C268 250 272 300 272 352', { c: 'rgba(255,255,255,.28)' }); stitch(S, mirrorD('M252 196 C268 250 272 300 272 352'), { c: 'rgba(255,255,255,.28)' });
  stitch(S, 'M268 904 Q340 930 450 924 Q560 930 632 904', { c: 'rgba(255,255,255,.28)' });

  if (long) {            // cuffs
    const cuffL = 'M118 736 L204 758', cuffR = mirrorD(cuffL);
    band(S, d, 'M120 770 L200 792', 100, lighten(a.fill, 0.02), a.pattern || 'poplin', { plaid: a.plaid, shade: 0.8 }); band(S, d, mirrorD('M120 770 L200 792'), 100, lighten(a.fill, 0.02), a.pattern || 'poplin', { plaid: a.plaid, shade: 0.8 });
    line(S, 'M124 738 L206 762'); line(S, mirrorD('M124 738 L206 762'));
    stitch(S, 'M128 748 L204 770', { c: 'rgba(255,255,255,.3)' }); stitch(S, mirrorD('M128 748 L204 770'), { c: 'rgba(255,255,255,.3)' });
    if (front) { button(S, 152, 770, 8, '#efe8d8'); button(S, W - 152, 770, 8, '#efe8d8'); }
  } else {
    band(S, d, 'M128 334 L198 404', 40, a.fill, a.pattern || 'poplin', { shade: 0.7 }); band(S, d, mirrorD('M128 334 L198 404'), 40, a.fill, a.pattern || 'poplin', { shade: 0.7 });
    stitch(S, 'M144 346 L204 408', { c: 'rgba(255,255,255,.3)' }); stitch(S, mirrorD('M144 346 L204 408'), { c: 'rgba(255,255,255,.3)' });
  }

  if (front) {
    // placket
    const pk = 'M434 240 L466 240 L466 946 L434 946Z';
    fabric(S, pk, { fill: lighten(a.fill, 0.03), tex: a.pattern || 'poplin', plaid: a.plaid, shade: 0.5, stroke: 'rgba(0,0,0,.28)' });
    stitch(S, 'M438 240 L438 942', { c: 'rgba(255,255,255,.3)', dash: '6 4' }); stitch(S, 'M462 240 L462 942', { c: 'rgba(255,255,255,.3)', dash: '6 4' });
    const tone = lum(a.fill) < 0.3 ? '#d8d2c4' : '#eee7d8';
    for (const y of camp ? [312, 404, 496, 588, 680, 772, 864] : [292, 384, 476, 568, 660, 752, 844, 912]) button(S, 450, y, 9.5, tone);
    // pocket(s)
    const pockets = a.flapPockets ? [[318, 338], [510, 338]] : a.pocket ? [[512, 340]] : [];
    for (const [px, py] of pockets) {
      const pd = `M${px} ${py} L${px + 82} ${py} L${px + 82} ${py + 70} Q${px + 82} ${py + 86} ${px + 41} ${py + 96} Q${px} ${py + 86} ${px} ${py + 70}Z`;
      sh(S, `M${px + 4} ${py + 10} L${px + 88} ${py + 10} L${px + 88} ${py + 86} L${px + 4} ${py + 96}Z`, '#000', 0.28, 4);
      fabric(S, pd, { fill: a.fill, tex: a.pattern || 'poplin', plaid: a.plaid, shade: 0.55 });
      stitch(S, `M${px + 6} ${py + 6} L${px + 76} ${py + 6} L${px + 76} ${py + 68} Q${px + 76} ${py + 80} ${px + 41} ${py + 88} Q${px + 6} ${py + 80} ${px + 6} ${py + 68}Z`, { c: 'rgba(255,255,255,.3)', dash: '4 3' });
      if (a.flapPockets) {
        const fd = `M${px - 2} ${py - 4} L${px + 84} ${py - 4} L${px + 84} ${py + 34} L${px + 41} ${py + 42} L${px - 2} ${py + 34}Z`;
        sh(S, `M${px} ${py + 6} L${px + 86} ${py + 6} L${px + 86} ${py + 46} L${px + 41} ${py + 54} L${px} ${py + 46}Z`, '#000', 0.32, 4);
        fabric(S, fd, { fill: a.fill, tex: a.pattern, plaid: a.plaid, shade: 0.7 });
        button(S, px + 41, py + 24, 6.5, '#d8cfb8');
      }
    }
    // collar
    const stand = 'M386 154 C412 128 488 128 514 154 L518 180 C488 152 412 152 382 180Z';
    fabric(S, stand, { fill: a.fill, tex: a.pattern || 'poplin', plaid: a.plaid, shade: 0.6 });
    const leaf = camp
      ? 'M452 270 L362 316 C332 280 318 224 338 180 C366 170 398 164 424 156 C428 204 440 244 452 270Z'
      : 'M452 232 L370 276 C350 248 338 218 340 194 C358 168 376 154 392 148 C410 174 432 208 452 232Z';
    const leafR = mirrorD(leaf);
    for (const ld of [leaf, leafR]) {
      sh(S, ld, '#000', 0.3, 7);
      fabric(S, ld, { fill: lighten(a.fill, 0.04), tex: a.pattern || 'poplin', plaid: a.plaid, shade: 0.75, folds: [{ d: 'M360 200 L420 180', w: 10, a: 0.08 }] });
    }
    stitch(S, camp ? 'M360 306 C336 272 326 226 344 188' : 'M368 268 C354 244 346 218 348 198', { c: 'rgba(255,255,255,.35)', dash: '4 3' });
    stitch(S, mirrorD(camp ? 'M360 306 C336 272 326 226 344 188' : 'M368 268 C354 244 346 218 348 198'), { c: 'rgba(255,255,255,.35)', dash: '4 3' });
    if (a.collar === 'button-down') { button(S, 378, 262, 5, '#efe8d8', 2); button(S, W - 378, 262, 5, '#efe8d8', 2); }
  } else {
    // back: yoke seam, box pleat, back collar
    line(S, 'M262 252 C340 286 560 286 638 252', 'rgba(0,0,0,.3)', 1.4); stitch(S, 'M262 258 C340 292 560 292 638 258', { c: 'rgba(255,255,255,.3)', dash: '5 4' });
    line(S, 'M430 292 L430 330', 'rgba(0,0,0,.22)', 1.2); line(S, 'M470 292 L470 330', 'rgba(0,0,0,.22)', 1.2);
    sh(S, 'M436 296 C440 400 440 600 436 800 L464 800 C460 600 460 400 464 296Z', '#000', 0.06, 8);
    const back = 'M384 156 C412 120 488 120 516 156 L522 196 C490 170 410 170 378 196Z';
    fabric(S, back, { fill: lighten(a.fill, 0.03), tex: a.pattern || 'poplin', plaid: a.plaid, shade: 0.8 });
    stitch(S, 'M388 168 C414 138 486 138 512 168', { c: 'rgba(255,255,255,.3)', dash: '4 3' });
  }
  return { d, zoomA: [450, 250, 340], zoomB: long ? [200, 700, 360] : [330, 900, 360], hang: [156, 200] };
}

// ------------------------------------------------------------------ POLO
export function polo(S, a, view = 'front') {
  const front = view === 'front', ny = 268;
  const c1 = [438, ny], c2 = [408, 214];
  const d = outline([450, front ? ny : 172], [C(...(front ? c1 : [420, 172]), ...(front ? c2 : [396, 166]), 388, 156), L(248, 194), L(120, 326), L(184, 398), L(270, 346), C(262, 480, 266, 700, 258, 905), Q(350, 922, 450, 922)]);
  if (front) innerNeck(S, ny, c1, c2, 388, 156, darken(a.fill, 0.4), 26);
  fabric(S, d, { fill: a.fill, tex: a.pattern || 'pique', shade: 1, folds: symFolds([{ d: 'M300 380 C330 460 340 560 332 700', w: 14, a: 0.12 }, { d: 'M205 350 C240 376 262 376 272 346', w: 10, a: 0.18 }, { d: 'M322 805 C380 825 520 825 578 805', w: 10, a: 0.1 }]) });
  band(S, d, 'M120 326 L184 398', 50, darken(a.fill, 0.05), 'jersey', { shade: 0.7 }); band(S, d, mirrorD('M120 326 L184 398'), 50, darken(a.fill, 0.05), 'jersey', { shade: 0.7 });
  stitch(S, 'M134 338 L194 402', { c: 'rgba(255,255,255,.3)' }); stitch(S, mirrorD('M134 338 L194 402'), { c: 'rgba(255,255,255,.3)' });
  stitch(S, 'M248 194 C262 240 268 300 270 346', { c: 'rgba(255,255,255,.25)' }); stitch(S, mirrorD('M248 194 C262 240 268 300 270 346'), { c: 'rgba(255,255,255,.25)' });
  // side vents + hem
  line(S, 'M262 880 L262 922', 'rgba(0,0,0,.3)', 1.2); line(S, 'M638 880 L638 922', 'rgba(0,0,0,.3)', 1.2);
  stitch(S, 'M260 896 Q350 906 450 906 Q550 906 640 896', { c: 'rgba(255,255,255,.28)' });
  const tone = lum(a.fill) < 0.3 ? '#e4ddcc' : '#2a2a2a';
  if (front) {
    const pk = 'M426 262 L474 262 L474 440 L426 440Z';
    fabric(S, pk, { fill: lighten(a.fill, 0.02), tex: a.pattern || 'pique', shade: 0.5, stroke: 'rgba(0,0,0,.3)' });
    stitch(S, 'M431 266 L431 436', { c: 'rgba(255,255,255,.35)', dash: '5 4' }); stitch(S, 'M469 266 L469 436', { c: 'rgba(255,255,255,.35)', dash: '5 4' });
    button(S, 450, 300, 8.5, tone, 4); button(S, 450, 372, 8.5, tone, 4);
    const stand = 'M386 156 C412 130 488 130 514 156 L518 182 C488 154 412 154 382 182Z';
    fabric(S, stand, { fill: darken(a.fill, 0.04), tex: 'jersey', shade: 0.7 });
    const leaf = 'M452 252 L382 290 C350 262 340 214 360 174 C380 152 404 146 422 152 C426 196 438 228 452 252Z';
    for (const ld of [leaf, mirrorD(leaf)]) { sh(S, ld, '#000', 0.3, 7); fabric(S, ld, { fill: darken(a.fill, 0.03), tex: a.knit ? 'knit' : 'jersey', shade: 0.8 }); }
    stitch(S, 'M376 282 C352 258 348 218 364 184', { c: 'rgba(255,255,255,.3)', dash: '4 3' }); stitch(S, mirrorD('M376 282 C352 258 348 218 364 184'), { c: 'rgba(255,255,255,.3)', dash: '4 3' });
  } else {
    const back = 'M384 158 C412 124 488 124 516 158 L522 196 C490 172 410 172 378 196Z';
    fabric(S, back, { fill: darken(a.fill, 0.03), tex: 'jersey', shade: 0.8 });
  }
  return { d, zoomA: [450, 270, 330], zoomB: [330, 880, 360], hang: [156, 200] };
}

// ------------------------------------------------------------------ cable columns (sweater)
function cablePattern(S, fill) {
  return S.def('cable' + fill, (id) => {
    const pts = (sx) => { let p = ''; for (let y = 0; y <= 200; y += 4) p += `${y ? 'L' : 'M'}${(40 + sx * 20 * Math.sin((y / 100) * Math.PI * 2)).toFixed(1)} ${y} `; return p; };
    const strand = (sx, clip = '') => `<g ${clip} fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${pts(sx)}" stroke="#000" stroke-opacity=".5" stroke-width="25" transform="translate(1.5 2)"/><path d="${pts(sx)}" stroke="${fill}" stroke-width="21"/><path d="${pts(sx)}" stroke="#fff" stroke-opacity=".28" stroke-width="6" transform="translate(-3.5 0)"/><path d="${pts(sx)}" stroke="#000" stroke-opacity=".14" stroke-width="3" transform="translate(5 0)"/></g>`;
    return `<pattern id="${id}" width="80" height="200" patternUnits="userSpaceOnUse"><clipPath id="${id}a"><rect x="0" y="50" width="80" height="50"/><rect x="0" y="150" width="80" height="50"/></clipPath>${strand(-1)}${strand(1)}${strand(-1, `clip-path="url(#${id}a)"`)}</pattern>`;
  });
}

// ------------------------------------------------------------------ SWEATER
export function sweater(S, a, view = 'front') {
  const front = view === 'front', ny = front ? 202 : 170;
  const c1 = [420, ny], c2 = [394, ny - 20];
  const d = outline([450, ny], [C(...c1, ...c2, 382, 150), L(238, 190), C(194, 300, 150, 520, 128, 792), L(208, 808), C(224, 660, 250, 500, 270, 358), C(262, 560, 268, 790, 262, 950), Q(350, 962, 450, 962)]);
  if (front) innerNeck(S, ny, c1, c2, 382, 150, darken(a.fill, 0.38), 26);
  const rib = darken(a.fill, 0.05);
  fabric(S, d, { fill: a.fill, tex: 'knit', shade: 1, folds: symFolds([{ d: 'M300 380 C330 470 340 600 330 740', w: 16, a: 0.12 }, { d: 'M196 430 C186 540 168 640 150 740', w: 18, a: 0.14 }, { d: 'M318 560 C338 620 342 660 336 700', w: 12, c: '#fff', a: 0.08 }, { d: 'M184 600 C202 616 220 618 238 608', w: 10, a: 0.14 }]) });
  if (a.cable) {
    const cp = cablePattern(S, a.fill);
    for (const [cx, w] of [[450, 92], [334, 46], [566, 46]]) {
      const x = cx - w / 2;
      S.add(`<clipPath id="cc${cx}"><path d="${d}"/></clipPath><g clip-path="url(#cc${cx})"><rect x="${x}" y="250" width="${w}" height="640" fill="${darken(a.fill, 0.12)}" opacity=".5"/><rect x="${cx - 40}" y="250" width="80" height="640" fill="url(#${cp})" ${w < 80 ? `transform="translate(0 0)" clip-path="inset(0 ${(80 - w) / 2}px)"` : ''}/></g>`);
      S.add(`<path d="M${x} 250 L${x} 890 M${x + w} 250 L${x + w} 890" stroke="#000" stroke-opacity=".22" stroke-width="2"/>`);
    }
  }
  // ribbed neck, cuffs and hem
  band(S, d, 'M190 962 L710 962', 124, rib, 'jersey', { shade: 0.9 });
  band(S, d, 'M128 792 L208 808', 100, rib, 'jersey', { shade: 0.9 }); band(S, d, mirrorD('M128 792 L208 808'), 100, rib, 'jersey', { shade: 0.9 });
  line(S, 'M262 900 Q350 904 450 904 Q550 904 638 900', 'rgba(0,0,0,.35)', 1.6); line(S, 'M134 748 L212 764', 'rgba(0,0,0,.3)', 1.5); line(S, mirrorD('M134 748 L212 764'), 'rgba(0,0,0,.3)', 1.5);
  band(S, d, front ? `M382 150 C392 188 420 202 450 202 C480 202 508 188 518 150` : 'M382 150 C410 164 490 164 518 150', 38, rib, 'jersey', { shade: 1 });
  stitch(S, 'M238 190 C256 240 266 300 270 358', { c: 'rgba(255,255,255,.2)' }); stitch(S, mirrorD('M238 190 C256 240 266 300 270 358'), { c: 'rgba(255,255,255,.2)' });
  return { d, zoomA: [450, 280, 340], zoomB: [330, 900, 360], hang: [152, 212] };
}

// ------------------------------------------------------------------ HOODIE (zip)
export function hoodie(S, a, view = 'front') {
  const front = view === 'front';
  const hood = 'M356 196 C326 96 376 30 450 28 C524 30 574 96 544 196 C512 158 388 158 356 196Z';
  fabric(S, hood, { fill: darken(a.fill, 0.08), tex: 'jersey', shade: 1 });
  const ny = 176;
  const d = outline([450, ny], [C(424, ny, 398, 166, 384, 150), L(236, 192), C(194, 300, 150, 520, 126, 786), L(206, 804), C(222, 660, 250, 500, 268, 360), C(262, 560, 266, 800, 260, 940), Q(350, 952, 450, 952)]);
  fabric(S, d, { fill: a.fill, tex: 'jersey', shade: 1, folds: symFolds([{ d: 'M296 400 C326 480 338 600 330 760', w: 16, a: 0.12 }, { d: 'M196 430 C186 540 168 640 150 740', w: 18, a: 0.14 }, { d: 'M182 600 C200 616 218 618 236 608', w: 10, a: 0.14 }, { d: 'M312 560 C336 620 340 660 334 700', w: 12, c: '#fff', a: 0.08 }]) });
  band(S, d, 'M190 952 L710 952', 116, darken(a.fill, 0.04), 'jersey', { shade: 0.9 });
  band(S, d, 'M126 786 L206 804', 96, darken(a.fill, 0.04), 'jersey', { shade: 0.9 }); band(S, d, mirrorD('M126 786 L206 804'), 96, darken(a.fill, 0.04), 'jersey', { shade: 0.9 });
  line(S, 'M260 894 Q350 900 450 900 Q550 900 640 894', 'rgba(0,0,0,.3)', 1.6);
  stitch(S, 'M236 192 C254 240 264 300 268 360', { c: 'rgba(255,255,255,.2)' }); stitch(S, mirrorD('M236 192 C254 240 264 300 268 360'), { c: 'rgba(255,255,255,.2)' });
  if (front) {
    // hood opening
    const inner = 'M390 182 C380 108 412 70 450 70 C488 70 520 108 510 182 C488 202 412 202 390 182Z';
    S.add(`<path d="${inner}" fill="#15171a"/><path d="${inner}" fill="${a.fill}" opacity=".35" filter="url(#${S.blur(10)})"/>`);
    fabric(S, 'M376 188 C362 100 404 58 450 58 C496 58 538 100 524 188 C516 190 512 186 510 182 C520 108 488 70 450 70 C412 70 380 108 390 182 C388 186 384 190 376 188Z', { fill: a.fill, tex: 'jersey', shade: 0.9 });
    // zip + pockets + drawcords
    const zip = 'M450 200 L450 944';
    S.add(`<path d="${zip}" stroke="#000" stroke-opacity=".35" stroke-width="12" fill="none"/><path d="${zip}" stroke="#c9ccd0" stroke-width="9" fill="none" stroke-dasharray="3.5 2.5"/><path d="${zip}" stroke="#fff" stroke-opacity=".5" stroke-width="2" fill="none" transform="translate(-2 0)"/>`);
    S.add(`<rect x="440" y="214" width="20" height="34" rx="4" fill="#aeb2b8" stroke="#555" stroke-width="1.2"/><rect x="445" y="236" width="10" height="22" rx="3" fill="#d6d9dd" stroke="#555" stroke-width="1"/>`);
    for (const dx of [-34, 34]) {
      S.add(`<path d="M${450 + dx} 196 C${450 + dx * 0.95} 250 ${450 + dx * 0.92} 300 ${450 + dx * 0.96} 340" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="7" transform="translate(2 3)"/><path d="M${450 + dx} 196 C${450 + dx * 0.95} 250 ${450 + dx * 0.92} 300 ${450 + dx * 0.96} 340" fill="none" stroke="#ece6d8" stroke-width="5.5" stroke-linecap="round"/><rect x="${450 + dx * 0.96 - 4}" y="336" width="8" height="22" rx="3" fill="#8f949a"/>`);
    }
    for (const side of [0, 1]) {
      const pocket = 'M284 700 C316 720 340 770 350 850';
      const p = side ? mirrorD(pocket) : pocket;
      S.add(`<path d="${p}" fill="none" stroke="#000" stroke-opacity=".38" stroke-width="3"/><path d="${p}" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="2" transform="translate(${side ? -3 : 3} 3)"/>`);
    }
  } else {
    sh(S, 'M392 176 C400 230 500 230 508 176 C488 160 412 160 392 176Z', '#000', 0.28, 6);
    line(S, 'M450 196 L450 940', 'rgba(0,0,0,.22)', 1.4);
  }
  return { d, zoomA: [450, 210, 360], zoomB: [330, 900, 360], hang: [150, 214] };
}

// ------------------------------------------------------------------ BLAZER / OVERCOAT
export function blazer(S, a, view = 'front') {
  const coat = a.shape === 'overcoat', front = view === 'front';
  const hem = coat ? 1012 : 906, bodyEnd = coat ? [C(274, 520, 296, 700, 288, 860), C(284, 940, 276, 980, 270, 1006), Q(360, hem + 8, 450, hem + 4)] : [C(276, 470, 296, 570, 292, 690), C(288, 780, 276, 850, 270, 898), Q(360, hem + 8, 450, hem + 4)];
  const d = outline([450, front ? 238 : 176], [C(...(front ? [430, 238, 404, 196] : [424, 176, 404, 164]), 394, 152), L(238, 188), C(190, 300, 146, 520, coat ? 122 : 124, coat ? 840 : 770), L(coat ? 206 : 206, coat ? 862 : 792), C(226, coat ? 700 : 650, 258, 480, 278, 338), ...bodyEnd]);
  const dark = lum(a.fill) < 0.4;
  const inner = dark ? '#ece7dc' : '#f1ece0';
  const wide = coat ? 1.1 : 1;
  fabric(S, d, {
    fill: a.fill, tex: a.pattern || 'wool', shade: 1,
    folds: symFolds([{ d: 'M300 470 C320 560 322 640 314 740', w: 18, a: 0.14 }, { d: 'M196 430 C186 540 170 640 154 730', w: 20, a: 0.15 }, { d: 'M238 470 C228 540 210 600 190 640', w: 14, c: '#fff', a: 0.07 }, { d: 'M186 600 C204 618 224 620 244 610', w: 12, a: 0.16 }, { d: 'M322 790 C340 830 340 870 332 900', w: 14, c: '#fff', a: 0.06 }]),
  });
  band(S, d, 'M124 ' + (coat ? 862 : 792) + ' L206 ' + (coat ? 884 : 814), 60, darken(a.fill, 0.03), a.pattern || 'wool', { shade: 0.7 }); band(S, d, mirrorD('M124 ' + (coat ? 862 : 792) + ' L206 ' + (coat ? 884 : 814)), 60, darken(a.fill, 0.03), a.pattern || 'wool', { shade: 0.7 });
  stitch(S, 'M238 188 C256 240 268 290 278 338', { c: 'rgba(255,255,255,.18)' }); stitch(S, mirrorD('M238 188 C256 240 268 290 278 338'), { c: 'rgba(255,255,255,.18)' });
  const bt = darken(a.fill, 0.62);
  for (const k of [0, 1, 2]) { const x = 142 + k * 24, y = (coat ? 810 : 740) + k * 6.5; button(S, x, y, 6.5, bt, 4); button(S, W - x, y, 6.5, bt, 4); }
  if (front) {
    // shirt visible in the V of the jacket (drawn over the body, under the lapels)
    const v = coat ? 'M394 150 L506 150 L452 604Z' : 'M394 150 L506 150 L452 576Z';
    fabric(S, v, { fill: inner, tex: 'poplin', shade: 0.9, stroke: 'rgba(0,0,0,.3)' });
    S.add(`<path d="${v}" fill="#000" opacity=".1"/>`);
    S.add(`<path d="M424 152 L450 196 L476 152 L470 150 L450 178 L430 150Z" fill="${darken(inner, 0.1)}" stroke="rgba(0,0,0,.25)" stroke-width="1"/>`);
    // lapels
    const lap = coat ? 'M396 148 L346 206 L366 228 L322 276 L452 604 L452 560Z' : 'M396 148 L352 208 L374 230 L338 272 L452 576 L452 540Z';
    for (const ld of [lap, mirrorD(lap)]) { sh(S, ld, '#000', 0.34, 8); fabric(S, ld, { fill: lighten(a.fill, 0.05), tex: a.pattern || 'wool', shade: 0.85, folds: [{ d: 'M360 240 C380 340 420 450 446 560', w: 10, a: 0.14 }] }); }
    const edge = coat ? 'M352 218 L372 238 L330 280 L446 596' : 'M358 218 L378 238 L346 276 L446 568';
    stitch(S, edge, { c: 'rgba(255,255,255,.28)', dash: '5 4' }); stitch(S, mirrorD(edge), { c: 'rgba(255,255,255,.28)', dash: '5 4' });
    // collar back
    fabric(S, 'M396 150 C420 126 480 126 504 150 L498 168 C480 152 420 152 402 168Z', { fill: darken(a.fill, 0.18), tex: a.pattern || 'wool', shade: 0.9 });
    // front closure
    const top = coat ? 604 : 576;
    S.add(`<path d="M452 ${top} L452 ${hem}" stroke="#000" stroke-opacity=".28" stroke-width="2.4"/>`);
    sh(S, `M446 ${top} L446 ${hem - 4} L452 ${hem - 4} L452 ${top}Z`, '#000', 0.2, 3);
    const buttons = coat ? [604, 700, 796, 892] : [576, 650];
    for (const y of buttons) button(S, 440, y, coat ? 11 : 10, bt, 4);
    // pockets
    const py = coat ? 790 : 706;
    for (const side of [0, 1]) {
      const f = (s) => (side ? mirrorD(s) : s);
      const flap = `M306 ${py} L416 ${py - 4} L418 ${py + 42} L308 ${py + 46}Z`;
      S.add(`<path d="${f(`M310 ${py + 10} L424 ${py + 6} L424 ${py + 56} L312 ${py + 58}Z`)}" fill="#000" opacity=".3" filter="url(#${S.blur(5)})"/>`);
      fabric(S, f(flap), { fill: a.fill, tex: a.pattern || 'wool', shade: 0.8, folds: [] });
      stitch(S, f(`M312 ${py + 6} L412 ${py + 2} L414 ${py + 36} L314 ${py + 40}Z`), { c: 'rgba(255,255,255,.2)', dash: '4 3' });
    }
    if (a.patch) {
      line(S, 'M300 720 L300 790', 'rgba(0,0,0,.0)');
    } else if (!coat) {
      const ch = 'M502 414 L588 404 L590 420 L504 430Z';
      fabric(S, ch, { fill: darken(a.fill, 0.2), tex: a.pattern || 'wool', shade: 0.8 });
      S.add(`<path d="M512 410 L536 400 L548 408 L566 398 L582 406 L582 414 L512 420Z" fill="#f4efe4" stroke="rgba(0,0,0,.25)" stroke-width="1"/>`);
    }
  } else {
    // back: centre seam, vent, collar, shoulder seams
    S.add(`<path d="M450 176 L450 ${hem}" stroke="#000" stroke-opacity=".3" stroke-width="2"/><path d="M452 176 L452 ${hem}" stroke="#fff" stroke-opacity=".12" stroke-width="1.5"/>`);
    S.add(`<path d="M450 ${hem - 190} L450 ${hem}" stroke="#000" stroke-opacity=".5" stroke-width="3"/>`);
    sh(S, `M450 ${hem - 190} L474 ${hem - 190} L478 ${hem + 4} L450 ${hem + 4}Z`, '#000', 0.15, 6);
    line(S, `M450 ${hem - 190} L474 ${hem - 190}`, 'rgba(0,0,0,.4)', 1.5);
    fabric(S, 'M390 156 C416 120 484 120 510 156 L520 196 C488 168 412 168 380 196Z', { fill: darken(a.fill, 0.15), tex: a.pattern || 'wool', shade: 0.9 });
    stitch(S, 'M270 340 C300 380 330 420 340 470', { c: 'rgba(255,255,255,.15)' }); stitch(S, mirrorD('M270 340 C300 380 330 420 340 470'), { c: 'rgba(255,255,255,.15)' });
  }
  return { d, zoomA: [450, 280, 360], zoomB: [320, coat ? 800 : 720, 360], hang: [152, 212] };
}

// ------------------------------------------------------------------ TRUCKER JACKET
export function jacket(S, a, view = 'front') {
  const front = view === 'front';
  const d = outline([450, front ? 200 : 176], [C(...(front ? [430, 200, 406, 184] : [424, 176, 406, 166]), 390, 152), L(242, 190), C(196, 300, 148, 500, 124, 760), L(204, 782), C(222, 640, 250, 490, 274, 338), C(268, 500, 276, 660, 270, 800), Q(350, 812, 450, 808)]);
  fabric(S, d, { fill: a.fill, tex: 'denim', shade: 1, folds: symFolds([{ d: 'M300 440 C320 540 322 640 314 740', w: 16, a: 0.14 }, { d: 'M196 420 C184 530 168 630 150 720', w: 18, a: 0.15 }, { d: 'M180 590 C198 606 218 608 238 598', w: 10, a: 0.16 }, { d: 'M300 380 C318 420 330 450 332 480', w: 30, c: '#fff', a: 0.1 }, { d: 'M230 460 C222 520 208 570 192 610', w: 16, c: '#fff', a: 0.09 }]) });
  const thread = '#d4a24c';
  band(S, d, 'M200 808 L700 808', 110, darken(a.fill, 0.04), 'denim', { shade: 0.8 });
  band(S, d, 'M124 760 L204 782', 90, darken(a.fill, 0.04), 'denim', { shade: 0.8 }); band(S, d, mirrorD('M124 760 L204 782'), 90, darken(a.fill, 0.04), 'denim', { shade: 0.8 });
  stitch(S, 'M270 754 Q350 764 450 760 Q550 764 630 754', { c: thread, dash: '6 4', op: 0.85 }); line(S, 'M270 752 Q350 762 450 758 Q550 762 630 752', 'rgba(0,0,0,.3)', 1.4);
  line(S, 'M132 722 L210 744', 'rgba(0,0,0,.3)', 1.4); line(S, mirrorD('M132 722 L210 744'), 'rgba(0,0,0,.3)', 1.4);
  stitch(S, 'M242 190 C260 240 270 290 274 338', { c: thread, dash: '6 4', op: 0.8 }); stitch(S, mirrorD('M242 190 C260 240 270 290 274 338'), { c: thread, dash: '6 4', op: 0.8 });
  if (front) {
    const neckD = 'M390 154 C416 130 484 130 510 154 L514 178 C484 150 416 150 386 178Z';
    fabric(S, neckD, { fill: darken(a.fill, 0.12), tex: 'denim', shade: 0.8 });
    const leaf = 'M452 224 L364 262 C346 236 336 208 340 184 C358 164 378 154 394 148 C412 172 432 200 452 224Z';
    for (const ld of [leaf, mirrorD(leaf)]) { sh(S, ld, '#000', 0.3, 7); fabric(S, ld, { fill: a.fill, tex: 'denim', shade: 0.85 }); }
    stitch(S, 'M360 254 C348 232 344 208 348 190', { c: thread, dash: '4 3' }); stitch(S, mirrorD('M360 254 C348 232 344 208 348 190'), { c: thread, dash: '4 3' });
    const pk = 'M434 230 L466 230 L466 808 L434 808Z';
    fabric(S, pk, { fill: lighten(a.fill, 0.02), tex: 'denim', shade: 0.5, stroke: 'rgba(0,0,0,.3)' });
    stitch(S, 'M438 232 L438 804', { c: thread, dash: '6 4' }); stitch(S, 'M462 232 L462 804', { c: thread, dash: '6 4' });
    for (const y of [276, 372, 468, 564, 660, 756]) button(S, 450, y, 11, '#b69463', 0);
    for (const sx of [360, 540]) { stitch(S, `M${sx} 330 L${sx} 760`, { c: thread, dash: '6 4', op: 0.8 }); stitch(S, `M${sx + (sx < 450 ? -8 : 8)} 330 L${sx + (sx < 450 ? -8 : 8)} 760`, { c: thread, dash: '6 4', op: 0.8 }); }
    for (const px of [296, 524]) {
      const pd = `M${px} 330 L${px + 80} 330 L${px + 80} 396 L${px + 40} 412 L${px} 396Z`;
      sh(S, `M${px + 4} 340 L${px + 86} 340 L${px + 86} 408 L${px + 44} 424 L${px + 4} 408Z`, '#000', 0.3, 4);
      fabric(S, pd, { fill: a.fill, tex: 'denim', shade: 0.6 });
      stitch(S, `M${px + 5} 336 L${px + 75} 336 L${px + 75} 392 L${px + 40} 404 L${px + 5} 392Z`, { c: thread, dash: '4 3' });
      button(S, px + 40, 364, 6.5, '#b69463', 0);
    }
    for (const sx of [266, 634]) { stitch(S, `M${sx} 770 L${sx + (sx < 450 ? 36 : -36)} 770`, { c: thread, dash: '4 3' }); button(S, sx + (sx < 450 ? 24 : -24), 770, 5.5, '#b69463', 0); }
  } else {
    line(S, 'M262 244 C340 280 560 280 638 244', 'rgba(0,0,0,.3)', 1.4); stitch(S, 'M262 250 C340 286 560 286 638 250', { c: thread, dash: '5 4', op: 0.8 });
    line(S, 'M450 280 L450 800', 'rgba(0,0,0,.25)', 1.4); stitch(S, 'M443 290 L443 800', { c: thread, dash: '5 4', op: 0.7 }); stitch(S, 'M457 290 L457 800', { c: thread, dash: '5 4', op: 0.7 });
    fabric(S, 'M388 156 C414 124 486 124 512 156 L520 192 C488 168 412 168 380 192Z', { fill: darken(a.fill, 0.1), tex: 'denim', shade: 0.8 });
  }
  return { d, zoomA: [450, 280, 360], zoomB: [330, 520, 360], hang: [152, 208] };
}

// ------------------------------------------------------------------ TROUSERS / JEANS / SHORTS
export function trousers(S, a, view = 'front') {
  const shorts = a.shape === 'shorts', jeans = a.shape === 'jeans', front = view === 'front';
  const hemY = shorts ? 700 : 1012;
  const leg = shorts
    ? [C(266, 230, 258, 300, 256, 390), C(252, 500, 244, 600, 240, hemY), L(412, hemY + 8), C(420, 640, 438, 560, 450, 492)]
    : [C(272, 220, 264, 290, 262, 390), C(258, 560, 276, 780, 296, hemY - 4), L(408, hemY), C(416, 820, 436, 620, 450, 492)];
  const d = outline([450, 152], [L(286, 152), ...leg]);
  const folds = symFolds(shorts
    ? [{ d: 'M300 420 C304 520 300 600 296 680', w: 18, a: 0.1 }, { d: 'M360 480 C356 560 350 620 346 690', w: 16, c: '#fff', a: 0.09 }, { d: 'M290 300 C320 340 340 380 346 420', w: 14, a: 0.1 }]
    : [{ d: 'M300 400 C296 560 304 760 316 960', w: 22, a: 0.1 }, { d: 'M352 420 C350 600 354 800 360 990', w: 18, c: '#fff', a: 0.1 }, { d: 'M280 300 C320 340 340 380 346 430', w: 16, a: 0.12 }, { d: 'M300 860 C330 880 350 880 392 868', w: 14, a: 0.14 }, { d: 'M300 600 C330 620 350 640 372 640', w: 12, a: 0.1 }]);
  fabric(S, d, { fill: a.fill, tex: jeans ? 'denim' : (a.pattern || 'twill'), shade: 1, folds });
  const thread = jeans ? '#d4a24c' : 'rgba(255,255,255,.32)';
  // waistband + loops
  const wb = 'M284 152 L616 152 L614 198 L286 198Z';
  fabric(S, wb, { fill: darken(a.fill, 0.03), tex: jeans ? 'denim' : (a.pattern || 'twill'), shade: 0.9, stroke: 'rgba(0,0,0,.4)' });
  stitch(S, 'M288 190 L612 190', { c: thread, dash: '6 4', op: 0.9 }); stitch(S, 'M288 160 L612 160', { c: thread, dash: '6 4', op: 0.9 });
  for (const x of front ? [318, 382, 518, 582] : [318, 450, 582]) {
    sh(S, `M${x - 5} 150 L${x + 9} 150 L${x + 9} 214 L${x - 5} 214Z`, '#000', 0.3, 3);
    fabric(S, `M${x - 7} 146 L${x + 7} 146 L${x + 7} 210 L${x - 7} 210Z`, { fill: a.fill, tex: jeans ? 'denim' : (a.pattern || 'twill'), shade: 0.7 });
  }
  if (!shorts) {
    // hem
    stitch(S, `M298 ${hemY - 26} L406 ${hemY - 22}`, { c: thread, dash: '5 4', op: 0.8 }); stitch(S, mirrorD(`M298 ${hemY - 26} L406 ${hemY - 22}`), { c: thread, dash: '5 4', op: 0.8 });
  } else {
    band(S, d, `M236 ${hemY} L414 ${hemY + 8}`, 70, a.fill, a.pattern, { shade: 0.7 }); band(S, d, mirrorD(`M236 ${hemY} L414 ${hemY + 8}`), 70, a.fill, a.pattern, { shade: 0.7 });
    stitch(S, `M240 ${hemY - 28} L410 ${hemY - 20}`, { c: thread, dash: '5 4' }); stitch(S, mirrorD(`M240 ${hemY - 28} L410 ${hemY - 20}`), { c: thread, dash: '5 4' });
  }
  if (front) {
    line(S, 'M450 198 L450 330', 'rgba(0,0,0,.35)', 1.6);
    stitch(S, 'M458 198 L458 322 C458 346 436 352 424 338', { c: thread, dash: '5 4', op: 0.9 });
    const tone = jeans ? '#b69463' : darken(a.fill, 0.5);
    button(S, 436, 175, 11, tone, jeans ? 0 : 4);
    if (shorts) {
      // drawstring
      for (const dx of [-12, 12]) S.add(`<path d="M${450 + dx} 178 C${450 + dx * 2} 240 ${450 + dx * 3} 290 ${450 + dx * 3.2} 340" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="7" transform="translate(2 3)"/><path d="M${450 + dx} 178 C${450 + dx * 2} 240 ${450 + dx * 3} 290 ${450 + dx * 3.2} 340" fill="none" stroke="#e8e0cc" stroke-width="5.5" stroke-linecap="round"/><rect x="${450 + dx * 3.2 - 3}" y="336" width="6" height="18" rx="2.5" fill="#cfc7b3"/>`);
      S.add(`<circle cx="450" cy="178" r="12" fill="#e8e0cc" stroke="rgba(0,0,0,.3)"/>`);
    }
    // side pockets
    const pk = jeans ? 'M352 198 C346 270 310 318 266 332' : 'M290 204 C322 240 342 296 346 360';
    for (const p of [pk, mirrorD(pk)]) { S.add(`<path d="${p}" fill="none" stroke="#000" stroke-opacity=".4" stroke-width="3.2"/><path d="${p}" fill="none" stroke="#fff" stroke-opacity=".15" stroke-width="2" transform="translate(3 3)"/>`); stitch(S, p, { c: thread, dash: '5 4', op: 0.9 }); }
    if (jeans) for (const [rx, ry] of [[352, 200], [266, 332], [W - 352, 200], [W - 266, 332]]) S.add(`<circle cx="${rx}" cy="${ry}" r="5" fill="#b69463" stroke="rgba(0,0,0,.4)"/>`);
    if (a.pleats) { for (const x of [390, 510]) S.add(`<path d="M${x} 200 C${x - 6} 280 ${x - 8} 360 ${x - 4} 440" fill="none" stroke="#000" stroke-opacity=".16" stroke-width="7" filter="url(#${S.blur(3)})"/><path d="M${x + 5} 200 C${x - 1} 280 ${x - 3} 360 ${x + 1} 440" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="4" filter="url(#${S.blur(2)})"/>`); }
  } else {
    // back: yoke / darts and pockets
    line(S, 'M286 198 L450 262 L614 198', 'rgba(0,0,0,.3)', 1.5);
    if (jeans) {
      stitch(S, 'M286 204 L450 268 L614 204', { c: thread, dash: '5 4', op: 0.9 });
      for (const pd of ['M322 250 L420 250 L420 322 L372 350 L322 322Z', mirrorD('M322 250 L420 250 L420 322 L372 350 L322 322Z')]) { sh(S, pd, '#000', 0.2, 4); stitch(S, pd, { c: thread, dash: '5 4', op: 0.95 }); }
      stitch(S, 'M334 262 L372 326 L410 262', { c: thread, dash: '5 4', op: 0.9 }); stitch(S, mirrorD('M334 262 L372 326 L410 262'), { c: thread, dash: '5 4', op: 0.9 });
    } else {
      for (const pd of ['M336 262 L420 262', mirrorD('M336 262 L420 262')]) { S.add(`<path d="${pd}" stroke="#000" stroke-opacity=".5" stroke-width="5" stroke-linecap="round"/><path d="${pd}" stroke="#fff" stroke-opacity=".12" stroke-width="2" transform="translate(0 4)"/>`); }
      button(S, 378, 290, 6, darken(a.fill, 0.5), 4); button(S, W - 378, 290, 6, darken(a.fill, 0.5), 4);
    }
  }
  return { d, zoomA: [440, 260, 340], zoomB: shorts ? [340, 640, 360] : [350, 930, 340], hang: [152, 166] };
}

export const GARMENTS = { tee, shirt, polo, sweater, hoodie, blazer, overcoat: (S, a, v) => blazer(S, { ...a, shape: 'overcoat' }, v), jacket, trousers, jeans: (S, a, v) => trousers(S, { ...a, shape: 'jeans' }, v), shorts: (S, a, v) => trousers(S, { ...a, shape: 'shorts' }, v) };
