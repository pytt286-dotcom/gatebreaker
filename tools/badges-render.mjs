// Renders the strength-tier badges (1.12) into app/img/badges/tier-<id>.webp.
// Each tier's emblem gets grander as you climb (round shield → shield → laurel → star → wings → gem → crown),
// made of the tier's material (wood, bronze, silver, gold, platinum, diamond, champion red).
// The emblem shapes are simple geometric forms; wings, laurel, crown and starburst are artists' drawings
// from openclipart.org (CC0 public domain, listed in SRC and app/img/badges/CREDITS.txt), finished with the
// same metal-relief light filter as the Appearance art (tools/looks-render.mjs).
//
//   npm i --no-save playwright@1 && node tools/badges-render.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = new URL('..', import.meta.url).pathname;
const SRCDIR = path.join(ROOT, 'tools/.art-src');
const OUT = path.join(ROOT, 'app/img/badges');
fs.mkdirSync(SRCDIR, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });
export const SRC = { 232340: 'Angel wings', 138205: 'Crown', 305565: 'Gold laurel wreath' };
for (const id of Object.keys(SRC)) {
  const f = path.join(SRCDIR, `${id}.svg`);
  if (fs.existsSync(f) && fs.statSync(f).size > 200) continue;
  execFileSync('curl', ['-s', '-m', '90', '-L', '-A', 'Mozilla/5.0', '-o', f, `https://openclipart.org/download/${id}`]);
}

// dark → light lookup per channel (6 steps): the light filter's grey becomes the material
const MAT = {
  wood: ['0.10 0.24 0.40 0.55 0.68 0.80', '0.06 0.14 0.25 0.36 0.47 0.58', '0.03 0.07 0.13 0.20 0.28 0.37'],
  bronze: ['0.16 0.40 0.66 0.84 0.95 1', '0.08 0.21 0.38 0.53 0.68 0.82', '0.03 0.08 0.15 0.24 0.36 0.52'],
  silver: ['0.10 0.30 0.56 0.78 0.93 1', '0.11 0.32 0.59 0.81 0.95 1', '0.13 0.36 0.64 0.85 0.97 1'],
  gold: ['0.16 0.42 0.74 0.92 1 1', '0.08 0.26 0.54 0.78 0.94 1', '0.02 0.05 0.14 0.38 0.70 0.95'],
  platinum: ['0.02 0.08 0.22 0.46 0.78 0.98', '0.08 0.26 0.52 0.78 0.95 1', '0.08 0.24 0.48 0.72 0.91 1'],
  diamond: ['0.04 0.10 0.22 0.42 0.72 0.95', '0.08 0.20 0.40 0.64 0.87 1', '0.22 0.46 0.76 0.94 1 1'],
  champion: ['0.22 0.52 0.84 0.98 1 1', '0.03 0.07 0.15 0.30 0.58 0.88', '0.05 0.09 0.16 0.26 0.46 0.72'],
};
const relief = (name, [r, g, b], blur = 1.4, depth = 4) => `<filter id="${name}" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">
  <feGaussianBlur in="SourceAlpha" stdDeviation="${blur}" result="blur"/>
  <feDiffuseLighting in="blur" surfaceScale="${depth}" diffuseConstant="0.85" lighting-color="#fff" result="diff"><feDistantLight azimuth="235" elevation="40"/></feDiffuseLighting>
  <feDiffuseLighting in="blur" surfaceScale="1" diffuseConstant="1" lighting-color="#fff" result="sheen"><fePointLight x="-60" y="-100" z="120"/></feDiffuseLighting>
  <feSpecularLighting in="blur" surfaceScale="${depth + 1}" specularConstant="1.1" specularExponent="22" lighting-color="#fff" result="spec"><feDistantLight azimuth="235" elevation="34"/></feSpecularLighting>
  <feComposite in="diff" in2="sheen" operator="arithmetic" k1="0.9" k2="0.15" k3="0.15" result="d2"/>
  <feComposite in="d2" in2="spec" operator="arithmetic" k2="1" k3="0.7" result="lum"/>
  <feColorMatrix in="lum" type="saturate" values="0" result="grey"/>
  <feComponentTransfer in="grey" result="metal"><feFuncR type="table" tableValues="${r}"/><feFuncG type="table" tableValues="${g}"/><feFuncB type="table" tableValues="${b}"/></feComponentTransfer>
  <feComposite in="metal" in2="SourceAlpha" operator="in" result="body"/>
  <feMorphology in="SourceAlpha" operator="erode" radius="0.5" result="inner"/>
  <feComposite in="SourceAlpha" in2="inner" operator="out" result="edge"/>
  <feFlood flood-color="#0b0604" flood-opacity=".75"/><feComposite in2="edge" operator="in" result="edgeC"/>
  <feDropShadow in="SourceAlpha" dx="0" dy="1.2" stdDeviation="1.4" flood-color="#000" flood-opacity=".65" result="sh"/>
  <feMerge><feMergeNode in="sh"/><feMergeNode in="body"/><feMergeNode in="edgeC"/></feMerge></filter>`;
const glow = (name, color, sd = 6, op = 0.9) => `<filter id="${name}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur in="SourceAlpha" stdDeviation="${sd}"/>
  <feComponentTransfer><feFuncA type="linear" slope="${op}"/></feComponentTransfer><feFlood flood-color="${color}"/><feComposite operator="in" in2="SourceGraphic"/><feComposite in2="SourceAlpha" operator="arithmetic" k2="1" k3="0"/></filter>`;
const DEFS = `<defs>${Object.entries(MAT).map(([k, t]) => relief(`m-${k}`, t) + relief(`s-${k}`, t, 0.8, 2.5)).join('')}
  <filter id="halo" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter></defs>`;

const img = (id, x, y, w, h, o = {}) => `<image href="file://${SRCDIR}/${id}.svg" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet"${o.fx ? ` transform="translate(${2 * x + w} 0) scale(-1 1)"` : ''}/>`;
const g = (f, body) => `<g filter="url(#${f})">${body}</g>`;

// ---- shapes (100 × 100) ----
const SHIELD = 'M50 14 L80 23 L80 47 C80 68 66 81 50 89 C34 81 20 68 20 47 L20 23 Z';
const SHIELD_IN = 'M50 21 L73 28 L73 47 C73 63 62 74 50 81 C38 74 27 63 27 47 L27 28 Z';
const GEM = 'M50 10 L79 28 L79 62 L50 91 L21 62 L21 28 Z';
const GEM_IN = 'M50 25 L66 35 L66 56 L50 73 L34 56 L34 35 Z';
const FACETS = 'M50 10 L50 25 M79 28 L66 35 M79 62 L66 56 M50 91 L50 73 M21 62 L34 56 M21 28 L34 35';
const star = (cx, cy, R, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const rr = i % 2 ? r : R; d += `${i ? 'L' : 'M'}${(cx + rr * Math.cos(a)).toFixed(2)} ${(cy + rr * Math.sin(a)).toFixed(2)} `; } return d + 'Z'; };
const shield = (m, mark = '') => `${g(`m-${m}`, `<path d="${SHIELD}"/>`)}${g(`s-${m}`, `<path d="${SHIELD_IN}" fill="none" stroke="#000" stroke-width="2.2"/>${mark}`)}`;
const gem = (m, mark = '') => `${g(`m-${m}`, `<path d="${GEM}"/>`)}${g(`s-${m}`, `<path d="${GEM_IN}" fill="none" stroke="#000" stroke-width="1.8"/><path d="${FACETS}" stroke="#000" stroke-width="1.4" fill="none"/>${mark}`)}`;
const rays = (n, r1, r2, w) => { let d = ''; for (let i = 0; i < n; i++) { const a = (i * 2 * Math.PI) / n - Math.PI / 2; const b1 = a - w, b2 = a + w; d += `M${(50 + r1 * Math.cos(b1)).toFixed(2)} ${(52 + r1 * Math.sin(b1)).toFixed(2)} L${(50 + r2 * Math.cos(a)).toFixed(2)} ${(52 + r2 * Math.sin(a)).toFixed(2)} L${(50 + r1 * Math.cos(b2)).toFixed(2)} ${(52 + r1 * Math.sin(b2)).toFixed(2)} Z `; } return `<path d="${d}"/>`; };
const WINGS = (m, s = 1) => g(`m-${m}`, img(232340, 50 - 60 * s, 52 - 50 * s, 120 * s, 92 * s));
const chevron = (y) => `<path d="M38 ${y} L50 ${y + 9} L62 ${y} L62 ${y + 6} L50 ${y + 15} L38 ${y + 6} Z"/>`;

const T = {
  // Mortal: a plain round wooden shield with a boss
  mortal: `${g('m-wood', '<circle cx="50" cy="52" r="33"/>')}${g('s-wood', '<circle cx="50" cy="52" r="26" fill="none" stroke="#000" stroke-width="2"/><circle cx="50" cy="52" r="8"/>')}`,
  // Warrior: a bronze heater shield with a chevron
  warrior: shield('bronze', chevron(42)),
  // Knight: silver shield, double chevron, laurel underneath
  knight: `${g('m-silver', img(305565, 14, 50, 72, 44))}${shield('silver', chevron(36) + chevron(52))}`,
  // Hero: gold shield, star, laurel
  hero: `${g('m-gold', img(305565, 10, 48, 80, 48))}${shield('gold', `<path d="${star(50, 50, 14, 6)}"/>`)}`,
  // Legend: platinum shield with wings and a star
  legend: `${WINGS('platinum', 0.92)}${shield('platinum', `<path d="${star(50, 50, 14, 6)}"/>`)}`,
  // Demigod: a faceted diamond with wings and a starburst behind
  demigod: `<g opacity=".6" filter="url(#halo)"><circle cx="50" cy="52" r="34" fill="#4d8dff"/></g>${g('s-silver', rays(12, 30, 48, 0.09))}${WINGS('diamond', 1)}${gem('diamond')}`,
  // Immortal: a crimson gem with gold wings, crown and a burning halo
  immortal: `<g opacity=".75" filter="url(#halo)"><circle cx="50" cy="52" r="40" fill="#ff3b4f"/></g>${g('s-gold', rays(16, 30, 52, 0.08))}${WINGS('gold', 1.06)}${gem('champion')}${g('m-gold', img(138205, 31, -6, 38, 28))}`,
};

const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--allow-file-access-from-files'] });
const sizes = [];
for (const [id, body] of Object.entries(T)) {
  if (process.argv[2] && !id.includes(process.argv[2])) continue;
  const p = await b.newPage({ viewport: { width: 100, height: 100 }, deviceScaleFactor: 3 });
  const html = `<!doctype html><html><head><style>html,body{margin:0;background:transparent}svg{display:block}</style></head><body><svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100" overflow="visible">${DEFS}${body}</svg></body></html>`;
  const tmp = path.join(SRCDIR, `_badge-${id}.html`); fs.writeFileSync(tmp, html);
  await p.goto('file://' + tmp); await p.waitForTimeout(300);
  const png = path.join(SRCDIR, `_badge-${id}.png`);
  await p.screenshot({ path: png, omitBackground: true }); await p.close();
  const out = path.join(OUT, `tier-${id}.webp`);
  execFileSync('python3', ['-c', `from PIL import Image; Image.open(${JSON.stringify(png)}).convert('RGBA').save(${JSON.stringify(out)}, 'WEBP', quality=86, method=6)`]);
  sizes.push([id, fs.statSync(out).size]);
}
await b.close();
console.log(sizes.map(([n, s]) => `${n} ${(s / 1024).toFixed(1)} KB`).join('\n'));
