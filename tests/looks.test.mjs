// Appearance rewards (1.6): catalogue, unlock rules, saving, and that every look has its CSS.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as L from '../app/js/looks.js';
import { RANKS, TITLES } from '../app/js/calc.js';

const css = fs.readFileSync(new URL('../app/styles.css', import.meta.url), 'utf8');
const boot = fs.readFileSync(new URL('../app/js/theme-boot.js', import.meta.url), 'utf8');
const themeJs = fs.readFileSync(new URL('../app/js/theme.js', import.meta.url), 'utf8');
const uiJs = fs.readFileSync(new URL('../app/js/ui.js', import.meta.url), 'utf8');
const sw = fs.readFileSync(new URL('../app/sw.js', import.meta.url), 'utf8');

const J = (level, rankIndex = 0, titles = []) => ({ level, frac: 0, rankIndex, titles: TITLES.map((t) => ({ id: t.id, unlocked: titles.includes(t.id) })) });

test('catalogue: unique ids, every part has a free default, requirements are real', () => {
  const ids = L.ITEMS.map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const s of L.SLOTS) {
    const items = L.ITEMS.filter((i) => i.slot === s.id);
    assert.ok(items.length >= 4, `${s.id} has several looks`);
    assert.ok(items.some((i) => !i.need.lv && !i.need.rank && !i.need.title), `${s.id} has a free look`);
    if (s.id !== 'theme') assert.ok(L.itemById(`${s.id}:${L.DEFAULTS[s.id]}`), `${s.id} default exists`);
  }
  const rankIds = RANKS.map((r) => r.id), titleIds = TITLES.map((t) => t.id);
  for (const i of L.ITEMS) {
    if (i.need.lv) assert.ok(Number.isInteger(i.need.lv) && i.need.lv >= 2 && i.need.lv <= 60, i.id);
    if (i.need.rank) assert.ok(rankIds.includes(i.need.rank), i.id);
    if (i.need.title) assert.ok(titleIds.includes(i.need.title), i.id);
  }
  assert.ok(L.ITEMS.length >= 100, `${L.ITEMS.length} looks`);
});

test('rank titles in the catalogue match the ranks', () => {
  for (const r of RANKS) assert.equal(L.itemById(`title:rank-${r.id}`).name, r.title);
  for (const t of TITLES) assert.equal(L.itemById(`title:${t.id}`).name, t.name);
});

test('rewards are spread out: something at many levels, plus every rank', () => {
  const lvs = [...new Set(L.ITEMS.filter((i) => i.need.lv).map((i) => i.need.lv))].sort((a, b) => a - b);
  assert.ok(lvs.length >= 20, `${lvs.length} reward levels`);
  assert.ok(lvs[0] <= 3, 'first reward comes quickly');
  for (let k = 1; k < lvs.length; k++) assert.ok(lvs[k] - lvs[k - 1] <= 10, `gap before Lv ${lvs[k]}`);
  for (const r of ['D', 'C', 'B', 'A', 'S', 'N']) assert.ok(L.ITEMS.some((i) => i.need.rank === r), `reward for ${r}`);
});

test('unlock rules', () => {
  const ring18 = L.itemById('ring:gradient');
  assert.equal(L.isUnlocked(ring18, J(17)), false);
  assert.equal(L.isUnlocked(ring18, J(18)), true);
  assert.equal(L.isUnlocked(ring18, J(3), ['ring:gradient']), true, 'once earned, kept even if XP drops');
  assert.equal(L.isUnlocked(ring18, null, [], true), true, 'coach has everything');
  assert.equal(L.isUnlocked(L.itemById('frame:notched'), J(5, 1)), false);
  assert.equal(L.isUnlocked(L.itemById('frame:notched'), J(5, 2)), true);
  assert.equal(L.isUnlocked(L.itemById('ring:pulse'), J(30, 3)), false);
  assert.equal(L.isUnlocked(L.itemById('ring:pulse'), J(1, 0, ['iron'])), true);
  assert.deepEqual(L.newlyEarned(J(4), ['fx:sparks']).sort(), ['bg:stars', 'ring:segments']);
  assert.equal(L.newlyEarned(J(1)).length, 0, 'brand-new client: nothing yet, no alert');
  assert.match(L.needText({ lv: 8 }), /Lv 8/); assert.match(L.needText({ rank: 'S' }), /S-Rank/); assert.match(L.needText({ title: 'iron' }), /Iron Will/);
  assert.equal(L.needProgress({ lv: 12 }, { level: 11, frac: 0.999 }), 0.99, 'not 100% until earned');
  assert.equal(L.needProgress({ lv: 12 }, { level: 12, frac: 0 }), 1);
  const nx = L.nextRewards(J(11, 1), [], 3);
  assert.equal(nx[0].need.lv, 12, 'next reward is the nearest level');
});

test('equipped: locked, unknown or broken saved values fall back to the default', () => {
  const eq = L.equipped({ eq: { ring: 'gradient', bg: 'stars', frame: '<script>', bar: 'nope', title: 'iron' } }, 'blue', J(5));
  assert.equal(eq.ring, 'classic'); assert.equal(eq.bg, 'stars'); assert.equal(eq.frame, 'brackets'); assert.equal(eq.bar, 'smooth'); assert.equal(eq.title, 'none');
  assert.equal(L.equipped(null, 'rose', null).theme, 'rose');
  assert.equal(L.equipped({ eq: { ring: 'gradient' }, got: ['ring:gradient'] }, 'blue', J(2)).ring, 'gradient');
  assert.equal(L.titleText({ title: 'rank-D' }), 'Disciplined Hunter'); assert.equal(L.titleText({ title: 'none' }), '');
});

test('cleanLook writes every part (so a server merge never keeps an old value) and drops junk', () => {
  const c = L.cleanLook({ eq: { ring: 'thin', x: 'y', bg: 'bad' }, got: ['ring:thin', 'ring:thin', 'evil', 'bg:stars'] });
  assert.deepEqual(Object.keys(c.eq).sort(), Object.keys(L.DEFAULTS).sort());
  assert.equal(c.eq.ring, 'thin'); assert.equal(c.eq.bg, 'grid');
  assert.deepEqual(c.got, ['ring:thin', 'bg:stars']);
  assert.ok(JSON.stringify(L.cleanLook({ eq: {}, got: L.ITEMS.map((i) => i.id) })).length < 3000, 'small enough for the profile');
});

test('every look has its drawing: theme blocks, CSS rules, emblem shapes, start-up script, offline file', () => {
  for (const t of L.THEME_IDS) {
    if (t !== 'blue') assert.ok(css.includes(`[data-theme=${t}] {`), `CSS theme ${t}`);
    assert.ok(themeJs.includes(`id: '${t}'`), `theme.js ${t}`);
    assert.ok(new RegExp(`\\b${t}\\b`).test(boot.match(/\/\^\(([^)]*)\)\$\//)[1]), `theme-boot ${t}`);
  }
  const has = (sel) => css.includes(sel);
  for (const i of L.ITEMS) {
    if (i.v === L.DEFAULTS[i.slot]) continue;
    if (i.slot === 'bg') assert.ok(has(`[data-bg=${i.v}] body`), i.id);
    if (i.slot === 'frame') assert.ok((has(`[data-frame=${i.v}] .win`) || has(`[data-frame=${i.v}] .view .win`)) && has(`.fthumb.f-${i.v}`), i.id);
    if (i.slot === 'ring') assert.ok(has(`.rg-${i.v} `) || has(`.rg-${i.v}.`), i.id);
    if (i.slot === 'bar') assert.ok(has(`[data-bar=${i.v}] .meter`) && has(`.bthumb.b-${i.v}`), i.id);
    if (i.slot === 'name') assert.ok(has(`.nm-${i.v}`), i.id);
    if (i.slot === 'fx') assert.ok(has(`.fx-${i.v}`) && has(`.fxthumb.ft-${i.v}`), i.id);
    if (i.slot === 'emblem') assert.ok(uiJs.includes(`${i.v}: ['`), i.id);
  }
  assert.ok(sw.includes("'js/looks.js'"), 'stored for offline use');
  // every art file the styles or the catalogue use exists, and is stored for offline use
  const ui = fs.readFileSync(new URL('../app/js/ui.js', import.meta.url), 'utf8');
  const refs = new Set([...css.matchAll(/url\((img\/looks\/[a-z0-9-]+\.webp)\)/g), ...L.ITEMS.flatMap((i) => [...String(i.sw).matchAll(/url\((img\/looks\/[a-z0-9-]+\.webp)\)/g)])].map((m) => m[1]));
  for (const e of ['crown', 'seal', 'wings', 'laurel', 'dragon']) refs.add(`img/looks/em-${e}.webp`);
  assert.ok(ui.includes('img/looks/em-${shape}.webp'), 'emblem art is drawn from img/looks');
  assert.ok(refs.size >= 30, `${refs.size} art files used`);
  for (const r of refs) { assert.ok(fs.existsSync(new URL(`../app/${r}`, import.meta.url)), `${r} exists`); assert.ok(sw.includes(`'${r}'`), `${r} stored offline`); }
});

test('earned colour themes never look like a warning: accents stay away from amber/red and macro colours', () => {
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const hue = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return null; let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; return h < 0 ? h + 360 : h; };
  for (const t of L.THEME_IDS) {
    const block = t === 'blue' ? css.slice(css.indexOf(':root {')) : css.slice(css.indexOf(`[data-theme=${t}] {`));
    const acc = block.match(/--acc:\s*(#[0-9a-f]{6})/i)[1];
    const [r, g, b] = hex(acc); const sat = Math.max(r, g, b) - Math.min(r, g, b);
    const h = hue([r, g, b]);
    if (sat > 40) assert.ok(h > 170 && h < 345, `${t} accent ${acc} hue ${Math.round(h)} is blue/violet/pink, not red/orange/yellow/green`);
  }
});

test('art files: finished WebP images (real images, not too heavy), credited', () => {
  const dir = new URL('../app/img/looks/', import.meta.url);
  const files = fs.readdirSync(dir).filter((x) => x.endsWith('.webp'));
  assert.ok(files.length >= 40, `${files.length} art files`);
  let total = 0;
  for (const f of files) {
    const b = fs.readFileSync(new URL(f, dir)); total += b.length;
    assert.ok(b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP', `${f} is a WebP image`);
    assert.ok(b.length < 160 * 1024, `${f} is under 160 KB (${Math.round(b.length / 1024)} KB)`);
  }
  assert.ok(total < 1.6 * 1024 * 1024, `all art together under 1.6 MB (${Math.round(total / 1024)} KB)`);
  assert.ok(!fs.readdirSync(dir).some((x) => x.endsWith('.svg')), 'no leftover code-drawn SVG art');
  const credits = fs.readFileSync(new URL('CREDITS.txt', dir), 'utf8');
  assert.ok(/public domain/i.test(credits) && /openclipart/.test(credits));
});

test('fantasy looks reach the highest levels, and every new frame pairs with something to earn', () => {
  const top = Math.max(...L.ITEMS.filter((i) => i.need.lv).map((i) => i.need.lv));
  assert.ok(top >= 60, 'something to earn up to Lv 60');
  for (const v of ['dragon', 'blade', 'vine', 'thorn', 'knot', 'crest']) assert.ok(L.itemById(`frame:${v}`), v);
  assert.equal(L.needText({ lv: 45 }), 'Reach Lv 45');
  assert.equal(L.itemById('title:dragonrider').name, 'Dragon Rider');
});
