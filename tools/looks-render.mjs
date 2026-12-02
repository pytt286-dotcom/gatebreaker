// Renders the Appearance art (1.8) from public-domain artwork into finished images in app/img/looks/.
// Artists' vector drawings (openclipart.org, CC0 public domain) are composed and finished with a
// metal-relief light filter (gold, silver, rose gold, ivory), then rendered at 3–4× phone resolution.
// Phones only display the finished WebP images: no heavy filters run on the device.
//
//   npm i --no-save playwright@1 @fontsource/noto-sans-runic
//   node tools/looks-render.mjs            (downloads the sources into tools/.art-src the first time)
//
// Sources (all CC0 public domain, openclipart.org/detail/<id>) are listed in SRC below and in app/img/looks/CREDITS.txt.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = new URL('..', import.meta.url).pathname;
const SRCDIR = path.join(ROOT, 'tools/.art-src');
const OUT = path.join(ROOT, 'app/img/looks');
fs.mkdirSync(SRCDIR, { recursive: true });

export const SRC = {
  338102: 'Medieval heraldic wyvern', 338106: 'Medieval heraldic dragon', 215030: 'Ouroboros', 319542: 'Black and white dragon',
  304593: 'Corner decoration 8', 304594: 'Corner decoration 9', 304595: 'Corner decoration 10', 191158: 'Corner flourish', 281797: 'Corner ornament (Rebecca Read)',
  20402: 'Two-handed sword', 336364: 'Vintage rose (gold)', 336361: 'Vintage rose line art', 312999: 'Vintage rose line art 2',
  278234: 'Celtic knot line art', 278236: 'Celtic knot line art (top and bottom)', 305587: 'Fleur-de-lis 3D gold', 138205: 'Crown',
  305565: 'Gold laurel wreath', 258134: 'Ornate frame 25', 351224: 'Circular flourish', 265193: 'Magic circle 1', 265194: 'Magic circle 2',
  265195: 'Magic circle 3', 258138: 'Ornate frame 29', 313014: 'Rose window line art', 274650: 'Large castle silhouette', 231040: 'Castle silhouette', 281296: 'Hand-drawn wings',
  294115: 'Fancy flourish divider', 215405: 'Golden starburst', 232340: 'Angel wings', 308072: 'Flourish divider',
  277951: 'Hexagon flourish 2 (round filigree)', 10822: 'Lightning bolt', 253852: 'Ornamental star 2',
};
for (const id of Object.keys(SRC)) {
  const f = path.join(SRCDIR, `${id}.svg`);
  if (fs.existsSync(f) && fs.statSync(f).size > 200) continue;
  execFileSync('curl', ['-s', '-m', '90', '-L', '-A', 'Mozilla/5.0', '-o', f, `https://openclipart.org/download/${id}`]);
}
const runeFont = path.join(ROOT, 'node_modules/@fontsource/noto-sans-runic/files/noto-sans-runic-runic-400-normal.woff2');

// ---------- materials ----------
const TABLES = {
  gold: ['0.16 0.42 0.74 0.92 1 1', '0.08 0.26 0.54 0.78 0.94 1', '0.02 0.05 0.14 0.38 0.70 0.95'],
  silver: ['0.10 0.32 0.60 0.83 0.96 1', '0.11 0.34 0.63 0.85 0.97 1', '0.13 0.38 0.68 0.89 0.98 1'],
  rose: ['0.18 0.44 0.75 0.91 0.98 1', '0.08 0.24 0.49 0.71 0.88 0.98', '0.08 0.23 0.46 0.68 0.86 0.97'],
  ivory: ['0.14 0.40 0.70 0.88 0.97 1', '0.12 0.35 0.63 0.83 0.94 0.99', '0.08 0.26 0.50 0.71 0.87 0.96'],
  white: ['0.25 0.5 0.75 0.9 1 1', '0.25 0.5 0.75 0.9 1 1', '0.25 0.5 0.75 0.9 1 1'], // for masks tinted in the app
};
const relief = (name, [r, g, b], blur = 1.8) => `<filter id="${name}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
  <feGaussianBlur in="SourceAlpha" stdDeviation="${blur}" result="blur"/>
  <feDiffuseLighting in="blur" surfaceScale="4.5" diffuseConstant="0.85" lighting-color="#fff" result="diff"><feDistantLight azimuth="235" elevation="40"/></feDiffuseLighting>
  <feDiffuseLighting in="blur" surfaceScale="1" diffuseConstant="1" lighting-color="#fff" result="sheen"><fePointLight x="-150" y="-250" z="220"/></feDiffuseLighting>
  <feSpecularLighting in="blur" surfaceScale="5" specularConstant="1" specularExponent="20" lighting-color="#fff" result="spec"><feDistantLight azimuth="235" elevation="34"/></feSpecularLighting>
  <feComposite in="diff" in2="sheen" operator="arithmetic" k1="0.9" k2="0.15" k3="0.15" result="d2"/>
  <feComposite in="d2" in2="spec" operator="arithmetic" k2="1" k3="0.6" result="lum"/>
  <feColorMatrix in="lum" type="saturate" values="0" result="grey"/>
  <feComponentTransfer in="grey" result="metal"><feFuncR type="table" tableValues="${r}"/><feFuncG type="table" tableValues="${g}"/><feFuncB type="table" tableValues="${b}"/></feComponentTransfer>
  <feComposite in="metal" in2="SourceAlpha" operator="in" result="body"/>
  <feMorphology in="SourceAlpha" operator="erode" radius="0.6" result="inner"/>
  <feComposite in="SourceAlpha" in2="inner" operator="out" result="edge"/>
  <feFlood flood-color="#140c02" flood-opacity=".7"/><feComposite in2="edge" operator="in" result="edgeC"/>
  <feDropShadow in="SourceAlpha" dx="0" dy="1.5" stdDeviation="1.8" flood-color="#000" flood-opacity=".7" result="sh"/>
  <feMerge><feMergeNode in="sh"/><feMergeNode in="body"/><feMergeNode in="edgeC"/></feMerge></filter>`;
// keeps an artist's own shading but recolours it (e.g. the gold rose → rose gold)
const tint = (name, [r, g, b]) => `<filter id="${name}" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/>
  <feComponentTransfer><feFuncR type="table" tableValues="${r}"/><feFuncG type="table" tableValues="${g}"/><feFuncB type="table" tableValues="${b}"/></feComponentTransfer>
  <feDropShadow dx="0" dy="1.5" stdDeviation="1.6" flood-color="#000" flood-opacity=".6"/></filter>`;
const shadow = `<filter id="sh" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="1.5" stdDeviation="1.8" flood-color="#000" flood-opacity=".65"/></filter>`;
const solid = `<filter id="solid"><feFlood flood-color="#fff"/><feComposite in2="SourceAlpha" operator="in"/></filter>`; // alpha only (masks)
// a line drawing's outline filled in (closing), white, with a soft glow: small bright sprites (spark glints)
const glint = `<filter id="glint" x="-40%" y="-40%" width="180%" height="180%"><feMorphology in="SourceAlpha" operator="dilate" radius="1.2" result="d"/><feMorphology in="d" operator="erode" radius="1.2" result="c"/>
  <feFlood flood-color="#fff"/><feComposite in2="c" operator="in" result="w"/><feGaussianBlur in="w" stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="w"/></feMerge></filter>`;
const DEFS = `<defs>${Object.entries(TABLES).map(([k, t]) => relief(`m-${k}`, t)).join('')}${Object.entries(TABLES).map(([k, t]) => relief(`f-${k}`, t, 1.1)).join('')}${Object.entries(TABLES).map(([k, t]) => relief(`l-${k}`, t, 0.55)).join('')}
  ${tint('t-rose', TABLES.rose)}${tint('t-silver', TABLES.silver)}${shadow}${solid}${glint}</defs>`;

/** An artwork placed in a box. rot in degrees around the box centre; fx/fy mirror. */
const img = (id, x, y, w, h, { rot = 0, fx = false, fy = false, op = 1, aspect = 'xMidYMid meet' } = {}) => {
  const cx = x + w / 2, cy = y + h / 2;
  const t = `translate(${cx} ${cy}) rotate(${rot}) scale(${fx ? -1 : 1} ${fy ? -1 : 1}) translate(${-cx} ${-cy})`;
  return `<image href="file://${SRCDIR}/${id}.svg" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="${aspect}" transform="${t}" opacity="${op}"/>`;
};
const A = {};
// M = mirror applied to the shapes BEFORE lighting, so every copy is lit from the same side (top-left)
let M = '';
const g = (filter, body) => `<g filter="url(#${filter})"><g transform="${M}">${body}</g></g>`;
const MIR = (w, h) => ({ x: `translate(${w} 0) scale(-1 1)`, y: `translate(0 ${h}) scale(1 -1)`, xy: `translate(${w} ${h}) scale(-1 -1)` });
/** Same drawing, mirrored, lit from the same side. */
const four = (name, w, h, build, scale = 3, which = ['tl', 'tr', 'bl', 'br']) => {
  const how = { tl: '', tr: 'x', bl: 'y', br: 'xy' };
  for (const c of which) { M = how[c] ? MIR(w, h)[how[c]] : ''; A[`${name}-${c}`] = [w, h, build(), scale]; }
  M = '';
};
/** An artwork rotated about its own centre (cx, cy), w×h before rotating. */
const imgAt = (id, cx, cy, w, h, rot, o = {}) => img(id, cx - w / 2, cy - h / 2, w, h, { ...o, rot });
const bar = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(w, h) / 2}"/>`;
/** Mirror a whole drawing inside its w×h box. */
const mir = (w, h, body, how) => ({ x: `<g transform="translate(${w} 0) scale(-1 1)">${body}</g>`, y: `<g transform="translate(0 ${h}) scale(1 -1)">${body}</g>`, xy: `<g transform="translate(${w} ${h}) scale(-1 -1)">${body}</g>` }[how] || body);

// =====================================================================================
// ASSETS: name → [width, height (CSS px), svg body, scale]. Frame pieces: the card's corner sits
// at (ox, oy) inside the piece; looks.css places them with the same numbers.
// =====================================================================================
const piece = (name, w, h, body, scale = 3) => { A[name] = [w, h, body, scale]; };

// ---- Twin dragons: two gold wyverns face each other on top of every card; gold scrolls below ----
{
  const W = 170, H = 112, ox = 14, oy = 64;
  four('f-dragon', W, H, () => `${g('m-gold', `${bar(ox - 1.5, oy - 2, 150, 4)}${bar(ox - 2, oy - 2, 4, 46)}`)}${g('m-gold', img(338102, 0, 0, 86, 70, { fx: true }))}${g('m-gold', img(304593, -8, oy - 32, 48, 48, { fy: true }))}`, 3, ['tl', 'tr']);
  four('f-dragon', W, H, () => `${g('m-gold', `${bar(ox - 1.5, oy - 2, 64, 4)}${bar(ox - 2, oy - 2, 4, 46)}`)}${g('m-gold', img(304593, -6, oy - 30, 52, 52, { fy: true }))}`, 3, ['bl', 'br']);
}
// ---- Silverblade: an engraved two-handed sword lies along each edge, a silver scroll at each corner ----
{
  const W = 170, H = 70, ox = 12, oy = 30;
  four('f-blade', W, H, () => `${g('t-silver', imgAt(20402, ox + 80, oy, 34, 176, -90))}${g('m-silver', img(304594, -4, oy - 22, 40, 40, { fy: true }))}`);
}
// ---- Vine filigree (white relief, tinted with the theme colour in the app) ----
four('f-vine', 96, 96, () => g('f-white', img(281797, -6, -6, 80, 80, { fx: true })));
// ---- Thorn rose: an engraved rose in rose gold at every corner, with a rose-gold scroll ----
four('f-thorn', 90, 90, () => `${g('m-rose', img(304595, -2, -2, 54, 54, { fy: true }))}${g('t-rose', img(336364, -4, -6, 36, 40))}`);
// ---- Runic knot: carved ivory knotwork ----
{
  four('f-knot', 56, 56, () => g('m-ivory', img(278234, -6, -6, 44, 44)));
  A['f-knot-tc'] = [130, 34, g('m-ivory', img(278236, 0, 0, 130, 74, { aspect: 'xMidYMin meet' })), 3];
  M = MIR(130, 34).y; A['f-knot-bc'] = [130, 34, g('m-ivory', img(278236, 0, 0, 130, 74, { aspect: 'xMidYMin meet' })), 3]; M = '';
}
// ---- Gilded crest: 3D gold lilies at the corners, crown in a laurel wreath on top ----
{
  four('f-crest', 96, 96, () => `${g('m-gold', img(304593, -2, -2, 60, 60, { fy: true }))}${g('sh', img(305587, -9, -9, 32, 32, { rot: -45 }))}`);
  A['f-crest-tc'] = [120, 56, `${g('m-gold', img(305565, 18, 0, 84, 56))}${g('m-gold', img(138205, 40, 8, 40, 34))}`, 3];
  A['f-crest-bc'] = [40, 30, g('sh', img(305587, 8, 2, 24, 26, { fy: true })), 3];
}
// ---- Royal (1.6): small gold scrolls at two corners ----
four('f-royal', 44, 44, () => g('m-gold', img(304594, -2, -2, 34, 34, { fy: true })), 3, ['tl', 'br']);
// ---- Rings (overlays around the calorie ring; the gauge is 200 units, overlays are drawn in a 240 box) ----
piece('ring-ornate', 240, 240, g('m-silver', img(258138, 0, 0, 240, 240)), 2.5);
piece('ring-wyrm', 240, 240, g('m-gold', img(215030, 4, 4, 232, 232)), 2.5);
{
  const runes = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
  const txt = (runes + runes).slice(0, 42);
  piece('ring-runic', 240, 240, `<path id="rp" d="M120 120 m-102 0 a102 102 0 1 1 204 0 a102 102 0 1 1 -204 0" fill="none"/>
    <text font-family="Runic" font-size="13" fill="#fff" letter-spacing="3.4"><textPath href="#rp">${txt}</textPath></text>`, 3);
  piece('bar-runes', 120, 16, `<text x="0" y="13" font-family="Runic" font-size="14" fill="#fff" letter-spacing="2">${runes}</text>`, 3);
}
// ---- Emblems (behind the rank letter; drawn in a 52 box, rendered large for the big badge) ----
piece('em-laurel', 52, 52, g('f-gold', img(305565, 0, 2, 52, 48)), 5);
piece('em-wings', 52, 52, g('m-silver', img(232340, -2, 4, 56, 44)), 5);
piece('em-dragon', 52, 52, g('f-gold', img(338106, 2, 0, 48, 52)), 5);
piece('em-crown', 52, 52, g('f-gold', img(138205, 11, -1, 30, 21)), 5);
piece('em-seal', 52, 52, g('m-silver', img(258134, 0, 0, 52, 52)), 5);
// ---- Backgrounds and effects (white = a mask the app tints with the theme colour) ----
piece('bg-circle', 600, 600, g('solid', img(265194, 0, 0, 600, 600)), 1.2);
piece('bg-runes', 600, 600, g('solid', img(313014, 0, 0, 600, 600)), 1.2);
piece('bg-citadel', 800, 300, g('solid', `${img(274650, 0, 120, 800, 180, { aspect: 'none' })}${img(231040, 300, 40, 200, 200)}`), 1.5);
piece('bg-wyrm', 600, 600, g('solid', img(338106, 40, 20, 520, 560)), 1.5);
piece('fx-dragon', 220, 160, g('m-gold', img(319542, 0, 0, 220, 160)), 2.5);
piece('fx-circle', 240, 240, g('solid', img(265195, 0, 0, 240, 240)), 2.2);
// 1.9 effects: Shockwave bolts, Rune ring filigree, Sparks glints (white masks / sprites, tinted in the app)
piece('fx-ring', 240, 240, g('solid', img(277951, 0, 0, 240, 240)), 2);
piece('fx-bolt', 20, 44, g('solid', img(10822, 0, 0, 20, 44)), 4);
piece('fx-spark', 32, 32, g('glint', img(253852, 6, 6, 20, 20)), 4);
piece('nm-flourish', 48, 20, g('solid', img(308072, 0, 0, 96, 20, { aspect: 'xMinYMid meet' })), 4);

// =====================================================================================
const only = process.argv[2] ? new RegExp(process.argv[2]) : null;
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--allow-file-access-from-files'] });
const sizes = [];
for (const [name, [w, h, body, scale]] of Object.entries(A)) {
  if (only && !only.test(name)) continue;
  const p = await b.newPage({ viewport: { width: Math.ceil(w), height: Math.ceil(h) }, deviceScaleFactor: scale });
  const html = `<!doctype html><html><head><style>@font-face{font-family:Runic;src:url(file://${runeFont})}html,body{margin:0;background:transparent}svg{display:block}</style></head>
    <body><svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" overflow="hidden">${DEFS}${body}</svg></body></html>`;
  const tmp = path.join(SRCDIR, `_${name}.html`); fs.writeFileSync(tmp, html);
  await p.goto('file://' + tmp); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
  const png = path.join(SRCDIR, `_${name}.png`);
  await p.screenshot({ path: png, omitBackground: true });
  await p.close();
  const q = /^(bg-|fx-circle|fx-ring|fx-bolt|ring-runic|nm-|bar-)/.test(name) ? 70 : 82; // masks only need their shape
  execFileSync('python3', ['-c', `from PIL import Image; im=Image.open(${JSON.stringify(png)}).convert('RGBA'); im.save(${JSON.stringify(path.join(OUT, name + '.webp'))}, 'WEBP', quality=${q}, method=6)`]);
  sizes.push([name, fs.statSync(path.join(OUT, name + '.webp')).size]);
}
await b.close();
console.log(sizes.map(([n, s]) => `${n} ${(s / 1024).toFixed(1)} KB`).join('\n'));
console.log('total', (sizes.reduce((a, [, s]) => a + s, 0) / 1024).toFixed(0), 'KB');
