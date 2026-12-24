// ============================================================================
// strength.js — muscle strength ranks, personal records, training XP (1.11).
// Pure functions (tested in tests/train.test.mjs). Imports only exercises.js.
//
// How a set is scored
//  1. Estimated one-rep max (e1RM, Epley): weight × (1 + reps / 30), reps capped at 20.
//  2. Compared with five standards for that exercise, sex and body weight:
//       Warrior · Knight · Hero · Legend · Demigod start at 1 · 2 · 3 · 4 · 5 points
//     (≈ beginner, novice, intermediate, advanced and elite lifters). Below the first
//     standard the score is a share of it (0–1 = Mortal); above Demigod it keeps going
//     (6+ = Immortal). Standards = base-lift ratio × reference body weight
//     (men 80 kg, women 60 kg) × (body weight / reference)^(2/3): heavier people lift
//     more in total but less per kilo, which is how strength scales with size.
//  3. Body-weight moves (pull-ups, dips…) turn extra or assisted weight into
//     equivalent reps at body weight and compare reps instead.
// A muscle's score = its best score ever (secondary muscles get 85% of the score), so
// ranks never go down, like the Hunter rank. Overall = weighted average of all
// 14 muscles (untrained muscles count 0), so a balanced body ranks highest.
// ============================================================================
import { exDef, knownEx, isCustomId, GROUPS, partsOf, stepKg } from './exercises.js';
import { cleanCardioList, cardioKcal, activeMin, WEEK_TARGET } from './cardio.js';
/** 1.14: own exercises and timed holds get records, never a strength rank. */
export const rankable = (ex) => !!ex && !ex.custom && !ex.hold;

export const LB = 0.45359237;
export const REF_BW = { m: 80, f: 60 };
/** Base lifts as body-weight multiples at the reference weight: [Warrior, Knight, Hero, Legend, Demigod]. */
export const BASE = {
  m: { bench: [0.5, 0.8, 1.15, 1.5, 1.9], squat: [0.7, 1.1, 1.5, 2.0, 2.5], deadlift: [0.9, 1.3, 1.8, 2.3, 2.9], ohp: [0.35, 0.5, 0.7, 0.95, 1.2] },
  f: { bench: [0.25, 0.45, 0.7, 1.0, 1.3], squat: [0.45, 0.75, 1.1, 1.5, 1.9], deadlift: [0.6, 0.95, 1.35, 1.8, 2.3], ohp: [0.2, 0.3, 0.45, 0.65, 0.85] },
};
/** The seven mythic tiers. Colours are fixed (like macro colours), always shown with the name. */
// 1.12: Liftoff-style material ladder (Pytt's pick) — the higher, the more powerful the colour feels
export const TIERS = [
  { id: 'mortal', name: 'Mortal', color: '#64a856', mat: 'moss' },
  { id: 'warrior', name: 'Warrior', color: '#dd7a32', mat: 'bronze' },
  { id: 'knight', name: 'Knight', color: '#cdd6e3', mat: 'silver' },
  { id: 'hero', name: 'Hero', color: '#f2c335', mat: 'gold' },
  { id: 'legend', name: 'Legend', color: '#3fd1c0', mat: 'platinum' },
  { id: 'demigod', name: 'Demigod', color: '#4d8dff', mat: 'diamond' },
  { id: 'immortal', name: 'Immortal', color: '#ff3b4f', mat: 'champion' },
];
export const STEP_NAMES = ['III', 'II', 'I'];
export const SECONDARY = 0.85;
export const MAX_SCORE = 7;

const num = (v) => (v === null || v === undefined || v === '' || !isFinite(Number(v)) ? null : Number(v));
const sx = (sex) => (sex === 'female' ? 'f' : 'm');
export const round = (v, dp = 0) => { const f = 10 ** dp; return Math.round(v * f) / f; };

/** Estimated one-rep max (Epley). Reps above 20 count as 20 (very high reps say little about strength). */
export function e1rm(w, r) {
  w = num(w); r = Math.round(num(r) || 0);
  if (!w || w <= 0 || r < 1) return 0;
  return r === 1 ? w : w * (1 + Math.min(r, 20) / 30);
}
const ratioOf = (r, s) => (typeof r === 'number' ? r : (r && r[s]) || 0);
/** The five standards for an exercise, as e1RM kg (body-weight moves: body-weight share × (1 + reps / 30)). */
export function standards(ex, sex, bw) {
  if (!ex) return null;
  const s = sx(sex);
  if (ex.bw) { const base = (num(bw) || REF_BW[s]) * ex.bw.f; return ex.bw.reps[s].map((r) => base * (1 + r / 30)); }
  if (!ex.std) return null;
  const [base, r] = ex.std, ref = REF_BW[s];
  const b = num(bw) || ref;
  const scale = ref * Math.pow(b / ref, 2 / 3) * ratioOf(r, s);
  return BASE[s][base].map((m) => m * scale);
}
/** Turn a value into points against the five standards (see top of file). */
export function scoreFrom(x, thr) {
  if (!thr || !(x > 0)) return 0;
  if (x < thr[0]) return x / thr[0];
  for (let i = 0; i < 4; i++) if (x < thr[i + 1]) return (i + 1) + (x - thr[i]) / (thr[i + 1] - thr[i]);
  return Math.min(MAX_SCORE, 5 + (x - thr[4]) / (thr[4] - thr[3]));
}
/**
 * Body-weight moves: the load is the share of body weight lifted plus any extra weight
 * (assistance from the machine = minus weight). Value = load × (1 + reps / 30), the same
 * Epley idea, compared with the standards' reps at plain body weight. So 8 assisted
 * pull-ups still earn points on the way to the first unassisted one.
 */
export function bwLoad(ex, set, bw) {
  const b = num(bw); if (!b || !ex.bw) return 0;
  const extra = (num(set.w) || 0) * (ex.assist ? -1 : 1); // assisted machines: the weight typed is the help
  const load = b * ex.bw.f + extra, r = Math.round(num(set.r) || 0);
  if (load <= 0 || r < 1) return 0;
  return load * (1 + Math.min(r, 100) / 30);
}
/** What one set is "worth": {v: kg e1RM or equivalent reps, score}. */
export function setValue(ex, set, sex, bw) {
  if (!ex || !set) return { v: 0, score: 0 };
  // 1.14: holds = seconds (extra weight only breaks ties); own exercises compare with themselves only
  const r = Math.round(num(set.r) || 0), w = num(set.w) || 0;
  if (ex.hold) return { v: r > 0 ? r + Math.max(0, w) / 1000 : 0, score: 0 };
  if (ex.custom) return { v: ex.kind === 'r' ? (r > 0 ? r + Math.max(0, w) / 1000 : 0) : w > 0 ? e1rm(w, r) : r > 0 ? r / 1000 : 0, score: 0 };
  if (ex.bw) { const v = bwLoad(ex, set, bw); return { v, score: scoreFrom(v, standards(ex, sex, bw)) }; }
  const v = e1rm(set.w, set.r);
  return { v, score: scoreFrom(v, standards(ex, sex, bw)) };
}

/** Tier for a score: index, step (III/II/I; Immortal has none) and how far into the step. */
export function tierOf(score) {
  if (score === null || score === undefined) return null;
  const s = Math.max(0, Math.min(MAX_SCORE - 1e-9, score));
  const i = Math.min(6, Math.floor(s));
  if (i === 6) return { i, tier: TIERS[6], step: null, idx: 18, frac: Math.min(1, s - 6), label: TIERS[6].name };
  const into = (s - i) * 3, st = Math.min(2, Math.floor(into));
  return { i, tier: TIERS[i], step: STEP_NAMES[st], idx: i * 3 + st, frac: into - st, label: `${TIERS[i].name} ${STEP_NAMES[st]}` };
}
/** Points needed to reach the next step, as a score. */
export const nextStepScore = (score) => { const t = tierOf(score); if (!t || t.i === 6) return null; return t.i + (Math.floor((score - t.i) * 3) + 1) / 3; };

// ---------------------------------------------------------------------------
// History replay: personal records, muscle ranks, XP, weekly goals
// ---------------------------------------------------------------------------
/** Monday of the week a date is in ('YYYY-MM-DD'). */
export function weekOf(k) {
  const [y, m, d] = String(k).split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12);
  dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7));
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}
const addDaysK = (k, n) => { const [y, m, d] = k.split('-').map(Number); const dt = new Date(y, m - 1, d + n, 12); return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`; };
/** Sets that count: done, not warm-ups, with reps. */
export const workSets = (e) => ((e && e.s) || []).filter((st) => st && !st.wu && (num(st.r) || 0) >= 1);
export const setCount = (w) => ((w && w.ex) || []).reduce((a, e) => a + workSets(e).length, 0);
/** Total weight moved (kg × reps) in working sets; body-weight moves count body weight. */
export function volume(w, bw) {
  let v = 0;
  for (const e of (w && w.ex) || []) {
    const ex = exDef(e.x);
    if (ex && (ex.hold || (ex.custom && ex.kind !== 'w'))) continue; // seconds and plain reps aren't kilos moved
    for (const st of workSets(e)) {
      const load = ex && ex.bw ? Math.max(0, (num(bw) || 0) * ex.bw.f + (num(st.w) || 0) * (ex.assist ? -1 : 1)) : Math.max(0, num(st.w) || 0) * (ex && ex.ph ? 2 : 1);
      v += load * (num(st.r) || 0);
    }
  }
  return Math.round(v);
}
/** cardio (1.15): per day, by that day's total minutes (10+ = cardioS, 20+ = cardioL), so splitting a run never earns more. */
export const XP = { workout: 80, short: 20, pr: 20, prMax: 5, week: 100, step: 20, stepMax: 5, cardioS: 20, cardioL: 40 };
const cardioXp = (min) => (min >= 20 ? XP.cardioL : min >= 10 ? XP.cardioS : 0);

/**
 * Replay every workout in order. bwOn(date) gives body weight that day (falls back to the
 * weight stored on the workout). Returns everything the Train screens and the Hunter level need.
 */
/**
 * Clean one stored workout (1.11 hardening): unknown exercises, broken sets and absurd numbers
 * are dropped, so a damaged or hand-edited document can never break the Train screens.
 * Returns null when nothing usable is left.
 */
export function cleanWorkout(w, id) {
  if (!w || typeof w !== 'object' || typeof w.d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(w.d)) return null;
  const c = cleanCardioList(w.c); // 1.15
  if (!Array.isArray(w.ex) && !c.length) return null;
  const ex = [];
  for (const e of (Array.isArray(w.ex) ? w.ex : []).slice(0, 40)) {
    if (!e || typeof e.x !== 'string' || !knownEx(e.x) || !Array.isArray(e.s)) continue;
    const d = exDef(e.x), maxR = (d && d.hold) || isCustomId(e.x) ? 3600 : 100; // holds log seconds
    const s = [];
    for (const st of e.s.slice(0, 30)) {
      if (!st || typeof st !== 'object') continue;
      const wv = Number(st.w), r = Math.round(Number(st.r));
      if (!(r >= 1 && r <= maxR) || !Number.isFinite(wv) || Math.abs(wv) > 1000) continue;
      s.push(st.wu ? { w: wv, r, wu: 1 } : { w: wv, r });
    }
    ex.push(e.lb ? { x: e.x, s, lb: true } : { x: e.x, s });
  }
  const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : undefined);
  const fin = (v) => (Number.isFinite(Number(v)) ? Number(v) : undefined);
  const out = { ...w, ex, name: str(w.name, 60) || 'Workout', day: str(w.day, 40) || null, at: fin(w.at), end: fin(w.end), bw: fin(w.bw), goal: fin(w.goal) };
  if (c.length) out.c = c; else delete out.c;
  if (id !== undefined) out.id = id;
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k]; // Firestore refuses undefined if it's saved again
  return out;
}

export function trainStats(workouts, sex, { bwOn = () => null, today = null, goalNow = null } = {}) {
  const list = (workouts || []).filter((w) => w && typeof w.d === 'string' && Array.isArray(w.ex)).slice()
    .sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : (a.at || 0) - (b.at || 0)));
  const ex = {};          // exercise id -> {v, score, set, d, bw, n (sessions)}
  const mus = {};         // group id -> {score, x, d}
  const parts = {};       // 1.17 part id -> {score, x, d}
  let xp = 0, prs = 0, steps = 0, n = 0;
  // 1.15 cardio: totals, this week's WHO active minutes, and the best of each activity
  const cardio = { n: 0, min: 0, km: 0, active: 0, week: 0, weekMin: 0, target: WEEK_TARGET, best: {} }, cDay = {};
  const wkNow = today ? weekOf(today) : null;
  const per = {};         // workout id -> {prs: [x…], ups: [{g, from, to}], xp}
  const weeks = {};       // monday -> {n, goal}
  for (const w of list) {
    const bw = num(bwOn(w.d)) || num(w.bw) || null;
    const before = {}; for (const g of Object.keys(mus)) before[g] = tierOf(mus[g].score).idx;
    const pBefore = {}; for (const q of Object.keys(parts)) pBefore[q] = tierOf(parts[q].score).idx;
    const pr = [];
    for (const e of w.ex) {
      const def = exDef(e.x); if (!def) continue;
      let best = null;
      for (const st of workSets(e)) { const v = setValue(def, st, sex, bw); if (!best || v.v > best.v) best = { ...v, set: { w: num(st.w) || 0, r: Math.round(num(st.r)) } }; }
      if (!best || !(best.v > 0)) continue;
      const prev = ex[e.x];
      if (prev && best.v > prev.v * 1.01) pr.push(e.x);
      if (!prev || best.v > prev.v) ex[e.x] = { v: best.v, score: best.score, set: best.set, d: w.d, bw, n: ((prev && prev.n) || 0) + 1 };
      else prev.n = (prev.n || 0) + 1;
      // a muscle keeps the best score it ever reached (primary full, secondary 85%)
      if (!rankable(def)) continue;
      for (const [g, f] of [...def.p.map((g) => [g, 1]), ...def.s.map((g) => [g, SECONDARY])]) {
        const sc = best.score * f;
        if (!mus[g] || sc > mus[g].score) mus[g] = { score: sc, x: e.x, d: w.d };
      }
      // 1.17: the same rule for every part of a group (upper chest, rear delts…); no XP, so the level stays fair
      for (const [q, f] of [...def.pp.map((q) => [q, 1]), ...def.sp.map((q) => [q, SECONDARY])]) {
        const sc = best.score * f;
        if (!parts[q] || sc > parts[q].score) parts[q] = { score: sc, x: e.x, d: w.d };
      }
    }
    const ups = [];
    for (const g of Object.keys(before)) { const now = tierOf(mus[g].score).idx; if (now > before[g]) ups.push({ g, from: before[g], to: now }); }
    const pups = [];
    for (const q of Object.keys(pBefore)) { const now = tierOf(parts[q].score).idx; if (now > pBefore[q]) pups.push({ q, from: pBefore[q], to: now }); }
    const sets = setCount(w);
    let wx = sets >= 3 ? XP.workout : sets > 0 ? XP.short : 0;
    wx += Math.min(pr.length, XP.prMax) * XP.pr;
    const cMin = (w.c || []).reduce((a, c) => a + c.min, 0), cKcal = (w.c || []).reduce((a, c) => a + cardioKcal(c, bw), 0);
    if (cMin) {
      const was = cDay[w.d] || 0; cDay[w.d] = was + cMin; wx += cardioXp(was + cMin) - cardioXp(was);
      for (const c of w.c) {
        const act = activeMin(c), b = (cardio.best[c.k] ||= { n: 0, min: 0, km: 0 });
        cardio.n++; cardio.min += c.min; cardio.km += c.km || 0; cardio.active += act; b.n++;
        if (wkNow && weekOf(w.d) === wkNow && w.d <= today) { cardio.week += act; cardio.weekMin += c.min; }
        if (c.min > b.min) { b.min = c.min; b.minD = w.d; }
        if ((c.km || 0) > b.km) { b.km = c.km; b.kmD = w.d; }
      }
    }
    const counts = sets > 0 || (!!w.day && cMin >= 10); // a planned cardio day counts towards the week like any other plan day
    const stepUps = ups.reduce((a, u) => a + (u.to - u.from), 0);
    wx += Math.min(stepUps, XP.stepMax) * XP.step;
    if (counts) { n++; const wk = weekOf(w.d); const o = (weeks[wk] ||= { n: 0, goal: 0 }); o.n++; o.goal = Math.max(o.goal, num(w.goal) || 0); }
    xp += wx; prs += pr.length; steps += stepUps;
    per[w.id || w.d + '|' + (w.at || 0)] = { prs: pr, ups, pups, xp: wx, sets, vol: volume(w, bw), cMin, cKcal, counts };
  }
  // weekly goals: +100 for every week the goal was met; streak = weeks in a row (this week counts once met)
  const thisWeek = today ? weekOf(today) : null;
  let weeksMet = 0;
  for (const [k, o] of Object.entries(weeks)) { const g = o.goal || num(goalNow) || 0; if (g && o.n >= g) { weeksMet++; xp += XP.week; } void k; }
  let streak = 0, bestStreak = 0, run = 0;
  const firstWeek = Object.keys(weeks).sort()[0];
  if (firstWeek) {
    const end = thisWeek || Object.keys(weeks).sort().pop();
    for (let k = firstWeek; k <= end; k = addDaysK(k, 7)) {
      const o = weeks[k]; const g = (o && o.goal) || num(goalNow) || 0;
      const met = !!(o && g && o.n >= g);
      if (met) { run++; bestStreak = Math.max(bestStreak, run); } else if (k !== thisWeek) run = 0;
    }
    streak = run;
  }
  // overall strength = weighted average of every muscle (untrained = 0)
  let sum = 0, wsum = 0, ranked = 0, top = 0;
  for (const g of GROUPS) { const m = mus[g.id]; sum += (m ? m.score : 0) * g.w; wsum += g.w; if (m) { ranked++; top = Math.max(top, m.score); } }
  const overall = ranked ? sum / wsum : null;
  const week = thisWeek ? (weeks[thisWeek] || { n: 0, goal: 0 }) : null;
  return { n, xp, prs, steps, ex, mus, parts, per, overall, ranked, top: ranked ? top : null, weeksMet, streak, bestStreak, week, list, cardio };
}

/**
 * 1.17: the parts most worth training next: ranked groups first, where one part is clearly behind the group's best
 * (a whole tier or more) or was never trained. → [{q, g, gap, score|null}], biggest gap first.
 */
export function weakSpots(tr, max = 3) {
  if (!tr) return [];
  const out = [];
  for (const g of GROUPS) {
    const best = tr.mus[g.id]; const list = partsOf(g.id); if (!best || list.length < 2) continue;
    const worst = list.map((p) => ({ q: p.id, g: g.id, score: tr.parts[p.id] ? tr.parts[p.id].score : null, gap: best.score - (tr.parts[p.id] ? tr.parts[p.id].score : 0) })).sort((a, b) => b.gap - a.gap)[0];
    if (worst.score === null || worst.gap >= 1) out.push(worst);
  }
  return out.sort((a, b) => b.gap - a.gap).slice(0, max);
}

// ---------------------------------------------------------------------------
// Coaching helpers
// ---------------------------------------------------------------------------
/** Last time this exercise was done (working sets), before a given workout. */
export function lastSession(workouts, x, beforeAt = Infinity) {
  let best = null;
  for (const w of workouts || []) {
    if (!w || !Array.isArray(w.ex) || (w.at || 0) >= beforeAt) continue;
    const e = w.ex.find((y) => y && y.x === x && workSets(y).length);
    if (e && (!best || w.d > best.w.d || (w.d === best.w.d && (w.at || 0) > (best.w.at || 0)))) best = { w, e };
  }
  return best ? { d: best.w.d, sets: workSets(best.e).map((st) => ({ w: num(st.w) || 0, r: Math.round(num(st.r)) })), lb: !!best.e.lb } : null;
}
/**
 * Double progression: stay at a weight until every set reaches the top of the rep range,
 * then add the smallest sensible step. Returns {w (kg), lo, hi, why: 'new'|'up'|'same', step}.
 */
export function suggest(ex, last, lo, hi, unit = 'kg') {
  if (!ex || !last || !last.sets.length) return { w: null, lo, hi, why: 'new' };
  if (ex.hold) { const top = Math.max(...last.sets.map((st) => st.r)); const W = Math.max(...last.sets.map((st) => st.w)); return { w: W > 0 ? W : null, lo, hi, why: 'hold', best: top }; }
  if (ex.custom && ex.kind !== 'w') { const top = Math.max(...last.sets.map((st) => st.r)); return { w: null, lo, hi, why: 'same', reps: top + 1 }; }
  // the weight used for most of the working sets (the top one if tied)
  const counts = {};
  for (const st of last.sets) counts[st.w] = (counts[st.w] || 0) + 1;
  const W = Number(Object.entries(counts).sort((a, b) => b[1] - a[1] || Number(b[0]) - Number(a[0]))[0][0]);
  const at = last.sets.filter((st) => st.w === W);
  const allTop = at.length >= Math.min(2, last.sets.length) && at.every((st) => st.r >= hi);
  if (!allTop) return { w: W, lo, hi, why: 'same', reps: Math.min(hi, Math.max(...at.map((st) => st.r)) + 1) };
  const step = unit === 'lb' ? roundTo(stepKg(ex) <= 2.5 ? 5 * LB : stepKg(ex) <= 5 ? 10 * LB : 20 * LB, 0.01) : stepKg(ex);
  if (ex.assist) return W > 0 ? { w: round(Math.max(0, W - step), 2), lo, hi, why: 'up', step } : { w: 0, lo, hi, why: 'same', reps: hi };
  return { w: round(W + step, 2), lo, hi, why: 'up', step };
}
const roundTo = (v, s) => Math.round(v / s) * s;
/** A set that looks like a typo (way above anything before, or beyond the world's best). */
export function looksWrong(ex, set, sex, bw, prevBest) {
  if (!ex || !set) return false;
  if (ex.hold) return (num(set.r) || 0) > 600; // a 10-minute hold is possible, but more is usually a typo
  if (ex.custom) return false;
  const v = setValue(ex, set, sex, bw);
  if (v.score >= 6.5) return true;
  if (prevBest && prevBest.v > 0 && v.v > prevBest.v * 1.5 && v.score >= 3) return true;
  return false;
}
/** kg <-> lb for display and entry. */
export const toUnit = (kg, unit) => (unit === 'lb' ? kg / LB : kg);
export const fromUnit = (v, unit) => (unit === 'lb' ? v * LB : v);
/** Nicely rounded weight in the person's unit: kg to 0.25, lb to 0.5. */
export function showW(kg, unit) {
  const v = toUnit(num(kg) || 0, unit);
  return unit === 'lb' ? Math.round(v * 2) / 2 : Math.round(v * 4) / 4;
}
