// ============================================================================
// i18n.js — English / Thai (1.10). English text in the code IS the key:
//   t('Daily limit')                        → 'Daily limit' or 'ลิมิตต่อวัน'
//   t('{n} kcal left', { n: fmtN(x) })      → placeholders are filled in after translating
//   tn(n, '{n} day', '{n} days')            → English plural; Thai uses the same word
// Anything without a Thai entry falls back to English, so a missing line can never
// break a screen (tests/i18n.test.mjs makes sure none is missing).
// The Thai words live in lang/th.js, loaded only when Thai is picked.
// Pure module (no DOM at load) so the unit tests and the notifier can use it.
// ============================================================================

export const LANGS = [['en', 'English'], ['th', 'ไทย']];
const TH = Object.create(null);
let cur = 'en';

export const lang = () => cur;
export const isTh = () => cur === 'th';
/** Switch the language used by t() (the dictionary must already be added). */
export function useLang(l) { cur = l === 'th' ? 'th' : 'en'; }
export function addDict(d) { for (const [k, v] of Object.entries(d || {})) if (typeof v === 'string') TH[k] = v; }
export const hasTh = (k) => typeof TH[k] === 'string';
let thLoaded = null;
/** Load (once) and switch to a language. Thai words come from lang/th.js (stored on the phone by sw.js). */
export async function loadLang(l) {
  if (l === 'th') {
    thLoaded ||= import('./lang/th.js').then((m) => { addDict(m.TH); });
    try { await thLoaded; } catch (e) { thLoaded = null; throw e; }
  }
  useLang(l);
  if (typeof document !== 'undefined') document.documentElement.lang = cur;
}

const fill = (s, v) => (v ? s.replace(/\{(\w+)\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(v, k) ? String(v[k]) : m)) : s);
export function t(s, v) {
  const out = cur === 'th' && typeof TH[s] === 'string' ? TH[s] : s;
  return fill(out, v);
}
/** Plural: English picks one/many; Thai has no plural, both keys share a translation. */
export function tn(n, one, many, v) { return t(n === 1 ? one : many, { n, ...(v || {}) }); }
/** Marks a string for translation without translating it yet (for lists defined once and shown later). */
export const N_ = (s) => s;
/** Translate a catalogue value (a label stored in data, e.g. a rank name) only if it's known. */
export const tk = (s) => (s === undefined || s === null ? s : t(String(s)));

// ---------- dates ----------
const MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MON_TH = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const DOW_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DOW_TH = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const DOW2_TH = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
export const months = () => (cur === 'th' ? MON_TH : MON_EN);
export const weekdaysShort = () => (cur === 'th' ? DOW_TH : DOW_EN);
/** Two-letter weekday for the 7-day strip. */
export const dow2 = (i) => (cur === 'th' ? DOW2_TH[i] : DOW_EN[i].slice(0, 2));
/** Year as Thai readers expect it: Buddhist Era (2026 → 2569). */
export const yearOf = (y) => (cur === 'th' ? y + 543 : y);
