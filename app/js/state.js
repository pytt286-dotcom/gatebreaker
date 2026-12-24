// ============================================================================
// state.js — one shared state object + derived numbers for a client channel.
// ============================================================================
import * as C from './calc.js';
import { trainStats } from './strength.js';
import { cardioKcal } from './cardio.js';
import { quizXp } from './quiz.js';

export const S = {
  store: null,
  user: null,            // {uid, email, verified, isCoach}
  authReady: false,
  route: { name: '', parts: [] },
  coach: null,           // coach-side data (roster)
  coachCard: null,       // coach/profile (visible to clients)
  ch: null,              // the open client channel
  ui: { foodDate: null, chatLimit: 60, showArchived: false, q: '' },
  draft: {},             // unsaved form state (plan editor, onboarding)
  photoCache: {},
  avatars: {},           // uid -> {at, src} profile pictures (1.11)
  today: C.dateKey(),
};

let renderFn = () => {};
let queued = false;
export function setRenderer(fn) { renderFn = fn; }
export function rerender() {
  if (queued) return; queued = true;
  const run = () => { if (!queued) return; queued = false; renderFn(); };
  requestAnimationFrame(run);
  setTimeout(run, 250); // background tabs get no animation frames; still keep the screen current
}

/** Merge year docs (summary/2026, summary/2027 …) into one {date: rec} map. */
export function mergeYears(docs, field) {
  const out = field === 'items' ? [] : {};
  for (const d of docs || []) {
    const m = d[field] || {};
    if (field === 'items') for (const [id, it] of Object.entries(m)) out.push({ id, year: d.id, ...it });
    else Object.assign(out, m);
  }
  return out;
}

/**
 * 1.17: while one screen is being drawn nothing can change, so the numbers are worked out once per client and shared
 * by every card on it. Outside a redraw derive() always starts from the stored data again.
 */
let drawing = null;
export function whileDrawing(fn) { if (drawing) return fn(); drawing = new Map(); try { return fn(); } finally { drawing = null; } }
/** Everything a screen needs about one client, computed from stored data. */
export function derive(ch, today = S.today) {
  if (!ch || !ch.profile) return null;
  if (!drawing) return compute(ch, today);
  const had = drawing.get(ch); if (had && had.today === today) return had.d;
  const d = compute(ch, today); drawing.set(ch, { today, d }); return d;
}
function compute(ch, today) {
  const p = ch.profile, plan = ch.plan || {};
  const days = { ...(ch.summary || {}) };
  // the live day docs are the source of truth for the days we are watching
  for (const [k, entries] of Object.entries(ch.dayDocs || {})) {
    if (entries === undefined) continue;
    const t = C.dayTotals(entries);
    days[k] = { ...(days[k] || {}), ...t };
  }
  const items = ch.items || [];
  const weight = C.weightOn(p, items, today);
  // 1.15: epBase = the plan's normal day (forecasts, profile); ep = today, including cardio if the coach lets it count
  const epBase = C.energyPlan(p, plan, weight, today);
  const tRec = days[today] || { k: 0, p: 0, n: 0 };
  // the coach's roster has no workout logs: there, today's stored limit already carries the cardio
  const bonus = ch.workouts ? cardioBonus(ch, today) : cardioShare(plan) && tRec.t > epBase.target ? tRec.t - epBase.target : 0;
  const ep = C.withCardio(epBase, bonus, plan);
  const bud = C.budget(tRec.k, ep.target);
  const tr = trainOf(ch, p, items, today);
  // the coach's roster has no workout logs loaded: it uses the small summary the client's app keeps on status/client (1.11)
  const wkc = ch.wk || (ch.status && ch.status.client && ch.status.client.wk);
  const nn = (v) => { const x = Number(v); return Number.isFinite(x) && x > 0 ? x : 0; };
  const wk = tr || (wkc ? { xp: nn(wkc.xp), n: nn(wkc.n), prs: nn(wkc.prs), bestStreak: nn(wkc.best), top: Number.isFinite(wkc.top) ? Math.min(7, Math.max(0, wkc.top)) : null } : null);
  const daysIn = C.daysHere(p, today, days);
  const j = C.journey(p, plan, days, items, today, epBase, wk, quizXp(ch.status && ch.status.client && ch.status.client.qz, daysIn));
  const pr = C.projections(p, plan, days, epBase, today);
  const anchor = C.isValidKey(plan.anchor) ? plan.anchor : (p.startDate || today);
  const checkins = (plan.metrics || []).filter((m) => m.freq && m.freq !== 'off')
    .map((m) => ({ m, ...C.checkinStatus(m, anchor, today, items) }));
  const due = checkins.filter((c) => c.status === 'due' || c.status === 'overdue');
  return { p, plan, days, items, weight, ep, epBase, today: tRec, bud, j, pr, checkins, due, anchor, tr, daysIn };
}

/** Share of cardio calories the coach lets this client eat back: 0 (default), 0.5 or 1. */
export const cardioShare = (plan) => { const v = Number(plan && plan.cardioEat); return v === 0.5 || v === 1 ? v : 0; };
/** Calories a day's cardio adds to the limit (0 unless the coach switched it on). */
export function cardioBonus(ch, date) {
  const share = cardioShare(ch && ch.plan); if (!share || !ch.profile) return 0;
  let k = 0;
  for (const w of ch.workouts || []) if (w && w.d === date && Array.isArray(w.c)) { const bw = C.weightOn(ch.profile, ch.items || [], date) || w.bw; for (const c of w.c) k += cardioKcal(c, bw); }
  return Math.round(k * share);
}
/** {t, e} = the limit and daily burn to store with a day's food. Today carries the current ones; past days keep theirs. */
export function dayLimit(ch, d, date) {
  const rec = (ch.summary || {})[date];
  if (date === S.today) return { t: d.ep.target, e: d.ep.tdee };
  const b = cardioBonus(ch, date);
  return { t: (rec && rec.t) || d.epBase.target + b, e: (rec && rec.e) || d.epBase.tdee + b };
}
/** Training stats (strength.js), worked out once per change of the logs, weigh-ins, sex or day. */
export function trainOf(ch, p = ch.profile, items = ch.items || [], today = S.today) {
  if (!ch || !ch.loaded || !ch.loaded.workouts || !p) return null;
  const goal = ch.train && ch.train.plan ? ch.train.plan.days : null;
  const key = [ch.workouts, items, p.sex, p.startWeight, today, goal, ch.train && ch.train.custom]; // 1.14: own exercises change records
  if (ch._tr && ch._trKey && ch._trKey.every((v, i) => v === key[i])) return ch._tr;
  const memo = {};
  const bwOn = (d) => (memo[d] ??= C.weightOn(p, items, d));
  ch._tr = trainStats(ch.workouts, p.sex, { bwOn, today, goalNow: goal });
  ch._trKey = key;
  return ch._tr;
}
