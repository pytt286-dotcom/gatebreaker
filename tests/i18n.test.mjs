// i18n (1.10): every English line the app can show has a Thai translation, with the same
// placeholders and HTML tags, and every built-in food has a Thai name.
// Run: node --test tests/i18n.test.mjs   (DUMP=missing.json node tests/i18n.test.mjs writes the missing keys)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from '../app/js/calc.js';
import * as L from '../app/js/looks.js';
import { THEMES } from '../app/js/theme.js';
import { GUIDE, GOALS, HOOK, SATIETY } from '../app/js/guide.js';
import { FOODS, searchFoods, foodName, thKey } from '../app/js/foods.js';
import { TH_FOOD } from '../app/js/foods-th.js';
import { TH } from '../app/js/lang/th.js';
import { t, tn, useLang, addDict, lang } from '../app/js/i18n.js';
import { EXERCISES, GROUPS, EQUIP } from '../app/js/exercises.js';
import { TIERS } from '../app/js/strength.js';
import * as PR from '../app/js/programs.js';
import { MICROS } from '../app/js/foods-micro.js';
import { CARDIO, EFFORTS } from '../app/js/cardio.js';
import { MYTHS, MYTH_CATS } from '../app/js/myths.js';

const here = dirname(fileURLToPath(import.meta.url));
const JS = join(here, '../app/js');
const files = [...readdirSync(JS).filter((f) => f.endsWith('.js')).map((f) => join(JS, f)), ...readdirSync(join(JS, 'store')).map((f) => join(JS, 'store', f))];

/** Read one JS string literal starting at s[i] (quote char). Returns [value|null(dynamic), endIndex]. */
function readLit(s, i) {
  const q = s[i];
  if (!`'"\``.includes(q)) return [undefined, i];
  let j = i + 1, dyn = false;
  while (j < s.length && s[j] !== q) { if (s[j] === '\\') j++; else if (q === '`' && s[j] === '$' && s[j + 1] === '{') dyn = true; j++; }
  const lit = s.slice(i, j + 1);
  return [dyn ? null : Function(`return ${lit}`)(), j + 1];
}
/** Skip one argument (balanced brackets, strings) and return the index of the following , or ). */
function skipArg(s, i) {
  let d = 0;
  while (i < s.length) {
    const c = s[i];
    if (`'"\``.includes(c)) { i = readLit(s, i)[1]; continue; }
    if ('([{'.includes(c)) d++;
    else if (')]}'.includes(c)) { if (d === 0) return i; d--; }
    else if (c === ',' && d === 0) return i;
    i++;
  }
  return i;
}
export function scanKeys(src) {
  const out = new Set();
  const re = /(?<![\w.$])(t|tn|N_)\(/g; let m;
  while ((m = re.exec(src))) {
    let i = m.index + m[0].length;
    const ws = () => { while (/\s/.test(src[i])) i++; };
    ws();
    if (m[1] === 'tn') { i = skipArg(src, i); if (src[i] !== ',') continue; i++; ws(); const [a, e1] = readLit(src, i); i = e1; ws(); if (src[i] !== ',') continue; i++; ws(); const [b] = readLit(src, i); if (a) out.add(a); if (b) out.add(b); continue; }
    const [v] = readLit(src, i); if (v) out.add(v);
  }
  return out;
}

const keys = new Set();
for (const f of files) for (const k of scanKeys(readFileSync(f, 'utf8'))) keys.add(k);
// catalogues shown with t(value)
for (const a of C.ACTIVITY) { keys.add(a.label); keys.add(a.desc); }
for (const f of C.FREQS) keys.add(f.label);
for (const w of C.WEEKDAYS) keys.add(w);
for (const r of C.RANKS) { keys.add(r.name); keys.add(r.title); }
for (const x of C.TITLES) { keys.add(x.name); keys.add(x.desc); }
for (const s of L.SLOTS) { keys.add(s.name); keys.add(s.desc); }
for (const i of L.ITEMS) { keys.add(i.name); if (i.desc) keys.add(i.desc); }
for (const th of THEMES) keys.add(th.name);
for (const g of GOALS) { keys.add(g.name); keys.add(g.short); }
for (const [name, hook] of Object.values(HOOK)) { keys.add(name); keys.add(hook); }
for (const [n] of SATIETY) keys.add(n);
const guideKeys = new Set();
for (const s of GUIDE) {
  guideKeys.add(s.title); guideKeys.add(s.intro);
  for (const b of s.blocks) { guideKeys.add(b.h); if (b.kind !== 'rank') for (const it of b.items) guideKeys.add(it); }
  for (const g of Object.values(s.goals || {})) { guideKeys.add(g.why); for (const it of [...(g.good || []), ...(g.easy || [])]) guideKeys.add(it); }
}
for (const m of MYTHS) for (const x of [m.claim, m.short, m.why, m.tip]) guideKeys.add(x); // 1.15 Myth buster
for (const c of MYTH_CATS) guideKeys.add(c.name);
for (const k of guideKeys) keys.add(k);
// 1.11 training catalogues: exercise names + how-to, muscle groups, equipment, tiers, plans, days, nutrients
for (const e of EXERCISES) { keys.add(e.name); for (const h of e.how) keys.add(h); }
for (const g of GROUPS) { keys.add('muscle: ' + g.name); keys.add(g.desc); } // muscle names use their own keys (train.js mt)
for (const q of EQUIP) keys.add(q.name);
for (const x of TIERS) keys.add(x.name);
for (const l of PR.LEVELS) { keys.add(l.name); keys.add(l.desc); }
for (const ty of PR.TYPES) { keys.add(ty.name); keys.add(ty.short); keys.add(ty.what); }
for (const f of PR.FOCUS) { keys.add(f.name); keys.add(f.desc); }
for (const ty of PR.TYPES) for (const d of [2, 3, 4, 5, 6]) for (const lv of ['new', 'some', 'exp']) { keys.add(PR.fitNote(ty.id, d, lv)); for (const variety of [false, true]) for (const day of PR.buildPlan({ type: ty.id, days: d, level: lv, variety }).cycle) keys.add(day.name); }
for (const c of CARDIO) keys.add(c.name);
for (const e of EFFORTS) { keys.add(e.name); keys.add(e.desc); }
for (const k of ['Cardio', 'New day', 'Workout']) keys.add(k); // day and session names stored in English
for (const m of MICROS) keys.add(m.name);

const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(',');
const tags = (s) => [...s.matchAll(/<\/?([a-z]+)/g)].map((x) => x[1]).sort().join(',');

if (process.env.DUMP) {
  const miss = [...keys].filter((k) => !(k in TH));
  writeFileSync(process.env.DUMP, JSON.stringify(miss, null, 1));
  console.log(`${miss.length} of ${keys.size} keys missing → ${process.env.DUMP}`);
}

test('every English line has a Thai translation', () => {
  const miss = [...keys].filter((k) => typeof TH[k] !== 'string' || !TH[k].trim());
  assert.deepEqual(miss, [], `${miss.length} missing, e.g. ${JSON.stringify(miss.slice(0, 5))}`);
});
test('translations keep the same {placeholders} and HTML tags', () => {
  for (const k of keys) {
    const v = TH[k]; if (typeof v !== 'string') continue;
    assert.equal(ph(v), ph(k), `placeholders differ: ${k}`);
    assert.equal(tags(v), tags(k), `HTML tags differ: ${k}`);
  }
});
test('no stale Thai entries (keys the app no longer uses)', () => {
  const stale = Object.keys(TH).filter((k) => !keys.has(k));
  assert.deepEqual(stale, [], `stale: ${JSON.stringify(stale.slice(0, 8))}`);
});
test('Thai text is really Thai (not English left in by mistake)', () => {
  const ok = /^(Lv \{n\}|\{n\}|kcal|XP)$/;
  for (const k of keys) {
    const v = TH[k]; if (typeof v !== 'string' || ok.test(k)) continue;
    if (/[a-z]{3}/i.test(k)) assert.ok(/[฀-๿]/.test(v) || /^[\w .,:%()+\-–/{}·]+$/.test(v), `no Thai letters in: ${k} → ${v}`);
  }
});
test('every built-in food has a Thai name, and Thai search finds it', () => {
  for (const f of FOODS) assert.ok(TH_FOOD[f[0]], `no Thai name: ${f[0]}`);
  assert.deepEqual(Object.keys(TH_FOOD).filter((k) => !FOODS.some((f) => f[0] === k)), []);
  const names = (q, o) => searchFoods(q, [], 5, o).map((x) => x.name);
  assert.ok(names('กะเพรา')[0].includes('กะเพรา'));
  assert.ok(names('กระเพรา').some((n) => n.includes('กะเพรา')), 'common misspelling กระเพรา');
  assert.ok(names('ก๋วยเตี๋ยว').some((n) => n.includes('ก๋วยเตี๋ยว')));
  assert.ok(names('ก๊วยเตี๋ยว').some((n) => n.includes('ก๋วยเตี๋ยว')), 'wrong tone mark still finds it');
  assert.ok(names('อกไก่')[0].startsWith('อกไก่'));
  assert.ok(names('ข้าว มัน ไก่').includes('ข้าวมันไก่'), 'spaces between Thai words');
  assert.equal(names('chicken breast', { th: true })[0], 'อกไก่ (สุก)', 'English typed in Thai mode → Thai name');
  assert.equal(names('chicken breast')[0], 'Chicken breast, cooked', 'English mode unchanged');
  // a food logged with its Thai name picks up the built-in numbers
  const mine = searchFoods('อกไก่', [{ name: 'อกไก่ (สุก)', kcal100: 1, g: 120, count: 3 }], 3);
  assert.equal(mine[0].name, 'อกไก่ (สุก)'); assert.equal(mine[0].kcal100, 170); assert.equal(mine[0].serving, 120);
  assert.equal(thKey('กระเพรา'), thKey('กะเพรา'));
});
test('t() fills placeholders, falls back to English, and switches back', () => {
  addDict(TH); addDict({ 'Hello {name}': 'สวัสดี {name}' });
  useLang('th'); assert.equal(t('Hello {name}', { name: 'Ton' }), 'สวัสดี Ton'); assert.equal(t('Not in the dictionary'), 'Not in the dictionary');
  assert.equal(tn(2, '{n} day', '{n} days'), '2 วัน');
  assert.equal(foodName('Boiled egg'), 'ไข่ต้ม');
  useLang('en'); assert.equal(t('Hello {name}', { name: 'Ton' }), 'Hello Ton'); assert.equal(lang(), 'en'); assert.equal(foodName('Boiled egg'), 'Boiled egg');
});
