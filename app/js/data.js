// ============================================================================
// data.js — live subscriptions and every write the app makes.
// Paths (see docs/ARCHITECTURE.md):
//   coach/profile · coachPrivate/settings · coachNotes/{uid} · plans/{uid}
//   clients/{uid} (profile) and below it: days/{date} · summary/{year} ·
//   progress/{year} · photos/{id} · messages/{id} · notes/{id} · meta/foods · status/{client|coach|chat}
// ============================================================================
import { cleanQuiz } from './quiz.js';
import * as C from './calc.js';
import { cleanWorkout } from './strength.js';
import { registerCustom } from './exercises.js';
import { simplifyPlan } from './programs.js';
import { S, rerender, mergeYears, derive, dayLimit, cardioBonus } from './state.js';
import { toast } from './ui.js';
import { CONFIG } from './config.js';
import { t, N_ } from './i18n.js';

const st = () => S.store;
export const errText = (e) => {
  const c = e && e.code;
  if (c === 'permission-denied') return t('Not allowed. Your account may not have access.');
  if (c === 'quota_exceeded' || c === 'resource-exhausted' || c === 'resource_exhausted') return t('Storage limit reached. Tell your coach.');
  if (c === 'unavailable') return t('No connection. It will sync when you are back online.');
  return (e && e.message) || t('Something went wrong.');
};
/** Fire a write without blocking the UI (Firestore queues writes while offline). */
export function fire(p, ok) {
  Promise.resolve(p).then(() => ok && toast(ok)).catch((e) => { console.error(e); toast(errText(e), true); });
  return p;
}
const hash = (s) => { let h = 5381; for (const c of String(s).toLowerCase().trim()) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return 'f' + h.toString(36); };

// ---------------------------------------------------------------------------
// Channel = everything about one client (opened by the client, or by the coach)
// ---------------------------------------------------------------------------
export function openChannel(uid, role) {
  if (S.ch && S.ch.uid === uid) return S.ch;
  closeChannel();
  const base = `clients/${uid}`;
  const ch = {
    uid, role, base, unsubs: [], profile: undefined, plan: undefined, summary: undefined, items: undefined,
    summaryDocs: [], progressDocs: [], dayDocs: {}, daySubs: {}, foods: {}, messages: [], status: {}, notes: undefined,
    coachNote: undefined, loaded: {}, slow: false, train: undefined, wkDocs: {}, wkSubs: {}, workouts: [],
  };
  S.ch = ch;
  const s = st();
  const on = (u) => ch.unsubs.push(u);
  const err = (what) => (e) => { console.warn(what, e); ch.error = errText(e); rerender(); };
  on(s.watchDoc(base, (d, meta) => { ch.profile = d; ch.loaded.profile = true; ch.profilePending = !!(meta && meta.pending); if (d && !(meta && (meta.pending || meta.cache))) touchActive(ch); rerender(); }, err('profile')));
  on(s.watchDoc(`plans/${uid}`, (d) => { ch.plan = d || {}; ch.loaded.plan = true; rerender(); }, () => { ch.plan = {}; ch.loaded.plan = true; rerender(); }));
  on(s.watchCol(`${base}/summary`, null, (docs) => { ch.summaryDocs = docs; ch.summary = mergeYears(docs, 'days'); ch.loaded.summary = true; rerender(); }, err('summary')));
  on(s.watchCol(`${base}/progress`, null, (docs) => { ch.progressDocs = docs; ch.items = mergeYears(docs, 'items'); ch.loaded.progress = true; rerender(); }, err('progress')));
  on(s.watchDoc(`${base}/meta/foods`, (d) => { ch.foods = (d && d.items) || {}; rerender(); }));
  on(s.watchCol(`${base}/status`, null, (docs) => { ch.status = Object.fromEntries(docs.map((d) => [d.id, d])); ch.loaded.status = true; rerender(); }));
  on(s.watchCol(`${base}/notes`, null, (docs) => { ch.notes = docs; rerender(); }));
  // push settings (+ language): the client's own choices; the coach reads it to write reminders in the client's language
  on(s.watchDoc(`${base}/meta/push`, (d) => { ch.push = d || {}; rerender(); }, () => { ch.push = {}; }));
  if (role === 'coach') on(s.watchDoc(`coachNotes/${uid}`, (d) => { ch.coachNote = d || { body: '' }; rerender(); }));
  // 1.11 training: plan + settings, then one workout-log doc per year
  on(s.watchDoc(`${base}/meta/train`, (d) => { ch.train = d || {}; tidyPlan(ch); registerCustom(ch.train.custom); ch._tr = null; ch.loaded.train = true; watchWorkoutYears(ch); rerender(); }, () => { if (ch.train === undefined) ch.train = {}; ch.loaded.train = true; ch.wkErr = true; watchWorkoutYears(ch); rerender(); })); // an error (e.g. while signing out) never wipes what is on screen
  watchMessages(ch);
  watchDay(ch, S.today);
  const timer = setTimeout(() => { if (!ch.loaded.profile) { ch.slow = true; rerender(); } }, 10000);
  ch.unsubs.push(() => clearTimeout(timer));
  return ch;
}
export function closeChannel() {
  const ch = S.ch; if (!ch) return;
  ch.unsubs.forEach((u) => { try { u(); } catch (e) { /* ignore */ } });
  Object.values(ch.daySubs).forEach((u) => { try { u(); } catch (e) { /* ignore */ } });
  if (ch.msgUnsub) ch.msgUnsub();
  Object.values(ch.wkSubs || {}).forEach((u) => { try { u(); } catch (e) { /* ignore */ } });
  S.ch = null;
}
function watchMessages(ch) {
  if (ch.msgUnsub) ch.msgUnsub();
  let first = true;
  ch.msgUnsub = st().watchCol(`${ch.base}/messages`, { orderBy: 'at', dir: 'desc', limit: S.ui.chatLimit }, (docs) => {
    const prev = new Set(ch.messages.map((m) => m.id));
    ch.messages = docs.slice().reverse();
    ch.loaded.messages = true;
    if (!first) {
      const other = ch.role === 'coach' ? 'client' : 'coach';
      const fresh = ch.messages.filter((m) => !prev.has(m.id) && m.from === other && m.at > Date.now() - 120000);
      if (fresh.length && S.onIncoming) S.onIncoming(ch, fresh[fresh.length - 1]);
    }
    first = false;
    rerender();
  });
}
/** 1.15: an old, untouched plan with A and B days becomes one of each day. Shown straight away, saved once. */
function tidyPlan(ch) {
  const old = ch.train.plan, plan = simplifyPlan(old);
  if (!old || plan === old) return;
  ch.train = { ...ch.train, plan };
  if (ch.planTidied) return;
  ch.planTidied = true;
  const write = () => { if (S.ch === ch) Promise.resolve(st().update(`${ch.base}/meta/train`, { plan })).catch((e) => console.warn('plan not tidied yet', e && e.code)); };
  setTimeout(write, 0);
}
// ---------------------------------------------------------------------------
// Training (1.11). meta/train = {plan, unit ('kg'|'lb'), years:{2026:true}, by, at};
// meta/wk{YYYY} = {items:{id: workout}}. Lives under meta/ so the existing security
// rules already cover it (only the client and the coach can read or write it).
// workout = {d, at, end, day (cycle id), name, goal (days/week then), bw (kg), ex:[{x, s:[{w (kg), r, wu?}], lb?}], by}
// ---------------------------------------------------------------------------
export const wkYearsOf = (ch) => [...new Set([...Object.keys((ch.train && ch.train.years) || {}), S.today.slice(0, 4)])].filter((y) => /^\d{4}$/.test(y)).sort();
function watchWorkoutYears(ch) {
  for (const y of wkYearsOf(ch)) {
    if (ch.wkSubs[y]) continue;
    ch.wkSubs[y] = st().watchDoc(`${ch.base}/meta/wk${y}`, (d) => {
      ch.wkDocs[y] = (d && d.items) || {};
      ch.workouts = Object.values(ch.wkDocs).flatMap((m) => Object.entries(m).map(([id, w]) => cleanWorkout(w, id))).filter(Boolean);
      ch.loaded.workouts = wkYearsOf(ch).every((yy) => ch.wkDocs[yy] !== undefined);
      ch._tr = null; rerender();
    }, () => { if (ch.wkDocs[y] === undefined) ch.wkDocs[y] = {}; ch.wkErr = true; ch.loaded.workouts = wkYearsOf(ch).every((yy) => ch.wkDocs[yy] !== undefined); rerender(); });
  }
}
/** Save (or replace) one workout. advance = move the plan on to the next day of the cycle. */
export function saveWorkout(ch, w, { advance = false } = {}) {
  const s = st(); const id = w.id || newId(); const year = w.d.slice(0, 4);
  const rec = { ...w }; delete rec.id;
  const old = (ch.workouts || []).find((x) => x.id === id);
  const bonusWas = bonusMap(ch, [rec.d, old && old.d]);
  const ops = [];
  if (old && old.d.slice(0, 4) !== year) ops.push({ op: 'update', path: `${ch.base}/meta/wk${old.d.slice(0, 4)}`, data: { [`items.${id}`]: s.DEL } });
  ops.push(old && old.d.slice(0, 4) === year ? { op: 'update', path: `${ch.base}/meta/wk${year}`, data: { [`items.${id}`]: rec } } : { op: 'merge', path: `${ch.base}/meta/wk${year}`, data: { items: { [id]: rec } } });
  const tr = { years: { [year]: true }, at: Date.now() };
  if (advance && ch.train && ch.train.plan && ch.train.plan.cycle) tr.plan = { next: ((Number(ch.train.plan.next) || 0) + 1) % ch.train.plan.cycle.length };
  ops.push({ op: 'merge', path: `${ch.base}/meta/train`, data: tr });
  if (ch.role === 'client') ops.push({ op: 'merge', path: `${ch.base}/status/client`, data: { lastActive: Date.now(), lastWorkout: Date.now() } });
  // optimistic: show it straight away
  ch.wkDocs[year] = { ...(ch.wkDocs[year] || {}), [id]: rec };
  if (old && old.d.slice(0, 4) !== year && ch.wkDocs[old.d.slice(0, 4)]) delete ch.wkDocs[old.d.slice(0, 4)][id];
  ch.workouts = Object.values(ch.wkDocs).flatMap((m) => Object.entries(m).map(([i, x]) => ({ ...x, id: i })));
  if (tr.plan && ch.train.plan) ch.train = { ...ch.train, plan: { ...ch.train.plan, next: tr.plan.next } };
  const days = [...new Set([rec.d, old && old.d].filter(Boolean))];
  ch._tr = null;
  ops.push(...limitOps(ch, days, bonusWas));
  rerender();
  return s.batch(ops).then(() => id);
}
/** 1.15 "cardio adds to the limit" (coach's choice per client): the cardio calories of these days, before a change. */
const bonusMap = (ch, days) => Object.fromEntries(days.filter(Boolean).map((d) => [d, cardioBonus(ch, d)]));
/** Days with food already logged keep the limit they were logged against, plus or minus the cardio that changed. */
function limitOps(ch, days, was) {
  const ops = [];
  for (const d of days) {
    const diff = cardioBonus(ch, d) - (was[d] || 0), rec = (ch.summary || {})[d];
    if (!diff || !rec || !rec.n || !rec.t) continue;
    const next = { t: rec.t + diff, e: (rec.e || 0) + diff };
    ch.summary = { ...ch.summary, [d]: { ...rec, ...next } };
    ops.push({ op: 'merge', path: `${ch.base}/summary/${d.slice(0, 4)}`, data: { days: { [d]: next } } });
  }
  return ops;
}
export function deleteWorkout(ch, w) {
  const year = w.d.slice(0, 4), bonusWas = bonusMap(ch, [w.d]);
  if (ch.wkDocs[year]) { const m = { ...ch.wkDocs[year] }; delete m[w.id]; ch.wkDocs[year] = m; }
  ch.workouts = (ch.workouts || []).filter((x) => x.id !== w.id); ch._tr = null;
  const ops = limitOps(ch, [w.d], bonusWas);
  rerender();
  return fire(st().batch([{ op: 'update', path: `${ch.base}/meta/wk${year}`, data: { [`items.${w.id}`]: st().DEL } }, ...ops]), t('Workout deleted'));
}
/** Plan, unit or other training settings. A whole new plan replaces the old one (set, not merge, for plan.cycle). */
export function saveTrain(ch, patch, { replacePlan = false } = {}) {
  const s = st();
  if (replacePlan) {
    const rest = { ...(ch.train || {}), ...patch, at: Date.now() };
    ch.train = rest; rerender();
    return s.set(`${ch.base}/meta/train`, rest);
  }
  ch.train = { ...(ch.train || {}), ...patch }; rerender();
  return s.merge(`${ch.base}/meta/train`, { ...patch, at: Date.now() });
}
/** 1.14: add, change or retire one own exercise (kept forever as {del:1} so history keeps its name). */
export function saveCustom(ch, id, def) {
  const custom = { ...((ch.train && ch.train.custom) || {}), [id]: def };
  registerCustom({ [id]: def });
  ch.train = { ...(ch.train || {}), custom }; ch._tr = null; rerender();
  return st().merge(`${ch.base}/meta/train`, { custom: { [id]: def }, at: Date.now() });
}
/** Small training summary on status/client so the coach's roster can show it without loading every log. */
export function syncWkStatus(ch, tr) {
  if (!ch || ch.role !== 'client' || !ch.profile || !tr) return;
  // only from the client's own signed-in app, once the real data and the current summary are both in
  if (!S.user || S.user.uid !== ch.uid || !ch.loaded.status || ch.wkErr || S.ch !== ch) return;
  const last = tr.list.length ? tr.list[tr.list.length - 1].d : null;
  const wk = { xp: tr.xp, n: tr.n, prs: tr.prs, best: tr.bestStreak, top: tr.top === null ? null : Math.round(tr.top * 100) / 100, ov: tr.overall === null ? null : Math.round(tr.overall * 100) / 100, last };
  const cur = (ch.status.client || {}).wk || {};
  if (!tr.list.length && !cur.n && !cur.last) return; // nothing to report yet (also: no write while a new profile is still being accepted)
  if (ch.profilePending) return;
  if (['xp', 'n', 'prs', 'best', 'top', 'ov', 'last'].every((k) => (cur[k] ?? null) === (wk[k] ?? null))) return;
  fire(st().merge(`${ch.base}/status/client`, { wk }));
}

// ---------------------------------------------------------------------------
// Profile pictures (1.11, optional). Client: clients/{uid}/photos/avatar (the photo rules
// already allow only real images under 1 MB); coach: coach/avatar (readable by members).
// The profile carries av = time it was set, so screens know there is one to load.
// ---------------------------------------------------------------------------
export const avatarPath = (uid) => (uid === 'coach' ? 'coach/avatar' : `clients/${uid}/photos/avatar`);
export async function saveAvatar(uid, dataUrl) {
  const s = st(), at = Date.now();
  S.avatars[uid] = { at, src: dataUrl };
  if (uid === 'coach') {
    await s.batch([{ op: 'set', path: 'coach/avatar', data: { data: dataUrl, at } }, { op: 'merge', path: 'coach/profile', data: { av: at } }]);
  } else {
    await s.batch([{ op: 'set', path: `clients/${uid}/photos/avatar`, data: { data: dataUrl, kind: 'avatar', date: S.today, at } }, { op: 'merge', path: `clients/${uid}`, data: { av: at, updatedAt: at } }]);
  }
}
export async function removeAvatar(uid) {
  const s = st();
  S.avatars[uid] = { at: 0, src: null };
  if (uid === 'coach') await s.batch([{ op: 'delete', path: 'coach/avatar' }, { op: 'merge', path: 'coach/profile', data: { av: s.DEL } }]);
  else await s.batch([{ op: 'delete', path: `clients/${uid}/photos/avatar` }, { op: 'merge', path: `clients/${uid}`, data: { av: s.DEL, updatedAt: Date.now() } }]);
}
/** The picture for a person if they have one (av = when it was set). Loads it once, then redraws. */
export function avatarSrc(uid, av) {
  if (!av || !safeId(uid)) return null;
  const c = S.avatars[uid];
  if (c && c.at === av) return c.src;
  if (c && c.loading === av) return c.src || null;
  S.avatars[uid] = { ...(c || {}), loading: av };
  Promise.resolve(st().get(avatarPath(uid))).then((d) => {
    const src = d && isImageData(d.data) ? d.data : null; // only real images are ever shown
    S.avatars[uid] = { at: av, src }; rerender();
  }).catch(() => { S.avatars[uid] = { at: av, src: null }; });
  return c ? c.src : null;
}

export function loadMoreMessages() { if (!S.ch) return; S.ui.chatLimit += 60; watchMessages(S.ch); }

/** Watch one day's food doc (today is always watched; plus the day being viewed). */
export function watchDay(ch, date) {
  if (!ch || ch.daySubs[date]) return;
  ch.daySubs[date] = st().watchDoc(`${ch.base}/days/${date}`, (d, meta) => {
    const prev = ch.dayDocs[date];
    ch.dayDocs[date] = (d && d.entries) || {};
    if (prev !== undefined && !(meta && meta.pending)) remoteFoodChange(ch, date, prev, ch.dayDocs[date]);
    rerender();
    if (!meta || !meta.cache) healSummary(ch, date);
  });
}
/** Someone else (the coach) changed this day: tell the client and run the calorie alerts. */
function remoteFoodChange(ch, date, prev, now) {
  if (ch.role !== 'client' || date !== S.today) return;
  const estimated = Object.entries(now).filter(([id, e]) => e && prev[id] && prev[id].est && !e.est);
  for (const [, e] of estimated) toast(t('{coach} estimated {food}: {n} kcal', { coach: coachName(), food: e.name, n: Math.round(Number(e.kcal) || 0).toLocaleString('en-US') }));
  const b = C.dayTotals(prev).k, a = C.dayTotals(now).k;
  if (a > b && S.onKcalChange) S.onKcalChange(ch, b, a);
}
const coachName = () => (S.coachCard && S.coachCard.name) || t('Your coach');
export function unwatchOtherDays(ch, keep) {
  for (const k of Object.keys(ch.daySubs)) {
    if (k === S.today || keep.includes(k)) continue;
    ch.daySubs[k](); delete ch.daySubs[k]; delete ch.dayDocs[k];
  }
}
/** Keep summary/{year} in step with the day docs (self-healing if a write was lost). */
function healSummary(ch, date) {
  if (!ch.loaded.summary || !ch.profile) return;
  const t = C.dayTotals(ch.dayDocs[date]);
  const cur = (ch.summary || {})[date];
  if (!cur && t.n === 0) return;
  const d = derive(ch);
  const today = date === S.today;
  const same = (k) => (cur[k] || 0) === (t[k] || 0);
  if (cur && cur.k === t.k && cur.n === t.n && cur.p === t.p && ['c', 'f', 'fb', 'w', 'sg', 'na', 'po', 'sf', 'cl'].every(same) && (!today || (cur.t === d.ep.target && cur.e === d.ep.tdee))) return;
  const rec = { ...t, ...dayLimit(ch, d, date) };
  fire(st().merge(`${ch.base}/summary/${date.slice(0, 4)}`, { days: { [date]: rec } }));
}

// ---------------------------------------------------------------------------
// Coach roster
// ---------------------------------------------------------------------------
export function openCoach() {
  if (S.coach) return;
  const s = st();
  const c = S.coach = { clients: undefined, plans: {}, status: {}, summary: {}, progress: {}, settings: undefined, unsubs: [] };
  const on = (u) => c.unsubs.push(u);
  on(s.watchCol('clients', null, (docs) => { c.clients = docs; rerender(); }, (e) => { c.error = errText(e); rerender(); }));
  on(s.watchCol('plans', null, (docs) => { c.plans = Object.fromEntries(docs.map((d) => [d.id, d])); rerender(); }));
  on(s.watchGroup('status', (docs) => { const m = {}; for (const d of docs) if (d.uid) (m[d.uid] ||= {})[d.id] = d; c.status = m; rerender(); }));
  on(s.watchGroup('summary', (docs) => { const m = {}; for (const d of docs) if (d.uid) Object.assign((m[d.uid] ||= {}), d.days || {}); c.summary = m; rerender(); }));
  on(s.watchGroup('progress', (docs) => { const m = {}; for (const d of docs) if (d.uid) for (const [id, it] of Object.entries(d.items || {})) (m[d.uid] ||= []).push({ id, ...it }); c.progress = m; rerender(); }));
  on(s.watchDoc('coachPrivate/settings', (d) => { c.settings = d; rerender(); }));
  on(s.watchDoc('coachPrivate/push', (d) => { c.push = d || {}; rerender(); }));
}
export function closeCoach() { if (!S.coach) return; S.coach.unsubs.forEach((u) => u()); S.coach = null; }

/** Lightweight derived numbers for a roster row. 1.17: kept until that client's own data (or the day) changes, so a long client list stays quick. */
export function rosterRow(cl) {
  const c = S.coach;
  const stt = c.status[cl.id] || {};
  const key = [cl, c.plans[cl.id], c.summary[cl.id], c.progress[cl.id], S.today, JSON.stringify(stt)];
  const had = (c.rows ||= new Map()).get(cl.id);
  if (had && had.key.every((x, i) => x === key[i])) return had.row;
  const row = freshRow(cl, c, stt); c.rows.set(cl.id, { key, row }); return row;
}
function freshRow(cl, c, stt) {
  const ch = { profile: cl, status: stt, plan: c.plans[cl.id] || {}, summary: c.summary[cl.id] || {}, items: c.progress[cl.id] || [], dayDocs: {}, wk: stt.client && stt.client.wk };
  const d = derive(ch);
  const unread = stt.chat && stt.chat.lastFrom === 'client' && (stt.chat.lastAt || 0) > ((stt.coach && stt.coach.chatReadAt) || 0);
  return { cl, d, st: stt, unread, plan: c.plans[cl.id] };
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------
export const newId = () => st().id();

export async function savePhoto(ch, dataUrl, kind, date) {
  const id = newId();
  await st().set(`${ch.base}/photos/${id}`, { data: dataUrl, kind, date: date || S.today, at: Date.now() });
  S.photoCache[id] = dataUrl;
  return id;
}
export const isImageData = (v) => typeof v === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v);
export const safeId = (v) => typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v);
export async function getPhoto(base, id) {
  if (!safeId(id)) return null; // never follow a path built from tampered data
  if (S.photoCache[id] && S.photoCache[id] !== 1) return S.photoCache[id];
  const d = await st().get(`${base}/photos/${id}`);
  const src = d && isImageData(d.data) ? d.data : null; // only real images are ever displayed
  if (src) S.photoCache[id] = src;
  return src;
}

/** Add or edit one food entry. Returns {before, after} kcal for alert checks. */
export async function saveFood(ch, date, id, entry, { photo, removePhoto } = {}) {
  const s = st();
  const entries = { ...(ch.dayDocs[date] || {}) };
  const before = C.dayTotals(entries);
  const old = entries[id];
  let ph = old && old.ph;
  const ops = [];
  if (photo) {
    const pid = newId();
    ops.push({ op: 'set', path: `${ch.base}/photos/${pid}`, data: { data: photo, kind: 'food', date, at: Date.now() } });
    S.photoCache[pid] = photo;
    if (ph) ops.push({ op: 'delete', path: `${ch.base}/photos/${ph}` });
    ph = pid;
  } else if (removePhoto && ph) {
    ops.push({ op: 'delete', path: `${ch.base}/photos/${ph}` }); ph = null;
  }
  const e = { ...entry, at: (old && old.at) || Date.now(), by: (old && old.by) || ch.role };
  if (ph) e.ph = ph;
  entries[id] = e;
  const after = C.dayTotals(entries);
  const d = derive(ch);
  // edit = replace that one entry (update on a field path replaces it); new = merge into the day
  ops.push(old ? { op: 'update', path: `${ch.base}/days/${date}`, data: { [`entries.${id}`]: e } }
    : { op: 'merge', path: `${ch.base}/days/${date}`, data: { entries: { [id]: e } } });
  ops.push({ op: 'merge', path: `${ch.base}/summary/${date.slice(0, 4)}`, data: { days: { [date]: { ...after, ...dayLimit(ch, d, date) } } } });
  // remember the food for quick re-logging
  if (entry.name && !entry.est) {
    const key = hash(entry.name);
    const prev = ch.foods[key];
    const f = { ...foodMemory(entry), at: Date.now(), count: ((prev && prev.count) || 0) + 1 };
    const items = { [key]: f };
    const all = Object.entries(ch.foods);
    if (all.length > 150) for (const [k] of all.sort((a, b) => (a[1].at || 0) - (b[1].at || 0)).slice(0, all.length - 150)) items[k] = s.DEL;
    ops.push({ op: 'merge', path: `${ch.base}/meta/foods`, data: { items } });
  }
  if (ch.role === 'client') ops.push({ op: 'merge', path: `${ch.base}/status/client`, data: { lastLog: Date.now(), lastActive: Date.now() } });
  // optimistic local update so the gauge moves instantly
  ch.dayDocs[date] = entries; rerender();
  const p = s.batch(ops);
  return { before: before.k, after: after.k, p };
}

/** Answer to the question of the day (1.16). One small write a day, on the status doc that is open anyway. */
export function saveQuiz(ch, q, v, right) {
  const old = cleanQuiz(ch.status && ch.status.client && ch.status.client.qz);
  if (ch.role !== 'client' || old.d === S.today) return null;
  const qz = { n: old.n + 1, r: old.r + (right ? 1 : 0), d: S.today, q: q.id, v };
  ch.status = { ...(ch.status || {}), client: { ...((ch.status || {}).client || {}), qz } }; rerender();
  return fire(st().merge(`${ch.base}/status/client`, { qz }));
}

/** What "My foods" remembers about a logged entry: per 100 g when weighed, else per serving. */
export function foodMemory(e) {
  const per100 = (v, k100) => (k100 !== undefined && k100 !== null ? k100 : (e.g && v !== undefined && v !== null ? C.round((v / e.g) * 100, 1) : null));
  const MK = ['sg', 'na', 'po', 'sf', 'cl']; // 1.11 smaller nutrients ride along the same way
  const bc = e.bc ? { bc: e.bc } : {}; // 1.16: the barcode it was scanned with
  if (e.g) return { name: e.name, ...bc, kcal100: per100(e.kcal, e.k100), p100: per100(e.p, e.p100), c100: per100(e.c, e.c100), f100: per100(e.f, e.f100), fb100: per100(e.fb, e.fb100), ...Object.fromEntries(MK.map((k) => [k + '100', per100(e[k], e[k + '100'])])), g: e.g, kcalServ: s0().DEL, pServ: s0().DEL, cServ: s0().DEL, fServ: s0().DEL, fbServ: s0().DEL, ...Object.fromEntries(MK.map((k) => [k + 'Serv', s0().DEL])) };
  return { name: e.name, ...bc, kcalServ: e.kcal, pServ: e.p ?? null, cServ: e.c ?? null, fServ: e.f ?? null, fbServ: e.fb ?? null, ...Object.fromEntries(MK.map((k) => [k + 'Serv', e[k] ?? null])), g: null, kcal100: s0().DEL, p100: s0().DEL, c100: s0().DEL, f100: s0().DEL, fb100: s0().DEL, ...Object.fromEntries(MK.map((k) => [k + '100', s0().DEL])) };
}
const s0 = () => st();

/** Add several entries at once (e.g. "repeat yesterday's breakfast"). */
export async function saveFoods(ch, date, list) {
  const s = st();
  const entries = { ...(ch.dayDocs[date] || {}) };
  const before = C.dayTotals(entries);
  const add = {};
  list.forEach((e, i) => { const id = newId(); add[id] = { ...e, at: Date.now() + i, by: ch.role }; entries[id] = add[id]; });
  const after = C.dayTotals(entries);
  const d = derive(ch);
  const ops = [
    { op: 'merge', path: `${ch.base}/days/${date}`, data: { entries: add } },
    { op: 'merge', path: `${ch.base}/summary/${date.slice(0, 4)}`, data: { days: { [date]: { ...after, ...dayLimit(ch, d, date) } } } },
  ];
  if (ch.role === 'client') ops.push({ op: 'merge', path: `${ch.base}/status/client`, data: { lastLog: Date.now(), lastActive: Date.now() } });
  ch.dayDocs[date] = entries; rerender();
  return { before: before.k, after: after.k, p: s.batch(ops) };
}

export function deleteFood(ch, date, id) {
  const s = st();
  const entries = { ...(ch.dayDocs[date] || {}) };
  const old = entries[id]; if (!old) return;
  delete entries[id];
  const after = C.dayTotals(entries);
  const prevRec = (ch.summary || {})[date] || {};
  const ops = [
    { op: 'update', path: `${ch.base}/days/${date}`, data: { [`entries.${id}`]: s.DEL } },
    { op: 'merge', path: `${ch.base}/summary/${date.slice(0, 4)}`, data: { days: { [date]: { ...prevRec, ...after } } } },
  ];
  if (old.ph) ops.push({ op: 'delete', path: `${ch.base}/photos/${old.ph}` });
  ch.dayDocs[date] = entries; rerender();
  return fire(s.batch(ops), t('Deleted'));
}

export async function saveCheckin(ch, item, { photo } = {}) {
  const s = st();
  const id = item.id || newId();
  const year = item.d.slice(0, 4);
  const ops = [];
  const old = (ch.items || []).find((x) => x.id === id);
  const rec = { m: item.m, d: item.d, at: (old && old.at) || Date.now() };
  if (item.v !== undefined && item.v !== null && item.v !== '') rec.v = Number(item.v);
  if (photo) {
    const pid = newId();
    ops.push({ op: 'set', path: `${ch.base}/photos/${pid}`, data: { data: photo, kind: 'progress', date: item.d, at: Date.now() } });
    S.photoCache[pid] = photo; rec.ph = pid;
    if (old && old.ph) ops.push({ op: 'delete', path: `${ch.base}/photos/${old.ph}` });
  } else if (old && old.ph) rec.ph = old.ph;
  if (old && old.year && old.year !== year) ops.push({ op: 'update', path: `${ch.base}/progress/${old.year}`, data: { [`items.${id}`]: s.DEL } });
  ops.push({ op: 'merge', path: `${ch.base}/progress/${year}`, data: { items: { [id]: rec } } });
  return s.batch(ops);
}
export function deleteCheckin(ch, it) {
  const s = st();
  const ops = [{ op: 'update', path: `${ch.base}/progress/${it.year || it.d.slice(0, 4)}`, data: { [`items.${it.id}`]: s.DEL } }];
  if (it.ph) ops.push({ op: 'delete', path: `${ch.base}/photos/${it.ph}` });
  return fire(s.batch(ops), t('Deleted'));
}

/** Short quote of a message, stored inside a reply so it still shows if the original is deleted. */
export function quoteOf(m) {
  if (!m) return null;
  const q = { id: m.id, from: m.from, text: String(m.text || '').slice(0, 200) };
  if (m.ph) q.ph = 1;
  return q;
}
export async function sendMessage(ch, text, photo, replyTo) {
  const s = st();
  const from = ch.role === 'coach' ? 'coach' : 'client';
  const id = newId(), at = Date.now();
  const msg = { from, text: String(text || '').slice(0, 4000), at };
  const re = quoteOf(replyTo); if (re) msg.re = re;
  const ops = [];
  if (photo) {
    const pid = newId();
    ops.push({ op: 'set', path: `${ch.base}/photos/${pid}`, data: { data: photo, kind: 'chat', date: S.today, at } });
    S.photoCache[pid] = photo; msg.ph = pid;
  }
  ops.push({ op: 'set', path: `${ch.base}/messages/${id}`, data: msg });
  ops.push({ op: 'merge', path: `${ch.base}/status/chat`, data: { lastAt: at, lastFrom: from, lastText: photo && !text ? 'Photo' : msg.text.slice(0, 120) } });
  ops.push({ op: 'merge', path: `${ch.base}/status/${from}`, data: { chatReadAt: at } });
  await s.batch(ops);
  queuePush(ch, 'msg', { ref: id }); // after the message is safely saved, never part of it
}
/** Edit the text of your own message. */
export function editMessage(ch, m, text) {
  return st().update(`${ch.base}/messages/${m.id}`, { text: String(text).slice(0, 4000), edited: Date.now() });
}
/** React to any message with one emoji (one reaction per side; same emoji again removes it). */
export const REACTIONS = ['👍', '❤️', '💪', '🔥', '😂', '🙏'];
export function reactMessage(ch, m, emoji) {
  const side = ch.role === 'coach' ? 'coach' : 'client';
  const cur = m.rx && m.rx[side];
  const v = cur === emoji || !REACTIONS.includes(emoji) ? st().DEL : emoji;
  return st().update(`${ch.base}/messages/${m.id}`, { [`rx.${side}`]: v });
}
export function deleteMessage(ch, m) {
  const ops = [{ op: 'delete', path: `${ch.base}/messages/${m.id}` }];
  if (m.ph) ops.push({ op: 'delete', path: `${ch.base}/photos/${m.ph}` });
  return fire(st().batch(ops), t('Message deleted'));
}
export function markRead(ch) {
  const side = ch.role === 'coach' ? 'coach' : 'client';
  const last = ch.messages[ch.messages.length - 1];
  if (!last) return;
  const cur = (ch.status[side] && ch.status[side].chatReadAt) || 0;
  if (last.at > cur) fire(st().merge(`${ch.base}/status/${side}`, { chatReadAt: Math.max(last.at, Date.now()) }));
}

/** Coach → many clients. Each message lands in that client's private channel. */
export async function broadcast(uids, text) {
  const s = st(); const at = Date.now();
  let ops = []; const marks = [];
  const flush = async () => { if (ops.length) { await s.batch(ops); ops = []; } };
  for (const uid of uids) {
    const base = `clients/${uid}`;
    const mid = s.id();
    ops.push({ op: 'set', path: `${base}/messages/${mid}`, data: { from: 'coach', text, at, broadcast: true } });
    marks.push([uid, mid]);
    ops.push({ op: 'merge', path: `${base}/status/chat`, data: { lastAt: at, lastFrom: 'coach', lastText: text.slice(0, 120) } });
    if (ops.length >= 400) await flush();
  }
  await flush();
  for (const [uid, mid] of marks) queuePush({ uid }, 'msg', { ref: mid });
}

export function saveNote(ch, id, note) {
  const now = Date.now();
  const nid = id || newId();
  const path = `${ch.base}/notes/${nid}`;
  const ops = [id ? { op: 'merge', path, data: { ...note, updatedAt: now, editedBy: ch.role } } : { op: 'set', path, data: { ...note, by: ch.role, createdAt: now, updatedAt: now } }];
  return st().batch(ops).then(() => queuePush(ch, 'note', { ref: nid }));
}
export const deleteNote = (ch, id) => fire(st().del(`${ch.base}/notes/${id}`), t('Note deleted'));

// ---------------------------------------------------------------------------
// Push notifications while the app is closed.
// The app drops a tiny "something happened" marker in pushq/; a free scheduled
// job (GitHub Actions, notifier/) reads it every few minutes, looks up the real
// message/note itself, sends the phone notification and deletes the marker.
// Markers are only written once push is set up (CONFIG.vapidKey).
// ---------------------------------------------------------------------------
export const pushReady = () => !!CONFIG.vapidKey && st().mode === 'firebase';
export function pushOp(uid, kind, extra = {}) {
  if (!pushReady()) return null;
  const data = { uid, kind, from: S.user && S.user.isCoach ? 'coach' : 'client', at: Date.now() };
  if (extra.ref) data.ref = String(extra.ref).slice(0, 64);
  if (extra.date) data.date = extra.date;
  return { op: 'set', path: `pushq/${newId()}`, data };
}
/**
 * Drop a marker for the notifier. Written on its own, after the real change is saved,
 * and failures are ignored: a notification problem must never stop a message, note
 * or food log from saving (e.g. if the security rules haven't been updated yet).
 */
export function queuePush(ch, kind, extra) {
  const q = pushOp(ch.uid, kind, extra); if (!q) return;
  try { Promise.resolve(st().set(q.path, q.data)).catch((e) => console.warn('push marker not saved', e && e.code)); } catch (e) { /* ignore */ }
}
/** Where this device's push token and the person's notification choices are stored. */
export const pushDoc = () => (S.user && S.user.isCoach ? 'coachPrivate/push' : `clients/${S.user.uid}/meta/push`);
export const PUSH_KINDS_CLIENT = [['chat', N_('Messages from your coach')], ['notes', N_('New or updated notes')], ['checkins', N_('Check-in reminders (the evening before and on the day)')], ['food', N_('Coach estimated your food')], ['logRemind', N_('Evening reminder if nothing is logged today')], ['plan', N_('Coach changed your plan')]];
export const PUSH_KINDS_COACH = [['chat', N_('Messages from clients')], ['notes', N_('New notes from clients')], ['food', N_('Clients asking you to estimate food')]];

// ---------------------------------------------------------------------------
// Theme (saved on the client profile so it follows them to every device)
// ---------------------------------------------------------------------------
export function saveTheme(ch, theme) {
  if (!ch || ch.role !== 'client' || !ch.profile) return Promise.resolve();
  return st().merge(ch.base, { theme, updatedAt: Date.now() });
}
/** Appearance (1.6): equipped parts + every look ever earned. Saved on the profile like the theme. */
export function saveLook(ch, look) {
  if (!ch || ch.role !== 'client' || !ch.profile) return Promise.resolve();
  return st().merge(ch.base, { look, updatedAt: Date.now() });
}

export function touchActive(ch) {
  if (!ch || ch.role !== 'client' || !ch.profile) return; // not a member until the profile exists
  const k = 'pt-active-' + ch.uid;
  let last = 0; try { last = Number(localStorage.getItem(k)) || 0; } catch (e) { /* ignore */ }
  if (Date.now() - last < 10 * 60000) return;
  try { localStorage.setItem(k, String(Date.now())); } catch (e) { /* ignore */ }
  fire(st().merge(`${ch.base}/status/client`, { lastActive: Date.now() }));
}

// ---------------------------------------------------------------------------
// Privacy: export (client) and full deletion (coach)
// ---------------------------------------------------------------------------
const SUBS = ['days', 'summary', 'progress', 'photos', 'messages', 'notes', 'meta', 'status'];
export async function exportChannel(ch) {
  const s = st(); const out = { exportedAt: new Date().toISOString(), profile: await s.get(ch.base), plan: await s.get(`plans/${ch.uid}`) };
  for (const sub of SUBS) if (sub !== 'photos') out[sub] = await s.getCol(`${ch.base}/${sub}`);
  return JSON.stringify(out, null, 2);
}
export async function deleteClientData(uid) {
  const s = st(); const base = `clients/${uid}`;
  let ops = [];
  const flush = async () => { if (ops.length) { await s.batch(ops); ops = []; } };
  for (const sub of SUBS) {
    for (const d of await s.getCol(`${base}/${sub}`)) { ops.push({ op: 'delete', path: `${base}/${sub}/${d.id}` }); if (ops.length >= 400) await flush(); }
  }
  ops.push({ op: 'delete', path: `plans/${uid}` }, { op: 'delete', path: `coachNotes/${uid}` }, { op: 'delete', path: base });
  await flush();
}
