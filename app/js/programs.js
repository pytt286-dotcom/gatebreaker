// ============================================================================
// programs.js — gym workout plans (1.11): Full body, Upper/Lower, Push/Pull/Legs
// (1.12: a focus — balanced, glutes & legs, or upper body & arms — and 20/30-minute sessions)
// and the Upper/Lower + PPL hybrid, built for how many days a person can train,
// their experience and how long they have per session. Pure (tested in Node).
//
// A plan is a CYCLE of training days. People train the next day in the cycle
// whenever they come in, so a missed Tuesday never breaks the plan.
//   plan = {type, days, level, len, wd:[weekdays], cycle:[{id, name, slots:[{x, sets, lo, hi}], c?:[{k, min}]}], next, at, by, edited?, v?, variety?}
//
// 1.15: plans start SIMPLE: one of each day (Push, Pull, Legs), repeated. `variety: true` adds a second
// (and for full body a third) version of each day with different exercises for the same muscles, called
// A and B. v: 2 marks plans made this way; older untouched plans are simplified once (simplifyPlan).
// A day can also hold cardio (c), or be cardio only. Days can be added, copied, renamed, moved, removed.
// ============================================================================
import { EX, exDef, knownEx, isCustomId } from './exercises.js';
import { cleanPlanCardio } from './cardio.js';

export const LEVELS = [
  { id: 'new', name: 'New to the gym', desc: 'Less than 6 months of regular training' },
  { id: 'some', name: 'Some experience', desc: '6 months to 2 years' },
  { id: 'exp', name: 'Experienced', desc: 'More than 2 years' },
];
export const LENGTHS = [20, 30, 45, 60, 75, 90]; // minutes per session (1.12: 20 and 30 for busy days)
/** 1.12: what to give extra attention. Balanced = every muscle equally. */
export const FOCUS = [
  { id: 'bal', name: 'Balanced', desc: 'Every muscle the same' },
  { id: 'lower', name: 'Glutes & legs', desc: 'Extra glute and leg work, upper body kept to the basics' },
  { id: 'upper', name: 'Upper body & arms', desc: 'Extra chest, shoulder and arm work, legs kept to the basics' },
];
/** Sessions of 30 minutes or less: shorter rests and at most 2–3 sets per exercise. */
export const isQuick = (len) => Number(len) > 0 && Number(len) <= 30;

export const TYPES = [
  { id: 'fb', name: 'Full body', short: 'Full body', what: 'Every muscle, every session. The most efficient way to start and to train 2–3 days a week.', art: 'fb' },
  { id: 'ul', name: 'Upper / Lower', short: 'Upper/Lower', what: 'Upper-body days and leg days, each trained twice a week. The classic 4-day plan.', art: 'ul' },
  { id: 'ppl', name: 'Push / Pull / Legs', short: 'PPL', what: 'Chest, shoulders, triceps · back, biceps · legs. More exercises per muscle; best with 6 days (or 3 days for experienced lifters).', art: 'ppl' },
  { id: 'hyb', name: 'Upper / Lower + PPL', short: 'UL + PPL', what: 'Upper, Lower, Push, Pull, Legs: every muscle twice a week in 5 days.', art: 'hyb' },
];

// slot = [exercise, sets for new / some / exp, rep range low, high]
// Each day lists more slots than a 45-minute session needs; shorter sessions keep the first ones.
const S = (x, sets, lo, hi) => ({ x, sets, lo, hi });
const DAYS = {
  // ---- full body ----
  fbA: { name: 'Full body A', slots: [S('squat', [2, 3, 3], 6, 10), S('bench', [2, 3, 3], 6, 10), S('pulldown', [2, 3, 3], 8, 12), S('rdl', [2, 2, 3], 8, 12), S('latraise', [2, 2, 3], 12, 15), S('cablecrunch', [2, 2, 3], 10, 15), S('dbcurl', [0, 2, 2], 10, 15)] },
  fbB: { name: 'Full body B', slots: [S('legpress', [2, 3, 3], 8, 12), S('incdb', [2, 3, 3], 8, 12), S('cablerow', [2, 3, 3], 8, 12), S('hipthrust', [2, 3, 3], 8, 12), S('dbpress', [2, 2, 3], 8, 12), S('pushdown', [2, 2, 2], 10, 15), S('legraise', [0, 2, 2], 8, 15)] },
  fbC: { name: 'Full body C', slots: [S('deadlift', [2, 3, 3], 5, 8), S('shpress', [2, 3, 3], 8, 12), S('pullup', [2, 3, 3], 5, 10), S('dbbench', [2, 2, 3], 8, 12), S('securl', [2, 2, 3], 10, 15), S('calf', [2, 2, 3], 10, 15), S('hammer', [0, 2, 2], 10, 15)] },
  // ---- upper / lower ----
  upA: { name: 'Upper A', slots: [S('bench', [3, 3, 4], 6, 10), S('bbrow', [3, 3, 4], 6, 10), S('dbpress', [2, 3, 3], 8, 12), S('pulldown', [2, 3, 3], 8, 12), S('latraise', [2, 3, 3], 12, 15), S('dbcurl', [2, 2, 3], 10, 15), S('pushdown', [2, 2, 3], 10, 15)] },
  loA: { name: 'Lower A', slots: [S('squat', [3, 3, 4], 6, 10), S('rdl', [2, 3, 3], 8, 12), S('legpress', [2, 3, 3], 10, 15), S('lycurl', [2, 3, 3], 10, 15), S('calf', [2, 3, 3], 10, 15), S('cablecrunch', [2, 2, 3], 10, 15)] },
  upB: { name: 'Upper B', slots: [S('ohp', [3, 3, 4], 6, 10), S('pullup', [3, 3, 4], 5, 10), S('incdb', [2, 3, 3], 8, 12), S('cablerow', [2, 3, 3], 8, 12), S('reardelt', [2, 2, 3], 12, 15), S('hammer', [2, 2, 3], 10, 15), S('ohext', [2, 2, 3], 10, 15)] },
  loB: { name: 'Lower B', slots: [S('deadlift', [2, 3, 3], 5, 8), S('bss', [2, 3, 3], 8, 12), S('hipthrust', [2, 3, 3], 8, 12), S('legext', [2, 3, 3], 10, 15), S('securl', [2, 2, 3], 10, 15), S('abduct', [2, 2, 3], 12, 20), S('legraise', [2, 2, 3], 8, 15)] },
  // ---- push / pull / legs ----
  pushA: { name: 'Push A', slots: [S('bench', [3, 3, 4], 6, 10), S('ohp', [2, 3, 3], 6, 10), S('incdb', [2, 3, 3], 8, 12), S('latraise', [2, 3, 4], 12, 15), S('pushdown', [2, 3, 3], 10, 15), S('ohext', [2, 2, 3], 10, 15), S('pecdeck', [0, 2, 3], 12, 15)] },
  pullA: { name: 'Pull A', slots: [S('pullup', [3, 3, 4], 5, 10), S('bbrow', [3, 3, 4], 6, 10), S('cablerow', [2, 3, 3], 8, 12), S('facepull', [2, 3, 3], 12, 15), S('bbcurl', [2, 3, 3], 8, 12), S('hammer', [2, 2, 3], 10, 15), S('shrug', [0, 2, 3], 10, 15)] },
  legsA: { name: 'Legs A', slots: [S('squat', [3, 3, 4], 6, 10), S('rdl', [2, 3, 3], 8, 12), S('legpress', [2, 3, 3], 10, 15), S('lycurl', [2, 3, 3], 10, 15), S('calf', [2, 3, 4], 10, 15), S('cablecrunch', [2, 2, 3], 10, 15)] },
  pushB: { name: 'Push B', slots: [S('incbench', [3, 3, 4], 6, 10), S('dbpress', [2, 3, 3], 8, 12), S('chestpress', [2, 3, 3], 8, 12), S('cablelat', [2, 3, 4], 12, 15), S('dips', [2, 3, 3], 6, 12), S('skull', [2, 2, 3], 10, 15), S('cablefly', [0, 2, 3], 12, 15)] },
  pullB: { name: 'Pull B', slots: [S('pulldown', [3, 3, 4], 8, 12), S('dbrow', [3, 3, 3], 8, 12), S('mrow', [2, 3, 3], 8, 12), S('reardelt', [2, 3, 3], 12, 15), S('ezcurl', [2, 3, 3], 8, 12), S('cablecurl', [2, 2, 3], 10, 15), S('backext', [0, 2, 3], 10, 15)] },
  legsB: { name: 'Legs B', slots: [S('deadlift', [2, 3, 3], 5, 8), S('hack', [2, 3, 3], 8, 12), S('hipthrust', [2, 3, 3], 8, 12), S('legext', [2, 3, 3], 10, 15), S('securl', [2, 3, 3], 10, 15), S('scalf', [2, 3, 3], 12, 15), S('adduct', [0, 2, 3], 12, 20), S('legraise', [2, 2, 3], 8, 15)] },
};
/** One of each day (the default). Upper/Lower + PPL already has five different days. */
const CYCLES = { fb: ['fbA'], ul: ['upA', 'loA'], ppl: ['pushA', 'pullA', 'legsA'], hyb: ['upA', 'loA', 'pushB', 'pullB', 'legsB'] };
/** With variety: two or three versions of each day. */
const CYCLES_VAR = { fb: ['fbA', 'fbB', 'fbC'], ul: ['upA', 'loA', 'upB', 'loB'], ppl: ['pushA', 'pullA', 'legsA', 'pushB', 'pullB', 'legsB'] };
export const canVary = (type) => !!CYCLES_VAR[type];
/** Plain names when there is only one version of a day. */
const PLAIN = { fb: 'Full body', up: 'Upper', lo: 'Lower', push: 'Push', pull: 'Pull', legs: 'Legs' };
/** 'pushB' -> 'push'; '' for days people made themselves. */
export const dayBase = (id) => { const m = /^(fb|up|lo|push|pull|legs)[A-C]$/.exec(String(id || '')); return m ? m[1] : ''; };
const plainName = (id) => PLAIN[dayBase(id)] || (DAYS[id] || {}).name || 'Workout';
/** New lifters learn the barbell squat and deadlift from a coach first: easier swaps in their plan. */
const NEW_SWAP = { bss: 'lunge', squat: 'goblet', deadlift: 'hipthrust', bbrow: 'cablerow', ohp: 'shpress', pullup: 'pulldown', bench: 'chestpress', incbench: 'incdb', dips: 'pushdown', legraise: 'cablecrunch', skull: 'ohext' };

/** Which plans suit this many days a week (recommended first). */
export function options(days, level = 'some') {
  const d = Math.max(2, Math.min(6, Math.round(Number(days) || 3)));
  if (d === 2) return ['fb', 'ul'];
  if (d === 3) return level === 'exp' ? ['ppl', 'fb', 'ul'] : ['fb', 'ppl', 'ul'];
  if (d === 4) return ['ul', 'fb', 'ppl'];
  if (d === 5) return ['hyb', 'ppl', 'ul'];
  return ['ppl', 'ul', 'hyb'];
}
/** Why a plan is (or isn't) the best fit — one plain sentence. */
export function fitNote(type, days, level) {
  const best = options(days, level)[0] === type;
  if (best) return 'Best fit for {n} days a week';
  if (type === 'ppl' && days < 6 && days !== 3) return 'Each muscle once a week at {n} days: fine, not ideal';
  if (type === 'ppl' && days === 3) return 'Each muscle once a week: better for experienced lifters';
  if (type === 'ul' && days === 2) return 'Each muscle once a week';
  if (type === 'fb' && days >= 4) return 'Works, but sessions start to overlap';
  return 'Also works';
}
/** Default training weekdays for N days (0 = Sunday … 6 = Saturday): spread out, rest days between. */
export function defaultWeekdays(days) {
  return ({ 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6] })[Math.max(2, Math.min(6, days))] || [1, 3, 5];
}
// 1.12 focus: extra exercises added to a day (in this order) and which muscles count as "focus"
const FOCUS_GROUPS = { lower: ['glutes', 'quads', 'hams', 'adductors'], upper: ['shoulders', 'biceps', 'triceps'] };
const FOCUS_ADD = {
  lower: { full: ['hipthrust', 'bss', 'abduct'], lower: ['hipthrust', 'bss', 'abduct'] },
  upper: { full: ['latraise', 'dbcurl', 'pushdown'], upper: ['latraise', 'dbcurl', 'pushdown'], push: ['latraise', 'pushdown', 'ohext'], pull: ['dbcurl', 'hammer', 'reardelt'] },
};
const dayKind = (id) => (/^fb/.test(id) ? 'full' : /^(lo|legs)/.test(id) ? 'lower' : /^push/.test(id) ? 'push' : /^pull/.test(id) ? 'pull' : 'upper');
const focusKind = (kind, focus) => (focus === 'lower' ? kind === 'lower' : ['upper', 'push', 'pull'].includes(kind));
const isFocusEx = (x, focus) => { const g = FOCUS_GROUPS[focus]; return !!(g && EX[x] && EX[x].p.some((m) => g.includes(m))); };

/** Build one training day for a level, session length, sex and focus. */
export function buildDay(id, { level = 'some', len = 60, sex = 'male', focus = 'bal', plain = true } = {}) {
  const quick = isQuick(len);
  const L = Math.max(0, LEVELS.findIndex((l) => l.id === level));
  const day = DAYS[id];
  // new lifters: easier versions of the hardest barbell moves, and 8–12+ reps (learn the movement before going heavy)
  const slots = day.slots.map((s) => (level === 'new' ? { ...s, x: NEW_SWAP[s.x] || s.x, lo: Math.max(8, s.lo), hi: Math.max(12, s.hi) } : { ...s }))
    .map((s) => ({ ...s, sets: s.sets[L] })).filter((s) => s.sets > 0);
  // women often want more glute work: swap the calf raise in Lower/Legs A for hip thrusts if not already there
  if (sex === 'female' && /^(loA|legsA)$/.test(id) && !slots.some((s) => s.x === 'hipthrust')) {
    const i = slots.findIndex((s) => s.x === 'calf'); if (i >= 0) slots[i] = { x: 'hipthrust', sets: slots[i].sets, lo: 8, hi: 12 };
  }
  let list = slots;
  if (focus !== 'bal') {
    const kind = dayKind(id);
    const extra = (FOCUS_ADD[focus][kind] || []).map((x) => (level === 'new' ? NEW_SWAP[x] || x : x)).filter((x) => EX[x] && !list.some((s) => s.x === x))
      .map((x) => ({ x, sets: EX[x].iso ? 3 : 3, lo: EX[x].iso ? 12 : 8, hi: EX[x].iso ? 15 : 12 }));
    // 1.15: focus lifts the day already has get one more set (with one version of each day there may be nothing new to add)
    const wantMore = new Set((FOCUS_ADD[focus][kind] || []).map((x) => (level === 'new' ? NEW_SWAP[x] || x : x)));
    list = list.map((s) => (wantMore.has(s.x) ? { ...s, sets: Math.min(4, s.sets + 1) } : s));
    const compound = list.filter((s) => !EX[s.x].iso), iso = list.filter((s) => EX[s.x].iso);
    if (kind === 'full') {
      // full-body days: focus lifts first, two other big lifts, then the extra focus work
      const fComp = compound.filter((s) => isFocusEx(s.x, focus)), oComp = compound.filter((s) => !isFocusEx(s.x, focus)).map((s) => ((focus === 'lower' && len <= 45) || (focus === 'upper' && EX[s.x].lower) ? { ...s, sets: Math.min(2, s.sets) } : s));
      const lead = focus === 'upper' && /A$/.test(id) ? 4 : 2; // the "A" full-body day has to train everything: all four big lifts come first
      // 1.15: one full-body day has to cover everything, so a leg focus keeps one shoulder move before its third extra
      const isoF = iso.filter((s) => isFocusEx(s.x, focus)), isoO = iso.filter((s) => !isFocusEx(s.x, focus)), sh = focus === 'lower' ? isoO.filter((s) => EX[s.x].p.includes('shoulders')).slice(0, 1) : [];
      list = [...fComp, ...oComp.slice(0, lead), ...extra.slice(0, 1), ...sh, ...extra.slice(1), ...isoF, ...oComp.slice(lead), ...isoO.filter((s) => !sh.includes(s))];
    } else if (focusKind(kind, focus)) list = [...compound.slice(0, 2).map((s) => (len <= 45 ? { ...s, sets: Math.min(3, s.sets) } : s)), ...extra, ...compound.slice(2).filter((s) => isFocusEx(s.x, focus)), ...iso.filter((s) => isFocusEx(s.x, focus)), ...compound.slice(2).filter((s) => !isFocusEx(s.x, focus)), ...iso.filter((s) => !isFocusEx(s.x, focus))]; // focus day: extra work right after the main lifts
    else list = [...compound, ...iso.slice(0, 1)]; // the other days: just the basics
  }
  // short sessions: 2 sets each (3 for the first lift at 30 min)
  if (quick) list = list.map((s, i) => ({ ...s, sets: Math.min(s.sets, len <= 20 || i > 0 ? 2 : 3) }));
  const seen = new Set();
  const uniq = list.filter((s) => (seen.has(s.x) ? false : seen.add(s.x)));
  // fill the session up to its time, never fewer than 3 or more than 8 exercises
  const keep = [];
  for (const sl of uniq) { if (keep.length >= 3 && (keep.length >= 8 || dayMinutes({ slots: [...keep, sl] }, len) > len)) break; keep.push(sl); }
  return { id, name: plain ? plainName(id) : day.name, slots: keep.map(({ x, sets, lo, hi }) => ({ x, sets, lo, hi })) };
}
/** Build a full plan for one type. variety = alternate two (full body: three) versions of each day. */
export function buildPlan({ type, days, level = 'some', len = 60, wd = null, sex = 'male', focus = 'bal', variety = false }) {
  if (!FOCUS.some((f) => f.id === focus)) focus = 'bal';
  const vary = !!variety && canVary(type);
  const ids = (vary ? CYCLES_VAR : CYCLES)[type] || CYCLES.fb;
  const cycle = ids.map((id) => buildDay(id, { level, len, sex, focus, plain: !vary }));
  return { type, days: Math.max(2, Math.min(6, days)), level, len, focus, wd: wd && wd.length ? wd.slice() : defaultWeekdays(days), cycle, next: 0, v: 2, ...(vary ? { variety: true } : {}) };
}
/**
 * 1.15: plans made before version 2 alternated A and B days for everyone. One that nobody has edited
 * becomes one of each day (the A version); the next day to train stays the same kind of day.
 * Edited plans, plans with variety switched on and own days are never touched.
 */
export function simplifyPlan(p) {
  if (!p || typeof p !== 'object' || !Array.isArray(p.cycle) || p.edited || p.variety || Number(p.v) >= 2) return p;
  const nextD = p.cycle[(Number(p.next) || 0) % Math.max(1, p.cycle.length)];
  const seen = new Set(), cycle = [];
  for (const d of p.cycle) {
    const b = d && dayBase(d.id);
    if (!b) { if (d) cycle.push(d); continue; }
    if (seen.has(b) && p.type !== 'hyb') continue;
    seen.add(b);
    cycle.push({ ...d, name: d.name === (DAYS[d.id] || {}).name ? PLAIN[b] : d.name });
  }
  const at = nextD ? cycle.findIndex((d) => d.id === nextD.id || (dayBase(d.id) && dayBase(d.id) === dayBase(nextD.id))) : 0;
  return { ...p, cycle, next: Math.max(0, at), v: 2 };
}
/** Ready-made days to add in the plan editor. A second Push gets the other version, so it isn't the same day twice. */
export const DAY_TEMPLATES = ['push', 'pull', 'legs', 'up', 'lo', 'fb'].map((b) => ({ b, name: PLAIN[b] }));
export function templateDay(b, cycle, opts) {
  const have = cycle.map((d) => d.id).filter((id) => dayBase(id) === b);
  const id = ['A', 'B', 'C'].map((v) => b + v).find((x) => DAYS[x] && !have.includes(x)) || b + 'A';
  const d = buildDay(id, { ...opts, plain: true });
  return { ...d, id: have.includes(id) ? newDayId() : id, name: have.length ? nextName(PLAIN[b], cycle) : PLAIN[b], slots: d.slots };
}
export const newDayId = () => 'x' + Math.random().toString(36).slice(2, 10);
/** "Push" -> "Push 2" -> "Push 3": a name nobody in the plan has yet. */
export function nextName(name, cycle) {
  const base = String(name || 'Day').replace(/ \d+$/, '').slice(0, 36), used = new Set(cycle.map((d) => d.name));
  if (!used.has(base)) return base;
  for (let n = 2; n < 20; n++) if (!used.has(`${base} ${n}`)) return `${base} ${n}`;
  return base;
}
/** Today's planned day (or the next one in the cycle). */
export const nextDay = (plan) => (plan && plan.cycle && plan.cycle.length ? plan.cycle[(Number(plan.next) || 0) % plan.cycle.length] : null);
/** Check a stored plan and drop anything broken, so bad data can never crash a screen. */
export const DAYS_MAX = 8;
/** Highest rep target: holds (and own exercises, which may be holds) count seconds. */
const repCap = (x) => ((exDef(x) || {}).hold || isCustomId(x) ? 600 : 50);
export function cleanPlan(p) {
  if (!p || typeof p !== 'object' || !Array.isArray(p.cycle)) return null;
  const cycle = p.cycle.filter((d) => d && (Array.isArray(d.slots) || Array.isArray(d.c))).slice(0, DAYS_MAX).map((d, i) => { const c = cleanPlanCardio(d.c); return {
    id: String(d.id || 'd' + i).slice(0, 20), name: String(d.name || `Day ${i + 1}`).slice(0, 40), ...(c.length ? { c } : {}),
    slots: (Array.isArray(d.slots) ? d.slots : []).filter((s) => s && knownEx(s.x)).slice(0, 12).map((s) => { const cap = repCap(s.x); return { x: s.x, sets: clampInt(s.sets, 1, 10, 3), lo: clampInt(s.lo, 1, cap, 8), hi: Math.max(clampInt(s.lo, 1, cap, 8), clampInt(s.hi, 1, cap, 12)) }; }),
  }; });
  if (!cycle.length) return null;
  return { ...p, cycle, focus: FOCUS.some((f) => f.id === p.focus) ? p.focus : 'bal', len: LENGTHS.includes(Number(p.len)) ? Number(p.len) : 60, days: clampInt(p.days, 1, 7, 3), wd: Array.isArray(p.wd) ? p.wd.filter((x) => Number.isInteger(x) && x >= 0 && x <= 6) : [], next: clampInt(p.next, 0, 999, 0) % cycle.length };
}
const clampInt = (v, lo, hi, def) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : def; };
/** Rough session time (minutes) for a day: ~2.6 min per set incl. rest + 8 min warm-up;
 *  quick sessions (≤ 30 min plans): ~2 min per set (shorter rests) + 4 min warm-up. */
export const dayMinutes = (day, len = 0) => {
  const n = day ? day.slots.reduce((a, s) => a + s.sets, 0) : 0, c = day && day.c ? day.c.reduce((a, x) => a + x.min, 0) : 0;
  return Math.round((n ? (isQuick(len) ? 4 + n * 2 : 8 + n * 2.6) : 0) + c); // 1.15: planned cardio counts as typed
};
