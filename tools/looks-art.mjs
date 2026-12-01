// Generates the fantasy Appearance art (1.7): frame ornaments, backgrounds, effects (SVG files in app/img/looks/)
// and app/js/looks-art.js (small shapes drawn inline: emblems, ring decorations, rune glyphs).
// Run once after changing it:  npm i --no-save @iconify-json/game-icons && node tools/looks-art.mjs
// Some silhouettes come from game-icons.net (Lorc, Delapouite and contributors, CC BY 3.0); everything else is drawn here.
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const GI = require('@iconify-json/game-icons/icons.json');
const OUT = new URL('../app/img/looks/', import.meta.url);
fs.mkdirSync(OUT, { recursive: true });

const d = (name) => { const b = GI.icons[name].body; const m = [...b.matchAll(/ d="([^"]+)"/g)].map((x) => x[1]); if (!m.length) throw new Error(name); return m.join(' '); };
const r1 = (n) => Math.round(n * 10) / 10;
/** A game-icon path placed in a box: x, y = top-left, s = size in px; flip = mirror left-right; rot in degrees. */
const icon = (name, x, y, s, { flip = false, rot = 0, fill = 'url(#m)', stroke = 'url(#ms)', sw = 0.7, op = 1, vflip = false } = {}) => {
  const k = s / 512;
  const t = `translate(${r1(x)} ${r1(y)})${rot ? ` rotate(${rot} ${s / 2} ${s / 2})` : ''}${flip || vflip ? ` translate(${flip ? s : 0} ${vflip ? s : 0}) scale(${flip ? -1 : 1} ${vflip ? -1 : 1})` : ''} scale(${k.toFixed(5)})`;
  return `<path transform="${t}" d="${d(name)}" fill="${fill}" stroke="${stroke}" stroke-width="${(sw / k).toFixed(1)}" stroke-linejoin="round" opacity="${op}"/>`;
};

const METALS = {
  gold: ['#fff7d6', '#f6d37a', '#b9862c', '#ffe9a3', '#7f5612', '#3a2606'],
  silver: ['#ffffff', '#dfe6ef', '#8a97aa', '#f4f7fb', '#5a6576', '#1c2430'],
  rose: ['#fff1f2', '#f3c2c8', '#b97f88', '#ffdfe2', '#86505a', '#3a1e24'],
  ivory: ['#fffaf0', '#ece2c8', '#aa9a77', '#f6eed8', '#6f6249', '#2d271b'],
  ink: ['#000', '#000', '#000', '#000', '#000', '#000'], // for masks (tinted by the theme colour in CSS)
};
const defs = (metal) => {
  const c = METALS[metal];
  return `<defs><linearGradient id="m" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset=".32" stop-color="${c[1]}"/><stop offset=".58" stop-color="${c[2]}"/><stop offset=".78" stop-color="${c[3]}"/><stop offset="1" stop-color="${c[4]}"/></linearGradient>
<linearGradient id="ms" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[5]}" stop-opacity=".9"/><stop offset="1" stop-color="${c[5]}"/></linearGradient>
<filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="1" stdDeviation="1" flood-color="#000" flood-opacity=".55"/></filter></defs>`;
};
const svg = (w, h, metal, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${defs(metal)}<g filter="${metal === 'ink' ? 'none' : 'url(#sh)'}">${body}</g></svg>`;
const write = (name, s) => fs.writeFileSync(new URL(name, OUT), s.replace(/\n\s*/g, ''));
/** Mirror a corner drawing (made for top-left) to the other corners of a w×h box. */
const mirror = (w, h, body, corner) => {
  const t = { tl: '', tr: `translate(${w} 0) scale(-1 1)`, bl: `translate(0 ${h}) scale(1 -1)`, br: `translate(${w} ${h}) scale(-1 -1)` }[corner];
  return t ? `<g transform="${t}">${body}</g>` : body;
};
const P = (dd, extra = '') => `<path d="${dd}" fill="url(#m)" stroke="url(#ms)" stroke-width=".7" stroke-linejoin="round" ${extra}/>`;
const L = (dd, w = 2, extra = '') => `<path d="${dd}" fill="none" ${/\bstroke=/.test(extra) ? '' : 'stroke="url(#m)"'} stroke-width="${w}" stroke-linecap="round" ${extra}/>`;
/** A tapered stroke between two points with a bend (drawn as a filled sliver). */
const taper = (x1, y1, cx, cy, x2, y2, w) => {
  const nx = -(cy - y1), ny = cx - x1, n = Math.hypot(nx, ny) || 1, ox = (nx / n) * w, oy = (ny / n) * w;
  return P(`M${x1 - ox} ${y1 - oy} Q${cx} ${cy} ${x2} ${y2} Q${cx + ox * 0.6} ${cy + oy * 0.6} ${x1 + ox} ${y1 + oy} Z`);
};
const spiral = (cx, cy, r, dir = 1) => L(`M${cx + r} ${cy} A${r} ${r} 0 1 ${dir > 0 ? 1 : 0} ${cx - r * 0.2} ${cy - r * 0.9 * dir} A${r * 0.55} ${r * 0.55} 0 1 ${dir > 0 ? 1 : 0} ${cx + r * 0.25} ${cy + r * 0.1 * dir}`, 1.6);

// =========================================================================================
// FRAMES. Each piece is drawn for one corner; the card's corner sits at (ox, oy) in the piece.
// Ornaments live OUTSIDE the card or on its border, so they never cover what's inside.
// =========================================================================================
const FRAMES = {};

// ---- Twin dragons (gold): one dragon perched on the top-left, one coiled under the bottom-right ----
{
  const W = 150, H = 100, ox = 12, oy = 46; // top-left piece
  const tl = svg(W, H, 'gold', `
    ${taper(ox - 1, oy, 70, oy - 1.2, W, oy - 0.2, 1.6)}
    ${taper(ox, oy - 1, ox - 2.5, 70, ox - 0.5, H, 1.6)}
    ${icon('sea-serpent', 14, 0, 52)}
    ${icon('curled-leaf', 66, 30, 16)}${icon('curled-leaf', -2, 30, 15, { flip: true })}
    ${spiral(ox - 3, 82, 4, 1)}
    <circle cx="${ox}" cy="${oy}" r="3.2" fill="url(#m)" stroke="url(#ms)" stroke-width=".7"/>`);
  const W2 = 150, H2 = 100, cx2 = W2 - 12, cy2 = H2 - 46; // bottom-right piece: card corner at (cx2, cy2)
  const br = svg(W2, H2, 'gold', `
    ${taper(cx2 + 1, cy2, 80, cy2 + 1.2, 0, cy2 + 0.2, 1.6)}
    ${taper(cx2, cy2 + 1, cx2 + 2.5, 40, cx2 + 0.5, 0, 1.6)}
    ${icon('sea-dragon', 78, cy2 + 1, 44, { flip: true })}
    ${icon('curled-leaf', 58, cy2 + 2, 15, { flip: true })}${icon('curled-leaf', 124, cy2 + 4, 14)}
    ${spiral(cx2 + 3, 18, 4, -1)}
    <circle cx="${cx2}" cy="${cy2}" r="3.2" fill="url(#m)" stroke="url(#ms)" stroke-width=".7"/>`);
  const cap = (corner) => svg(64, 72, 'gold', mirror(64, 72, `${taper(12, 46, 34, 45, 60, 45.6, 1.3)}${taper(12, 46, 10.5, 58, 11.5, 71, 1.3)}${spiral(26, 40, 3.2)}<circle cx="12" cy="46" r="2.6" fill="url(#m)" stroke="url(#ms)" stroke-width=".6"/>`, corner));
  FRAMES.dragon = { tl, br, tr: cap('tr'), bl: cap('bl') };
}

// ---- Silverblade (silver): curved blades sweep from every corner, engraved, with a star at the corner ----
{
  const S = 120, SH = 76, ox = 12, oy = 22;
  const blade = `
    ${P(`M${ox + 2} ${oy - 2} C40 ${oy - 16} 84 ${oy - 15} ${S - 2} ${oy - 6} C86 ${oy - 9} 46 ${oy - 6} ${ox + 8} ${oy + 3} Z`)}
    ${L(`M${ox + 14} ${oy - 5.5} C44 ${oy - 12} 76 ${oy - 12} 100 ${oy - 8.5}`, 0.6, 'stroke="#1c2430" stroke-dasharray="3 2.2" opacity=".75"')}
    ${P(`M${ox - 2} ${oy + 2} C${ox - 11} ${oy + 16} ${ox - 11} ${oy + 34} ${ox - 6} ${oy + 52} C${ox - 8} ${oy + 34} ${ox - 6} ${oy + 18} ${ox + 3} ${oy + 8} Z`)}
    ${L(`M${ox - 5.5} ${oy + 12} C${ox - 9} ${oy + 22} ${ox - 9} ${oy + 34} ${ox - 7} ${oy + 44}`, 0.6, 'stroke="#1c2430" stroke-dasharray="3 2.2" opacity=".75"')}
    ${icon('spiky-wing', ox - 13, oy - 13, 20, { rot: -45 })}
    ${P(`M${ox} ${oy - 8} L${ox + 3} ${oy - 3} L${ox + 8} ${oy} L${ox + 3} ${oy + 3} L${ox} ${oy + 8} L${ox - 3} ${oy + 3} L${ox - 8} ${oy} L${ox - 3} ${oy - 3} Z`)}
    <circle cx="${ox}" cy="${oy}" r="2" fill="#9fd0ff" stroke="#1c2430" stroke-width=".6"/>`;
  const side = svg(24, 70, 'silver', `${P('M12 2 C4 20 4 50 12 68 C20 50 20 20 12 2 Z')}${L('M12 10 V60', 0.6, 'stroke="#1c2430" stroke-dasharray="2.5 2" opacity=".7"')}<circle cx="12" cy="35" r="3" fill="url(#m)" stroke="#1c2430" stroke-width=".6"/>`);
  FRAMES.blade = Object.fromEntries(['tl', 'tr', 'bl', 'br'].map((c) => [c, svg(S, SH, 'silver', mirror(S, SH, blade, c))]));
  void side;
}

// ---- Vine filigree (takes the theme colour, via a mask): rings at the corners, swirling vines along the edges ----
{
  const S = 96, SH = 66, ox = 12, oy = 16;
  const ink = (dd, w = 1.7) => `<path d="${dd}" fill="none" stroke="#000" stroke-width="${w}" stroke-linecap="round"/>`;
  const corner = `
    <circle cx="${ox}" cy="${oy}" r="7.5" fill="none" stroke="#000" stroke-width="1.8"/><circle cx="${ox}" cy="${oy}" r="3.2" fill="#000"/>
    ${ink(`M${ox + 9} ${oy - 1} C${ox + 20} ${oy - 12} ${ox + 32} ${oy + 6} ${ox + 44} ${oy - 3} S${ox + 66} ${oy - 10} ${ox + 82} ${oy - 1}`)}
    ${ink(`M${ox + 44} ${oy - 3} c4 -8 12 -9 15 -3 c2 4 -2 8 -6 6`, 1.6)}
    ${ink(`M${ox - 1} ${oy + 9} C${ox - 11} ${oy + 18} ${ox + 5} ${oy + 30} ${ox - 3} ${oy + 44}`)}
    ${ink(`M${ox - 3} ${oy + 30} c-7 2 -8 8 -3 10`, 1.4)}
    <circle cx="${ox + 82}" cy="${oy - 1}" r="2" fill="#000"/><circle cx="${ox - 3}" cy="${oy + 46}" r="2" fill="#000"/>`;
  const ink0 = (b, w, h) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${b}</svg>`;
  FRAMES.vine = Object.fromEntries(['tl', 'tr', 'bl', 'br'].map((c) => [c, ink0(mirror(S, SH, corner, c), S, SH)]));
  FRAMES.vine.tc = ink0(`<circle cx="31" cy="10" r="4" fill="none" stroke="#000" stroke-width="1.6"/><circle cx="49" cy="10" r="4" fill="none" stroke="#000" stroke-width="1.6"/>
    <path d="M40 3 C43 8 43 13 40 20 C37 13 37 8 40 3 Z" fill="#000"/>${ink('M2 16 C12 16 18 8 25 9', 1.8)}${ink('M78 16 C68 16 62 8 55 9', 1.8)}`, 80, 26);
  FRAMES.vine.bc = ink0(`<g transform="translate(0 26) scale(1 -1)">${FRAMES.vine.tc.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>`, 80, 26);
  const sw = ink0(`${ink('M12 2 C2 14 22 22 12 34 S2 54 12 66', 2.2)}${ink('M12 34 c-6 -2 -8 4 -4 6', 1.4)}`, 24, 68);
  void sw;
}

// ---- Thorn rose (rose gold): a rose at each corner, thorned stems with leaves along the edges ----
{
  const S = 100, SH = 70, ox = 12, oy = 18;
  const thorns = (pts, dir) => pts.map(([x, y]) => P(dir === 'h' ? `M${x} ${y} l3 -5 l2 5 Z` : `M${x} ${y} l-5 3 l5 2 Z`)).join('');
  const corner = `
    ${taper(ox + 8, oy - 2, 50, oy - 6, S - 2, oy + 1, 1.3)}${thorns([[30, oy - 3.5], [52, oy - 4.8], [74, oy - 3.2]], 'h')}
    ${taper(ox - 2, oy + 8, ox - 5, oy + 28, ox + 1, oy + 48, 1.3)}${thorns([[ox - 3.5, oy + 18], [ox - 4.2, oy + 34]], 'v')}
    ${icon('vine-leaf', 58, oy - 16, 13, { rot: 20 })}${icon('vine-leaf', ox - 15, oy + 22, 12, { rot: 200 })}
    ${icon('rose', ox - 17, oy - 17, 34)}`;
  FRAMES.thorn = Object.fromEntries(['tl', 'tr', 'bl', 'br'].map((c) => [c, svg(S, SH, 'rose', mirror(S, SH, corner, c))]));
  const beads = svg(12, 80, 'rose', `${P('M5.4 2 H6.6 V30 H5.4 Z')}<circle cx="6" cy="36" r="2.2" fill="url(#m)" stroke="url(#ms)" stroke-width=".5"/><circle cx="6" cy="44" r="2.2" fill="url(#m)" stroke="url(#ms)" stroke-width=".5"/>${P('M5.4 50 H6.6 V78 H5.4 Z')}`);
  void beads;
}

// ---- Runic knot (ivory): knotwork blocks at the corners, carved tiles along the edges ----
{
  const S = 96, SH = 66, ox = 12, oy = 16;
  const tile = (x, y, w, h) => `${P(`M${x} ${y} h${w} v${h} h${-w} Z`)}${L(`M${x + 2} ${y + 2} L${x + w - 2} ${y + h - 2} M${x + w - 2} ${y + 2} L${x + 2} ${y + h - 2}`, 0.8, 'stroke="#2d271b"')}`;
  const corner = `
    ${tile(ox + 14, oy - 4, 12, 8)}${tile(ox + 32, oy - 4, 12, 8)}${L(`M${ox + 48} ${oy} H${S - 4}`, 1.6)}${spiral(S - 10, oy - 6, 3)}
    ${L(`M${ox} ${oy + 12} V${oy + 44}`, 1.6)}<circle cx="${ox}" cy="${oy + 46}" r="2" fill="url(#m)"/>
    ${P(`M${ox - 11} ${oy - 11} h22 v22 h-22 Z`)}${icon('bowen-knot', ox - 9, oy - 9, 18, { fill: '#2d271b', stroke: 'none', sw: 0 })}`;
  FRAMES.knot = Object.fromEntries(['tl', 'tr', 'bl', 'br'].map((c) => [c, svg(S, SH, 'ivory', mirror(S, SH, corner, c))]));
  FRAMES.knot.tc = svg(60, 26, 'ivory', `${L('M2 13 H18 M42 13 H58', 1.6)}${P('M30 2 L42 13 L30 24 L18 13 Z')}${icon('knot', 23, 6, 14, { fill: '#2d271b', stroke: 'none', sw: 0 })}`);
  FRAMES.knot.bc = FRAMES.knot.tc;
}

// ---- Gilded crest (gold): lilies at the corners, a crown and laurels on top, filigree everywhere ----
{
  const S = 104, SH = 76, ox = 12, oy = 26;
  const corner = `
    ${taper(ox + 6, oy - 1, 56, oy - 2.2, S - 2, oy, 1.6)}${taper(ox - 1, oy + 6, ox - 2.2, oy + 26, ox, oy + 48, 1.6)}
    ${icon('curled-leaf', 34, oy - 20, 20)}${icon('curled-leaf', ox - 19, oy + 14, 18, { rot: 90, vflip: true })}
    ${icon('trefoil-lily', ox - 16, oy - 16, 30, { rot: -45 })}`;
  FRAMES.crest = Object.fromEntries(['tl', 'tr', 'bl', 'br'].map((c) => [c, svg(S, SH, 'gold', mirror(S, SH, corner, c))]));
  FRAMES.crest.tc = svg(110, 34, 'gold', `${icon('laurels', 18, 2, 30, { op: 0.95 })}${icon('laurels', 62, 2, 30, { flip: true, op: 0.95 })}${icon('imperial-crown', 38, 0, 34)}`);
  FRAMES.crest.bc = svg(40, 24, 'gold', icon('fleur-de-lys', 9, 1, 22, { vflip: true }));
}

for (const [f, parts] of Object.entries(FRAMES)) for (const [p, s] of Object.entries(parts)) write(`f-${f}-${p}.svg`, s);

// =========================================================================================
// BACKGROUNDS (masks: the app tints them with the theme colour)
// =========================================================================================
const RUNES = [ // simple rune-like glyphs, drawn as lines in a 10×16 box
  'M5 0V16M5 3L9 0M5 7L9 4', 'M1 0V16M1 0L9 5V16', 'M1 0V16M1 4L8 8L1 12', 'M5 0V16M5 2L9 6M5 6L9 10', 'M1 0V16M1 0L8 5L1 9L8 16',
  'M1 0L9 8L1 16', 'M1 0L9 16M9 0L1 16', 'M1 0V16M9 0V16M1 4L9 10', 'M5 0V16M1 4L9 12', 'M5 0V16M1 8H9', 'M1 0V16M1 0L9 8L1 16',
  'M5 0V16M1 3L5 7L9 3', 'M1 16L5 0L9 16', 'M1 0V16M1 8L9 0M1 8L9 16', 'M1 0L9 8L1 16M9 0V16', 'M5 0L9 8L5 16L1 8Z',
];
{
  const C = 300; let g = '';
  const ring = (r, w, dash = '') => `<circle cx="${C}" cy="${C}" r="${r}" fill="none" stroke="#000" stroke-width="${w}" ${dash ? `stroke-dasharray="${dash}"` : ''}/>`;
  g += ring(290, 3) + ring(276, 1.5) + ring(222, 1.5) + ring(212, 3) + ring(120, 2) + ring(60, 1.5, '4 6');
  for (let i = 0; i < 48; i++) { // rune band
    const a = (i / 48) * 360; g += `<g transform="rotate(${a} ${C} ${C}) translate(${C - 5} ${C - 266})"><path d="${RUNES[i % RUNES.length]}" fill="none" stroke="#000" stroke-width="1.6"/></g>`;
  }
  const star = (n, r, rot) => { const pts = []; for (let i = 0; i < n; i++) { const a = ((i * 360) / n + rot) * Math.PI / 180; pts.push([C + r * Math.sin(a), C - r * Math.cos(a)]); } return pts; };
  const poly = (pts, step) => { let s = ''; const n = pts.length; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + step) % n]; s += `M${r1(a[0])} ${r1(a[1])}L${r1(b[0])} ${r1(b[1])}`; } return `<path d="${s}" fill="none" stroke="#000" stroke-width="2"/>`; };
  g += poly(star(8, 212, 0), 3) + poly(star(6, 120, 30), 2) + poly(star(4, 212, 0), 1) + poly(star(4, 212, 45), 1);
  for (const [x, y] of star(8, 212, 0)) g += `<circle cx="${r1(x)}" cy="${r1(y)}" r="9" fill="#000"/><circle cx="${r1(x)}" cy="${r1(y)}" r="15" fill="none" stroke="#000" stroke-width="1.5"/>`;
  g += `<circle cx="${C}" cy="${C}" r="10" fill="#000"/>`;
  write('bg-circle.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">${g}</svg>`);
}
{ // sky citadel: far mountains, a castle on a cliff, a crescent moon (opacity layers = depth)
  const W = 800, H = 360;
  const castle = (() => {
    let s = 'M300 250 V180 H316 V160 H330 V180 H352 V120 L366 92 L380 120 V180 H404 V140 H418 V118 L430 70 L442 118 V140 H456 V180 H478 V128 L490 104 L502 128 V180 H520 V250 Z';
    for (let x = 300; x < 520; x += 12) s += `M${x} 180 h6 v-6 h-6 Z`;
    return s;
  })();
  write('bg-citadel.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMax slice">
    <path d="M0 250 L90 170 L160 220 L250 140 L330 210 L420 150 L520 230 L610 160 L700 220 L800 170 V${H} H0 Z" fill="#000" opacity=".35"/>
    <path d="M250 260 C280 240 290 230 300 250 L520 250 C540 230 560 240 600 262 L800 300 V${H} H0 V300 Z" fill="#000" opacity=".7"/>
    <path d="${castle}" fill="#000" opacity=".8"/><path d="M0 310 C200 280 600 280 800 310 V${H} H0 Z" fill="#000"/>
    <path d="M640 70 a34 34 0 1 0 30 50 a28 28 0 1 1 -30 -50 Z" fill="#000" opacity=".9"/>
    ${[[80, 50], [180, 90], [520, 40], [720, 140], [380, 30], [600, 120], [260, 60]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#000"/>`).join('')}</svg>`);
}
write('bg-wyrm.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><path d="${d('wyvern')}" fill="#000"/></svg>`);
write('fx-dragon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><path d="${d('wyvern')}" fill="#000"/></svg>`);
write('fx-petal.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" width="20" height="20"><path d="M10 1 C17 5 17 14 10 19 C3 14 3 5 10 1 Z" fill="#000"/></svg>`);
write('nm-flourish.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 20" width="48" height="20"><path d="M47 10 C38 10 34 3 26 4 C18 5 18 14 24 14 C28 14 28 9 25 9" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round"/><path d="M26 4 C20 0 12 2 8 7 C6 10 3 10 1 9 C4 12 8 13 12 10 C15 8 18 7 22 8" fill="#000"/><path d="M47 10 L41 6.5 L42.5 10 L41 13.5 Z" fill="#000"/><circle cx="33" cy="14.5" r="1.6" fill="#000"/></svg>`);
write('bar-runes.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 16" width="48" height="16">${[0, 1, 2, 3].map((i) => `<g transform="translate(${i * 12 + 1} 0)"><path d="${RUNES[(i * 3) % RUNES.length]}" fill="none" stroke="#000" stroke-width="1.6"/></g>`).join('')}</svg>`);

// =========================================================================================
// INLINE SHAPES (app/js/looks-art.js): emblem decorations in a 52×52 box, ring decorations, rune glyphs
// =========================================================================================
const inline = (name, x, y, s, { flip = false, vflip = false, rot = 0 } = {}) => {
  const k = s / 512;
  return `<path transform="translate(${r1(x)} ${r1(y)})${rot ? ` rotate(${rot} ${s / 2} ${s / 2})` : ''}${flip || vflip ? ` translate(${flip ? s : 0} ${vflip ? s : 0}) scale(${flip ? -1 : 1} ${vflip ? -1 : 1})` : ''} scale(${k.toFixed(5)})" d="${d(name)}"/>`;
};
const art = {
  emblem: {
    wings: inline('feathered-wing', -1, 10, 26, { flip: true }) + inline('feathered-wing', 27, 10, 26),
    laurel: inline('laurels', 0, 0, 52),
    dragon: inline('bat-wing', -2, 4, 28, { flip: true }) + inline('bat-wing', 26, 4, 28),
  },
  wyrmHead: inline('sea-serpent', 80, -4, 40, { flip: true }),
  runes: RUNES,
};
fs.writeFileSync(new URL('../app/js/looks-art.js', import.meta.url), `// Generated by tools/looks-art.mjs: do not edit by hand.
// Some shapes from game-icons.net (Lorc, Delapouite and contributors), CC BY 3.0: https://game-icons.net
export const ART = ${JSON.stringify(art)};
`);
console.log('written', fs.readdirSync(OUT).length, 'files');
