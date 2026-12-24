// ============================================================================
// calc.js — every number the System shows comes from here.
// Pure functions only (no DOM, no database), so they are unit-tested in
// tests/calc.test.mjs. If you change a formula, update the tests first.
// ============================================================================

export const KCAL_PER_KG = 7700;      // energy in ~1 kg of body fat tissue
export const FAT_SHARE = 0.8;         // ≈ share of weight lost that is fat (with training + protein)
export const ALERT_LEVELS = [30, 20, 10, 5]; // % of daily calories left that trigger an alert

export const ACTIVITY = [
  { id: 'sedentary', factor: 1.2,   label: 'Sedentary',        desc: 'Desk job, little walking, no training' },
  { id: 'light',     factor: 1.375, label: 'Lightly active',   desc: 'Train 1–3 days a week or walk a lot' },
  { id: 'moderate',  factor: 1.55,  label: 'Moderately active', desc: 'Train 3–5 days a week' },
  { id: 'very',      factor: 1.725, label: 'Very active',      desc: 'Train 6–7 days a week, or active job' },
  { id: 'athlete',   factor: 1.9,   label: 'Athlete',          desc: 'Twice-a-day training or heavy labour' },
];

// ---------- dates (local calendar days as 'YYYY-MM-DD') ----------
const pad = (n) => String(n).padStart(2, '0');
export function dateKey(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function parseKey(k) {
  const [y, m, d] = String(k).split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0); // noon avoids DST edge cases
}
const NEXT = new Map(); // 1.17: "the day after" is asked thousands of times per screen (every loop over a history)
export function addDays(k, n) {
  if (n === 1) { let v = NEXT.get(k); if (v) return v; const d = parseKey(k); d.setDate(d.getDate() + 1); v = dateKey(d); if (NEXT.size > 8000) NEXT.clear(); NEXT.set(k, v); return v; }
  const d = parseKey(k); d.setDate(d.getDate() + n); return dateKey(d);
}
/** Days since a client joined, today included. "Restart my forecast" moves startDate, so the join date and the first logged day count too. */
export function daysHere(p, today, days = {}) {
  const keys = [p.startDate, ...[p.createdAt, p.consentAt].filter((x) => Number(x) > 1e12 && Number(x) < 1e13).map((x) => dateKey(new Date(Number(x)))), Object.keys(days).sort()[0]].filter((k) => isValidKey(k) && k <= today);
  return keys.length ? diffDays(keys.sort()[0], today) + 1 : 1;
}
export function diffDays(a, b) { // b - a in whole days
  return Math.round((parseKey(b) - parseKey(a)) / 86400000);
}
export function weekdayOf(k) { return parseKey(k).getDay(); } // 0 = Sunday
export function isValidKey(k) {
  return typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && dateKey(parseKey(k)) === k;
}
export function daysInMonth(y, m0) { return new Date(y, m0 + 1, 0).getDate(); }

export function ageOn(dob, onKey) {
  if (!isValidKey(dob)) return null;
  const b = parseKey(dob), o = parseKey(onKey);
  let a = o.getFullYear() - b.getFullYear();
  if (o.getMonth() < b.getMonth() || (o.getMonth() === b.getMonth() && o.getDate() < b.getDate())) a--;
  return a;
}

const num = (v) => (v === null || v === undefined || v === '' || !isFinite(Number(v))) ? null : Number(v);
export const round = (v, dp = 0) => { const f = 10 ** dp; return Math.round(v * f) / f; };

// ---------- energy ----------
/** Mifflin-St Jeor by default; Katch-McArdle when body-fat % is known. */
export function bmr({ sex, weight, heightCm, age, bodyFat }) {
  weight = num(weight); heightCm = num(heightCm); age = num(age); bodyFat = num(bodyFat);
  if (!weight) return { value: 0, formula: 'none' };
  if (bodyFat && bodyFat > 2 && bodyFat < 70) {
    const lbm = weight * (1 - bodyFat / 100);
    return { value: 370 + 21.6 * lbm, formula: 'Katch-McArdle' };
  }
  if (!heightCm || age === null) return { value: 0, formula: 'none' };
  const base = 10 * weight + 6.25 * heightCm - 5 * age;
  return { value: base + (sex === 'female' ? -161 : 5), formula: 'Mifflin-St Jeor' };
}

export function activityFactor(id) {
  return (ACTIVITY.find((a) => a.id === id) || ACTIVITY[0]).factor;
}

export function floorFor(sex, plan) {
  const f = num(plan && plan.floor);
  if (f) return f;
  return sex === 'female' ? 1200 : 1500;
}

/** Latest weigh-in value (on/before a date), else the start weight. */
export function weightOn(profile, progressItems, onKey) {
  let best = null;
  for (const it of progressItems || []) {
    if (it.m !== 'weight' || num(it.v) === null) continue;
    if (onKey && it.d > onKey) continue;
    if (!best || it.d > best.d || (it.d === best.d && (it.at || 0) > (best.at || 0))) best = it;
  }
  return best ? Number(best.v) : num(profile && profile.startWeight);
}

/** Everything about today's calorie budget. */
export function energyPlan(profile, plan, weight, onKey) {
  const p = profile || {};
  const w = num(weight) ?? num(p.startWeight);
  const age = ageOn(p.dob, onKey);
  const b = bmr({ sex: p.sex, weight: w, heightCm: p.heightCm, age, bodyFat: p.bodyFat });
  const tdee = Math.round(b.value * activityFactor(p.activity));
  const floor = floorFor(p.sex, plan);
  const wanted = num(p.deficit) ?? 0;            // + = deficit, − = surplus
  const override = num(plan && plan.targetOverride);
  let target, capped = false, source = 'calculated';
  if (override) { target = Math.round(override); source = 'coach'; }
  else {
    target = Math.round(tdee - wanted);
    if (target < floor) { target = floor; capped = true; }
  }
  const deficit = tdee - target;                 // effective
  const ppk = num(plan && plan.proteinPerKg);
  const protein = ppk && w ? Math.round(ppk * w) : null;
  const m = macroTargets(target, protein, plan);
  const fibre = fibreTarget(target, plan);
  return {
    bmr: Math.round(b.value), formula: b.formula, tdee, target, floor, capped, source,
    deficit, wanted, weight: w, age,
    weeklyKg: round((deficit * 7) / KCAL_PER_KG, 2),
    protein, fat: m.fat, carbs: m.carbs, fibre, fibreSource: fibre === null ? 'off' : num(plan && plan.fibreG) ? 'coach' : 'auto',
  };
}

/**
 * 1.15: a day on which the coach lets cardio count. The limit and the burn both go up by the same
 * amount, so the planned deficit stays the same; the extra calories become carbs and fat, not protein.
 */
export function withCardio(ep, kcal, plan) {
  const k = Math.round(num(kcal) || 0);
  if (!(k > 0)) return ep;
  const target = ep.target + k, m = macroTargets(target, ep.protein, plan);
  return { ...ep, target, tdee: ep.tdee + k, fat: m.fat, carbs: m.carbs, cardio: k };
}

/**
 * Daily fibre target (grams), a minimum like protein. Automatic unless the coach sets one:
 * 14 g per 1,000 kcal of the daily limit (US/Thai dietary guidelines), at least 25 g (WHO and
 * Thai adult minimum) and at most 38 g (the highest adult guideline; more often bloats).
 * plan.fibreG: missing/null = automatic, 0 = no fibre target, 10–80 = the coach's number.
 */
export function fibreTarget(target, plan) {
  const g = plan ? plan.fibreG : undefined;
  if (g === 0) return null;
  const set = num(g);
  if (set) return Math.round(set);
  const t = num(target);
  if (!t) return null;
  return Math.max(25, Math.min(38, Math.round((14 * t) / 1000)));
}

/**
 * Fat and carb targets (grams). Fat = coach's % of the daily limit (9 kcal/g).
 * Carbs = the calories left after protein (4 kcal/g) and fat, so they only
 * exist when both protein and fat targets are set. Never negative.
 */
export function macroTargets(target, protein, plan) {
  const fp = num(plan && plan.fatPct);
  const t = num(target);
  const fat = fp && t ? Math.round((t * fp) / 9) : null;
  const carbs = fat !== null && protein ? Math.max(0, Math.round((t - protein * 4 - fat * 9) / 4)) : null;
  return { fat, carbs };
}

// ---------- daily budget + alerts ----------
export function budget(used, target) {
  used = Math.max(0, num(used) || 0); target = num(target) || 0;
  const left = target - used;
  const pctLeft = target > 0 ? (left / target) * 100 : 0;
  let level = 'ok';
  if (left < 0) level = 'over';
  else if (pctLeft <= 5) level = 'p5';
  else if (pctLeft <= 10) level = 'p10';
  else if (pctLeft <= 20) level = 'p20';
  else if (pctLeft <= 30) level = 'p30';
  return { used, target, left, pctLeft, pctUsed: target > 0 ? (used / target) * 100 : 0, level };
}

/** Which alert (if any) fires when intake moves from `before` to `after`. Returns the most severe one crossed. */
export function crossedAlert(before, after, target) {
  if (!target || after <= before) return null;
  const leftPct = (u) => ((target - u) / target) * 100;
  if (before <= target && after > target) return { level: 'over', pct: 0 };
  let hit = null;
  for (const t of ALERT_LEVELS) {
    if (leftPct(before) > t && leftPct(after) <= t) hit = t; // keeps the lowest crossed
  }
  return hit === null ? null : { level: 'p' + hit, pct: hit };
}

// ---------- day status ----------
export const DEFAULT_CLEAR = { low: 0.8, high: 1.05 };
export function clearBand(plan) {
  const low = num(plan && plan.clearLow) ?? DEFAULT_CLEAR.low;
  const high = num(plan && plan.clearHigh) ?? DEFAULT_CLEAR.high;
  return { low, high };
}
/**
 * 1.17: the same band in calories: the lowest and highest whole kcal that still clear a day with this limit.
 * Worked out with the comparison dayStatus() makes, so the numbers shown are exactly the ones that count.
 */
export function clearRange(target, plan) {
  const t = Math.round(num(target) || 0), b = clearBand(plan);
  if (!(t > 0)) return { lo: 0, hi: 0, ...b };
  return { lo: Math.ceil(t * b.low - 1e-6), hi: Math.floor(t * b.high + 1e-6), ...b };
}
/** The share to store when the coach types calories: rounded so that exactly this many kcal still counts. */
export function bandShare(kcal, target, side) {
  const r = (num(kcal) || 0) / (num(target) || 1), f = 1e5;
  return side === 'low' ? Math.floor(r * f + 1e-9) / f : Math.ceil(r * f - 1e-9) / f;
}
/** 'none' | 'progress' | 'cleared' | 'under' | 'over' */
export function dayStatus(rec, target, plan, isToday) {
  if (!rec || !rec.n) return isToday ? 'progress' : 'none';
  const t = num(rec.t) || num(target);
  if (!t) return 'none';
  const r = rec.k / t, b = clearBand(plan);
  if (isToday) return r > b.high ? 'over' : 'progress';
  if (r > b.high) return 'over';
  if (r < b.low) return 'under';
  return 'cleared';
}

// ---------- progress schedules (set by the coach) ----------
export const FREQS = [
  { id: 'off', label: 'Off' }, { id: 'daily', label: 'Every day' },
  { id: 'weekly', label: 'Weekly' }, { id: 'biweekly', label: 'Every 2 weeks' },
  { id: 'everyN', label: 'Every N days' }, { id: 'monthly', label: 'Monthly' },
];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function firstOnOrAfter(anchor, wd) {
  const diff = (wd - weekdayOf(anchor) + 7) % 7; return addDays(anchor, diff);
}
/** Start of the check-in period that contains `d`, or null before the first one. */
export function periodStart(metric, anchor, d) {
  const f = metric.freq;
  if (!f || f === 'off') return null;
  if (d < anchor) return null;
  if (f === 'daily') return d;
  if (f === 'weekly' || f === 'biweekly') {
    const wd = num(metric.weekday) ?? 1, step = f === 'weekly' ? 7 : 14;
    const a = firstOnOrAfter(anchor, wd);
    if (d < a) return null;
    return addDays(a, step * Math.floor(diffDays(a, d) / step));
  }
  if (f === 'everyN') {
    const n = Math.max(1, Math.round(num(metric.n) || 1));
    return addDays(anchor, n * Math.floor(diffDays(anchor, d) / n));
  }
  if (f === 'monthly') {
    const dom = Math.min(28, Math.max(1, Math.round(num(metric.dom) || 1)));
    const dt = parseKey(d);
    let y = dt.getFullYear(), m = dt.getMonth();
    if (dt.getDate() < dom) { m--; if (m < 0) { m = 11; y--; } }
    const k = `${y}-${pad(m + 1)}-${pad(dom)}`;
    return k < anchor ? null : k;
  }
  return null;
}
export function nextPeriodStart(metric, anchor, d) {
  // walk forward day by day (max 62) — simple and obviously correct
  const cur = periodStart(metric, anchor, d);
  for (let i = 1; i <= 62; i++) {
    const k = addDays(d, i), p = periodStart(metric, anchor, k);
    if (p && p !== cur) return p;
  }
  return null;
}
/** Check-in status for one metric today. */
export function checkinStatus(metric, anchor, today, items) {
  if (!metric || metric.freq === 'off') return { status: 'off' };
  const start = periodStart(metric, anchor, today);
  const next = nextPeriodStart(metric, anchor, today);
  if (!start) return { status: 'upcoming', next };
  const done = (items || []).filter((it) => it.m === metric.id && it.d >= start && it.d <= today)
    .sort((a, b) => (b.d > a.d ? 1 : -1))[0];
  if (done) return { status: 'done', start, next, item: done };
  return { status: start === today ? 'due' : 'overdue', start, next, lateDays: diffDays(start, today) };
}

// ---------- journey: projections ----------
export function goalProgress(profile, weightNow) {
  const s = num(profile.startWeight), g = num(profile.goalWeight), w = num(weightNow);
  if (profile.mode === 'maintain') {
    if (s === null || w === null) return null;
    return Math.abs(w - s) <= 1.5 ? 1 : 0;
  }
  if (s === null || g === null || w === null || s === g) return null;
  return Math.max(0, Math.min(1, (s - w) / (s - g)));
}

/**
 * Two scenarios for the destination date:
 *  perfect — 100% on track for the whole journey (planned deficit every day)
 *  current — what was actually eaten so far (unlogged days = maintenance),
 *            continued at the same average until the destination
 * plus `fromToday` — perfect from today on (the comeback line).
 */
export function projections(profile, plan, days, ep, today) {
  const p = profile || {};
  const start = p.startDate, end = p.goalDate;
  const sw = num(p.startWeight);
  if (!isValidKey(start) || !isValidKey(end) || sw === null || end <= start) return null;
  const total = diffDays(start, end);
  const last = today < end ? addDays(today, -1) : addDays(end, -1); // completed days only
  let elapsed = 0, actualDef = 0, logged = 0, intake = 0;
  for (let k = start; k <= last; k = addDays(k, 1)) {
    elapsed++;
    const r = days && days[k];
    if (r && r.n > 0) {
      logged++; intake += r.k;
      const e = num(r.e) || ep.tdee;
      actualDef += e - r.k;
    }
  }
  const left = Math.max(0, total - elapsed);
  const planned = ep.deficit;
  const avg = elapsed > 0 ? actualDef / elapsed : planned;
  const mk = (defKcal) => {
    const loss = defKcal / KCAL_PER_KG;
    return { change: round(-loss, 1), weight: round(sw - loss, 1), fat: loss > 0 ? round(loss * FAT_SHARE, 1) : 0 };
  };
  const perfect = mk(planned * total);
  const current = mk(actualDef + avg * left);
  const toDate = mk(actualDef);
  const fromToday = mk(actualDef + planned * left);
  const gw = num(p.goalWeight);
  const eta = (dailyDef) => {
    if (gw === null || !dailyDef) return null;
    const need = (sw - gw) * KCAL_PER_KG;
    if (Math.sign(need) !== Math.sign(dailyDef)) return null;
    return addDays(start, Math.ceil(need / dailyDef));
  };
  const etaCurrent = (() => {
    if (gw === null || !avg) return null;
    const need = (sw - gw) * KCAL_PER_KG - actualDef;
    if (need * Math.sign(sw - gw) <= 0) return today;
    if (Math.sign(need) !== Math.sign(avg)) return null;
    return addDays(today, Math.ceil(need / avg));
  })();
  return {
    total, elapsed, left, logged, avgIntake: logged ? Math.round(intake / logged) : 0,
    plannedDaily: planned, avgDaily: Math.round(avg), actualDef: Math.round(actualDef),
    perfect, current, toDate, fromToday,
    etaPerfect: eta(planned), etaCurrent,
    adherence: elapsed ? logged / elapsed : 0,
  };
}

// ---------- ranks, levels, XP, titles ----------
export const RANKS = [
  { id: 'E', name: 'E-Rank', title: 'Awakened Hunter', need: {} },
  { id: 'D', name: 'D-Rank', title: 'Disciplined Hunter', need: { cleared: 7 } },
  { id: 'C', name: 'C-Rank', title: 'Proven Hunter', need: { cleared: 21, goal: 0.25 } },
  { id: 'B', name: 'B-Rank', title: 'Elite Hunter', need: { cleared: 45, goal: 0.5, best: 7 } },
  { id: 'A', name: 'A-Rank', title: 'Vanguard', need: { cleared: 75, goal: 0.75, best: 14 } },
  { id: 'S', name: 'S-Rank', title: 'Apex Hunter', need: { cleared: 100, goal: 1, best: 21 } },
  { id: 'N', name: 'National Level', title: 'National Level Hunter', need: { cleared: 150, goal: 1, best: 30 } },
];
export function xpForLevel(L) { return 100 + 50 * L; } // XP to go from level L to L+1
export function levelFromXp(xp) {
  let L = 1, rest = xp;
  while (rest >= xpForLevel(L)) { rest -= xpForLevel(L); L++; }
  return { level: L, into: rest, need: xpForLevel(L), frac: rest / xpForLevel(L) };
}
function meets(need, s) {
  if (need.cleared && s.cleared < need.cleared) return false;
  if (need.best && s.best < need.best) return false;
  if (need.goal && s.goalBest !== null && s.goalBest < need.goal - 1e-9) return false;
  return true;
}

export const TITLES = [
  { id: 'awakened', name: 'Awakened', desc: 'Log your first food', test: (s) => s.totalEntries > 0 },
  { id: 'honest', name: 'Honest Hunter', desc: 'Log food on 7 days', test: (s) => s.logged >= 7 },
  { id: 'iron', name: 'Iron Will', desc: 'Clear 7 days in a row', test: (s) => s.best >= 7 },
  { id: 'checkin', name: 'Reporter', desc: 'Complete 4 check-ins', test: (s) => s.checkins >= 4 },
  { id: 'protein', name: 'Protein Hunter', desc: 'Hit your protein target on 7 days', test: (s) => s.proteinDays >= 7 },
  { id: 'chronicler', name: 'Chronicler', desc: 'Log food on 30 days', test: (s) => s.logged >= 30 },
  { id: 'quarter', name: 'First Gate', desc: 'Reach 25% of your goal', test: (s) => (s.goalBest ?? 0) >= 0.25 },
  { id: 'halfway', name: 'Halfway Gate', desc: 'Reach 50% of your goal', test: (s) => (s.goalBest ?? 0) >= 0.5 },
  { id: 'unbreakable', name: 'Unbreakable', desc: 'Clear 30 days in a row', test: (s) => s.best >= 30 },
  { id: 'goal', name: 'Gatebreaker', desc: 'Reach your goal', test: (s) => (s.goalBest ?? 0) >= 1 },
  { id: 'centurion', name: 'Centurion', desc: 'Clear 100 days', test: (s) => s.cleared >= 100 },
  // 1.11 training titles (s.w* come from strength.trainStats)
  { id: 'firstrep', name: 'First Rep', desc: 'Finish your first workout', test: (s) => (s.wN || 0) >= 1 },
  { id: 'regular', name: 'Gym Regular', desc: 'Finish 12 workouts', test: (s) => (s.wN || 0) >= 12 },
  { id: 'records', name: 'Record Breaker', desc: 'Set 10 personal records', test: (s) => (s.wPr || 0) >= 10 },
  { id: 'routine', name: 'Unbroken Routine', desc: 'Hit your weekly training goal 4 weeks in a row', test: (s) => (s.wBest || 0) >= 4 },
  { id: 'heroic', name: 'Heroic', desc: 'Reach Hero in any muscle', test: (s) => (s.wTop || 0) >= 3 },
  { id: 'legendary', name: 'Living Legend', desc: 'Reach Legend in any muscle', test: (s) => (s.wTop || 0) >= 4 },
];

/** Count check-in periods that were completed (one per period per metric). */
export function countCheckins(plan, anchor, items, today) {
  const seen = new Set();
  for (const it of items || []) {
    const m = (plan && plan.metrics || []).find((x) => x.id === it.m);
    if (!m || it.d > today) continue;
    const ps = periodStart(m, anchor, it.d);
    if (ps) seen.add(m.id + '|' + ps);
  }
  return seen.size;
}

/**
 * Full journey stats: streaks, XP, level, rank, titles. Everything is derived
 * from stored logs, so nothing can drift out of sync after an update.
 */
export function journey(profile, plan, days, items, today, ep, tr = null, quiz = 0) {
  const p = profile || {};
  const start = isValidKey(p.startDate) ? p.startDate : today;
  let cleared = 0, logged = 0, streak = 0, best = 0, xp = 0, totalEntries = 0, proteinDays = 0;
  const firstLog = Object.keys(days || {}).filter((k) => days[k] && days[k].n > 0).sort()[0];
  const from = firstLog && firstLog < start ? firstLog : start;
  for (let k = from; k < today; k = addDays(k, 1)) {
    const r = days && days[k];
    const st = dayStatus(r, ep.target, plan, false);
    if (r && r.n > 0) { logged++; totalEntries += r.n; xp += 20; }
    if (r && r.n > 0 && ep.protein && r.p >= ep.protein * 0.95) { proteinDays++; xp += 20; }
    if (st === 'cleared') { cleared++; streak++; best = Math.max(best, streak); xp += 100 + Math.min(streak, 10) * 10; }
    else streak = 0;
  }
  const t = days && days[today];
  if (t && t.n) totalEntries += t.n;
  const anchor = (plan && isValidKey(plan.anchor)) ? plan.anchor : start;
  const checkins = countCheckins(plan, anchor, items, today);
  xp += checkins * 50;
  // best goal progress ever reached (ranks never drop)
  let goalBest = null;
  const weights = (items || []).filter((i) => i.m === 'weight' && num(i.v) !== null);
  if (p.mode === 'maintain') {
    goalBest = goalProgress(p, weights.length ? weightOn(p, items, today) : p.startWeight);
  } else {
    for (const w of [p.startWeight, ...weights.map((i) => i.v)]) {
      const g = goalProgress(p, w); if (g !== null) goalBest = Math.max(goalBest ?? 0, g);
    }
  }
  const goalNow = goalProgress(p, weightOn(p, items, today));
  for (const [m, bonus] of [[0.25, 250], [0.5, 500], [0.75, 750], [1, 1500]]) if ((goalBest ?? 0) >= m) xp += bonus;
  // 1.11: training adds to the same level (workouts, records, weekly goals, muscle rank steps); the Hunter rank stays food-only
  const foodXp = xp;
  if (tr) xp += Math.max(0, Number(tr.xp) || 0);
  const trainXp = xp - foodXp;
  xp += Math.max(0, Number(quiz) || 0); // 1.16: the question of the day
  const s = { cleared, logged, best, streak, goalBest, totalEntries, checkins, proteinDays, wN: tr ? tr.n || 0 : 0, wPr: tr ? tr.prs || 0 : 0, wBest: tr ? tr.bestStreak || 0 : 0, wTop: tr ? tr.top || 0 : 0 };
  let ri = 0;
  for (let i = 0; i < RANKS.length; i++) if (meets(RANKS[i].need, s)) ri = i; else break;
  const next = RANKS[ri + 1] || null;
  const req = next ? Object.entries(next.need).filter(([k]) => !(k === 'goal' && goalBest === null)).map(([k, v]) => {
    const have = k === 'goal' ? (goalBest ?? 0) : s[k];
    const label = k === 'cleared' ? `Clear ${v} days` : k === 'best' ? `Reach a ${v}-day streak` : `Reach ${Math.round(v * 100)}% of goal`;
    return { key: k, need: v, have, done: have >= v - 1e-9, label };
  }) : [];
  const titles = TITLES.map((tt) => ({ ...tt, unlocked: !!tt.test(s) }));
  return { ...s, goalNow, xp, foodXp, trainXp, ...levelFromXp(xp), rank: RANKS[ri], rankIndex: ri, next, req, titles };
}

/**
 * Totals for one day's entries map. k kcal, p/c/f/fb protein/carbs/fat/fibre grams,
 * n entries, w entries still waiting for the coach's calorie estimate
 * (they count 0 kcal until the coach fills them in).
 */
export function dayTotals(entries) {
  let k = 0, p = 0, c = 0, f = 0, fb = 0, n = 0, w = 0, sg = 0, na = 0, po = 0, sf = 0, cl = 0;
  for (const e of Object.values(entries || {})) {
    if (!e) continue;
    if (e.est) w++;
    k += num(e.kcal) || 0; p += num(e.p) || 0; c += num(e.c) || 0; f += num(e.f) || 0; fb += num(e.fb) || 0; n++;
    // 1.11 smaller nutrients (sugar g, sodium mg, potassium mg, saturated fat g, cholesterol mg)
    sg += num(e.sg) || 0; na += num(e.na) || 0; po += num(e.po) || 0; sf += num(e.sf) || 0; cl += num(e.cl) || 0;
  }
  return { k: Math.round(k), p: round(p, 1), c: round(c, 1), f: round(f, 1), fb: round(fb, 1), n, w, sg: round(sg, 1), na: Math.round(na), po: Math.round(po), sf: round(sf, 1), cl: Math.round(cl) };
}

/**
 * Limits and targets for the smaller nutrients (1.11). Shown quietly under "More nutrients";
 * no XP and no alerts. Sugar (all kinds, as on labels): 13% of the daily limit, the share in the
 * Thai GDA label (65 g at 2,000 kcal). Sodium: 2,000 mg (WHO; Thai GDA). Saturated fat: under
 * 10% of calories (WHO). Cholesterol: 300 mg, the daily value on Thai labels. Potassium: at
 * least 3,510 mg (WHO). The coach can set the sodium and sugar limits per client (plan.naMax, plan.sgMax).
 */
export function microTargets(target, plan) {
  const t = num(target) || 2000;
  return {
    sg: { max: num(plan && plan.sgMax) || Math.round((t * 0.13) / 4) },
    na: { max: num(plan && plan.naMax) || 2000 },
    po: { min: 3510 },
    sf: { max: Math.round((t * 0.1) / 9) },
    cl: { max: 300 },
  };
}

/** Calories and macros for an amount of a food given per-100 g values. */
export function scaleFood(per100, grams) {
  const g = num(grams) || 0;
  const s = (v) => (num(v) === null ? null : round((num(v) * g) / 100, 1));
  const i = (v) => (num(v) === null ? null : Math.round((num(v) * g) / 100));
  return { kcal: num(per100.kcal100) === null ? null : Math.round((num(per100.kcal100) * g) / 100), p: s(per100.p100), c: s(per100.c100), f: s(per100.f100), fb: s(per100.fb100),
    sg: s(per100.sg100), na: i(per100.na100), po: i(per100.po100), sf: s(per100.sf100), cl: i(per100.cl100) };
}

export function mealFor(date = new Date()) {
  const h = date.getHours();
  if (h < 10.5) return 'breakfast';
  if (h < 15) return 'lunch';
  if (h < 17) return 'snack';
  if (h < 22) return 'dinner';
  return 'snack';
}
