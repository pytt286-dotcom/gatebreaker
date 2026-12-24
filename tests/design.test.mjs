// Design checks that need no browser: macro colours stay clearly different from each other
// (also for red-green colour blindness) and from the status colours they could be confused with.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TIERS } from '../app/js/strength.js';

const css = fs.readFileSync(new URL('../app/styles.css', import.meta.url), 'utf8');
const root = css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {')));
const v = (name) => { const m = root.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i')); assert.ok(m, name); return m[1]; };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toLab = ([r, g, b]) => {
  [r, g, b] = [r, g, b].map(lin);
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, y = 0.2126 * r + 0.7152 * g + 0.0722 * b, z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
};
// Machado et al. 2009, severity 1.0, applied in linear RGB
const DEUT = [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]];
const PROT = [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]];
const sim = (c, M) => { const l = c.map(lin); return M.map((row) => { const t = Math.min(1, Math.max(0, row[0] * l[0] + row[1] * l[1] + row[2] * l[2])); return t <= 0.0031308 ? 12.92 * t : 1.055 * t ** (1 / 2.4) - 0.055; }); };
const dE = (a, b) => { const p = toLab(a), q = toLab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };

const macros = { protein: v('m-p'), carbs: v('m-c'), fat: v('m-f'), fibre: v('m-fb') };
test('macro colours are clearly different (normal vision and colour blindness)', () => {
  const names = Object.keys(macros);
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
    const a = rgb(macros[names[i]]), b = rgb(macros[names[j]]);
    assert.ok(dE(a, b) > 40, `${names[i]} vs ${names[j]}: ΔE ${dE(a, b).toFixed(1)}`);
    assert.ok(dE(sim(a, DEUT), sim(b, DEUT)) > 15, `${names[i]} vs ${names[j]} (deuteranopia): ΔE ${dE(sim(a, DEUT), sim(b, DEUT)).toFixed(1)}`);
    assert.ok(dE(sim(a, PROT), sim(b, PROT)) > 15, `${names[i]} vs ${names[j]} (protanopia): ΔE ${dE(sim(a, PROT), sim(b, PROT)).toFixed(1)}`);
  }
});
test('fibre is not the "cleared" green, carbs is not the daily-limit line', () => {
  assert.ok(dE(rgb(macros.fibre), rgb(v('st-cleared'))) > 20, 'fc ' + dE(rgb(macros.fibre), rgb(v('st-cleared'))).toFixed(1));
  assert.ok(dE(rgb(macros.carbs), rgb(v('st-limit'))) > 20);
});
// 1.15: small grey text (hints, dates, menu labels) has to be readable in every colour theme.
test('hint and label text reaches 4.5:1 on panels, sheets and the page in every theme', () => {
  const full = (h) => (h.length === 4 ? '#' + [...h.slice(1)].map((c) => c + c).join('') : h);
  const L = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const cr = (a, b) => (Math.max(L(a), L(b)) + 0.05) / (Math.min(L(a), L(b)) + 0.05);
  const blocks = [...css.matchAll(/(:root|\[data-theme=([a-z]+)\]) \{([^}]*--mute:[^}]*)\}/g)];
  assert.ok(blocks.length >= 12, `themes found: ${blocks.length}`);
  for (const [, , name = 'azure', b] of blocks) {
    const hex = (k) => rgb(full(b.match(new RegExp(`--${k}: (#[0-9a-f]{3,6})`, 'i'))[1]));
    const bg = hex('bg'), pa = b.match(/--panel-a: rgba\(([^)]*)\)/)[1].split(',').map(Number);
    const panel = [0, 1, 2].map((i) => (pa[i] / 255) * pa[3] + bg[i] * (1 - pa[3]));
    for (const k of ['mute', 'dim', 'ink']) for (const [w, back] of [['page', bg], ['panel', panel], ['sheet', hex('sheet-a')]]) {
      const c = cr(hex(k), back); assert.ok(c >= 4.5, `${name}: --${k} on ${w} is ${c.toFixed(2)}:1`);
    }
  }
});
test('button and own-message text reaches 4.5:1 in every theme', () => {
  const L = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const cr = (a, b) => (Math.max(L(a), L(b)) + 0.05) / (Math.min(L(a), L(b)) + 0.05);
  for (const [, , name = 'azure', b] of css.matchAll(/(:root|\[data-theme=([a-z]+)\]) \{([^}]*--mute:[^}]*)\}/g)) {
    const hex = (k) => rgb(b.match(new RegExp(`--${k}: (#[0-9a-f]{6})`, 'i'))[1]);
    for (const [k, ink] of [['btn', [1, 1, 1]], ['me', hex('me-meta')]]) {
      const a = hex(k + '-a'), z = hex(k + '-b'), c = cr(ink, a.map((x, i) => (x + z[i]) / 2));
      assert.ok(c >= 4.5, `${name}: text on --${k} is ${c.toFixed(2)}:1`);
    }
  }
});

// 1.17: Pytt couldn't tell E from D (brown and bronze were ΔE 31 apart).
test('rank colours: every pair is clearly different, the same in both places, and readable as text', () => {
  const rk = [...css.matchAll(/\.rk-([EDCBASN]) \{ color: (#[0-9a-f]{6}); \}/g)].map((m) => [m[1], m[2]]);
  assert.equal(rk.length, 7); assert.deepEqual(rk.map((x) => x[1]), TIERS.map((x) => x.color), 'player ranks and muscle ranks share one ladder');
  const train = fs.readFileSync(new URL('../app/js/train.js', import.meta.url), 'utf8').match(/RANK_COLOR = \{([^}]*)\}/)[1]; for (const [k, c] of rk) assert.ok(train.includes(`${k}: '${c}'`), k);
  for (let i = 0; i < 7; i++) for (let j = i + 1; j < 7; j++) { const d = dE(rgb(rk[i][1]), rgb(rk[j][1])); assert.ok(d > 45, `${rk[i][0]} vs ${rk[j][0]}: ΔE ${d.toFixed(0)}`); }
  // 1.18: the order means something: white = just starting, then green, blue, purple, gold, orange, red (as in most games)
  const hsl = (c) => { const [r, g, b] = rgb(c), M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; const h = !d ? 0 : M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, d]; };
  assert.ok(hsl(rk[0][1])[1] < 0.1, 'the first rank is white'); [[100, 150], [195, 225], [255, 285], [40, 52], [15, 32], [340, 360]].forEach(([a, b], i) => { const h = hsl(rk[i + 1][1])[0]; assert.ok(h >= a && h <= b, `${rk[i + 1][0]} hue ${h.toFixed(0)}`); });
  const L = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]); for (const [k, c] of rk) assert.ok((L(rgb(c)) + 0.05) / (L(rgb('#0b1430')) + 0.05) >= 4.5, k + ' as text');
});
