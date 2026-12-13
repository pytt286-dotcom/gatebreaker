// 1.11 training, profile pictures (data side) and More nutrients: unit tests.
// Run: node --test tests/train.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXERCISES, EX, GROUPS, EQUIP, searchExercises, stepKg, restFor, nudgeStep } from '../app/js/exercises.js';
import * as ST from '../app/js/strength.js';
import * as P from '../app/js/programs.js';
import { BODY } from '../app/js/bodymap.js';
import { MICRO, MICROS } from '../app/js/foods-micro.js';
import { FOODS, searchFoods } from '../app/js/foods.js';
import * as C from '../app/js/calc.js';

const APP = join(dirname(fileURLToPath(import.meta.url)), '../app');
const gids = GROUPS.map((g) => g.id);

test('exercise library: every exercise is complete and trains known muscles', () => {
  assert.ok(EXERCISES.length >= 50);
  const ids = new Set();
  for (const e of EXERCISES) {
    assert.ok(!ids.has(e.id), 'unique id ' + e.id); ids.add(e.id);
    assert.ok(EQUIP.some((q) => q.id === e.eq), e.id + ' equipment');
    assert.ok(e.p.length >= 1 && e.p.every((g) => gids.includes(g)) && e.s.every((g) => gids.includes(g)), e.id + ' muscles');
    assert.ok(e.how.length >= 2 && e.how.every((h) => h.length > 5), e.id + ' how-to');
    assert.ok(e.std || e.bw, e.id + ' has a strength standard');
    if (e.bw) for (const s of ['m', 'f']) { const r = e.bw.reps[s]; assert.equal(r.length, 5); for (let i = 1; i < 5; i++) assert.ok(r[i] > r[i - 1], e.id + ' reps rise'); }
    assert.ok(stepKg(e) > 0);
  }
  // every muscle group can be ranked by at least two exercises where it is the main muscle
  for (const g of gids) assert.ok(EXERCISES.filter((e) => e.p.includes(g)).length >= 2, g);
  assert.ok(searchExercises('bench').length >= 4);
  assert.ok(searchExercises('', { group: 'glutes' }).every((e) => e.p.includes('glutes') || e.s.includes('glutes')));
});

test('strength standards rise through the tiers and scale with body weight', () => {
  for (const e of EXERCISES) for (const sex of ['male', 'female']) {
    const s70 = ST.standards(e, sex, 70);
    for (let i = 1; i < 5; i++) assert.ok(s70[i] > s70[i - 1], `${e.id} ${sex}`);
    const s100 = ST.standards(e, sex, 100);
    if (!e.bw) {
      assert.ok(s100[2] > s70[2], 'heavier lifters need more in total');
      assert.ok(s100[2] / 100 < s70[2] / 70, 'but less per kilo');
    }
  }
  // women's standards are lower than men's at the same body weight (except hip thrust, adductors etc. can be close)
  assert.ok(ST.standards(EX.bench, 'female', 60)[2] < ST.standards(EX.bench, 'male', 60)[2]);
});

test('e1RM, scores and tiers', () => {
  assert.equal(ST.e1rm(100, 1), 100);
  assert.equal(Math.round(ST.e1rm(100, 5)), 117);
  assert.equal(ST.e1rm(100, 40), ST.e1rm(100, 20), 'reps above 20 count as 20');
  assert.equal(ST.e1rm(0, 5), 0); assert.equal(ST.e1rm(50, 0), 0);
  const thr = [10, 20, 30, 40, 50];
  assert.equal(ST.scoreFrom(5, thr), 0.5); assert.equal(ST.scoreFrom(10, thr), 1); assert.equal(ST.scoreFrom(25, thr), 2.5);
  assert.equal(ST.scoreFrom(60, thr), 6); assert.equal(ST.scoreFrom(1e6, thr), ST.MAX_SCORE);
  assert.equal(ST.tierOf(0).label, 'Mortal III'); assert.equal(ST.tierOf(0.5).label, 'Mortal II'); assert.equal(ST.tierOf(0.9).label, 'Mortal I');
  assert.equal(ST.tierOf(3.1).label, 'Hero III'); assert.equal(ST.tierOf(5.99).label, 'Demigod I');
  assert.equal(ST.tierOf(6.4).label, 'Immortal'); assert.equal(ST.tierOf(6.4).step, null);
  assert.equal(ST.tierOf(null), null);
  // a realistic intermediate male bench (100 kg x 5 at 80 kg) is a Hero; a 60 kg x 8 beginner bench is below
  assert.equal(ST.tierOf(ST.setValue(EX.bench, { w: 100, r: 5 }, 'male', 80).score).tier.id, 'hero');
  assert.ok(ST.setValue(EX.bench, { w: 60, r: 8 }, 'male', 80).score < 3);
  // assisted pull-ups still earn points; more help = fewer points
  const a = ST.setValue(EX.pullup, { w: -20, r: 8 }, 'female', 60).score, b = ST.setValue(EX.pullup, { w: -35, r: 8 }, 'female', 60).score;
  assert.ok(a > 0 && b > 0 && a > b);
  // extra weight on dips beats body weight only
  assert.ok(ST.setValue(EX.dips, { w: 20, r: 8 }, 'male', 80).score > ST.setValue(EX.dips, { w: 0, r: 8 }, 'male', 80).score);
});

const W = (id, d, ex, extra = {}) => ({ id, d, at: Date.parse(d + 'T18:00:00'), ex, goal: 3, ...extra });
test('history replay: records, ranks never drop, XP caps, weekly goals and streaks', () => {
  const list = [
    W('a', '2026-11-30', [{ x: 'bench', s: [{ w: 60, r: 8 }, { w: 60, r: 8 }, { w: 60, r: 7 }] }]),
    W('b', '2026-12-02', [{ x: 'bench', s: [{ w: 62.5, r: 8 }, { w: 62.5, r: 8 }, { w: 30, r: 5, wu: 1 }] }]),
    W('c', '2026-12-04', [{ x: 'bench', s: [{ w: 40, r: 5 }, { w: 40, r: 5 }, { w: 40, r: 5 }] }]), // a light day
    W('d', '2026-12-08', [{ x: 'squat', s: [{ w: 100, r: 5 }] }]), // 1 set only
  ];
  const tr = ST.trainStats(list, 'male', { bwOn: () => 80, today: '2026-12-09', goalNow: 3 });
  assert.equal(tr.n, 4);
  assert.deepEqual(tr.per.b.prs, ['bench'], 'heavier set = record');
  assert.deepEqual(tr.per.c.prs, [], 'lighter day is not a record');
  assert.equal(tr.per.b.sets, 2, 'warm-ups are not counted');
  const chestAfterB = ST.trainStats(list.slice(0, 2), 'male', { bwOn: () => 80 }).mus.chest.score;
  assert.equal(tr.mus.chest.score, chestAfterB, 'a light day never lowers a rank');
  assert.ok(tr.mus.triceps.score < tr.mus.chest.score, 'helper muscles get 85%');
  assert.equal(tr.per.d.xp, ST.XP.short, 'fewer than 3 sets = small XP');
  assert.equal(tr.weeksMet, 1, 'week of 30 Nov had 3 workouts (goal 3)');
  assert.equal(tr.streak, 1, 'this week is not over yet, so the streak still stands');
  assert.equal(tr.bestStreak, 1);
  assert.equal(tr.week.n, 1);
  // XP caps: at most 5 records and 5 steps count in one workout
  const big = W('x', '2026-12-10', EXERCISES.filter((e) => !e.bw).slice(0, 12).map((e) => ({ x: e.id, s: [{ w: 999, r: 5 }] })));
  const t2 = ST.trainStats([...list, big], 'male', { bwOn: () => 80, today: '2026-12-10' });
  assert.ok(t2.per.x.xp <= ST.XP.workout + ST.XP.pr * ST.XP.prMax + ST.XP.step * ST.XP.stepMax);
  // overall = weighted average of all 14 muscles, untrained count 0
  assert.ok(tr.overall > 0 && tr.overall < tr.top);
  assert.equal(ST.trainStats([], 'male').overall, null);
  // broken records are skipped, never crash
  assert.doesNotThrow(() => ST.trainStats([null, { d: 'x' }, { d: '2026-01-01', ex: [{ x: 'nope', s: [{ w: 1, r: 1 }] }, { x: 'bench' }, { x: 'bench', s: [null, { w: 'a', r: 'b' }] }] }], 'female'));
});

test('weekly streak breaks after a missed week', () => {
  const list = ['2026-11-02', '2026-11-04', '2026-11-06', '2026-11-16', '2026-11-18', '2026-11-20', '2026-11-23', '2026-11-25', '2026-11-27'].map((d, i) => W('w' + i, d, [{ x: 'bench', s: [{ w: 50, r: 8 }, { w: 50, r: 8 }, { w: 50, r: 8 }] }]));
  const tr = ST.trainStats(list, 'male', { bwOn: () => 80, today: '2026-12-01', goalNow: 3 });
  assert.equal(tr.weeksMet, 3); assert.equal(tr.bestStreak, 2); assert.equal(tr.streak, 2, 'this week (1 Dec) has not finished, so the streak is still 2');
  const later = ST.trainStats(list, 'male', { bwOn: () => 80, today: '2026-12-08', goalNow: 3 });
  assert.equal(later.streak, 0, 'a whole week without training ends the streak');
});

test('suggestions follow double progression', () => {
  const last = { sets: [{ w: 60, r: 10 }, { w: 60, r: 10 }, { w: 60, r: 10 }] };
  assert.deepEqual(ST.suggest(EX.bench, last, 6, 10), { w: 62.5, lo: 6, hi: 10, why: 'up', step: 2.5 });
  assert.equal(ST.suggest(EX.squat, last, 6, 10).w, 65, 'legs take bigger steps');
  assert.equal(ST.suggest(EX.dbcurl, last, 6, 10).w, 62, 'dumbbells go up 2 kg');
  const miss = ST.suggest(EX.bench, { sets: [{ w: 60, r: 10 }, { w: 60, r: 8 }] }, 6, 10);
  assert.equal(miss.why, 'same'); assert.equal(miss.w, 60); assert.equal(miss.reps, 10);
  assert.equal(ST.suggest(EX.bench, null, 6, 10).why, 'new');
  assert.ok(Math.abs(ST.suggest(EX.bench, last, 6, 10, 'lb').step - 5 * ST.LB) < 0.01, '5 lb step in lb');
  const ws = [W('a', '2026-12-01', [{ x: 'bench', s: [{ w: 50, r: 9 }] }]), W('b', '2026-12-03', [{ x: 'bench', s: [{ w: 55, r: 7 }] }])];
  assert.equal(ST.lastSession(ws, 'bench').d, '2026-12-03');
  assert.equal(ST.lastSession(ws, 'squat'), null);
  assert.ok(ST.looksWrong(EX.bench, { w: 300, r: 10 }, 'male', 80, null), 'a world record is probably a typo');
  assert.ok(!ST.looksWrong(EX.bench, { w: 80, r: 5 }, 'male', 80, { v: 75 }));
  assert.equal(ST.showW(61.23, 'lb'), 135); assert.equal(ST.showW(62.4, 'kg'), 62.5);
});

test('plans: every option is valid for every week, level, time and sex', () => {
  for (const d of [2, 3, 4, 5, 6]) for (const lv of ['new', 'some', 'exp']) {
    const opts = P.options(d, lv);
    assert.ok(opts.length >= 2 && opts.every((o) => P.TYPES.some((t) => t.id === o)));
    for (const type of opts) for (const len of P.LENGTHS) for (const sex of ['male', 'female']) for (const { id: focus } of P.FOCUS) {
      const plan = P.buildPlan({ type, days: d, level: lv, len, sex, focus });
      assert.equal(plan.focus, focus);
      assert.equal(plan.wd.length, d);
      for (const day of plan.cycle) {
        assert.ok(day.slots.length >= 3 && day.slots.length <= 8, `${type} ${day.name} size`);
        assert.ok(day.slots.every((s) => EX[s.x] && s.sets >= 1 && s.lo >= 1 && s.hi >= s.lo), `${type} ${day.name} slots`);
        assert.equal(new Set(day.slots.map((s) => s.x)).size, day.slots.length, 'no exercise twice in a day');
        assert.ok(P.dayMinutes(day, len) <= Math.max(len, 24), `${type} ${focus} ${day.name} fits ${len} min (${P.dayMinutes(day, len)})`);
        if (len <= 30) assert.ok(day.slots.every((s) => s.sets <= 3), 'quick sessions: 2–3 sets');
        if (lv === 'new') assert.ok(!day.slots.some((s) => ['squat', 'deadlift', 'bench', 'ohp'].includes(s.x)), 'new lifters start with easier versions');
      }
      // every major muscle is trained somewhere in a 60+ minute plan
      if (len >= 60) for (const g of ['chest', 'back', 'shoulders', 'quads', 'hams', 'glutes']) assert.ok(plan.cycle.some((day) => day.slots.some((s) => EX[s.x].p.includes(g))), `${type} ${d}d ${lv} ${focus} trains ${g}`);
      // a focus really adds work for those muscles
      if (len >= 45) {
        const sets = (pl, gs) => pl.cycle.reduce((a, day) => a + day.slots.filter((s) => EX[s.x].p.some((m) => gs.includes(m))).reduce((b, s) => b + s.sets, 0), 0);
        const bal = P.buildPlan({ type, days: d, level: lv, len, sex });
        if (focus === 'lower') assert.ok(sets(plan, ['glutes']) > sets(bal, ['glutes']), `${type} ${d}d ${lv} ${len}: glute focus adds glute sets`);
        if (focus === 'upper') assert.ok(sets(plan, ['shoulders', 'biceps', 'triceps']) > sets(bal, ['shoulders', 'biceps', 'triceps']), `${type} ${d}d ${lv} ${len}: upper focus adds arm/shoulder sets`);
      }
    }
  }
  assert.equal(P.options(4)[0], 'ul'); assert.equal(P.options(6)[0], 'ppl'); assert.equal(P.options(2)[0], 'fb'); assert.equal(P.options(5)[0], 'hyb');
  const p = P.buildPlan({ type: 'ppl', days: 6 });
  assert.equal(P.nextDay({ ...p, next: 7 }).id, p.cycle[1].id, 'the cycle wraps round');
});

test('stored plans are cleaned: bad data can never crash a screen', () => {
  assert.equal(P.cleanPlan(null), null); assert.equal(P.cleanPlan({ cycle: 'x' }), null); assert.equal(P.cleanPlan({ cycle: [] }), null);
  const c = P.cleanPlan({ type: 'fb', days: 99, next: 5, wd: [1, 9, 'x'], cycle: [{ id: 'a', name: '<b>', slots: [{ x: 'bench', sets: 99, lo: 0, hi: -2 }, { x: 'nope' }] }] });
  assert.equal(c.days, 7); assert.deepEqual(c.wd, [1]); assert.equal(c.next, 0);
  assert.deepEqual(c.cycle[0].slots, [{ x: 'bench', sets: 10, lo: 1, hi: 1 }]);
});

test('calc: training XP joins the level; the Hunter rank stays food-only; new titles unlock', () => {
  const p = { startDate: '2026-11-01', startWeight: 80, goalWeight: 75, mode: 'lose', sex: 'male', heightCm: 178, dob: '1990-01-01', activity: 'moderate' };
  const ep = C.energyPlan(p, {}, 80, '2026-12-01');
  const j0 = C.journey(p, {}, {}, [], '2026-12-01', ep);
  const j1 = C.journey(p, {}, {}, [], '2026-12-01', ep, { xp: 500, n: 12, prs: 10, bestStreak: 4, top: 4.2 });
  assert.equal(j1.xp - j0.xp, 500); assert.equal(j1.trainXp, 500); assert.equal(j1.rankIndex, j0.rankIndex);
  const on = (j, id) => j.titles.find((x) => x.id === id).unlocked;
  for (const id of ['firstrep', 'regular', 'records', 'routine', 'heroic', 'legendary']) { assert.ok(on(j1, id), id); assert.ok(!on(j0, id), id); }
});

test('More nutrients: every built-in food has believable numbers', () => {
  assert.equal(MICROS.length, 5);
  for (const r of FOODS) {
    const m = MICRO[r[0]]; assert.ok(m, 'micro for ' + r[0]); assert.equal(m.length, 5);
    assert.ok(m.every((v) => typeof v === 'number' && v >= 0), r[0]);
    assert.ok(m[0] <= r[3] + 0.05, `${r[0]}: sugar <= carbs`);
    assert.ok(m[3] <= r[4] + 0.05, `${r[0]}: saturated fat <= fat`);
    assert.ok(m[1] <= 3000 && m[2] <= 1500 && m[4] <= 500, r[0] + ' in range');
  }
  assert.ok(Object.keys(MICRO).every((n) => FOODS.some((r) => r[0] === n)), 'no stray names');
  // a few sanity anchors: street food is salty, fruit is not; eggs carry cholesterol
  assert.ok(MICRO['Som tam poo plara'][1] > 600 && MICRO['Banana'][1] < 10 && MICRO['Boiled egg'][4] > 300);
  // search results carry the per-100 g values; calc scales and totals them
  const f = searchFoods('pad thai')[0];
  assert.equal(f.na100, MICRO['Pad thai with shrimp'][1]);
  const s = C.scaleFood(f, 300);
  assert.equal(s.na, Math.round(MICRO['Pad thai with shrimp'][1] * 3));
  const tot = C.dayTotals({ a: { kcal: 100, na: 500, sg: 2.25 }, b: { kcal: 50, na: 250.4, po: 10 } });
  assert.equal(tot.na, 750); assert.equal(tot.sg, 2.3); assert.equal(tot.po, 10);
  const tg = C.microTargets(2000, {});
  assert.deepEqual([tg.sg.max, tg.na.max, tg.po.min, tg.sf.max, tg.cl.max], [65, 2000, 3510, 22, 300]);
  assert.equal(C.microTargets(1500, { naMax: 1500, sgMax: 40 }).na.max, 1500);
});

test('body map: male and female, front and back, every muscle group is drawn', () => {
  const slugGroups = { chest: 'chest', deltoids: 'shoulders', trapezius: 'traps', 'upper-back': 'back', 'lower-back': 'lowback', biceps: 'biceps', triceps: 'triceps', forearm: 'forearms', abs: 'abs', obliques: 'abs', gluteal: 'glutes', quadriceps: 'quads', hamstring: 'hams', calves: 'calves', tibialis: 'calves', adductors: 'adductors' };
  for (const sex of ['male', 'female']) {
    const seen = new Set();
    for (const side of ['front', 'back']) {
      const b = BODY[sex][side];
      assert.match(b.vb, /^-?\d+ -?\d+ \d+ \d+$/); assert.ok(b.outline.length > 100);
      for (const [slug, paths] of Object.entries(b.parts)) {
        for (const d of paths) assert.match(d, /^[Mm][\d\s.,a-zA-Z-]+$/, `${sex} ${side} ${slug}`);
        if (slugGroups[slug]) seen.add(slugGroups[slug]);
      }
    }
    for (const g of gids) assert.ok(seen.has(g), `${sex} body map shows ${g}`);
  }
  // no glued numbers like "0.60.5" (two decimals in one number)
  const src = readFileSync(join(APP, 'js/bodymap.js'), 'utf8');
  assert.ok(!/\d\.\d+\.\d/.test(src.slice(src.indexOf('export'))), 'path numbers are separated');
});

test('art (1.12): every rank and plan has a male and female picture, every tier a badge; credited, small, in SHELL', () => {
  const sw = readFileSync(join(APP, 'sw.js'), 'utf8');
  const credits = readFileSync(join(APP, 'img/art/CREDITS.txt'), 'utf8');
  const names = [...['E', 'D', 'C', 'B', 'A', 'S', 'N'].map((r) => `rank-${r}`), ...P.TYPES.map((x) => `plan-${x.id}`)];
  let total = 0;
  for (const n of names) for (const g of ['m', 'f']) {
    const f = `img/art/${n}-${g}.webp`;
    assert.ok(existsSync(join(APP, f)), f);
    const size = statSync(join(APP, f)).size; total += size;
    assert.ok(size < 70000, `${f} is ${size} bytes`);
    assert.ok(sw.includes(`'${f}'`), `${f} in SHELL`);
    assert.ok(new RegExp(`${n}-${g}\\.webp\\s+https://pixabay\\.com/images/id-\\d+/`).test(credits), `${f} credited with its Pixabay page`);
  }
  assert.ok(total < 1100000, `art total ${total}`);
  for (const x of ST.TIERS) {
    const f = `img/badges/tier-${x.id}.webp`;
    assert.ok(existsSync(join(APP, f)) && statSync(join(APP, f)).size < 40000, f);
    assert.ok(sw.includes(`'${f}'`), `${f} in SHELL`);
  }
  assert.ok(!/img\/art\/tier-/.test(sw), 'old tier pictures are gone from SHELL');
  for (const f of ['js/exercises.js', 'js/strength.js', 'js/programs.js', 'js/bodymap.js', 'js/train.js', 'js/avatar.js', 'js/foods-micro.js', 'js/lang/th-train.js']) assert.ok(sw.includes(`'${f}'`), f + ' in SHELL');
});

test('tier colours are clearly different from each other', () => {
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const lab = (h) => { const [r, g, b] = hex(h).map(lin); let x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, y = r * 0.2126 + g * 0.7152 + b * 0.0722, z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883; const f = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116); [x, y, z] = [f(x), f(y), f(z)]; return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
  const dE = (a, b) => { const [p, q] = [lab(a), lab(b)]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
  const cs = ST.TIERS.map((x) => x.color);
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) assert.ok(dE(cs[i], cs[j]) > 20, `${ST.TIERS[i].id} vs ${ST.TIERS[j].id}: ${dE(cs[i], cs[j]).toFixed(1)}`);
});

test('damaged workout documents are cleaned, never crash (1.11 hardening)', async () => {
  const { cleanWorkout, trainStats } = await import('../app/js/strength.js');
  const raw = { a: { d: '2026-12-01', name: '<b>x</b>', at: 'x', ex: [{ x: '__proto__', s: [{ w: 50, r: 5 }] }, { x: 'nope', s: [] }, { x: 'bench', s: [{ w: 1e9, r: 5 }, { w: 60, r: '8' }, null, { w: NaN, r: 3 }, { w: 40, r: 5, wu: true }] }, null, { x: 'squat' }, { x: 'constructor', s: [{ w: 1, r: 1 }] }] }, b: { d: 'bad', ex: 'str' }, c: 'junk', d: { d: '2026-12-02', ex: [{ x: 'deadlift', s: 'x' }] } };
  const ws = Object.entries(raw).map(([id, w]) => cleanWorkout(w, id)).filter(Boolean);
  assert.equal(ws.length, 2);
  assert.deepEqual(ws[0].ex, [{ x: 'bench', s: [{ w: 60, r: 8 }, { w: 40, r: 5, wu: 1 }] }]);
  assert.ok(!('at' in ws[0]), 'no undefined/invalid fields left');
  const r = trainStats(ws, 'male', { bwOn: () => 80, today: '2026-12-13', goalNow: 3 });
  assert.ok(r.ex.bench && r.ex.bench.set.w === 60);
});

test('quick sessions: shorter rests, sensible + / − steps', () => {
  for (const ex of EXERCISES) {
    const slow = restFor(ex, 'some', false), fast = restFor(ex, 'some', true);
    assert.ok(fast <= slow && fast >= 45 && fast <= 90, `${ex.id} quick rest ${fast}s`);
    assert.ok([1, 2.5].includes(nudgeStep(ex, 'kg')) && [2.5, 5].includes(nudgeStep(ex, 'lb')), `${ex.id} steps`);
  }
  for (const len of [20, 30]) {
    const p = P.buildPlan({ type: 'fb', days: 3, level: 'new', len, sex: 'female', focus: 'bal' });
    for (const d of p.cycle) assert.ok(d.slots.length >= 3 && P.dayMinutes(d, len) <= len, `${len} min day has ${d.slots.length} exercises, ${P.dayMinutes(d, len)} min`);
  }
});
