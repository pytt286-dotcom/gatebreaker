// Step 1 of 2: reads the outlines (tools/bodymap-src.json) from react-native-body-highlighter 3.2.0 (MIT, (c) 2022 ELABBASSI Hicham).
// The package files are read as TEXT only (never executed).
// Usage: node tools/bodymap-build.mjs <path to react-native-body-highlighter/package/dist>
import fs from 'node:fs';
import path from 'node:path';
const dist = process.argv[2];
const read = (...p) => fs.readFileSync(path.resolve(dist, ...p), 'utf8');
// Keep 1 decimal (the art is ~1448 units tall, so 0.1 is invisible and the file is much smaller).
// A real tokenizer: compact paths write numbers back to back (".6.5" = 0.6 and 0.5, "-.2-.4")
// and arc flags as single digits ("a8 8 0 01-.7" = flags 0 and 1, then -0.7).
const ARGS = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };
function slim(d) {
  const out = []; let i = 0, cmd = '', argi = 0;
  const r1 = (n) => { const v = Math.round(n * 10) / 10; return Object.is(v, -0) ? '0' : String(v); };
  while (i < d.length) {
    const ch = d[i];
    if (/[\s,]/.test(ch)) { i++; continue; }
    if (/[a-zA-Z]/.test(ch)) { cmd = ch; argi = 0; out.push(ch); i++; continue; }
    const k = cmd.toLowerCase();
    if (k === 'a' && (argi % 7 === 3 || argi % 7 === 4)) { if (!/[01]/.test(ch)) throw new Error('arc flag ' + d.slice(i, i + 12)); out.push(ch); i++; argi++; continue; }
    const m = d.slice(i).match(/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/);
    if (!m) throw new Error('bad path at ' + d.slice(i, i + 12));
    out.push(r1(Number(m[0]))); i += m[0].length; argi++;
  }
  // join with spaces (commands stuck to their first number is fine)
  return out.join(' ').replace(/ ([a-zA-Z]) /g, '$1').replace(/^([a-zA-Z]) /, '$1');
}
function parts(src) {
  const out = {};
  // split on each `slug: "..."` and collect every quoted path string up to the next slug
  const chunks = src.split(/slug:\s*"/).slice(1);
  for (const c of chunks) {
    const slug = c.slice(0, c.indexOf('"'));
    if (!/^[a-z-]+$/.test(slug)) throw new Error('bad slug ' + slug);
    const paths = [...c.matchAll(/"([Mm][^"]+)"/g)].map((m) => m[1]).filter((d) => /^[Mm][\d\s.,a-zA-Z-]+$/.test(d)).map(slim);
    if (paths.length) out[slug] = (out[slug] || []).concat(paths);
  }
  return out;
}
const outline = (src, side) => { const m = src.match(new RegExp(`side === "${side}" && \\(<react_native_svg_1\\.Path[^>]*?d="([^"]+)"`)); if (!m || !/^[\d\s.,a-zA-Z-]+$/.test(m[1])) throw new Error('outline'); return slim(m[1]); };
const vb = (src, side) => { const m = src.match(/viewBox = side === "front" \? "([-\d ]+)" : "([-\d ]+)"/); return side === 'front' ? m[1] : m[2]; };
const male = read('components', 'SvgMaleWrapper.js'), female = read('components', 'SvgFemaleWrapper.js');
const BODY = {
  male: { front: { vb: vb(male, 'front'), outline: outline(male, 'front'), parts: parts(read('assets', 'bodyFront.js')) }, back: { vb: vb(male, 'back'), outline: outline(male, 'back'), parts: parts(read('assets', 'bodyBack.js')) } },
  female: { front: { vb: vb(female, 'front'), outline: outline(female, 'front'), parts: parts(read('assets', 'bodyFemaleFront.js')) }, back: { vb: vb(female, 'back'), outline: outline(female, 'back'), parts: parts(read('assets', 'bodyFemaleBack.js')) } },
};
fs.writeFileSync(path.resolve('tools/bodymap-src.json'), JSON.stringify(BODY)); // then: python3 tools/bodymap-parts.py
for (const g of ['male', 'female']) for (const s of ['front', 'back']) console.log(g, s, BODY[g][s].vb, Object.entries(BODY[g][s].parts).map(([k, v]) => k + ':' + v.length).join(' '));

