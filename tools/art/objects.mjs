// Non-garment products: sneakers, loafers, watch, sunglasses, wallet.
// Each returns { stage: 'plinth' | 'flat', ground: [cx, cy, rx], zoomA, zoomB } and handles views 'front' and 'alt'.
import { Svg, fabric, stitch, bbox, mirrorD, mix, lighten, darken, lum, button, W, H } from './core.mjs';

const line = (S, d, c = 'rgba(0,0,0,.35)', w = 1.6) => S.add(`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`);
const eyelet = (S, x, y, r = 5.5) => S.add(`<circle cx="${x}" cy="${y}" r="${r}" fill="#c9ccd0" stroke="rgba(0,0,0,.55)" stroke-width="1.3"/><circle cx="${x}" cy="${y}" r="${r * 0.42}" fill="#1c1c1c"/>`);

// ------------------------------------------------------------------ sneaker (toe points left)
function shoe(S, a) {
  const canvas = !!a.canvas, acc = a.accent || '#2e5a46';
  const upper = 'M138 700 C134 660 160 626 220 612 C290 598 336 584 380 560 L444 524 C470 506 510 496 548 492 L598 492 C650 494 714 512 752 552 C780 588 786 640 782 700Z';
  const sole = 'M124 696 L790 696 C798 708 798 742 786 758 L160 762 C130 758 116 724 124 696Z';
  const soleC = canvas ? '#f2eee4' : lum(a.fill) > 0.7 ? '#efe9dc' : '#e9e2d3';
  S.add(`<path d="M548 492 C590 482 700 500 752 552 C716 522 650 506 598 506 C580 506 562 502 548 492Z" fill="#2a1f18"/>`);
  fabric(S, 'M462 520 C480 488 520 474 556 480 L582 508 C548 506 508 514 488 530Z', { fill: darken(a.fill, 0.04), tex: a.pattern, shade: 0.9, leather: 0.18 });
  fabric(S, sole, { fill: soleC, tex: 'twill', shade: 0.9, stroke: 'rgba(0,0,0,.38)' });
  S.add(`<path d="M126 720 L788 720" stroke="rgba(0,0,0,.18)" stroke-width="3"/><path d="M130 740 L784 740" stroke="rgba(0,0,0,.1)" stroke-width="3"/>`);
  stitch(S, 'M136 708 L784 708', { c: 'rgba(0,0,0,.35)', dash: '6 5' });
  fabric(S, upper, { fill: a.fill, tex: a.pattern || 'leather', shade: 1, leather: 0.18, folds: [{ d: 'M200 668 C260 650 330 650 400 630', w: 16, a: 0.12 }, { d: 'M610 520 C660 540 690 590 700 664', w: 20, a: 0.14 }, { d: 'M300 616 C340 606 380 588 410 566', w: 12, c: '#fff', a: 0.14 }, { d: 'M180 656 C190 630 200 622 224 616', w: 10, c: '#fff', a: 0.16 }] });
  if (canvas) {
    fabric(S, 'M136 700 C132 660 160 626 220 612 C246 606 262 604 276 606 C290 630 290 670 270 700Z', { fill: '#f2eee4', tex: 'twill', shade: 0.8 });
    S.add(`<path d="M126 690 L790 690" stroke="${acc}" stroke-width="9" opacity=".9"/>`);
  } else stitch(S, 'M154 692 C150 660 172 632 228 618', { c: 'rgba(255,255,255,.45)', dash: '5 4' });
  fabric(S, 'M702 700 L782 700 C788 640 782 590 752 552 C740 580 716 610 702 650Z', { fill: darken(a.fill, 0.05), tex: a.pattern || 'leather', shade: 0.85, leather: 0.18 });
  stitch(S, 'M706 690 C712 650 726 610 748 570', { c: 'rgba(255,255,255,.4)', dash: '5 4' });
  fabric(S, 'M732 534 C756 552 772 580 780 612 L750 616 C748 588 740 566 724 546Z', { fill: acc, tex: 'twill', shade: 0.8 });
  line(S, 'M486 530 C510 592 566 650 606 698', 'rgba(0,0,0,.35)', 1.5);
  stitch(S, 'M494 530 C518 592 572 648 612 694', { c: 'rgba(255,255,255,.45)', dash: '5 4' });
  stitch(S, 'M500 524 C524 586 578 644 620 690', { c: 'rgba(255,255,255,.45)', dash: '5 4' });
  if (!canvas) for (let i = 0; i < 6; i++) S.add(`<circle cx="${178 + i * 17}" cy="${664 - i * 6.5}" r="2.4" fill="rgba(0,0,0,.5)"/>`);
  const lace = canvas ? '#ece7da' : '#f3efe6';
  for (let k = 0; k < 5; k++) {
    const x = 392 + 30 * k, y = 558 - 18 * k;
    const x1 = x + 0.51 * 8, y1 = y + 0.86 * 8, x2 = x + 0.51 * 38, y2 = y + 0.86 * 38;
    S.add(`<path d="M${x1} ${y1} L${x2} ${y2}" stroke="#000" stroke-opacity=".3" stroke-width="9" stroke-linecap="round" transform="translate(1.5 3)"/><path d="M${x1} ${y1} L${x2} ${y2}" stroke="${lace}" stroke-width="7.5" stroke-linecap="round"/><path d="M${x1} ${y1} L${x2} ${y2}" stroke="#000" stroke-opacity=".12" stroke-width="2" stroke-dasharray="2 3"/>`);
    eyelet(S, x1 - 1, y1 - 1, 4.6); eyelet(S, x2 + 1, y2 + 1, 4.6);
  }
  line(S, 'M598 494 C650 496 714 514 750 554', 'rgba(0,0,0,.35)', 2);
  S.add(`<path d="M536 492 C516 458 486 458 478 486 C486 502 516 508 536 492Z M536 492 C556 458 590 458 596 484 C588 502 558 508 536 492Z" fill="${lace}" stroke="rgba(0,0,0,.3)" stroke-width="1.2"/>`);
  return { stage: 'plinth', ground: [455, 762, 350], fit: { s: 1.14, tx: -71, ty: -119 }, zoomA: [330, 590, 420], zoomB: [650, 650, 420] };
}

export function sneaker(S, a, view) {
  if (view === 'alt') {
    // a pair: one shoe behind (facing the other way), one in front
    S.add(`<ellipse cx="450" cy="826" rx="400" ry="34" fill="#1a1208" opacity=".3" filter="url(#${S.blur(22)})"/>`);
    S.g('transform="translate(900 70) scale(-.86 .86)"', () => shoe(S, a));
    S.g('transform="translate(-30 60) scale(.98)"', () => shoe(S, a));
    return { stage: 'plinth', ground: [455, 762, 350], fit: { s: 1, tx: 0, ty: -200 }, zoomA: [330, 570, 420], zoomB: [650, 650, 420] };
  }
  S.add(`<ellipse cx="455" cy="772" rx="340" ry="26" fill="#1a1208" opacity=".34" filter="url(#${S.blur(16)})"/>`);
  return shoe(S, a);
}

// ------------------------------------------------------------------ loafer
function loaferShape(S, a) {
  const upper = 'M140 704 C138 650 168 608 228 592 C300 576 372 568 418 556 L476 544 C536 536 586 550 624 578 C664 560 722 534 762 540 C792 580 794 650 784 704Z';
  const sole = 'M128 704 L794 704 L796 726 L158 730 C134 726 122 716 128 704Z';
  const dark = darken(a.fill, 0.55);
  S.add(`<path d="M492 546 C560 532 600 554 628 578 C668 562 724 540 760 542 C720 528 650 534 600 534 C556 534 516 538 492 546Z" fill="#1d130c"/>`);
  fabric(S, 'M624 728 L792 728 L786 772 L640 772Z', { fill: darken(a.fill, 0.5), tex: 'leather', shade: 0.9, leather: 0.18 });
  for (let i = 0; i < 4; i++) line(S, `M${636 + i * 2} ${736 + i * 9} L${790 - i * 2} ${736 + i * 9}`, 'rgba(255,255,255,.12)', 1.6);
  fabric(S, sole, { fill: dark, tex: 'leather', shade: 0.9, leather: 0.18 });
  stitch(S, 'M134 710 L788 710', { c: 'rgba(255,255,255,.4)', dash: '5 4' });
  fabric(S, upper, { fill: a.fill, tex: 'suede', shade: 1, folds: [{ d: 'M200 662 C260 636 330 622 400 596', w: 16, a: 0.12 }, { d: 'M640 618 C690 604 730 584 760 566', w: 18, a: 0.15 }, { d: 'M290 596 C340 586 380 580 410 570', w: 10, c: '#fff', a: 0.16 }] });
  line(S, 'M244 584 C290 622 360 630 424 594', 'rgba(0,0,0,.4)', 1.8);
  stitch(S, 'M252 580 C296 614 360 622 420 588', { c: 'rgba(255,235,200,.6)', dash: '4 3' });
  stitch(S, 'M262 576 C304 606 360 614 416 582', { c: 'rgba(255,235,200,.45)', dash: '4 3' });
  const strap = 'M396 560 C424 548 452 546 484 550 L482 592 C452 588 424 592 394 604Z';
  S.add(`<path d="${strap}" fill="#000" opacity=".3" filter="url(#${S.blur(4)})" transform="translate(2 5)"/>`);
  fabric(S, strap, { fill: darken(a.fill, 0.08), tex: 'suede', shade: 0.9 });
  S.add(`<path d="M424 566 L456 566 L456 580 L424 582Z" fill="#241811" stroke="rgba(0,0,0,.5)"/>`);
  stitch(S, 'M400 566 C426 556 454 554 480 558', { c: 'rgba(255,235,200,.5)', dash: '3 3' });
  line(S, 'M626 580 C664 566 722 542 760 542', 'rgba(0,0,0,.35)', 2);
  stitch(S, 'M632 592 C670 578 724 556 758 554', { c: 'rgba(255,235,200,.45)', dash: '4 3' });
  return { stage: 'plinth', ground: [460, 772, 350], fit: { s: 1.2, tx: -104, ty: -222 }, zoomA: [330, 600, 420], zoomB: [640, 690, 420] };
}
export function loafer(S, a, view) {
  if (view === 'alt') {
    S.add(`<ellipse cx="450" cy="836" rx="400" ry="34" fill="#1a1208" opacity=".3" filter="url(#${S.blur(22)})"/>`);
    S.g('transform="translate(900 78) scale(-.86 .86)"', () => loaferShape(S, a));
    S.g('transform="translate(-30 70) scale(.98)"', () => loaferShape(S, a));
    return { stage: 'plinth', ground: [460, 772, 350], fit: { s: 1, tx: 0, ty: -210 }, zoomA: [330, 600, 420], zoomB: [640, 690, 420] };
  }
  S.add(`<ellipse cx="460" cy="780" rx="340" ry="26" fill="#1a1208" opacity=".34" filter="url(#${S.blur(16)})"/>`);
  return loaferShape(S, a);
}

// ------------------------------------------------------------------ watch
export function watch(S, a, view) {
  const cx = 450, cy = 560, R = 172, steel = a.fill, strap = a.strap || '#6b4428', dial = a.dial || '#f2eee3';
  if (view === 'alt') S.add('<g transform="translate(450 560) rotate(24) scale(.92) translate(-450 -560)">');
  const strapD = (up) => (up ? 'M372 400 L528 400 L520 84 Q450 62 380 84Z' : 'M372 720 L528 720 L516 1074 Q450 1098 384 1074Z');
  for (const up of [true, false]) {
    const d = strapD(up);
    S.add(`<path d="${d}" fill="#000" opacity=".3" filter="url(#${S.blur(10)})" transform="translate(8 14)"/>`);
    fabric(S, d, { fill: strap, tex: 'leather', shade: 1, leather: 0.6, folds: [{ d: up ? 'M410 120 L414 400' : 'M410 730 L404 1070', w: 20, c: '#fff', a: 0.12 }, { d: up ? 'M492 120 L488 400' : 'M492 730 L496 1070', w: 20, a: 0.16 }] });
    const y0 = up ? 96 : 726, y1 = up ? 394 : 1066;
    stitch(S, `M392 ${y0} L394 ${y1}`, { c: 'rgba(255,230,190,.6)', dash: '6 5', w: 1.8 }); stitch(S, `M508 ${y0} L506 ${y1}`, { c: 'rgba(255,230,190,.6)', dash: '6 5', w: 1.8 });
  }
  // holes on the lower strap, keepers on the upper
  for (let i = 0; i < 6; i++) S.add(`<ellipse cx="450" cy="${800 + i * 46}" rx="8" ry="8" fill="#1a1008" stroke="rgba(255,230,190,.35)" stroke-width="1.6"/>`);
  for (const y of [170, 236]) S.add(`<rect x="366" y="${y}" width="168" height="22" rx="8" fill="${darken(strap, 0.12)}" stroke="rgba(0,0,0,.45)"/><path d="M372 ${y + 5} L528 ${y + 5}" stroke="rgba(255,255,255,.15)" stroke-width="3"/>`);
  // lugs
  for (const [x, y] of [[360, 384], [524, 384], [360, 698], [524, 698]]) {
    const g = S.grad('lug', [[0, lighten(steel, 0.4)], [0.5, steel], [1, darken(steel, 0.35)]]);
    S.add(`<rect x="${x}" y="${y}" width="16" height="52" rx="6" fill="url(#${g})" stroke="rgba(0,0,0,.5)"/>`);
  }
  // crown
  const gc = S.grad('crown', [[0, lighten(steel, 0.5)], [0.5, steel], [1, darken(steel, 0.4)]], { x1: 0, y1: 0, x2: 0, y2: 1 });
  S.add(`<rect x="${cx + R - 6}" y="${cy - 20}" width="34" height="40" rx="6" fill="url(#${gc})" stroke="rgba(0,0,0,.5)"/>`);
  for (let i = 0; i < 7; i++) S.add(`<path d="M${cx + R + 2 + i * 4} ${cy - 18} L${cx + R + 2 + i * 4} ${cy + 18}" stroke="rgba(0,0,0,.35)" stroke-width="1.4"/>`);
  // case
  const gcase = S.grad('case', [[0, lighten(steel, 0.65)], [0.35, steel], [0.65, darken(steel, 0.28)], [1, lighten(steel, 0.3)]], { x1: 0.1, y1: 0, x2: 0.9, y2: 1 });
  S.add(`<circle cx="${cx}" cy="${cy + 10}" r="${R + 6}" fill="#000" opacity=".35" filter="url(#${S.blur(14)})"/><circle cx="${cx}" cy="${cy}" r="${R + 4}" fill="${darken(steel, 0.55)}"/><circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#${gcase})"/>`);
  S.add(`<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="2"/>`);
  S.add(`<rect x="${cx - R}" y="${cy - R}" width="${2 * R}" height="${2 * R}" filter="url(#${S.noise('0.002 0.9', 2, 4, 'dark')})" opacity=".12" clip-path="circle(${R}px at ${R}px ${R}px)"/>`);
  S.add(`<circle cx="${cx}" cy="${cy}" r="${R - 24}" fill="${darken(steel, 0.35)}"/><circle cx="${cx}" cy="${cy}" r="${R - 28}" fill="url(#${gcase})"/>`);
  const gd = S.radial('dial', [[0, lighten(dial, 0.35)], [0.7, dial], [1, darken(dial, 0.12)]], { cx: 0.42, cy: 0.36, r: 0.75 });
  S.add(`<circle cx="${cx}" cy="${cy}" r="${R - 36}" fill="url(#${gd})" stroke="rgba(0,0,0,.35)" stroke-width="2"/>`);
  // minute track + hour numbers
  const r1 = R - 46;
  for (let i = 0; i < 60; i++) {
    const t = (i / 60) * Math.PI * 2, big = i % 5 === 0, ra = r1, rb = r1 - (big ? 16 : 8);
    S.add(`<path d="M${cx + Math.sin(t) * ra} ${cy - Math.cos(t) * ra} L${cx + Math.sin(t) * rb} ${cy - Math.cos(t) * rb}" stroke="#1d1d1d" stroke-width="${big ? 3.2 : 1.4}" opacity="${big ? 0.95 : 0.7}"/>`);
  }
  for (let h = 1; h <= 12; h++) {
    const t = (h / 12) * Math.PI * 2, rr = r1 - 40;
    S.add(`<text x="${cx + Math.sin(t) * rr}" y="${cy - Math.cos(t) * rr + 10}" text-anchor="middle" font-family="Poppins, Arial" font-weight="600" font-size="${h % 3 === 0 ? 34 : 27}" fill="#1c1c1c">${h}</text>`);
  }
  S.add(`<text x="${cx}" y="${cy - 52}" text-anchor="middle" font-family="Poppins, Arial" font-weight="500" font-size="13" letter-spacing="4" fill="#333">NORVIK</text><text x="${cx}" y="${cy + 70}" text-anchor="middle" font-family="Poppins, Arial" font-weight="400" font-size="10" letter-spacing="3" fill="#555">QUARTZ · 50M</text>`);
  // hands (10:10)
  const hand = (deg, len, wd, col) => `<g transform="rotate(${deg} ${cx} ${cy})"><path d="M${cx - wd} ${cy + 14} L${cx - wd * 0.6} ${cy - len} L${cx} ${cy - len - 8} L${cx + wd * 0.6} ${cy - len} L${cx + wd} ${cy + 14}Z" fill="${col}" stroke="rgba(0,0,0,.4)" stroke-width="1"/></g>`;
  S.add(`<g opacity=".3" filter="url(#${S.blur(3)})" transform="translate(4 6)">${hand(-60, 78, 6, '#000')}${hand(60, 116, 4.5, '#000')}</g>`);
  S.add(hand(-60, 78, 6, '#1f1f22') + hand(60, 116, 4.5, '#1f1f22'));
  S.add(`<g transform="rotate(168 ${cx} ${cy})"><path d="M${cx} ${cy + 30} L${cx} ${cy - 118}" stroke="#c0392b" stroke-width="2.4"/><circle cx="${cx}" cy="${cy + 26}" r="5" fill="#c0392b"/></g><circle cx="${cx}" cy="${cy}" r="9" fill="#2a2a2c" stroke="#9a9a9a" stroke-width="2"/>`);
  // glass reflection
  const gl = S.grad('glass', [[0, '#fff', 0.38], [0.5, '#fff', 0.04], [1, '#fff', 0]], { x1: 0, y1: 0, x2: 1, y2: 1 });
  S.add(`<path d="M${cx - 120} ${cy - 40} A 124 124 0 0 1 ${cx + 40} ${cy - 118} C ${cx - 20} ${cy - 70} ${cx - 80} ${cy - 30} ${cx - 120} ${cy - 40}Z" fill="url(#${gl})"/>`);
  if (view === 'alt') S.add('</g>');
  return { stage: 'flat', ground: [450, 1100, 200], zoomA: [450, 560, 330], zoomB: [450, 390, 380] };
}

// ------------------------------------------------------------------ sunglasses
export function sunglasses(S, a, view) {
  const frame = a.fill, lens = a.lens || '#37503f';
  if (view === 'alt') S.add('<g transform="translate(450 540) rotate(-9) scale(1.02) translate(-450 -540)">');
  const gf = S.grad('frame', [[0, lighten(frame, 0.5)], [0.5, frame], [1, darken(frame, 0.4)]], { x1: 0, y1: 0, x2: 0, y2: 1 });
  const left = 'M186 512 C186 452 238 418 312 418 C382 418 432 446 428 512 C422 590 372 652 310 652 C242 652 186 590 186 512Z';
  const right = mirrorD(left);
  S.add(`<ellipse cx="450" cy="760" rx="330" ry="30" fill="#1a1208" opacity=".28" filter="url(#${S.blur(18)})"/>`);
  for (const d of ['M192 466 L110 446 L98 472', mirrorD('M192 466 L110 446 L98 472')]) S.add(`<path d="${d}" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="12" stroke-linejoin="round" transform="translate(4 8)"/><path d="${d}" fill="none" stroke="url(#${gf})" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`);
  for (const d of [left, right]) {
    S.add(`<path d="${d}" fill="#000" opacity=".3" filter="url(#${S.blur(10)})" transform="translate(6 16)"/>`);
    const gl = S.radial('lens' + lens, [[0, lighten(lens, 0.25)], [0.65, lens], [1, darken(lens, 0.5)]], { cx: 0.4, cy: 0.3, r: 0.85 });
    S.add(`<path d="${d}" fill="url(#${gl})"/>`);
    const grad = S.grad('lensfade', [[0, '#000', 0.35], [0.55, '#000', 0], [1, '#fff', 0.12]], { x1: 0, y1: 0, x2: 0, y2: 1 });
    S.add(`<path d="${d}" fill="url(#${grad})"/>`);
    S.add(`<path d="${d}" fill="none" stroke="url(#${gf})" stroke-width="13" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="2" transform="translate(-1 -2)"/>`);
  }
  S.add(`<path d="M224 466 C240 444 278 432 318 432 C270 438 242 460 230 498Z" fill="#fff" opacity=".4"/><path d="${mirrorD('M224 466 C240 444 278 432 318 432 C270 438 242 460 230 498Z')}" fill="#fff" opacity=".4"/>`);
  S.add(`<path d="M250 596 C280 622 330 630 368 608" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="5"/><path d="${mirrorD('M250 596 C280 622 330 630 368 608')}" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="5"/>`);
  for (const d of ['M424 462 Q450 436 476 462', 'M428 504 Q450 490 472 504']) S.add(`<path d="${d}" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="10" transform="translate(2 4)"/><path d="${d}" fill="none" stroke="url(#${gf})" stroke-width="8" stroke-linecap="round"/>`);
  for (const d of ['M436 592 C428 602 428 626 438 634', mirrorD('M436 592 C428 602 428 626 438 634')]) S.add(`<path d="${d}" fill="none" stroke="#e8eef0" stroke-opacity=".7" stroke-width="9" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#9aa" stroke-width="2" stroke-linecap="round" transform="translate(2 0)"/>`);
  S.add(`<path d="M430 520 L436 590 M470 520 L464 590" stroke="${frame}" stroke-width="4" stroke-linecap="round"/>`);
  for (const x of [196, 704]) S.add(`<circle cx="${x}" cy="474" r="6" fill="url(#${gf})" stroke="rgba(0,0,0,.5)"/>`);
  if (view === 'alt') S.add('</g>');
  return { stage: 'plinth', ground: [450, 700, 310], fit: { s: 1.1, tx: -45, ty: -38 }, zoomA: [312, 520, 400], zoomB: [450, 500, 260] };
}

// ------------------------------------------------------------------ wallet
export function wallet(S, a, view) {
  const base = a.fill;
  const body = (x, y, w, h, r = 30) => `M${x + r} ${y} L${x + w - r} ${y} Q${x + w} ${y} ${x + w} ${y + r} L${x + w} ${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} L${x + r} ${y + h} Q${x} ${y + h} ${x} ${y + h - r} L${x} ${y + r} Q${x} ${y} ${x + r} ${y}Z`;
  const thread = '#d9b27a';
  if (view === 'alt') {
    // open wallet with cards and notes
    const L1 = body(96, 330, 350, 470), R1 = body(454, 330, 350, 470);
    S.add(`<path d="${L1}" fill="#000" opacity=".3" filter="url(#${S.blur(16)})" transform="translate(8 22)"/><path d="${R1}" fill="#000" opacity=".3" filter="url(#${S.blur(16)})" transform="translate(8 22)"/>`);
    fabric(S, L1, { fill: darken(base, 0.1), tex: 'leather', shade: 1, leather: 0.55 });
    fabric(S, R1, { fill: darken(base, 0.1), tex: 'leather', shade: 1, leather: 0.55 });
    // note pocket (right) + card slots (left)
    const cards = ['#2b4a6b', '#c8cfd2', '#a8573d'];
    cards.forEach((c, i) => {
      const y = 380 + i * 110;
      S.add(`<rect x="120" y="${y - 14}" width="300" height="70" rx="10" fill="${c}" stroke="rgba(0,0,0,.35)"/><rect x="132" y="${y + 6}" width="50" height="8" rx="3" fill="#fff" opacity=".5"/>`);
      fabric(S, `M108 ${y + 34} L432 ${y + 34} L432 ${y + 110} L108 ${y + 110}Z`, { fill: base, tex: 'leather', shade: 0.9, leather: 0.55, stroke: 'rgba(0,0,0,.35)' });
      stitch(S, `M112 ${y + 40} L428 ${y + 40}`, { c: thread, dash: '6 4', op: 0.8 });
    });
    S.add(`<rect x="482" y="360" width="280" height="160" rx="6" fill="#9fb59a" stroke="rgba(0,0,0,.3)" transform="rotate(-3 620 440)"/><rect x="490" y="372" width="270" height="150" rx="6" fill="#b7c8b2" stroke="rgba(0,0,0,.3)" transform="rotate(2 620 440)"/>`);
    fabric(S, 'M466 470 L792 470 L792 790 L466 790Z', { fill: base, tex: 'leather', shade: 0.9, leather: 0.55, stroke: 'rgba(0,0,0,.35)' });
    stitch(S, 'M474 478 L786 478', { c: thread, dash: '6 4', op: 0.8 });
    stitch(S, body(112, 346, 318, 438, 22), { c: thread, dash: '6 5', op: 0.8 }); stitch(S, body(470, 346, 318, 438, 22), { c: thread, dash: '6 5', op: 0.8 });
    S.add(`<path d="M450 330 L450 800" stroke="#000" stroke-opacity=".4" stroke-width="3"/>`);
    return { stage: 'flat', ground: [450, 840, 340], fit: { s: 1.05, tx: -22, ty: -35 }, zoomA: [270, 470, 420], zoomB: [620, 560, 420] };
  }
  const d = body(150, 340, 600, 450, 34);
  S.add(`<path d="${d}" fill="#000" opacity=".35" filter="url(#${S.blur(18)})" transform="translate(10 26)"/>`);
  fabric(S, d, { fill: base, tex: 'leather', shade: 1, leather: 0.6, folds: [{ d: 'M200 420 C300 400 420 410 500 430', w: 26, c: '#fff', a: 0.1 }, { d: 'M560 700 C620 720 690 700 730 650', w: 30, a: 0.14 }, { d: 'M450 350 L450 780', w: 14, a: 0.22 }] });
  S.add(`<path d="M150 380 Q150 340 184 340 L716 340 Q750 340 750 380" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="3"/>`);
  stitch(S, body(176, 366, 548, 398, 20), { c: thread, dash: '7 5', w: 2, op: 0.9 });
  line(S, body(176, 366, 548, 398, 20), 'rgba(0,0,0,.25)', 1);
  S.add(`<path d="M450 340 L450 790" stroke="#000" stroke-opacity=".35" stroke-width="3"/><path d="M453 340 L453 790" stroke="#fff" stroke-opacity=".12" stroke-width="2"/>`);
  S.add(`<text x="620" y="744" text-anchor="middle" font-family="Poppins, Arial" font-weight="500" font-size="22" letter-spacing="3" fill="#000" opacity=".38">norvik</text><text x="620" y="745.5" text-anchor="middle" font-family="Poppins, Arial" font-weight="500" font-size="22" letter-spacing="3" fill="#fff" opacity=".12">norvik</text>`);
  // peeking card
  return { stage: 'flat', ground: [450, 800, 330], fit: { s: 1.15, tx: -67, ty: -90 }, zoomA: [690, 400, 300], zoomB: [560, 690, 320] };
}

export const OBJECTS = { sneaker, loafer, watch, sunglasses, wallet };
