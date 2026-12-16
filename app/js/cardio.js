// ============================================================================
// cardio.js — cardio sessions (1.15): the activities a client can log or put in a plan,
// the calorie estimate, and "active minutes" for the WHO weekly target. Pure (unit-tested).
//
// One cardio entry = {k: activity id, min, km?, ef: 'easy'|'mod'|'hard'}.
// It lives in a workout's `c` list (meta/wk{YYYY}), so a run after lifting and a run on
// its own are stored the same way. A plan day can hold cardio too: day.c = [{k, min}].
//
// Calories = (MET − 1) × body weight × hours. MET values: 2024 Adult Compendium of Physical
// Activities (pacompendium.com). One MET is what the body burns at rest anyway, so it is taken
// off: the number shown is what the cardio ADDED. Where the Compendium has no exact entry for an
// effort, a lower number was picked on purpose (better to understate a burn than overstate it).
// ============================================================================
const A = (id, name, met, o = {}) => ({ id, name, met, ...o });
export const CARDIO = [
  A('walk', 'Walking', [3, 3.8, 4.8], { dist: true, speed: [[3.2, 3], [4.3, 3.5], [5.1, 3.8], [6, 4.8], [6.8, 5.8], [7.6, 6.8]] }),
  A('incwalk', 'Incline walk (treadmill)', [4, 5.3, 7], { dist: true }),
  A('run', 'Running', [6.5, 8.5, 10.5], { dist: true, speed: [[6.6, 6.5], [7.3, 7.8], [8.2, 8.5], [9.1, 9], [9.9, 9.3], [10.8, 10.5], [11.3, 11], [12.1, 11.8], [12.9, 12], [14.5, 13], [16.1, 14.8]] }),
  A('bike', 'Exercise bike', [4, 6, 8], { dist: true }),
  A('cycle', 'Cycling outdoors', [4, 6.8, 8], { dist: true }),
  A('ell', 'Elliptical', [4, 5, 9], { dist: true }),
  A('row', 'Rowing machine', [4, 5, 7.5], { dist: true }),
  A('stair', 'Stair climber', [5, 7, 9.3]),
  A('swim', 'Swimming', [5.8, 6, 8], { dist: true }),
  A('rope', 'Jump rope', [7, 9, 11]),
  A('hiit', 'HIIT', [5, 7, 9]),
  A('class', 'Aerobics or dance class', [4.8, 7.3, 8]),
  A('box', 'Boxing or Muay Thai', [5.3, 7.3, 9.3]),
  A('foot', 'Football', [5, 7, 9.5]),
  A('badm', 'Badminton', [4.5, 5.5, 7]),
  A('bask', 'Basketball', [5, 6, 8]),
  A('hike', 'Hiking', [3.8, 5.3, 7], { dist: true }),
  A('other', 'Other cardio', [3.5, 5, 7], { dist: true }),
];
const BY = Object.assign(Object.create(null), Object.fromEntries(CARDIO.map((c) => [c.id, c])));
export const cardioById = (id) => (typeof id === 'string' && BY[id]) || null;

export const EFFORTS = [
  { id: 'easy', name: 'Easy', desc: 'You can chat normally' },
  { id: 'mod', name: 'Moderate', desc: 'You can talk, but not sing' },
  { id: 'hard', name: 'Hard', desc: 'Only a few words at a time' },
];
const efIndex = (ef) => Math.max(0, EFFORTS.findIndex((e) => e.id === ef));
export const MIN_MAX = 600, KM_MAX = 300, CARDIO_MAX = 6; // longest session, farthest distance, entries per workout
export const WEEK_TARGET = 150; // WHO: 150–300 moderate minutes a week (a vigorous minute counts as two)

const num = (v) => { const n = Number(v); return v !== '' && v !== null && v !== undefined && Number.isFinite(n) ? n : null; };
/** One stored cardio entry, checked. Null when nothing usable is left. */
export function cleanCardio(c) {
  if (!c || typeof c !== 'object' || !cardioById(c.k)) return null;
  const min = Math.round(num(c.min) || 0);
  if (!(min >= 1 && min <= MIN_MAX)) return null;
  const km = cardioById(c.k).dist ? num(c.km) : null;
  return { k: c.k, min, ...(km !== null && km > 0 && km <= KM_MAX ? { km: Math.round(km * 100) / 100 } : {}), ef: EFFORTS.some((e) => e.id === c.ef) ? c.ef : 'mod' };
}
export const cleanCardioList = (list) => (Array.isArray(list) ? list.slice(0, CARDIO_MAX).map(cleanCardio).filter(Boolean) : []);
/** Cardio inside a plan day: the activity and the planned minutes. */
export const cleanPlanCardio = (list) => (Array.isArray(list) ? list : []).filter((c) => c && cardioById(c.k)).slice(0, 4)
  .map((c) => ({ k: c.k, min: Math.max(5, Math.min(180, Math.round(num(c.min) || 20))) }));

export const kmh = (c) => (c && c.km > 0 && c.min > 0 ? c.km / (c.min / 60) : null);
/** MET for an entry: from the real speed when a distance was typed (walking, running), else from the effort. */
export function metOf(c) {
  const a = c && cardioById(c.k); if (!a) return 0;
  const v = a.speed ? kmh(c) : null;
  if (v) {
    const s = a.speed;
    if (v <= s[0][0]) return s[0][1];
    for (let i = 1; i < s.length; i++) if (v <= s[i][0]) { const [x0, y0] = s[i - 1], [x1, y1] = s[i]; return y0 + ((v - x0) / (x1 - x0)) * (y1 - y0); }
    return s[s.length - 1][1];
  }
  return a.met[efIndex(c.ef)];
}
/** Calories this cardio added on top of resting, rounded to 5. 0 when the body weight is unknown. */
export function cardioKcal(c, bw) {
  const w = num(bw), m = metOf(c);
  if (!w || !(m > 1) || !(c.min > 0)) return 0;
  return Math.round(((m - 1) * w * c.min) / 60 / 5) * 5;
}
/** WHO active minutes: moderate = 1, vigorous (6 MET or more) = 2 per minute. */
export const activeMin = (c) => (c ? c.min * (metOf(c) >= 6 ? 2 : 1) : 0);
/** A speed no one reaches: a typo in the distance or the minutes (28 km/h on foot, 70 km/h on wheels). */
export const oddSpeed = (c) => { const v = kmh(c); if (!v) return false; return v > ({ walk: 10, incwalk: 10, hike: 12, run: 24, swim: 8, row: 24 }[c.k] || 70); };
/** "5:30" minutes per km. */
export function pace(c) { const v = kmh(c); if (!v) return ''; const s = Math.round(3600 / v); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
