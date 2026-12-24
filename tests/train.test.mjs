// 1.11 training, profile pictures (data side) and More nutrients: unit tests.
// Run: node --test tests/train.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXERCISES, EX, GROUPS, PARTS, partsOf, partById, EQUIP, searchExercises, stepKg, restFor, nudgeStep, AKA, exDef, isCustomId, cleanCustom, registerCustom, customsOf, newCustomId, knownEx, CUSTOM_EQUIP } from '../app/js/exercises.js';
import * as ST from '../app/js/strength.js';
import * as P from '../app/js/programs.js';
import { BODY } from '../app/js/bodymap.js';
import { MICRO, MICROS } from '../app/js/foods-micro.js';
import { FOODS, searchFoods } from '../app/js/foods.js';
import * as C from '../app/js/calc.js';
import * as CA from '../app/js/cardio.js';
import { MYTHS, MYTH_CATS, cleanGuesses, guessedRight } from '../app/js/myths.js';
import { searchGuide } from '../app/js/guide.js';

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
    assert.ok(e.hold ? !e.std && !e.bw : e.std || e.bw, e.id + (e.hold ? ' (a timed hold) has no strength standard' : ' has a strength standard'));
    if (e.assist) assert.ok(e.bw && e.eq === 'machine', e.id + ' assisted machine works like its body-weight move');
    if (e.bw) for (const s of ['m', 'f']) { const r = e.bw.reps[s]; assert.equal(r.length, 5); for (let i = 1; i < 5; i++) assert.ok(r[i] > r[i - 1], e.id + ' reps rise'); }
    assert.ok(stepKg(e) > 0);
  }
  // every muscle group can be ranked by at least two exercises where it is the main muscle
  for (const g of gids) assert.ok(EXERCISES.filter((e) => e.p.includes(g)).length >= 2, g);
  assert.ok(searchExercises('bench').length >= 4);
  assert.ok(searchExercises('', { group: 'glutes' }).every((e) => e.p.includes('glutes') || e.s.includes('glutes')));
});

test('strength standards rise through the tiers and scale with body weight', () => {
  for (const e of EXERCISES.filter((x) => !x.hold)) for (const sex of ['male', 'female']) {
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
  for (const sex of ['male', 'female']) {
    const seen = new Set();
    for (const side of ['front', 'back']) {
      const b = BODY[sex][side];
      assert.match(b.vb, /^-?\d+ -?\d+ \d+ \d+$/); assert.ok(b.outline.length > 100);
      for (const [slug, paths] of Object.entries({ ...b.sk, ...b.m })) {
        for (const d of paths) assert.match(d, /^[Mm][\d\s.,a-zA-Z-]+$/, `${sex} ${side} ${slug}`);
        if (partById(slug)) seen.add(partById(slug).g);
      }
    }
    for (const g of gids) assert.ok(seen.has(g), `${sex} body map shows ${g}`);
  }
  // no glued numbers like "0.60.5" (two decimals in one number)
  const src = readFileSync(join(APP, 'js/bodymap.js'), 'utf8');
  assert.ok(!/\d\.\d+\.\d/.test(src.slice(src.indexOf('export'))), 'path numbers are separated');
});

test('pictures (1.13): no plan or rank pictures anywhere; every tier keeps its badge, small, in SHELL', () => {
  const sw = readFileSync(join(APP, 'sw.js'), 'utf8');
  assert.ok(!existsSync(join(APP, 'img/art')), 'img/art is gone');
  assert.ok(!/img\/art\//.test(sw), 'no pictures in SHELL');
  for (const f of ['js/train.js', 'js/views.js', 'js/app.js', 'styles.css']) assert.ok(!/img\/art\/|rankArt|Pixabay/.test(readFileSync(join(APP, f), 'utf8')), `${f} has no picture code`);
  for (const x of ST.TIERS) {
    const f = `img/badges/tier-${x.id}.webp`;
    assert.ok(existsSync(join(APP, f)) && statSync(join(APP, f)).size < 40000, f);
    assert.ok(sw.includes(`'${f}'`), `${f} in SHELL`);
  }
  for (const f of ['js/exercises.js', 'js/strength.js', 'js/programs.js', 'js/bodymap.js', 'js/train.js', 'js/avatar.js', 'js/foods-micro.js', 'js/lang/th-train.js', 'js/cardio.js', 'js/myths.js']) assert.ok(sw.includes(`'${f}'`), f + ' in SHELL');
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
    assert.ok([1, 2.5, 4].includes(nudgeStep(ex, 'kg')) && [2.5, 5].includes(nudgeStep(ex, 'lb')), `${ex.id} steps`);
  }
  for (const len of [20, 30]) {
    const p = P.buildPlan({ type: 'fb', days: 3, level: 'new', len, sex: 'female', focus: 'bal' });
    for (const d of p.cycle) assert.ok(d.slots.length >= 3 && P.dayMinutes(d, len) <= len, `${len} min day has ${d.slots.length} exercises, ${P.dayMinutes(d, len)} min`);
  }
});


test('search (1.14): any word order, plurals, hyphens, nicknames, Thai', () => {
  const top = (q) => (searchExercises(q)[0] || {}).id;
  const has = (q, id) => searchExercises(q).slice(0, 4).some((e) => e.id === id);
  for (const [q, id] of [['barbell bench press', 'bench'], ['bench press barbell', 'bench'], ['flat bench', 'bench'], ['pull up', 'pullup'], ['pullups', 'pullup'], ['pull-up', 'pullup'],
    ['chin up', 'chinup'], ['military press', 'ohp'], ['lunges', 'lunge'], ['RDL', 'rdl'], ['db row', 'dbrow'], ['kb swing', 'kbswing'], ['hex bar deadlift', 'tbdl'], ['trap bar deadlift', 'tbdl'],
    ['skull crushers', 'skull'], ['leg curl', 'lycurl'], ['plank', 'plank'], ['farmers walk', 'farmer'], ['smith squat', 'smsquat'], ['gravitron', 'apullup'], ['ez bar curl', 'ezcurl'], ['  Bench   Press ', 'bench']])
    assert.ok(has(q, id), `"${q}" finds ${id} (got ${searchExercises(q).slice(0, 4).map((e) => e.id)})`);
  assert.equal(top('bench press'), 'bench', 'the plain name comes first');
  assert.equal(searchExercises('zzzz qqq').length, 0, 'nonsense finds nothing');
  assert.ok(searchExercises('abs').length >= 5 && searchExercises('chest').length >= 8, 'muscle names find their exercises');
  assert.ok(searchExercises('', { eq: 'smith' }).length >= 5 && searchExercises('', { eq: 'kettlebell' }).length >= 4 && searchExercises('', { eq: 'trapbar' }).length === 2);
  const th = (n) => ({ 'Bench press (barbell)': 'เบนช์เพรส (บาร์เบล)' }[n] || n);
  assert.ok(searchExercises('เบนช์', { th }).some((e) => e.id === 'bench'), 'Thai search');
  for (const id of Object.keys(AKA)) assert.ok(EX[id], `nickname list only names real exercises (${id})`);
});

test('library (1.14): the lifts people asked for are there', () => {
  for (const id of ['bench', 'incbench', 'decbench', 'smbench', 'dbfly', 'arnold', 'tbar', 'apullup', 'adip', 'tbdl', 'kbswing', 'tgu', 'stepup', 'gbridge', 'plank', 'farmer', 'smsquat', 'smhipthrust'])
    assert.ok(EX[id], id);
  assert.ok(EXERCISES.length >= 100);
  for (const q of ['smith', 'kettlebell', 'trapbar']) assert.ok(EQUIP.some((e) => e.id === q));
  assert.ok(CUSTOM_EQUIP.includes('other'));
});

test('timed holds (1.14): seconds, records, no rank, no fake kilos', () => {
  const plank = EX.plank;
  assert.equal(ST.standards(plank, 'male', 80), null);
  assert.equal(ST.setValue(plank, { w: 0, r: 60 }, 'male', 80).score, 0);
  assert.ok(ST.setValue(plank, { w: 0, r: 90 }, 'male', 80).v > ST.setValue(plank, { w: 0, r: 60 }, 'male', 80).v);
  const w1 = ST.cleanWorkout({ d: '2026-12-01', at: 1, ex: [{ x: 'plank', s: [{ w: 0, r: 75 }, { w: 0, r: 4000 }] }] });
  assert.deepEqual(w1.ex[0].s, [{ w: 0, r: 75 }], 'holds keep up to 3600 s, drop silly values');
  const w2 = { id: 'b', d: '2026-12-03', at: 2, ex: [{ x: 'plank', s: [{ w: 0, r: 90 }] }, { x: 'bench', s: [{ w: 60, r: 8 }] }] };
  const tr = ST.trainStats([{ ...w1, id: 'a' }, w2], 'male', { bwOn: () => 80 });
  assert.ok(tr.ex.plank && tr.ex.plank.set.r === 90, 'longest hold is the record');
  assert.ok(tr.per.b.prs.includes('plank'), 'a longer hold is a new record');
  assert.ok(!tr.mus.abs, 'a plank gives the abs no strength rank');
  assert.ok(tr.mus.chest, 'other lifts still rank');
  assert.equal(ST.volume(w2, 80), 480, 'seconds never count as kilos moved');
  assert.equal(ST.looksWrong(plank, { w: 0, r: 700 }, 'male', 80), true, '700 s gets an "is it right?"');
  const sug = ST.suggest(plank, { sets: [{ w: 0, r: 45 }, { w: 0, r: 60 }] }, 20, 60);
  assert.equal(sug.why, 'hold'); assert.equal(sug.best, 60);
  assert.ok(P.cleanPlan({ type: 'fb', days: 3, cycle: [{ slots: [{ x: 'plank', sets: 3, lo: 20, hi: 90 }] }], wd: [1] }).cycle[0].slots[0].hi === 90, 'plans keep hold targets above 50');
});

test('assisted machines (1.14): the weight typed is help, so less help scores higher', () => {
  const a = EX.apullup;
  const lots = ST.setValue(a, { w: 40, r: 8 }, 'male', 80).score, less = ST.setValue(a, { w: 20, r: 8 }, 'male', 80).score;
  assert.ok(less > lots && lots > 0, `${less} > ${lots}`);
  assert.ok(Math.abs(ST.setValue(a, { w: 0, r: 8 }, 'male', 80).score - ST.setValue(EX.pullup, { w: 0, r: 8 }, 'male', 80).score) < 1e-9, 'no help = a real pull-up');
  const sug = ST.suggest(a, { sets: [{ w: 30, r: 12 }, { w: 30, r: 12 }, { w: 30, r: 12 }] }, 8, 12);
  assert.ok(sug.why === 'up' && sug.w < 30, 'progress = less help');
  assert.ok(ST.volume({ ex: [{ x: 'apullup', s: [{ w: 30, r: 10 }] }] }, 80) === 500, 'volume = body weight minus help');
});

test('own exercises (1.14): validated, stored by id, logged with records, never ranked', () => {
  const id = newCustomId();
  assert.ok(isCustomId(id) && knownEx(id) && !isCustomId('bench') && !isCustomId('c__proto__') && !isCustomId('cABCDEFGH'));
  assert.equal(cleanCustom(id, { n: '   ', p: ['glutes'] }), null, 'a name is required');
  assert.equal(cleanCustom('bench', { n: 'x' }), null, 'ids must look like own-exercise ids');
  const c = cleanCustom(id, { n: '  Glute   drive  <b>machine</b> with a very long name that goes on and on', k: 'zzz', eq: 'rocket', p: ['glutes', 'nope', 'glutes', 'hams', 'quads', 'calves'], evil: 1 });
  assert.equal(c.n.length, 40); assert.equal(c.k, 'w'); assert.equal(c.eq, 'other'); assert.deepEqual(c.p, ['glutes', 'hams', 'quads']); assert.ok(!('evil' in c));
  // a workout can arrive before the exercise does: it is kept, with a stand-in name
  const id2 = newCustomId();
  const w = ST.cleanWorkout({ d: '2026-12-02', at: 5, ex: [{ x: id2, s: [{ w: 50, r: 10 }, { w: 55, r: 10 }] }, { x: 'cnope', s: [{ w: 1, r: 1 }] }] });
  assert.equal(w.ex.length, 1, 'unknown ids that are not own exercises are still dropped');
  assert.ok(exDef(id2).pending);
  registerCustom({ [id2]: { n: 'Glute drive', k: 'w', eq: 'machine', p: ['glutes'] } });
  assert.equal(exDef(id2).name, 'Glute drive'); assert.ok(!exDef(id2).pending);
  const tr = ST.trainStats([{ ...w, id: 'x' }], 'female', { bwOn: () => 60 });
  assert.ok(tr.ex[id2] && tr.ex[id2].set.w === 55, 'records work');
  assert.ok(!tr.mus.glutes && tr.overall === null, 'own exercises never give a rank');
  assert.equal(tr.n, 1, 'but the workout counts');
  // reps-only and timed own exercises
  const id3 = newCustomId(), id4 = newCustomId();
  registerCustom({ [id3]: { n: 'Nordic curl', k: 'r', eq: 'bodyweight', p: ['hams'] }, [id4]: { n: 'L-sit', k: 't', eq: 'bodyweight', p: ['abs'] } });
  assert.ok(exDef(id4).hold, 'timed own exercises log seconds');
  assert.ok(ST.setValue(exDef(id3), { w: 0, r: 6 }, 'male', 80).v > ST.setValue(exDef(id3), { w: 0, r: 5 }, 'male', 80).v);
  assert.equal(ST.volume({ ex: [{ x: id3, s: [{ w: 0, r: 6 }] }, { x: id4, s: [{ w: 0, r: 30 }] }] }, 80), 0);
  // the list hides removed ones, history still has their name
  const map = { [id3]: { n: 'Nordic curl', k: 'r', eq: 'bodyweight', p: ['hams'] }, [id4]: { n: 'L-sit', k: 't', eq: 'bodyweight', p: ['abs'], del: 1 } };
  assert.deepEqual(customsOf(map).map((x) => x.id), [id3]);
  assert.equal(customsOf(map, { all: true }).length, 2);
  assert.ok(searchExercises('nordic', { extra: customsOf(map) }).some((e) => e.id === id3), 'own exercises are searchable');
  assert.ok(P.cleanPlan({ type: 'fb', days: 3, cycle: [{ slots: [{ x: id3, sets: 3, lo: 5, hi: 8 }] }], wd: [1] }).cycle[0].slots[0].x === id3, 'plans can hold own exercises');
});

// ---------------------------------------------------------------------------
// 1.15: simple plans, cardio, Myth buster
// ---------------------------------------------------------------------------
test('plans start simple (1.15): one of each day, plain names; variety adds A and B days', () => {
  const names = (o) => P.buildPlan({ days: 4, ...o }).cycle.map((d) => d.name);
  assert.deepEqual(names({ type: 'ppl', days: 6 }), ['Push', 'Pull', 'Legs']);
  assert.deepEqual(names({ type: 'ul' }), ['Upper', 'Lower']);
  assert.deepEqual(names({ type: 'fb', days: 3 }), ['Full body']);
  assert.deepEqual(names({ type: 'hyb', days: 5 }), ['Upper', 'Lower', 'Push', 'Pull', 'Legs']);
  assert.deepEqual(names({ type: 'ppl', days: 6, variety: true }), ['Push A', 'Pull A', 'Legs A', 'Push B', 'Pull B', 'Legs B']);
  assert.equal(P.buildPlan({ type: 'hyb', days: 5, variety: true }).variety, undefined, 'five different days already: nothing to vary');
});
test('old A/B plans are simplified once, edited ones never (1.15)', () => {
  const old = (o = {}) => { const p = { ...P.buildPlan({ type: 'ppl', days: 6, variety: true }), by: 'client', ...o }; delete p.v; delete p.variety; return p; };
  const n = P.simplifyPlan(old({ next: 4 })); // next was Pull B
  assert.deepEqual(n.cycle.map((d) => d.name), ['Push', 'Pull', 'Legs']);
  assert.equal(P.nextDay(n).name, 'Pull', 'the same kind of day stays next');
  assert.equal(n.days, 6); assert.equal(n.v, 2); assert.equal(P.simplifyPlan(n), n, 'only once');
  const ed = old({ edited: true }); assert.equal(P.simplifyPlan(ed), ed, 'edited plans stay as they are');
  const va = P.buildPlan({ type: 'ul', days: 4, variety: true }); assert.equal(P.simplifyPlan(va), va, 'variety chosen on purpose stays');
  const hy = P.buildPlan({ type: 'hyb', days: 5 }); delete hy.v; hy.cycle[2].name = 'Push B';
  assert.deepEqual(P.simplifyPlan(hy).cycle.map((d) => d.name), ['Upper', 'Lower', 'Push', 'Pull', 'Legs'], 'only the letters go');
  const rn = old(); rn.cycle[0].name = 'Chest day'; assert.equal(P.simplifyPlan(rn).cycle[0].name, 'Chest day', 'own names are kept');
  for (const bad of [null, undefined, 'x', {}, { cycle: 'x' }, { cycle: [] }, { cycle: [null] }]) assert.doesNotThrow(() => P.simplifyPlan(bad));
});
test('adding days (1.15): a second Push has other exercises and its own name and id', () => {
  const p = P.buildPlan({ type: 'ppl', days: 6 });
  const d = P.templateDay('push', p.cycle, { level: 'some', len: 60 });
  assert.equal(d.name, 'Push 2'); assert.notEqual(d.id, p.cycle[0].id);
  assert.notDeepEqual(d.slots.map((s) => s.x), p.cycle[0].slots.map((s) => s.x));
  const third = P.templateDay('push', [...p.cycle, d], { level: 'some', len: 60 });
  assert.equal(third.name, 'Push 3'); assert.equal(new Set([...p.cycle, d, third].map((x) => x.id)).size, 5);
  assert.equal(P.nextName('Push 2', [...p.cycle, d]), 'Push 3'); assert.equal(P.nextName('Cardio', p.cycle), 'Cardio');
  // days with cardio only survive cleaning; broken cardio doesn't
  const c = P.cleanPlan({ type: 'fb', days: 3, wd: [1], cycle: [{ id: 'a', name: 'Run', slots: [], c: [{ k: 'run', min: 999 }, { k: 'nope', min: 5 }, null] }, { id: 'b', c: [{ k: 'bike', min: 'x' }] }] });
  assert.deepEqual(c.cycle[0].c, [{ k: 'run', min: 180 }]); assert.deepEqual(c.cycle[1], { id: 'b', name: 'Day 2', c: [{ k: 'bike', min: 20 }], slots: [] });
  assert.equal(P.dayMinutes(c.cycle[0], 60), 180);
});
test('cardio (1.15): calories on top of resting, speed beats effort, typos are caught', () => {
  for (const a of CA.CARDIO) { assert.equal(a.met.length, 3); assert.ok(a.met[0] > 1 && a.met[0] <= a.met[1] && a.met[1] <= a.met[2] && a.met[2] <= 12, a.id); }
  assert.equal(new Set(CA.CARDIO.map((a) => a.id)).size, CA.CARDIO.length);
  const bike = { k: 'bike', min: 30, ef: 'mod' };
  assert.equal(CA.cardioKcal(bike, 80), 200, '(6 - 1) x 80 kg x 0.5 h');
  assert.ok(CA.cardioKcal({ ...bike, ef: 'hard' }, 80) > 200 && CA.cardioKcal({ ...bike, ef: 'easy' }, 80) < 200);
  assert.equal(CA.cardioKcal(bike, null), 0, 'no body weight, no guess');
  // running costs about 1 kcal per kg per km whatever the pace
  for (const [min, km] of [[30, 4], [30, 5], [25, 5]]) { const k = CA.cardioKcal({ k: 'run', min, km, ef: 'easy' }, 80) / 80 / km; assert.ok(k > 0.75 && k < 1.15, `${km} km in ${min} min: ${k.toFixed(2)}`); }
  assert.equal(CA.activeMin(bike), 60, '6 MET or more counts double'); assert.equal(CA.activeMin({ k: 'walk', min: 30, ef: 'mod' }), 30);
  assert.ok(CA.oddSpeed({ k: 'run', min: 10, km: 10 }) && !CA.oddSpeed({ k: 'run', min: 50, km: 10 })); assert.equal(CA.pace({ k: 'run', min: 50, km: 10 }), '5:00');
  assert.equal(CA.cleanCardio({ k: 'run', min: 0 }), null); assert.equal(CA.cleanCardio({ k: '__proto__', min: 5 }), null); assert.equal(CA.cleanCardio({ k: 'run', min: 1e9 }), null); assert.equal(CA.cleanCardio(null), null);
  assert.deepEqual(CA.cleanCardio({ k: 'rope', min: '12', km: 3, ef: 'x', evil: 1 }), { k: 'rope', min: 12, ef: 'mod' }, 'no distance for jump rope, nothing extra stored');
});
test('cardio in the history (1.15): XP per day, weekly minutes, never a rank or a fake workout', () => {
  const run = (id, d, min, extra = {}) => ST.cleanWorkout({ d, at: Date.parse(d + 'T07:00:00'), name: 'Cardio', ex: [], c: [{ k: 'run', min, km: min / 6, ef: 'mod' }], ...extra }, id);
  assert.ok(run('a', '2026-12-14', 30), 'a session without exercises is kept');
  assert.equal(ST.cleanWorkout({ d: '2026-12-14', c: [{ k: 'zzz', min: 5 }] }, 'x'), null, 'nothing usable is dropped');
  const o = { bwOn: () => 80, today: '2026-12-16', goalNow: 3 };
  const one = ST.trainStats([run('a', '2026-12-14', 30)], 'male', o);
  assert.equal(one.xp, ST.XP.cardioL); assert.equal(one.n, 0, 'not counted as a workout'); assert.equal(one.overall, null); assert.equal(one.week.n, 0);
  assert.equal(one.cardio.week, 60); assert.equal(one.cardio.best.run.km, 5); assert.ok(one.per.a.cKcal > 250);
  const split = ST.trainStats([run('a', '2026-12-14', 15), run('b', '2026-12-14', 15)], 'male', o);
  assert.equal(split.xp, ST.XP.cardioL, 'two short runs in a day earn the same as one long one');
  assert.equal(ST.trainStats([run('a', '2026-12-14', 9)], 'male', o).xp, 0);
  assert.equal(ST.trainStats([run('a', '2026-12-14', 30, { day: 'xabc' })], 'male', o).week.n, 1, 'a planned cardio day counts towards the week');
  const mix = ST.trainStats([ST.cleanWorkout({ d: '2026-12-14', at: 1, ex: [{ x: 'bench', s: [{ w: 60, r: 8 }, { w: 60, r: 8 }, { w: 60, r: 8 }] }], c: [{ k: 'bike', min: 20, ef: 'easy' }] }, 'm')], 'male', o);
  assert.equal(mix.xp, ST.XP.workout + ST.XP.cardioL); assert.equal(mix.n, 1);
  assert.equal(ST.trainStats([run('a', '2026-12-07', 30)], 'male', o).cardio.week, 0, 'last week is not this week');
});
test('cardio calories and the daily limit (1.15): off by default, same deficit when on', () => {
  const p = { sex: 'male', startWeight: 80, heightCm: 178, dob: '1990-01-01', activity: 'light', deficit: 500 };
  const pl = { proteinPerKg: 1.8, fatPct: 0.25 }, ep = C.energyPlan(p, pl, 80, '2026-12-16');
  assert.equal(C.withCardio(ep, 0, pl), ep);
  const e2 = C.withCardio(ep, 300, pl);
  assert.equal(e2.target, ep.target + 300); assert.equal(e2.tdee - e2.target, ep.tdee - ep.target); assert.equal(e2.protein, ep.protein); assert.ok(e2.carbs > ep.carbs); assert.equal(e2.cardio, 300);
});
test('Myth buster (1.15): complete, sourced, some true, guesses are cleaned', () => {
  assert.ok(MYTHS.length >= 20); assert.equal(new Set(MYTHS.map((m) => m.id)).size, MYTHS.length);
  for (const m of MYTHS) {
    assert.ok(MYTH_CATS.some((c) => c.id === m.cat) && ['myth', 'true', 'part'].includes(m.v), m.id);
    for (const k of ['claim', 'short', 'why', 'tip']) assert.ok(m[k].length > 10, `${m.id} ${k}`);
    if (m.src) assert.match(m.src[1], /^https:\/\//, m.id);
  }
  for (const c of MYTH_CATS) assert.ok(MYTHS.filter((m) => m.cat === c.id).length >= 2, c.id);
  assert.ok(MYTHS.filter((m) => m.src).length >= MYTHS.length - 4, 'almost every answer names its source');
  assert.ok(MYTHS.filter((m) => m.v === 'true').length >= 2, 'guessing "myth" every time must not win');
  assert.deepEqual(cleanGuesses({ spot: 'm', nope: 't', eggs: 'x' }), { spot: 'm' }); assert.deepEqual(cleanGuesses('x'), {});
  assert.ok(guessedRight(MYTHS.find((m) => m.id === 'spot'), 'm') && guessedRight(MYTHS.find((m) => m.id === 'sleep'), 't'));
  assert.ok(searchGuide('insulin').length >= 5 && searchGuide('creatine').some((h) => h.s.id === 'myths'), 'search finds insulin and myths');
});

// ---------- 1.17: muscle parts ----------
test('muscle parts: every exercise\'s parts agree with its groups, so a group\'s rank is always its best part\'s rank', () => {
  assert.equal(new Set(PARTS.map((p) => p.id)).size, PARTS.length);
  for (const g of GROUPS) assert.ok(partsOf(g.id).length >= 1, g.id);
  const groups = (l) => new Set(l.map((q) => { assert.ok(partById(q), q); return partById(q).g; }));
  for (const e of EXERCISES) {
    assert.ok(e.pp.length, e.id + ' has a main part');
    assert.ok(!e.pp.some((q) => e.sp.includes(q)), e.id + ' part listed twice');
    const a = groups(e.pp), b = groups(e.sp);
    assert.deepEqual([...a].sort(), [...e.p].sort(), e.id + ' main');
    assert.deepEqual([...b].filter((g) => !e.p.includes(g)).sort(), [...e.s].sort(), e.id + ' helpers');
  }
  for (const p of PARTS) assert.ok(EXERCISES.some((e) => e.pp.includes(p.id) && ST.rankable(e)), p.id + ' can be ranked');
});
test('muscle parts: ranks follow the sets, groups and XP are untouched by them', () => {
  const w = (d, x, kg, r) => ({ id: d + x, d, at: Date.parse(d), ex: [{ x, s: [{ w: kg, r }, { w: kg, r }, { w: kg, r }] }] });
  const tr = ST.trainStats([w('2026-12-01', 'latraise', 10, 12), w('2026-12-03', 'ohp', 60, 5), w('2026-12-05', 'incbench', 80, 5)], 'male', { bwOn: () => 80, today: '2026-12-06' });
  assert.ok(tr.parts.sdelt && tr.parts.fdelt && !tr.parts.rdelt, 'rear delts were not trained');
  assert.ok(tr.parts.uchest.score > tr.parts.mchest.score && !tr.parts.lchest, 'incline press: upper chest first');
  for (const g of GROUPS) { const ps = partsOf(g.id).map((p) => tr.parts[p.id]).filter(Boolean); assert.equal(ps.length ? Math.max(...ps.map((x) => x.score)) : null, tr.mus[g.id] ? tr.mus[g.id].score : null, g.id); }
  const weak = ST.weakSpots(tr); assert.ok(weak.some((x) => x.q === 'rdelt' && x.score === null)); assert.ok(weak.length <= 3);
  assert.deepEqual(ST.weakSpots(null), []);
  assert.equal(tr.xp, 3 * ST.XP.workout + tr.steps * ST.XP.step + tr.prs * ST.XP.pr, 'parts give no XP');
});
test('body map: every part is drawn for men and women, and nothing unknown is', () => {
  for (const s of ['male', 'female']) { const on = new Set([...Object.keys(BODY[s].front.m), ...Object.keys(BODY[s].back.m)]); assert.deepEqual([...on].sort(), PARTS.map((p) => p.id).sort(), s); for (const v of ['front', 'back']) for (const ds of Object.values({ ...BODY[s][v].m, ...BODY[s][v].sk })) for (const d of ds) assert.match(d, /^M[-\d]/); }
  for (const [s, v, q] of [['male', 'front', 'uchest'], ['female', 'front', 'uchest'], ['male', 'back', 'rdelt'], ['female', 'back', 'rdelt']]) assert.equal(BODY[s][v].m[q].length, 2, `${s} ${q}: left and right`);
});
test('exercise search finds parts and filters by them', () => {
  assert.ok(searchExercises('upper chest').some((e) => e.id === 'incbench')); assert.ok(searchExercises('rear delt').some((e) => e.id === 'facepull'));
  assert.ok(searchExercises('', { group: 'shoulders', part: 'rdelt' }).every((e) => e.pp.includes('rdelt') || e.sp.includes('rdelt')));
});
