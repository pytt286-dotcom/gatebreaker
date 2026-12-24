// ============================================================================
// train.js — the Train tab (1.11): muscle strength ranks on a body map, gym plans
// (Full body, Upper/Lower, Push/Pull/Legs, UL + PPL) picked by days per week,
// a workout logger with last-time numbers, suggestions, rest timer and records,
// and the coach's view + plan editor. Numbers come from strength.js (tested).
// 1.15: the page has four tabs (Workout, Ranks, History, Plan); days are picked on the Today card; cardio.
// Clicks inside #app go through ACTIONS (registered in app.js); sheets wire their own.
// ============================================================================
import * as C from './calc.js';
import { S, rerender, derive, trainOf, cardioShare } from './state.js';
import { I, esc, fmtN, fmtDate, toast, sheet, confirmBox, systemAlert, lineChart, $, $$ } from './ui.js';
import * as D from './data.js';
import * as L from './looks.js';
import { t, tn, N_, isTh, weekdaysShort } from './i18n.js';
import { EXERCISES, exDef, GROUPS, PARTS, partsOf, partById, EQUIP, CUSTOM_EQUIP, CUSTOM_MAX, groupById, searchExercises, customsOf, newCustomId, cleanCustom, restFor, nudgeStep, stepKg } from './exercises.js';
import * as ST from './strength.js';
import * as P from './programs.js';
import * as CA from './cardio.js';
import { BODY } from './bodymap.js';

export const ACTIONS = {};
export const INPUTS = {};
const go = (h) => { if (location.hash !== '#' + h) location.hash = h; else rerender(); };
const isCoachSide = (ch) => ch && ch.role === 'coach';
const base = (ch) => (isCoachSide(ch) ? `c/${ch.uid}/` : '');
const sexOf = (ch) => (ch && ch.profile && ch.profile.sex === 'female' ? 'female' : 'male');
const g1 = (ch) => (sexOf(ch) === 'female' ? 'f' : 'm');
const unitOf = (ch) => (ch && ch.train && ch.train.unit === 'lb' ? 'lb' : 'kg');
/** Library names are translated; own exercises show exactly as typed. */
const exName = (x) => { const d = exDef(x); return !d ? x : d.pending ? t('Own exercise') : d.custom ? d.name : t(d.name); };
/** Muscle names have their own Thai keys ("muscle: Chest"), because "Chest" and "Back" already mean a tape measurement and the back button. */
export const mt = (n) => { if (!isTh()) return n; const k = 'muscle: ' + n; const v = t(k); return v === k ? n : v; };
const grpName = (g) => mt((groupById(g) || {}).name || g);
const partName = (q) => mt((partById(q) || {}).name || q); // 1.17
/** What an exercise mainly trains, in detail (own exercises only know their groups). */
const mainNames = (def) => (def.custom ? def.p.map(grpName) : def.pp.map(partName)).join(', ');
const loadingBox = () => `<div class="empty">${esc(t('Loading…'))}</div>`;
const ready = (ch) => ch && ch.loaded.profile && ch.loaded.plan && ch.loaded.summary && ch.loaded.progress && ch.loaded.train && ch.loaded.workouts;
const planOf = (ch) => P.cleanPlan(ch && ch.train && ch.train.plan);
const dowN = (k) => C.weekdayOf(k);
const wdName = (i) => weekdaysShort()[i];
/** Day names: the presets are translated ("Push", "Push 2"), names people typed stay as typed. */
const dayName = (n) => { const m = /^(.*\S) (\d+)$/.exec(String(n || '')); return m && t(m[1]) !== m[1] ? `${t(m[1])} ${m[2]}` : t(n || 'Workout'); };
const cName = (k) => t((CA.cardioById(k) || { name: 'Cardio' }).name);
/** "30 min · 5.2 km" */
const cardioTxt = (c) => `${t('{n} min', { n: c.min })}${c.km ? ` · ${fmtN(c.km, c.km % 1 ? (Math.round(c.km * 10) % 10 && c.km * 10 % 1 ? 2 : 1) : 0)} km` : ''}`;
const doneOn = (tr, d) => !!tr && tr.list.some((w) => w.d === d && (tr.per[w.id] || {}).counts); // a planned session (a walk alone doesn't tick today's workout)
const isCardioOnly = (w) => !!(w && w.c && w.c.length && !(w.ex || []).length);
const TYPE = (id) => P.TYPES.find((x) => x.id === id) || P.TYPES[0];

// ---------------------------------------------------------------------------
// art + tier badges
// ---------------------------------------------------------------------------
// 1.18 ladder (same as the strength tiers): white = just starting, then green, blue, purple, gold, orange, red, as in most games
export const RANK_COLOR = { E: '#e3e8f0', D: '#46cf6a', C: '#4c9ff5', B: '#a95fff', A: '#ffcd33', S: '#f5650f', N: '#f7365c' };
/** Strength-tier badge (1.12): the tier's emblem (img/badges) with its step III / II / I. Legend and up pulse. */
export function tierBadge(ti, size = '') {
  const tier = ti ? ti.tier : ST.TIERS[0];
  return `<span class="tb ${size}${ti ? '' : ' none'}${ti && ti.i >= 4 ? ' top' : ''}" style="--tc:${tier.color}" aria-hidden="true"><img src="img/badges/tier-${tier.id}.webp" alt="" decoding="async"><b>${ti ? esc(ti.step || '★') : '–'}</b></span>`;
}
const tierLabel = (ti) => (ti ? (ti.step ? `${t(ti.tier.name)} ${ti.step}` : t(ti.tier.name)) : t('Unranked'));
/** "62.5 kg" in the person's unit. */
const wTxt = (kg, unit) => { const v = ST.showW(kg, unit); const dp = Number.isInteger(v) ? 0 : Number.isInteger(v * 10) ? 1 : 2; return `${fmtN(v, dp)} ${unit}`; };
function setTxt(ex, s, unit) {
  if (ex && ex.hold) return s.w > 0 ? `${wTxt(s.w, unit)} · ${t('{n} s', { n: s.r })}` : t('{n} s', { n: s.r });
  if (ex && ex.assist) return s.w ? `${t('{w} help', { w: wTxt(Math.abs(s.w), unit) })} × ${s.r}` : t('{n} reps', { n: s.r });
  if (ex && ex.custom && ex.kind !== 'w') return s.w > 0 ? `+${wTxt(s.w, unit)} × ${s.r}` : t('{n} reps', { n: s.r });
  if (ex && ex.custom && !(s.w > 0)) return t('{n} reps', { n: s.r });
  if (ex && ex.bw) return s.w ? `${s.w > 0 ? '+' : '−'}${wTxt(Math.abs(s.w), unit)} × ${s.r}` : t('{n} reps', { n: s.r });
  return `${wTxt(s.w, unit)} × ${s.r}`;
}

/** 1.14: how a set is typed in for this exercise (holds = seconds, assisted machines = help, own body-weight moves). */
function kindOf(def) {
  const hold = !!(def && def.hold), assist = !!(def && def.assist), free = !!(def && (def.bw || (def.custom && def.kind === 'r')) && !assist);
  return {
    hold, assist, free,
    wLabel: assist ? t('Help from the machine') : hold && !(def && def.ph) ? t('Extra weight (optional)') : free ? t('Extra weight') : def && def.ph ? t('Weight (one dumbbell)') : t('Weight'),
    rLabel: hold ? t('Seconds') : t('Reps'), rMax: hold ? 3600 : 100, rStep: hold ? 5 : 1,
    wHead: (unit) => (assist ? t('Help ({u})', { u: unit }) : free || hold ? t('+{u}', { u: unit }) : unit),
  };
}
/** The advice line above the sets (table and one-at-a-time). */
function adviceFor(ch, def, e, sug, unit, started = false) {
  const K = kindOf(def);
  if (K.hold) return sug.why === 'hold' ? t('Your best hold last time was {n} s. Try to beat it with good form.', { n: sug.best }) : t('First time: hold with good form and stop as soon as it breaks.');
  if (def.custom && sug.why === 'new') return t('Your own exercise: log what you did. Records come from your own best.');
  if (K.assist) return sug.why === 'new' ? t('First time: pick enough help to do {lo}–{hi} clean reps.', { lo: e.lo || 8, hi: e.hi || 12 }) : sug.why === 'up' ? t('Every set hit {hi} reps last time: take less help today ({w}).', { hi: e.hi, w: wTxt(sug.w, unit) }) : t('Same help as last time; aim for {r} reps or more.', { r: sug.reps || e.lo });
  if (sug.why === 'new') {
    if (started) return '';
    if (def.bw) return t('First time: do as many clean reps as you can, leaving 1–2 in the tank.');
    const g = startGuess(ch, def, e, unit);
    return g ? t('First time? Most people start around {a}–{b} {u}. Pick a weight you can lift {hi} times with good form.', { a: fmtN(g[0], 1), b: fmtN(g[1], 1), u: unit, hi: e.hi || 12 }) : t('First time: pick a weight you can lift {lo}–{hi} times with 1–2 reps left.', { lo: e.lo || 8, hi: e.hi || 12 });
  }
  if (sug.why === 'up') return def.bw ? t('You hit {hi} reps on every set last time: add weight or a harder variation.', { hi: e.hi }) : t('Last time every set hit {hi} reps: add weight today ({w}).', { hi: e.hi, w: wTxt(sug.w, unit) });
  return t('Same weight as last time; aim for {r} reps or more.', { r: sug.reps || e.lo });
}

// ---------------------------------------------------------------------------
// body map (male / female, front + back)
// ---------------------------------------------------------------------------
/** fill(part id) → colour or null. 1.17: every part (upper chest, rear delts…) is its own shape and tap target. */
export function bodySvg(sex, side, fill, { tap = true, label = '' } = {}) {
  const B = BODY[sex === 'female' ? 'female' : 'male'][side];
  let h = '';
  for (const [k, ds] of Object.entries(B.sk)) h += `<path class="${k === 'hair' ? 'hair' : 'sk'}" d="${ds.join('')}"/>`;
  for (const [q, ds] of Object.entries(B.m)) {
    const col = fill(q);
    h += `<path class="mu${col ? ' on' : ''}"${col ? ` style="--mc:${col}"` : ''}${tap ? ` data-act="muscle" data-g="${q}"` : ''} d="${ds.join('')}"/>`;
  }
  return `<svg viewBox="${B.vb}" class="bmap" role="img" aria-label="${esc(label || (side === 'front' ? t('Body map, front') : t('Body map, back')))}"><path class="ol" d="${B.outline}"/>${h}</svg>`;
}
/** Front + back side by side, coloured by each part's tier. */
function bodyPair(sex, tr, opts = {}) {
  const fill = (q) => { const m = tr && tr.parts[q]; return m ? ST.tierOf(m.score).tier.color : null; };
  return `<div class="bpair">${bodySvg(sex, 'front', fill, { ...opts, label: t('Body map, front: tap a muscle') })}${bodySvg(sex, 'back', fill, { ...opts, label: t('Body map, back: tap a muscle') })}</div>`;
}
const tierLegend = () => `<div class="tlegend">${ST.TIERS.map((x) => `<span><img src="img/badges/tier-${x.id}.webp" alt=""><b style="color:${x.color}">${esc(t(x.name))}</b></span>`).join('')}<span><i class="none"></i>${esc(t('Not trained yet'))}</span></div>`;

// ---------------------------------------------------------------------------
// live workout (kept on this device until finished, so a closed app loses nothing)
// ---------------------------------------------------------------------------
const liveKey = (ch) => `pt-wk-live-${S.user ? S.user.uid : ''}-${ch.uid}`;
export function liveOf(ch) {
  if (!ch || !S.user) return null;
  // one open workout per signed-in person per client (the coach's PT session for Mint is not Mint's own)
  if (S.ui.wk && S.ui.wk.uid === ch.uid && S.ui.wk.owner === S.user.uid) return S.ui.wk;
  try { const v = JSON.parse(localStorage.getItem(liveKey(ch)) || 'null'); if (v && Array.isArray(v.ex)) { if (!Array.isArray(v.c)) v.c = []; S.ui.wk = { ...v, uid: ch.uid, owner: S.user.uid }; return S.ui.wk; } } catch (e) { /* ignore */ }
  return null;
}
function saveLive(ch, w) { if (w) w.owner = S.user && S.user.uid; S.ui.wk = w; try { if (w) localStorage.setItem(liveKey(ch), JSON.stringify(w)); else localStorage.removeItem(liveKey(ch)); } catch (e) { /* storage full */ } }
const elapsed = (w) => { const s = Math.max(0, Math.floor((Date.now() - (w.at || Date.now())) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function newLive(ch, day, opts = {}) {
  const unit = unitOf(ch);
  const ex = (day ? day.slots : []).map((s) => ({ x: s.x, lo: s.lo, hi: s.hi, sets: s.sets, lb: unit === 'lb', s: Array.from({ length: s.sets }, () => ({ w: '', r: '', done: false })) }));
  const plan = planOf(ch);
  const c = (day && day.c ? day.c : []).map((x) => ({ k: x.k, min: String(x.min), km: '', ef: 'mod', done: false }));
  return { id: opts.id || null, uid: ch.uid, d: opts.d || S.today, at: Date.now(), day: day ? day.id : null, name: day ? day.name : 'Workout', ex, c, plan: !!day, cur: 0, quick: !!(day && plan && P.isQuick(plan.len)) };
}
/** Fill the weight boxes with today's suggestion so most sets are just "tap ✓". */
function prefill(ch, w) {
  for (const e of w.ex) {
    const def = exDef(e.x); if (!def) continue;
    const last = ST.lastSession(ch.workouts, e.x);
    const sug = ST.suggest(def, last, e.lo || 8, e.hi || 12, e.lb ? 'lb' : 'kg');
    e.sug = sug;
    if (sug.w !== null && sug.w !== undefined && (!def.bw || def.assist)) for (const s of e.s) if (s.w === '' && !s.done) s.w = String(ST.showW(sug.w, e.lb ? 'lb' : 'kg'));
  }
  return w;
}

// 1.14 hold timer ("Time it" on timed holds): counts up; Stop or Done fills in the seconds
const holdSecs = () => (S.ui.hold ? Math.max(1, Math.round((Date.now() - S.ui.hold.at) / 1000)) : 0);
const holdTxt = () => { const v = holdSecs(); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };
ACTIONS['hold-go'] = (el) => {
  const ch = S.ch, w = liveOf(ch); if (!w) return;
  const i = Number(el.dataset.i), j = Number(el.dataset.j); const s = w.ex[i] && w.ex[i].s[j]; if (!s) return;
  if (S.ui.hold && S.ui.hold.i === i && S.ui.hold.j === j) { ACTIONS['wk-done']({ dataset: { i: String(i), j: String(j) } }); return; } // Stop = the hold is over: the set is done
  S.ui.hold = { i, j, at: Date.now() }; S.ui.rest = null; rerender(); startTicker();
};
// rest timer: one interval updates the clock and the elapsed time without redrawing the screen
let tick = null;
function startTicker() {
  if (tick) return;
  tick = setInterval(() => {
    const w = S.ui.wk;
    const el = $('#wk-el'); if (el && w) el.textContent = elapsed(w);
    const hn = $('#hold-n'); if (hn) hn.textContent = holdTxt();
    const rb = $('#rest');
    if (!rb) { if (!w) { clearInterval(tick); tick = null; } return; }
    const r = S.ui.rest;
    if (!r) { rb.classList.add('hide'); return; }
    const left = Math.ceil((r.end - Date.now()) / 1000);
    if (left <= 0) {
      S.ui.rest = null; rb.classList.add('hide');
      try { if (navigator.vibrate) navigator.vibrate([180, 80, 180]); } catch (e) { /* ignore */ }
      toast(t('Rest over. Next set!'));
      return;
    }
    rb.classList.remove('hide');
    const n = $('#rest-n', rb); if (n) n.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    const bar = $('#rest-bar', rb); if (bar) bar.style.width = `${Math.max(0, Math.min(100, (left / r.total) * 100)).toFixed(1)}%`;
  }, 250);
}

// ---------------------------------------------------------------------------
// TRAIN HOME
// ---------------------------------------------------------------------------
const TABS = [['workout', N_('Workout')], ['ranks', N_('Ranks')], ['history', N_('History')], ['plan', N_('Plan')]];
const tabNow = () => (TABS.some((x) => x[0] === S.ui.trainTab) ? S.ui.trainTab : 'workout');
ACTIONS['train-tab'] = (el) => { const was = tabNow(); S.ui.trainTab = el.dataset.v; if (was !== el.dataset.v) S.ui.trainTop = true; rerender(); };
const tabBar = () => `<div class="ttabs" role="tablist" aria-label="${esc(t('Train'))}">${TABS.map(([id, n]) => `<button type="button" role="tab" aria-selected="${tabNow() === id}" class="${tabNow() === id ? 'on' : ''}" data-act="train-tab" data-v="${id}">${esc(t(n))}</button>`).join('')}</div>`;
export function trainView(ch) {
  if (!ready(ch)) return loadingBox();
  const tab = tabNow();
  if (S.ui.trainTop) { S.ui.trainTop = false; setTimeout(() => window.scrollTo(0, 0), 0); } // another tab starts at its top
  const live = liveOf(ch); if (live) startTicker();
  return tabBar() + (tab === 'ranks' ? ranksTab(ch) : tab === 'history' ? historyTab(ch) : tab === 'plan' ? planTab(ch) : workoutTab(ch, live));
}
/** Workout: the body, today's session and the week. Everything else has its own tab. */
function workoutTab(ch, live) {
  const d = derive(ch), tr = d.tr, coach = isCoachSide(ch), plan = planOf(ch);
  const who = coach ? (ch.profile.name || t('Client')) : null;
  const parts = [];
  if (live) parts.push(liveBar(ch, live));
  parts.push(heroCard(ch, tr));
  if (plan) parts.push(nextCard(ch, plan, tr, live));
  else {
    parts.push(`<section class="win pickplan" aria-label="${esc(t('Workout plan'))}"><div class="win-h"><span class="tag">${esc(t('Workout plan'))}</span></div>
      <p style="margin:0 0 4px"><b>${esc(coach ? t('{name} has no plan yet.', { name: who }) : t('Let\'s build your gym plan.'))}</b></p>
      <p class="dim small" style="margin:0 0 12px">${esc(coach ? t('Full body, Upper/Lower or Push/Pull/Legs, built for how many days you can train and how experienced you are.') : t('Answer 5 quick questions and you get a plan that fits your week, with every exercise explained.'))}</p>
      ${coach ? `<button class="btn primary block" data-act="plan-pick">${esc(t('Choose a plan for {name}', { name: who }))}</button>` : `<button class="btn primary block" data-act="plan-wiz">${I.dumbbell} ${esc(t('Build my plan'))}</button><button class="btn ghost block" data-act="plan-pick" style="margin-top:8px">${esc(t('See every plan instead'))}</button>`}
      ${live ? '' : otherButtons()}</section>`);
  }
  parts.push(weekCard(ch, plan, tr));
  const dock = dockBar(ch, plan, tr, live); if (dock) parts.push(dock);
  return parts.join('');
}
const otherButtons = () => `<div class="grid2 nwother"><button class="btn ghost" data-act="cardio-log">${I.run} ${esc(t('Log cardio'))}</button><button class="btn ghost" data-act="wk-free">${I.plus} ${esc(t('Other workout'))}</button></div>`;
const liveBar = (ch, live) => `<a class="livebar" href="#${base(ch)}workout">${I.timer}<span class="grow"><b>${esc(t('Workout in progress'))}</b><small>${esc(dayName(live.name))} · <span id="wk-el">${elapsed(live)}</span></small></span><span class="go">${esc(t('Resume'))} ${I.right}</span></a>`;
/** Overall strength rank + the body map. */
function heroCard(ch, tr) {
  const coach = isCoachSide(ch), sex = sexOf(ch);
  const ov = tr && tr.overall !== null ? ST.tierOf(tr.overall) : null;
  const next = ov && ov.i < 6 ? ST.nextStepScore(tr.overall) : null;
  const pct = ov ? Math.round(ov.frac * 100) : 0;
  return `<section class="win strhero" aria-label="${esc(t('Strength rank'))}">
    <div class="win-h"><span class="tag">${esc(t('Strength rank'))}</span><span class="grow"></span><button class="link" data-act="train-tab" data-v="ranks">${esc(t('All ranks'))} ${I.right}</button></div>
    <div class="shtop">${tierBadge(ov, 'lg')}<div class="shtxt">
      <span class="kick">${esc(coach ? t('{name}\'s overall rank', { name: ch.profile.name || t('Client') }) : t('Your overall rank'))}</span>
      <b class="tname" style="color:${ov ? ov.tier.color : 'var(--dim)'}">${esc(ov ? tierLabel(ov) : t('Unranked'))}</b>
      ${ov ? `${next ? `<span class="meter tm" style="--tc:${ov.tier.color}"><i style="width:${pct}%"></i></span><span class="dim small">${esc(t('{pct}% of the way to {next}', { pct, next: tierLabel(ST.tierOf(next + 1e-9)) }))}</span>` : `<span class="dim small">${esc(t('The highest rank there is.'))}</span>`}`
        : `<span class="dim small">${esc(t('Finish a workout to get your first ranks. Every muscle you train gets its own rank.'))}</span>`}
    </div></div>
    ${bodyPair(sex, tr)}
    <p class="hint" style="margin:8px 0 0;text-align:center">${esc(t('Tap a muscle to see its rank and how to raise it.'))}</p>
  </section>`;
}
function ranksTab(ch) {
  const tr = derive(ch).tr;
  return `${weakCard(tr)}<section class="win" aria-label="${esc(t('Muscle ranks'))}"><div class="win-h"><span class="tag">${esc(t('Muscle ranks'))}</span><span class="grow"></span><span class="dim small">${esc(t('{n} of {of} parts ranked', { n: tr ? Object.keys(tr.parts).length : 0, of: PARTS.length }))}</span></div>
    ${tierLegend()}<p class="hint" style="margin:0 0 2px;text-align:center">${esc(t('Tap a muscle to open its parts.'))}</p>${muscleList(tr)}</section>
    <details class="win gsrc"><summary>${esc(t('How muscle ranks work'))}</summary>${howRanks()}</details>`;
}
function historyTab(ch) {
  const tr = derive(ch).tr, unit = unitOf(ch), coach = isCoachSide(ch);
  if (!tr || !tr.list.length) return `<section class="win"><div class="win-h"><span class="tag">${esc(t('History'))}</span></div><p style="margin:0 0 12px">${esc(coach ? t('No workouts logged yet') : t('Nothing here yet. Your workouts, cardio and personal records show up on this page after your first session.'))}</p>${coach ? '' : `<button class="btn primary block" data-act="train-tab" data-v="workout">${esc(t('Go to today\'s workout'))}</button>`}</section>`;
  const recs = Object.entries(tr.ex).sort((a, b) => (a[1].d < b[1].d ? 1 : -1)).slice(0, 5);
  return `<section class="win" aria-label="${esc(t('Totals'))}"><div class="kpis" style="margin:0"><div><b class="num">${fmtN(tr.n)}</b><span>${esc(tn(tr.n, 'workout', 'workouts'))}</span></div><div><b class="num">${fmtN(tr.prs)}</b><span>${esc(tn(tr.prs, 'record', 'records'))}</span></div><div><b class="num">${fmtN(tr.cardio.min)}</b><span>${esc(t('cardio min'))}</span></div></div></section>
    ${historyCard(ch, tr, unit)}
    ${recs.length ? `<section class="win" aria-label="${esc(t('Personal records'))}"><div class="win-h"><span class="tag">${esc(t('Personal records'))}</span><span class="grow"></span><button class="link" data-act="wk-records">${esc(t('All records'))}</button></div>
    ${recs.map(([x, r]) => `<button class="rec" data-act="ex-info" data-x="${esc(x)}">${I.trophy}<span class="grow"><b>${esc(exName(x))}</b><small>${esc(setTxt(exDef(x), r.set, unit))} · ${esc(fmtDate(r.d, { rel: true }))}</small></span>${ST.rankable(exDef(x)) ? tierBadge(ST.tierOf(r.score), 'xs') : ''}</button>`).join('')}</section>` : ''}
    ${cardioBests(tr)}`;
}
/** Longest and farthest of each cardio activity. */
function cardioBests(tr) {
  const rows = Object.entries(tr.cardio.best).sort((a, b) => b[1].n - a[1].n);
  if (!rows.length) return '';
  return `<section class="win" aria-label="${esc(t('Cardio bests'))}"><div class="win-h"><span class="tag">${esc(t('Cardio bests'))}</span></div>${rows.map(([k, b]) => `<div class="rec cb">${I.run}<span class="grow"><b>${esc(cName(k))}</b><small>${esc(t('Longest: {a}', { a: t('{n} min', { n: b.min }) }))}${b.km ? ' · ' + esc(t('Farthest: {a}', { a: `${fmtN(b.km, b.km % 1 ? 1 : 0)} km` })) : ''}</small></span><span class="small dim">${esc(tn(b.n, '{n} time', '{n} times'))}</span></div>`).join('')}</section>`;
}
function planTab(ch) {
  const coach = isCoachSide(ch), plan = planOf(ch), who = coach ? (ch.profile.name || t('Client')) : null;
  if (!plan) return `<section class="win pickplan"><div class="win-h"><span class="tag">${esc(t('Workout plan'))}</span></div><p style="margin:0 0 12px">${esc(coach ? t('{name} has no plan yet.', { name: who }) : t('Let\'s build your gym plan.'))}</p>${coach ? `<button class="btn primary block" data-act="plan-pick">${esc(t('Choose a plan for {name}', { name: who }))}</button>` : `<button class="btn primary block" data-act="plan-wiz">${I.dumbbell} ${esc(t('Build my plan'))}</button>`}</section>${settingsCard(ch)}`;
  const ty = TYPE(plan.type), canEdit = canEditPlan(ch, plan);
  return `<section class="win" aria-label="${esc(t('Workout plan'))}"><div class="win-h"><span class="tag">${esc(coach ? t('Plan') : t('My plan'))}</span><span class="grow"></span>${plan.by === 'coach' && !coach ? `<span class="dim small">${esc(t('Set by {coach}', { coach: (S.coachCard && S.coachCard.name) || t('your coach') }))}</span>` : ''}</div>
      <div class="planhead"><div class="grow"><b>${esc(t(ty.name))}</b><span class="dim small">${esc(planLine(plan))} · ${esc(t((P.LEVELS.find((l) => l.id === plan.level) || P.LEVELS[1]).name))}</span></div></div>
      ${cycleList(plan)}
      <p class="hint" style="margin:10px 0 12px">${esc(t('Train the days in order whenever you come in. Missed a day? Just do the next one.'))}</p>
      ${canEdit ? `<button class="btn primary block" data-act="plan-edit">${I.edit} ${esc(t('Edit plan'))}</button><p class="hint" style="margin:6px 0 10px;text-align:center">${esc(t('Add, copy or remove days, exercises and cardio.'))}</p>` : `<p class="small" style="margin:0 0 10px">${esc(t('Want other days or exercises? Ask {coach} in the chat.', { coach: (S.coachCard && S.coachCard.name) || t('your coach') }))}</p>`}
      <button class="btn ghost block" data-act="plan-pick">${esc(t('Change to another plan'))}</button></section>
    ${missedCard(plan)}<section class="win" aria-label="${esc(t('Training days'))}"><div class="win-h"><span class="tag">${esc(t('Training days'))}</span></div>
      <button class="linkrow asbtn" data-act="plan-days">${I.notes}<span class="grow">${esc(plan.wd.map((x) => wdName(x)).join(', ') || t('No days picked'))}<small>${esc(t('Used for reminders and your weekly goal.'))}</small></span><span class="go">${esc(t('Change'))}${I.right}</span></button>
      ${canEdit && P.canVary(plan.type) ? `<label class="toggle" style="border-top:1px solid var(--line2);padding-top:10px;margin-top:4px"><span>${esc(t('Two versions of each day (A and B)'))}<br><span class="hint">${esc(t('Different exercises for the same muscles, taking turns. Good once the basics feel easy; you don\'t need it to make progress.'))}</span></span><input type="checkbox" data-ch="plan-variety" ${plan.variety ? 'checked' : ''}></label>` : ''}</section>
    ${settingsCard(ch)}`;
}
/** 1.17: parts no exercise in the plan trains (not even as a helper). Tap one to see what trains it. */
function missedCard(plan) {
  const hit = new Set(plan.cycle.flatMap((d) => d.slots.flatMap((sl) => { const e = exDef(sl.x); return e ? [...e.pp, ...e.sp] : []; })));
  const miss = PARTS.filter((q) => !hit.has(q.id)); if (!miss.length) return '';
  return `<section class="win" aria-label="${esc(t('Not in this plan'))}"><div class="win-h"><span class="tag">${esc(t('Not in this plan'))}</span></div>
    <p class="dim small" style="margin:0 0 10px">${esc(t('No exercise in the plan trains these parts. That\'s fine for beginners; add one if you want them to grow. Tap one for ideas.'))}</p>
    <div class="chips">${miss.map((q) => `<button class="chip sm" data-act="muscle" data-g="${q.id}">${esc(partName(q.id))}</button>`).join('')}</div></section>`;
}
const canEditPlan = (ch, plan) => isCoachSide(ch) || plan.by !== 'coach';
INPUTS['plan-variety'] = async (el) => {
  const ch = S.ch, cur = planOf(ch); if (!cur) return;
  const on = !!el.checked;
  if (cur.edited && !(await confirmBox(t('This rebuilds your plan, so the changes you made to its days are replaced. Continue?'), { ok: t('Rebuild plan') }))) { rerender(); return; }
  const base0 = P.dayBase((P.nextDay(cur) || {}).id);
  const plan = { ...P.buildPlan({ type: cur.type, days: cur.days, level: cur.level, len: cur.len, wd: cur.wd, sex: sexOf(ch), focus: cur.focus, variety: on }), by: ch.role, at: Date.now() };
  plan.days = cur.days; plan.next = Math.max(0, plan.cycle.findIndex((x) => P.dayBase(x.id) === base0)); // keep your place
  await D.saveTrain(ch, { plan }, { replacePlan: true });
  if (isCoachSide(ch)) D.queuePush(ch, 'plan');
  toast(on ? t('Your days now take turns: A, then B.') : t('Simple again: one of each day.'));
  rerender();
};
/** Which weekdays to train on: seven big buttons, one tap each. */
ACTIONS['plan-days'] = () => {
  const ch = S.ch, plan = planOf(ch); if (!plan) return;
  const fixed = plan.by === 'coach' && !isCoachSide(ch); // the coach decides how many, the client decides which
  let wd = plan.wd.slice();
  sheet({
    title: t('Training days'),
    html: `<p class="dim small" style="margin:0 0 12px">${esc(fixed ? t('{coach} set {n} days a week. Pick the ones that suit you.', { coach: (S.coachCard && S.coachCard.name) || t('Your coach'), n: plan.days }) : t('Tap the days you plan to train. You can still train on any other day.'))}</p>
      <div class="wdpick" id="pd-wd"></div><p class="small" id="pd-n" style="margin:12px 0 0;text-align:center"></p>
      <div class="sfoot"><button class="btn primary block" id="pd-ok">${esc(t('Save days'))}</button></div>`,
    onMount(el, api) {
      const draw = () => {
        $('#pd-wd', el).innerHTML = [1, 2, 3, 4, 5, 6, 0].map((x) => `<button type="button" class="${wd.includes(x) ? 'on' : ''}" data-v="${x}" aria-pressed="${wd.includes(x)}"><b>${esc(wdName(x))}</b>${wd.includes(x) ? I.check : '<i></i>'}</button>`).join('');
        $('#pd-n', el).textContent = fixed && wd.length !== plan.days ? t('You picked {a} days; your plan has {b}.', { a: wd.length, b: plan.days }) : tn(wd.length, 'Weekly goal: {n} workout', 'Weekly goal: {n} workouts');
        $('#pd-ok', el).disabled = !wd.length || (fixed && wd.length !== plan.days);
      };
      $('#pd-wd', el).onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; const v = Number(b.dataset.v); wd = wd.includes(v) ? wd.filter((x) => x !== v) : [...wd, v].sort((a, c) => ((a + 6) % 7) - ((c + 6) % 7)); draw(); };
      $('#pd-ok', el).onclick = () => { api.close(); D.fire(D.saveTrain(ch, { plan: { ...ch.train.plan, wd, days: fixed ? plan.days : wd.length } }, { replacePlan: true }), t('Training days saved')); };
      draw();
    },
  });
};

// Logger layout (1.13): every workout opens as the full table; "One exercise at a time" (big buttons) is one tap
// away and remembered on this phone.
const ONE_KEY = 'pt-wk-one';
const oneMode = () => { try { return localStorage.getItem(ONE_KEY) === '1'; } catch (e) { return false; } };
const setOneMode = (on) => { try { localStorage.setItem(ONE_KEY, on ? '1' : '0'); } catch (e) { /* private mode */ } };
const focusName = (f) => t((P.FOCUS.find((x) => x.id === f) || P.FOCUS[0]).name);
const planLine = (plan) => [tn(plan.days, '{n} day a week', '{n} days a week'), t('{n} min sessions', { n: plan.len }), plan.focus && plan.focus !== 'bal' ? focusName(plan.focus) : ''].filter(Boolean).join(' · ');

/** The muscles a plan day works (primary muscles of its exercises, in body order). */
function dayGroups(day) {
  const on = new Set();
  for (const sl of day.slots) { const def = exDef(sl.x); if (def) def.p.forEach((g) => on.add(g)); }
  return GROUPS.map((g) => g.id).filter((g) => on.has(g));
}
function worksLine(gs) {
  if (!gs.length) return t('Cardio day');
  if (gs.length >= 9) return t('Works your whole body');
  const names = gs.map((g) => (isTh() ? grpName(g) : grpName(g).toLowerCase())), sep = isTh() ? ' ' : ', ';
  return names.length > 5 ? t('Works {list} and {n} more', { list: names.slice(0, 4).join(sep), n: names.length - 4 }) : t('Works {list}', { list: names.join(sep) });
}
/** The day shown on the Today card: the one tapped, else the next in the plan. */
function pickedIndex(ch, plan) {
  const nx = plan.next % plan.cycle.length, pk = S.ui.dayPick;
  const i = pk && pk.uid === ch.uid ? plan.cycle.findIndex((d) => d.id === pk.id) : -1;
  return i >= 0 ? i : nx;
}
const dayParts = (day, len) => [day.slots.length ? tn(day.slots.length, '{n} exercise', '{n} exercises') : '', day.c && day.c.length && day.slots.length ? t('{n} min cardio', { n: day.c.reduce((a, c) => a + c.min, 0) }) : '', t('about {n} min', { n: P.dayMinutes(day, len) })].filter(Boolean);
ACTIONS['day-pick'] = (el) => { S.ui.dayPick = { uid: S.ch.uid, id: el.dataset.id }; rerender(); };
/** One button per plan day: tap to see it, then Start. The sub-line says which is next and when the others were last done. */
function dayButtons(ch, plan, tr, sel) {
  if (plan.cycle.length < 2) return '';
  const nx = plan.next % plan.cycle.length;
  const last = (day) => { const w = tr && tr.list.slice().reverse().find((x) => x.day === day.id && (tr.per[x.id] || {}).counts); return w ? t('Last {date}', { date: fmtDate(w.d, { rel: true }) }) : t('Not done yet'); };
  return `<div class="daypick n${Math.min(4, plan.cycle.length)}" role="radiogroup" aria-label="${esc(t('Choose a training day'))}">${plan.cycle.map((d, i) => `<button type="button" role="radio" aria-checked="${i === sel}" class="${i === sel ? 'on' : ''}" data-act="day-pick" data-id="${esc(d.id)}"><b>${esc(dayName(d.name))}</b><small class="${i === nx ? 'nx' : ''}">${esc(i === nx ? t('Up next') : last(d))}</small></button>`).join('')}</div>`;
}
/** "Today / Next workout" card (1.13): glows when it's time to train; a mini body shows what the session works. */
function nextCard(ch, plan, tr, live) {
  const coach = isCoachSide(ch), who = coach ? (ch.profile.name || t('Client')) : null, sex = sexOf(ch);
  const sel = pickedIndex(ch, plan), day = plan.cycle[sel], isNext = sel === plan.next % plan.cycle.length;
  const today = plan.wd.includes(dowN(S.today));
  const doneToday = doneOn(tr, S.today);
  const hot = !!live || (today && !doneToday);
  const gs = dayGroups(day), on = new Set(day.slots.flatMap((sl) => (exDef(sl.x) || { pp: [] }).pp));
  const fill = (g) => (on.has(g) ? 'var(--acc)' : null);
  const label = t('Muscles this workout trains');
  const name = live ? dayName(live.name) : dayName(day.name);
  return `<section class="win nextwk ${hot ? 'hot' : ''}" id="nextwk" aria-label="${esc(t('Next workout'))}"><div class="win-h"><span class="tag">${esc(live ? t('Workout in progress') : doneToday ? t('Trained today') : today ? t('Today\'s workout') : t('Next workout'))}</span><span class="grow"></span>${live || plan.cycle.length < 2 ? '' : `<span class="dim small">${esc(t('Tap a day to switch'))}</span>`}</div>
    ${live ? '' : dayButtons(ch, plan, tr, sel)}
    ${live ? `<div class="nwmeta" style="margin-bottom:4px"><b class="nwname">${esc(name)}</b><span class="live">${I.timer}<b id="wk-el">${elapsed(live)}</b></span></div>` : `<div class="nwbody">${gs.length ? `<div class="nwfig" aria-hidden="true">${bodySvg(sex, 'front', fill, { tap: false, label })}${bodySvg(sex, 'back', fill, { tap: false, label })}</div>` : `<div class="nwcardio" aria-hidden="true">${I.run}</div>`}
    <div class="grow"><b class="nwname">${esc(name)}</b>
    <div class="nwmeta">${dayParts(day, plan.len).map((x) => `<span>${esc(x)}</span>`).join('')}</div>
    <span class="small nwworks">${esc(worksLine(gs))}</span></div></div>
    <details class="nwlistd"><summary class="dim small">${esc(day.slots.length ? t('See the exercises') : t('See the session'))} ${I.down}</summary><span class="small nwlist">${[...day.slots.map((sl) => `${esc(exName(sl.x))} <span class="dim">${esc(slotTxt(sl))}</span>`), ...(day.c || []).map((c) => `${esc(cName(c.k))} <span class="dim">${esc(t('{n} min', { n: c.min }))}</span>`)].join('<br>')}</span></details>`}
    ${!isNext && !live ? `<p class="dim small" style="margin:10px 0 0">${esc(t('Fine to swap: your plan carries on from the day you choose.'))}</p>` : !today && !doneToday && !live ? `<p class="dim small" style="margin:10px 0 0">${esc(coach ? t('Rest day on {name}\'s schedule. Training anyway is fine: the plan simply moves on.', { name: who }) : t('Rest day by your schedule. Training anyway is fine: the plan simply moves on.'))}</p>` : ''}
    ${doneToday && !live ? `<p class="small c-green" style="margin:10px 0 0">${esc(t('Done for today. Recovery is where muscle is built.'))}</p>` : ''}
    <button class="btn ${hot ? 'primary big' : ''} block" data-act="wk-start" style="margin-top:12px">${gs.length || live ? I.dumbbell : I.run} ${esc(live ? t('Resume workout') : t('Start {day}', { day: name }))}</button>${live ? '' : otherButtons()}</section>`;
}
/** Slim start bar over the tab bar while today's card is still further down the page (client only). */
function dockBar(ch, plan, tr, live) {
  if (isCoachSide(ch) || !plan) return '';
  const today = plan.wd.includes(dowN(S.today));
  if (!live && (!today || doneOn(tr, S.today))) return '';
  const day = plan.cycle[pickedIndex(ch, plan)];
  return `<div class="dockbar" id="wk-dock" hidden><span class="grow"><b>${esc(live ? t('Workout in progress') : t('Today: {day}', { day: dayName(day.name) }))}</b><small>${live ? esc(dayName(live.name)) : esc(dayParts(day, plan.len).join(' · '))}</small></span><button class="btn primary" data-act="wk-start">${I.dumbbell} ${esc(live ? t('Resume') : t('Start'))}</button><button class="iconbtn" data-act="dock-go" aria-label="${esc(t('Show today\'s workout'))}">${I.down}</button></div>`;
}
/** Show the dock only while the Today card is below the screen. Runs after each render and on scroll. */
export function syncDock() {
  const dk = document.getElementById('wk-dock'); if (!dk) return;
  const card = document.getElementById('nextwk');
  const navH = (document.querySelector('.nav') || { offsetHeight: 0 }).offsetHeight;
  const below = card && card.getBoundingClientRect().top > window.innerHeight - navH - 90;
  dk.hidden = !below;
}
window.addEventListener('scroll', syncDock, { passive: true });
window.addEventListener('resize', syncDock, { passive: true });
ACTIONS['dock-go'] = () => { const c = document.getElementById('nextwk'); if (c) c.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }); };
function weekCard(ch, plan, tr) {
  const goal = plan ? plan.days : 0, coach = isCoachSide(ch);
  const wk = ST.weekOf(S.today), inWeek = tr ? tr.list.filter((w) => w.d >= wk && w.d <= S.today) : [];
  const daysTrained = new Set(inWeek.filter((w) => (tr.per[w.id] || {}).counts).map((w) => w.d)), daysCardio = new Set(inWeek.filter((w) => w.c && w.c.length).map((w) => w.d));
  const cells = Array.from({ length: 7 }, (_, i) => { const k = C.addDays(wk, i); const did = daysTrained.has(k), run = !did && daysCardio.has(k), plannedDay = plan && plan.wd.includes(dowN(k)); return `<span class="wd ${did ? 'did' : ''} ${run ? 'run' : ''} ${plannedDay ? 'plan' : ''} ${k === S.today ? 'today' : ''}"><small>${esc(wdName(dowN(k)))}</small><i>${did ? I.check : run ? I.run : ''}</i></span>`; }).join('');
  const ca = tr && tr.cardio.n ? tr.cardio : null;
  return `<section class="win" aria-label="${esc(t('This week'))}"><div class="win-h"><span class="tag">${esc(t('This week'))}</span><span class="grow"></span>${plan ? `<button class="btn ghost xs" data-act="plan-days">${esc(t('Change days'))}</button>` : ''}</div>
    <div class="wkrow">${cells}</div>
    <p class="small" style="margin:10px 0 0">${goal ? esc(t('{n} of {goal} workouts this week. Hit your goal for +{xp} XP.', { n: tr && tr.week ? tr.week.n : 0, goal, xp: ST.XP.week })) : esc(coach ? t('No weekly goal without a plan.') : t('Choose a plan to set a weekly goal.'))}${tr && tr.streak ? ` <span class="streak">${I.flame}${esc(tn(tr.streak, '{n}-week streak', '{n}-week streak'))}</span>` : ''}</p>
    ${ca ? `<div class="cwk"><div class="row"><span class="grow small">${I.run} ${esc(t('Cardio: {a} of {b} active min', { a: fmtN(ca.week), b: ca.target }))}</span>${ca.week >= ca.target ? `<span class="small c-green">${esc(t('Goal met'))}</span>` : ''}</div><span class="meter"><i style="width:${Math.min(100, (ca.week / ca.target) * 100).toFixed(0)}%"></i></span><small class="hint">${esc(t('WHO weekly target. Hard minutes count double.'))}</small></div>` : ''}</section>`;
}
function historyCard(ch, tr, unit) {
  const hist = tr ? tr.list.slice().reverse() : [];
  if (!hist.length) return '';
  const showAll = S.ui.wkAll;
  void unit;
  const row = (w) => {
    const p = tr.per[w.id] || {}, only = isCardioOnly(w), c = w.c || [];
    const name = only && !w.day ? c.map((x) => cName(x.k)).join(' + ') : dayName(w.name || 'Workout');
    const right = only ? [cardioTxt({ min: p.cMin, km: c.length === 1 ? c[0].km : 0 }), p.cKcal ? t('about {n} kcal', { n: fmtN(p.cKcal) }) : ''].filter(Boolean).map(esc).join(' · ')
      : `${esc(tn(p.sets || 0, '{n} set', '{n} sets'))}${p.prs && p.prs.length ? ` · <span class="c-amber">${esc(tn(p.prs.length, '{n} record', '{n} records'))}</span>` : ''}${c.length ? ` · ${esc(t('{n} min cardio', { n: p.cMin }))}` : ''}`;
    return `<button class="hist" data-act="wk-open" data-id="${esc(w.id)}"><span class="hic ${only ? 'run' : ''}">${only ? I.run : I.dumbbell}</span><span class="hd"><b>${esc(name)}</b><small>${esc(fmtDate(w.d, { rel: true, dow: true }))}${!only && w.end && w.at ? ' · ' + esc(t('{n} min', { n: Math.max(1, Math.round((w.end - w.at) / 60000)) })) : ''}</small><small class="hs">${right}</small></span>${I.right}</button>`;
  };
  return `<section class="win" aria-label="${esc(t('Workout history'))}"><div class="win-h"><span class="tag">${esc(t('History'))}</span></div>
    ${(showAll ? hist : hist.slice(0, 5)).map(row).join('')}
    ${hist.length > 5 ? `<div class="more"><button class="btn ghost xs" data-act="wk-all">${esc(showAll ? t('Show less') : t('Show all {n}', { n: hist.length }))}</button></div>` : ''}</section>`;
}
/** Show "≈ X for 1 rep" only where an estimated max means something. */
const oneRep = (def, v) => !!def && !def.bw && !def.hold && !(def.custom && def.kind !== 'w') && v >= 1;
/** "3×8–12" (holds: "3×20–60 s"). */
const slotTxt = (sl) => `${sl.sets}×${sl.lo}–${sl.hi}${(exDef(sl.x) || {}).hold ? ' ' + t('s') : ''}`;
/** Sensible starting targets for an exercise added to a plan or a workout. */
const targetsFor = (x) => { const d = exDef(x) || {}; return d.hold || (d.custom && d.kind === 't') ? { lo: 20, hi: 60 } : d.iso ? { lo: 10, hi: 15 } : { lo: 8, hi: 12 }; };
const holdish = (x) => { const d = exDef(x) || {}; return !!(d.hold || (d.custom && d.kind === 't')); };
const repMax = (x) => (holdish(x) ? 600 : 50);
const cycleList = (plan) => `<ol class="cycle">${plan.cycle.map((dd, i) => `<li class="${i === (plan.next % plan.cycle.length) ? 'nx' : ''}"><b>${esc(dayName(dd.name))}</b>${i === (plan.next % plan.cycle.length) ? `<span class="nxt">${esc(t('Up next'))}</span>` : ''}<small>${[...dd.slots.map((s) => `${esc(exName(s.x))} ${esc(slotTxt(s))}`), ...(dd.c || []).map((c) => `${esc(cName(c.k))} ${esc(t('{n} min', { n: c.min }))}`)].join(' · ')}</small></li>`).join('')}</ol>`;
/** Settings card: units, library, how ranks work. */
function settingsCard(ch) {
  const unit = unitOf(ch);
  return `<section class="win" aria-label="${esc(t('Training settings'))}"><div class="win-h"><span class="tag">${esc(t('Settings'))}</span></div>
    <div class="f"><span class="dim small" style="font-weight:500">${esc(t('Weights in'))}</span><div class="seg" role="radiogroup">${['kg', 'lb'].map((u) => `<button type="button" role="radio" aria-checked="${unit === u}" class="${unit === u ? 'on' : ''}" data-act="wk-unit" data-u="${u}">${u}</button>`).join('')}</div></div>
    <p class="hint" style="margin:6px 0 12px">${esc(t('You can still switch one exercise to the other unit while logging (e.g. a machine marked in lb).'))}</p>
    <button class="btn block" data-act="ex-library">${I.book} ${esc(t('Exercise library'))}</button></section>`;
}
const howRanks = () => `<p class="dim small">${esc(t('Each set is turned into an estimated one-rep max (weight × (1 + reps ÷ 30)) and compared with strength standards for your sex and body weight. Seven ranks: Mortal, Warrior, Knight, Hero, Legend, Demigod, Immortal, each with steps III, II, I. Warrior is about where a beginner starts after a few weeks of training; Demigod is the level of top competitive lifters. A muscle keeps the best rank it has ever reached, so ranks never go down. Each part (like upper chest or rear delts) has its own rank, and a muscle shows the rank of its best part. Your overall rank is the average of all 14 muscles, so training everything ranks you highest. Machines differ between gyms, so treat machine ranks as a guide.'))}</p>
  <p class="dim small">${esc(t('XP: finished workout (3+ sets) +{a}, each new record +{b} (up to 5 per workout), each muscle step up +{c} (up to 5 per workout), weekly goal reached +{d}. Cardio: +{e} for 10 minutes in a day, +{f} for 20 or more. It adds to the same level as food logging.', { a: ST.XP.workout, b: ST.XP.pr, c: ST.XP.step, d: ST.XP.week, e: ST.XP.cardioS, f: ST.XP.cardioL }))}</p>
  <p class="mute small" style="margin:8px 0 0">${esc(t('Body map: react-native-body-highlighter (MIT licence).'))}</p>`;
function muscleList(tr) {
  const regions = [[N_('Upper body'), ['chest', 'shoulders', 'back', 'traps', 'biceps', 'triceps', 'forearms']], [N_('Core'), ['abs', 'lowback']], [N_('Lower body'), ['glutes', 'quads', 'hams', 'adductors', 'calves']]];
  const bar = (ti) => `<span class="mbar" ${ti ? `style="--tc:${ti.tier.color}"` : ''}><i style="width:${((ti ? (ti.i === 6 ? 1 : ti.frac) : 0) * 100).toFixed(0)}%"></i></span>`;
  const row = (q, sub) => {
    const m = tr && tr.parts[q]; const ti = m ? ST.tierOf(m.score) : null;
    return `<button class="mr${sub ? ' sub' : ''}" data-act="muscle" data-g="${q}">${tierBadge(ti, sub ? 'xs' : 'sm')}<span class="grow"><b>${esc(partName(q))}</b><small>${esc(ti ? tierLabel(ti) : t('Not trained yet'))}${m ? ' · ' + esc(exName(m.x)) : ''}</small></span>${bar(ti)}${I.right}</button>`;
  };
  // 1.17: a group with parts opens like a drawer; its little bars show each part's rank colour without opening it
  const group = (g) => {
    const ps = partsOf(g); if (ps.length === 1) return row(ps[0].id, false);
    const m = tr && tr.mus[g]; const ti = m ? ST.tierOf(m.score) : null, done = ps.filter((x) => tr && tr.parts[x.id]).length;
    return `<details class="mgrp" id="mg-${g}"><summary class="mr">${tierBadge(ti, 'sm')}<span class="grow"><b>${esc(grpName(g))}</b><small>${esc(ti ? `${tierLabel(ti)} · ${t('{n} of {of} parts trained', { n: done, of: ps.length })}` : t('Not trained yet'))}</small></span><span class="pdots" aria-hidden="true">${ps.map((x) => { const v = tr && tr.parts[x.id]; return `<i${v ? ` style="background:${ST.tierOf(v.score).tier.color}"` : ''}></i>`; }).join('')}</span>${I.down}</summary><div class="msubs">${ps.map((x) => row(x.id, true)).join('')}</div></details>`;
  };
  return regions.map(([rn, gs]) => `<h4 class="regh">${esc(t(rn))}</h4><div class="mranks">${gs.map(group).join('')}</div>`).join('');
}
/** 1.17: up to three parts that are clearly behind the rest of their muscle, so nobody has to hunt for them. */
function weakCard(tr) {
  const w = ST.weakSpots(tr); if (!w.length) return '';
  return `<section class="win weak" aria-label="${esc(t('Train these next'))}"><div class="win-h"><span class="tag">${esc(t('Train these next'))}</span></div>
    <p class="dim small" style="margin:0 0 10px">${esc(t('Parts that are behind the rest of their muscle.'))}</p>
    <div class="mranks">${w.map((x) => { const ti = x.score === null ? null : ST.tierOf(x.score); const top = buildsFor(x.q)[0]; return `<button class="mr" data-act="muscle" data-g="${x.q}">${tierBadge(ti, 'sm')}<span class="grow"><b>${esc(partName(x.q))}</b><small>${esc(ti ? tierLabel(ti) : t('Not trained yet'))}${top ? ' · ' + esc(t('try {ex}', { ex: exName(top.id) })) : ''}</small></span>${I.right}</button>`; }).join('')}</div></section>`;
}

// ---------------------------------------------------------------------------
// plan wizard: five questions, one at a time, then the plan that fits best
// ---------------------------------------------------------------------------
ACTIONS['plan-wiz'] = () => planWizard(S.ch);
export function planWizard(ch) {
  const cur = planOf(ch), sex = sexOf(ch);
  const st = { step: 0, days: cur ? cur.days : 3, wd: cur && cur.wd.length ? cur.wd.slice() : P.defaultWeekdays(cur ? cur.days : 3), len: cur ? cur.len : 45, focus: cur ? cur.focus || 'bal' : 'bal', level: cur ? cur.level : (S.ch && S.ch.workouts && S.ch.workouts.length ? 'some' : 'new') };
  const STEPS = 5;
  const s = sheet({ title: t('Build my plan'), html: '<div id="pw-body"></div>' });
  const opt = (key, v, title, desc = '') => `<button class="opt ${st[key] === v ? 'on' : ''}" data-k="${key}" data-v="${esc(String(v))}"><b>${esc(title)}</b>${desc ? `<span>${esc(desc)}</span>` : ''}</button>`;
  const draw = () => {
    const el = $('#pw-body', s.el);
    const dots = `<div class="pwdots" aria-hidden="true">${Array.from({ length: STEPS + 1 }, (_, i) => `<i class="${i <= st.step ? 'on' : ''}"></i>`).join('')}</div>`;
    let body = '';
    if (st.step === 0) body = `<h3 class="pwq">${esc(t('How many days a week can you get to the gym?'))}</h3><div class="stack">${[2, 3, 4, 5, 6].map((n) => opt('days', n, tn(n, '{n} day a week', '{n} days a week'), n === 2 ? t('Enough to build muscle if you stick with it') : n === 3 ? t('The sweet spot for most people') : n === 4 ? t('More time per muscle, still plenty of rest days') : n === 5 ? t('For people who love the gym') : t('Most days: shorter sessions work well here'))).join('')}</div>`;
    else if (st.step === 1) body = `<h3 class="pwq">${esc(t('Which days suit you?'))}</h3><p class="dim small">${esc(t('Just a guide for reminders. You can always train on another day.'))}</p><div class="chips" id="pw-wd">${[1, 2, 3, 4, 5, 6, 0].map((x) => `<button class="chip ${st.wd.includes(x) ? 'on' : ''}" data-wd="${x}">${esc(wdName(x))}</button>`).join('')}</div>${st.wd.length !== st.days ? `<p class="hint c-amber">${esc(t('You picked {a} days; your plan has {b}.', { a: st.wd.length, b: st.days }))}</p>` : ''}`;
    else if (st.step === 2) body = `<h3 class="pwq">${esc(t('How long can each workout be?'))}</h3><div class="chips big">${P.LENGTHS.map((n) => `<button class="chip ${st.len === n ? 'on' : ''}" data-k="len" data-v="${n}">${esc(t('{n} min', { n }))}</button>`).join('')}</div><p class="dim small">${esc(st.len <= 30 ? t('Short and focused: fewer sets and shorter rests. Great for busy days.') : t('Includes a short warm-up and rest between sets.'))}</p>`;
    else if (st.step === 3) body = `<h3 class="pwq">${esc(t('What would you like to focus on?'))}</h3><div class="stack">${P.FOCUS.map((f) => opt('focus', f.id, t(f.name), t(f.desc))).join('')}</div>`;
    else if (st.step === 4) body = `<h3 class="pwq">${esc(t('Have you trained in a gym before?'))}</h3><div class="stack">${P.LEVELS.map((l) => opt('level', l.id, t(l.name), t(l.desc))).join('')}</div>${st.level === 'new' ? `<p class="hint">${esc(t('Your plan starts with machines and easier versions of the big lifts. Every exercise has a how-to.'))}</p>` : ''}`;
    else {
      const opts = P.options(st.days, st.level);
      const plan = P.buildPlan({ type: opts[0], days: st.days, level: st.level, len: st.len, wd: st.wd, sex, focus: st.focus });
      const ty = TYPE(opts[0]);
      body = `<h3 class="pwq">${esc(t('Your plan'))}</h3>
        <div class="plancard best"><div class="pc-t"><span class="pc-rec">${esc(t('Best for you'))}</span><b>${esc(t(ty.name))}</b><span class="dim small">${esc(planLine(plan))}</span><p class="small" style="margin:6px 0">${esc(t(ty.what))}</p></div></div>
        <h4 class="regh">${esc(t('Your week'))}</h4>
        <ol class="pwweek">${plan.wd.map((x, i) => `<li><b>${esc(wdName(x))}</b><span>${esc(dayName(plan.cycle[i % plan.cycle.length].name))}</span><small class="dim">${esc(tn(plan.cycle[i % plan.cycle.length].slots.length, '{n} exercise', '{n} exercises'))} · ${esc(t('about {n} min', { n: P.dayMinutes(plan.cycle[i % plan.cycle.length], plan.len) }))}</small></li>`).join('')}</ol>
        <button class="btn primary block" data-use="${opts[0]}" style="margin-top:12px">${esc(t('Start with this plan'))}</button>
        <details style="margin-top:12px"><summary class="dim small" style="cursor:pointer;min-height:36px">${esc(t('Other plans that also fit'))}</summary>
        ${opts.slice(1).map((id) => `<div class="pwalt"><div class="grow"><b>${esc(t(TYPE(id).name))}</b><span class="dim small">${esc(t(P.fitNote(id, st.days, st.level), { n: st.days }))}</span><button class="btn sm" data-use="${id}" style="margin-top:6px">${esc(t('Use {plan}', { plan: t(TYPE(id).short) }))}</button></div></div>`).join('')}</details>`;
    }
    el.innerHTML = `${dots}${body}<div class="pwnav">${st.step ? `<button class="btn ghost" data-nav="-1">${I.back} ${esc(t('Back'))}</button>` : '<span></span>'}${st.step < STEPS ? `<button class="btn primary" data-nav="1">${esc(t('Next'))} ${I.right}</button>` : ''}</div>`;
  };
  s.el.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.k) { const v = b.dataset.k === 'focus' || b.dataset.k === 'level' ? b.dataset.v : Number(b.dataset.v); st[b.dataset.k] = v; if (b.dataset.k === 'days') st.wd = P.defaultWeekdays(v); if (st.step < STEPS) st.step++; draw(); return; }
    if (b.dataset.wd !== undefined) { const v = Number(b.dataset.wd); st.wd = st.wd.includes(v) ? st.wd.filter((y) => y !== v) : [...st.wd, v].sort((a, c) => ((a + 6) % 7) - ((c + 6) % 7)); draw(); return; }
    if (b.dataset.nav) { if (st.step === 1 && Number(b.dataset.nav) > 0 && !st.wd.length) { toast(t('Pick at least one day.'), true); return; } st.step = Math.max(0, Math.min(STEPS, st.step + Number(b.dataset.nav))); draw(); return; }
    if (b.dataset.use) {
      if (cur && cur.edited && cur.by === 'coach' && !(await confirmBox(t('{coach} adjusted your current plan. A new plan replaces those changes. Continue?', { coach: (S.coachCard && S.coachCard.name) || t('Your coach') }), { ok: t('Replace plan') }))) return;
      const plan = { ...P.buildPlan({ type: b.dataset.use, days: st.days, level: st.level, len: st.len, wd: st.wd, sex, focus: st.focus }), by: ch.role, at: Date.now() };
      s.close();
      await D.saveTrain(ch, { plan }, { replacePlan: true });
      toast(t('Plan set: {plan}', { plan: t(TYPE(plan.type).name) }));
      rerender();
    }
  });
  draw();
}

// ---------------------------------------------------------------------------
// guided logger: one exercise at a time, big steppers, a big Done button
// ---------------------------------------------------------------------------
const TIP_KEY = 'pt-wk-tip';
/** A sensible first weight for someone who has never done this exercise ([low, high] in the unit), from the strength standards. */
function startGuess(ch, def, e, unit) {
  if (!def || def.bw) return null;
  const pts = ST.standards(def, sexOf(ch), derive(ch).weight);
  if (!pts || pts.length < 2) return null;
  const reps = e.hi || 12, step = nudgeStep(def, unit);
  const r = (kg) => Math.max(0, Math.floor(ST.toUnit(kg, unit) / step) * step);
  let lo = r((pts[0] / (1 + reps / 30)) * 0.9), hi = r((pts[1] / (1 + reps / 30)) * 0.85);
  if (hi <= lo) hi = lo + step;
  return lo > 0 ? [lo, hi] : null;
}
function guidedWorkout(ch) {
  const w = liveOf(ch);
  startTicker();
  const n = w.ex.length;
  const head = `<div class="wkstat"><span>${I.timer}<b id="wk-el">${elapsed(w)}</b></span><span>${n ? esc(t('Exercise {a} of {b}', { a: Math.min(n, (w.cur || 0) + 1), b: n })) : ''}</span><button class="chip sm" data-act="wk-date">${esc(w.d === S.today ? t('Today') : fmtDate(w.d, { rel: true }))} ${I.down}</button></div>`;
  const foot = `${cardioCards(ch, w)}${addButtons()}
    <button class="btn ${w.ex.length && w.ex.every((e) => e.s.every((s) => s.done || s.wu)) ? 'primary' : ''} block" data-act="wk-finish" style="margin-top:10px">${I.check} ${esc(w.id ? t('Save changes') : t('Finish workout'))}</button>
    <button class="wkmode" data-act="gw-table" style="margin:14px 0 0">${I.notes}<span>${esc(t('Show all sets in a table'))}</span>${I.right}</button>
    ${discardButton(w)}
    <div class="restbar big hide" id="rest" role="timer" aria-live="off"><span class="rl">${esc(t('Rest'))}</span><b id="rest-n">0:00</b><span class="rbar"><i id="rest-bar"></i></span><button class="chip sm" data-act="rest-add">+15 s</button><button class="chip sm" data-act="rest-skip">${esc(t('Skip'))}</button></div>`;
  if (!n) return `${head}${w.c.length ? '' : `<div class="empty">${esc(t('No exercises yet. Add one below.'))}</div>`}${foot}`;
  const i = Math.max(0, Math.min(n - 1, Number(w.cur) || 0));
  const e = w.ex[i], def = exDef(e.x);
  if (!def) return `${head}${foot}`;
  const unit = e.lb ? 'lb' : 'kg';
  const last = ST.lastSession(ch.workouts, e.x);
  const sug = e.sug || ST.suggest(def, last, e.lo || 8, e.hi || 12, unit);
  const work = e.s.filter((s) => !s.wu);
  const j = e.s.findIndex((s) => !s.done);
  const s = j >= 0 ? e.s[j] : null;
  const strip = `<div class="gwstrip" role="tablist">${w.ex.map((x, k) => { const all = x.s.length && x.s.every((y) => y.done || y.wu) && x.s.some((y) => y.done); return `<button role="tab" class="gwx ${k === i ? 'on' : ''} ${all ? 'ok' : ''}" data-act="gw-go" data-to="${k}" aria-selected="${k === i}">${all ? I.check : `<span>${k + 1}</span>`}${esc(exName(x.x))}</button>`; }).join('')}</div>`;
  // first-time tip
  let tipSeen = true; try { tipSeen = !!localStorage.getItem(TIP_KEY); } catch (er) { /* private mode */ }
  if ((ch.workouts || []).length >= 3 || isCoachSide(ch)) tipSeen = true; // only people who are new to lifting need it
  const tip = tipSeen ? '' : `<div class="gwtip"><b>${esc(t('New to this?'))}</b> ${esc(t('A rep is one lift. A set is a few reps in a row, then you rest. Set the weight and reps you did, tap Done, rest, repeat.'))}<button class="iconbtn" data-act="gw-tipx" aria-label="${esc(t('Got it'))}">${I.x}</button></div>`;
  // advice line
  const K = kindOf(def);
  const adv = adviceFor(ch, def, e, sug, unit, e.s.some((y) => y.done && !y.wu));
  let card;
  if (s) {
    const setLabel = s.wu ? t('Warm-up set') : t('Set {a} of {b}', { a: work.indexOf(s) + 1, b: work.length });
    const g = sug.why === 'new' ? startGuess(ch, def, e, unit) : null;
    const prevDone = j > 0 ? e.s[j - 1] : null;
    const carry = prevDone && prevDone.done && !prevDone.wu && !s.wu; // the next set starts from what you just did
    const wv = s.w !== '' ? s.w : sug.w !== null && sug.w !== undefined ? String(ST.showW(sug.w, unit)) : (K.free || K.hold) ? '0' : g && !K.assist ? String(g[0]) : '';
    const rv = s.r !== '' ? s.r : carry && prevDone.r !== '' ? prevDone.r : K.hold ? String(sug.best || e.lo || 30) : String(sug.reps || e.lo || 10);
    const holdOn = S.ui.hold && S.ui.hold.i === i && S.ui.hold.j === j;
    const feel = prevDone && prevDone.done && !prevDone.wu && !(K.free || K.hold) && e.felt !== j - 1 ? `<div class="gwfeel"><span class="dim small">${esc(t('How did the last set feel?'))}</span><button class="chip sm" data-act="gw-feel" data-v="easy" data-i="${i}">${esc(t('Too easy'))}</button><button class="chip sm" data-act="gw-feel" data-v="ok" data-i="${i}">${esc(t('Just right'))}</button><button class="chip sm" data-act="gw-feel" data-v="hard" data-i="${i}">${esc(t('Too hard'))}</button></div>` : '';
    card = `<p class="gwset">${esc(setLabel)}</p>
      ${feel}
      <div class="gstep"><span class="gl">${esc(K.wLabel)}</span><div class="gctl">
        <button class="gbtn" data-act="gw-step" data-f="w" data-d="-1" data-i="${i}" data-j="${j}" aria-label="${esc(t('Less weight'))}">${I.minus}</button>
        <input class="in gin" id="wk-w-${i}-${j}" data-keep data-in="wk-set" data-i="${i}" data-j="${j}" data-f="w" type="number" inputmode="decimal" step="any" value="${esc(wv)}" aria-label="${esc(t('Weight'))}"><span class="gu">${esc(unit)}</span>
        <button class="gbtn" data-act="gw-step" data-f="w" data-d="1" data-i="${i}" data-j="${j}" aria-label="${esc(t('More weight'))}">${I.plus}</button></div>
        ${K.assist ? `<span class="hint">${esc(t('The help the machine gives. Less help = harder = stronger.'))}</span>` : K.free ? `<span class="hint">${esc(t('0 = your body weight only. Add a plate or belt weight here.'))}</span>` : ''}</div>
      <div class="gstep"><span class="gl">${esc(K.rLabel)} <span class="dim">${e.lo ? esc(K.hold ? t('(aim for {lo}–{hi} s)', { lo: e.lo, hi: e.hi }) : t('(aim for {lo}–{hi})', { lo: e.lo, hi: e.hi })) : ''}</span></span><div class="gctl">
        <button class="gbtn" data-act="gw-step" data-f="r" data-d="-1" data-i="${i}" data-j="${j}" aria-label="${esc(K.hold ? t('Fewer seconds') : t('Fewer reps'))}">${I.minus}</button>
        <input class="in gin" id="wk-r-${i}-${j}" data-keep data-in="wk-set" data-i="${i}" data-j="${j}" data-f="r" type="number" inputmode="numeric" min="0" step="1" value="${esc(rv)}" aria-label="${esc(K.rLabel)}"><span class="gu">${K.hold ? esc(t('s')) : ''}</span>
        <button class="gbtn" data-act="gw-step" data-f="r" data-d="1" data-i="${i}" data-j="${j}" aria-label="${esc(K.hold ? t('More seconds') : t('More reps'))}">${I.plus}</button></div>
        ${K.hold ? `<button class="btn ghost block holdbtn ${holdOn ? 'on' : ''}" data-act="hold-go" data-i="${i}" data-j="${j}">${I.timer} ${holdOn ? `${esc(t('Stop'))} · <b id="hold-n">${holdTxt()}</b>` : esc(t('Time it'))}</button>` : ''}</div>
      <button class="btn primary block gdone" data-act="wk-done" data-i="${i}" data-j="${j}">${I.check} ${esc(t('Done'))}</button>`;
  } else {
    const nextEx = w.ex.slice(i + 1).find((x) => x.s.some((y) => !y.done));
    const nxi = nextEx ? w.ex.indexOf(nextEx) : -1;
    card = `<div class="gwcomplete">${I.check}<b>${esc(t('All sets done'))}</b></div>
      ${nxi >= 0 ? `<button class="btn primary block" data-act="gw-go" data-to="${nxi}">${esc(t('Next: {ex}', { ex: exName(nextEx.x) }))} ${I.right}</button>` : `<p class="small" style="text-align:center;margin:4px 0 0">${esc(t('That was the last one. Tap Finish workout below.'))}</p>`}
      <button class="link" data-act="wk-addset" data-i="${i}" style="margin:10px auto 0;display:block">${I.plus} ${esc(t('Add another set'))}</button>`;
  }
  const doneList = e.s.map((x, k) => (x.done ? `<button class="gdn" data-act="wk-done" data-i="${i}" data-j="${k}" aria-label="${esc(t('Undo set {n}', { n: k + 1 }))}">${I.check}<span>${x.wu ? esc(t('Warm-up')) + ': ' : ''}${esc(setTxt(def, { w: ST.fromUnit(Number(x.w || 0), unit), r: Number(x.r) }, unit))}</span></button>` : '')).join('');
  const yt = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${def.name} proper form`)}`;
  const howBtn = def.custom ? '' : `<button class="chip sm" data-act="ex-info" data-x="${esc(e.x)}">${I.book} ${esc(t('How to do it'))}</button>`;
  return `${head}${strip}${tip}
    <section class="win gwcard" aria-label="${esc(exName(e.x))}">
      <div class="wkhd"><div class="gwh"><b class="gwname">${esc(exName(e.x))}</b><small>${esc(mainNames(def))}</small></div><button class="iconbtn" data-act="wk-exmenu" data-i="${i}" aria-label="${esc(t('Options for {ex}', { ex: exName(e.x) }))}">${I.dots}</button></div>
      <div class="gwhow">${howBtn}<a class="chip sm" href="${esc(yt)}" target="_blank" rel="noopener noreferrer">${esc(t('Watch a video'))} ↗</a></div>
      ${adv ? `<p class="wktip small ${sug.why}">${esc(adv)}</p>` : ''}
      ${card}
      ${doneList ? `<div class="gdns">${doneList}</div>` : ''}
    </section>
    <div class="gwnav">${i > 0 ? `<button class="btn ghost" data-act="gw-go" data-to="${i - 1}">${I.back} ${esc(t('Previous'))}</button>` : '<span></span>'}${i < n - 1 && s ? `<button class="btn ghost" data-act="gw-go" data-to="${i + 1}">${esc(t('Skip for now'))} ${I.right}</button>` : '<span></span>'}</div>
    ${foot}`;
}
ACTIONS['gw-go'] = (el) => { const ch = S.ch, w = liveOf(ch); if (!w) return; w.cur = Math.max(0, Math.min(w.ex.length - 1, Number(el.dataset.to) || 0)); saveLive(ch, w); rerender(); window.scrollTo(0, 0); };
ACTIONS['gw-table'] = () => { setOneMode(false); rerender(); };
ACTIONS['gw-simple'] = () => { setOneMode(true); rerender(); };
ACTIONS['gw-tipx'] = () => { try { localStorage.setItem(TIP_KEY, '1'); } catch (e) { /* ignore */ } rerender(); };
ACTIONS['gw-step'] = (el) => {
  const ch = S.ch, w = liveOf(ch); if (!w) return;
  const i = Number(el.dataset.i), j = Number(el.dataset.j), f = el.dataset.f, dir = Number(el.dataset.d) || 1;
  const e = w.ex[i], s = e && e.s[j]; if (!s) return;
  const inp = $(`#wk-${f}-${i}-${j}`); if (!inp) return;
  const def = exDef(e.x), unit = e.lb ? 'lb' : 'kg';
  let v = Number(inp.value) || 0;
  const K = kindOf(def);
  if (f === 'r') v = Math.max(0, Math.min(K.rMax, Math.round(v) + dir * K.rStep));
  else { const st = nudgeStep(def, unit); v = Math.round((v + dir * st) / st) * st; v = def.bw && !K.assist ? Math.max(-300, Math.min(300, v)) : Math.max(0, Math.min(unit === 'lb' ? 1500 : 700, v)); v = Math.round(v * 100) / 100; }
  inp.value = String(v); s[f] = String(v); saveLive(ch, w);
};
/** "Too easy / Too hard" after a set: the remaining sets go up or down one step. */
ACTIONS['gw-feel'] = (el) => {
  const ch = S.ch, w = liveOf(ch); if (!w) return;
  const i = Number(el.dataset.i), e = w.ex[i]; if (!e) return;
  const def = exDef(e.x), unit = e.lb ? 'lb' : 'kg';
  const j = e.s.findIndex((s) => !s.done);
  e.felt = j - 1;
  const dir = (el.dataset.v === 'easy' ? 1 : el.dataset.v === 'hard' ? -1 : 0) * (def && def.assist ? -1 : 1); // assisted: easy = less help
  if (dir) {
    const prev = e.s[j - 1]; const base0 = Number(prev && prev.w) || 0;
    const st = unit === 'lb' ? (stepKg(def) <= 2.5 ? 5 : 10) : stepKg(def);
    const nv = String(Math.max(0, Math.round((base0 + dir * st) * 100) / 100));
    for (const s of e.s) if (!s.done && !s.wu) s.w = nv;
    toast(dir > 0 ? t('Next sets: {w}. Nice!', { w: `${nv} ${unit}` }) : t('Next sets: {w}. Good call: clean reps beat heavy ones.', { w: `${nv} ${unit}` }));
  }
  saveLive(ch, w); rerender();
};

// ---------------------------------------------------------------------------
// Status tab: today's training quest (shown by views.clientHome)
// ---------------------------------------------------------------------------
export function trainQuest(ch, d) {
  const plan = planOf(ch); if (!plan || !d.tr) return null;
  const did = d.tr.list.find((w) => w.d === S.today && (d.tr.per[w.id] || {}).counts);
  if (did) return { done: true, t: t('Workout done: {day}', { day: dayName(did.name || 'Workout') }), s: t('+{n} XP from training today', { n: (d.tr.per[did.id] || {}).xp || 0 }), v: '' };
  if (!plan.wd.includes(dowN(S.today))) return null;
  const day = P.nextDay(plan);
  return { done: false, t: t('Workout: {day}', { day: dayName(day.name) }), s: `${dayParts(day, plan.len).join(' · ')} · +${day.slots.length ? ST.XP.workout : ST.XP.cardioL} XP`, v: t('Start'), act: 'go-train' };
}
export function liveBanner(ch) {
  const live = liveOf(ch); if (!live) return '';
  startTicker();
  return liveBar(ch, live);
}
ACTIONS['go-train'] = () => { S.ui.trainTab = 'workout'; go('train'); };

// ---------------------------------------------------------------------------
// WORKOUT LOGGER
// ---------------------------------------------------------------------------
export function workoutView(ch) {
  if (!ready(ch)) return loadingBox();
  const w = liveOf(ch);
  if (!w) { setTimeout(() => go(base(ch) + 'train'), 0); return loadingBox(); }
  if (oneMode()) return guidedWorkout(ch);
  startTicker();
  const d = derive(ch), tr = d.tr, sex = sexOf(ch);
  const bw = d.weight;
  const body = w.ex.map((e, ei) => {
    const def = exDef(e.x); if (!def) return '';
    const unit = e.lb ? 'lb' : 'kg', K = kindOf(def);
    const last = ST.lastSession(ch.workouts, e.x, w.id ? Infinity : Infinity);
    const sug = e.sug || ST.suggest(def, last, e.lo || 8, e.hi || 12, unit);
    const best = tr && tr.ex[e.x];
    const tip = adviceFor(ch, def, e, sug, unit);
    const done = e.s.filter((s) => s.done && !s.wu).length;
    return `<section class="win wkex ${done && done >= e.s.filter((s) => !s.wu).length ? 'complete' : ''}" aria-label="${esc(exName(e.x))}">
      <div class="wkhd"><button class="exn" data-act="ex-info" data-x="${esc(e.x)}"><b>${esc(exName(e.x))}</b><small>${esc(mainNames(def))}${def.ph ? ' · ' + esc(t('weight = one dumbbell')) : ''}${def.custom ? ' · ' + esc(t('your own exercise')) : ''}</small></button>
        <button class="iconbtn" data-act="wk-exmenu" data-i="${ei}" aria-label="${esc(t('Options for {ex}', { ex: exName(e.x) }))}">${I.dots}</button></div>
      <p class="wkmeta small">${e.lo ? esc(K.hold ? t('Target {sets} × {lo}–{hi} s', { sets: e.sets || e.s.length, lo: e.lo, hi: e.hi }) : t('Target {sets} × {lo}–{hi} reps', { sets: e.sets || e.s.length, lo: e.lo, hi: e.hi })) : ''}${last ? `${e.lo ? ' · ' : ''}${esc(t('Last time ({date}): {sets}', { date: fmtDate(last.d, { rel: true }), sets: last.sets.map((s) => setTxt(def, s, unit)).join(', ') }))}` : ''}</p>
      ${tip ? `<p class="wktip small ${sug.why}">${esc(tip)}</p>` : ''}
      <div class="sets" role="table"><div class="sh" role="row"><span>${esc(t('Set'))}</span><span>${esc(K.wHead(unit))}</span><span>${esc(K.rLabel)}</span><span></span></div>
      ${e.s.map((s, si) => `<div class="srow ${s.done ? 'done' : ''} ${s.wu ? 'wu' : ''}" role="row"><span class="sn">${s.wu ? 'W' : e.s.filter((x, k) => !x.wu && k <= si).length}</span>
        <input class="in" id="wk-w-${ei}-${si}" data-keep data-in="wk-set" data-i="${ei}" data-j="${si}" data-f="w" type="number" inputmode="decimal" step="any" ${def.bw && !K.assist ? '' : 'min="0"'} placeholder="${esc(sug.w !== null && sug.w !== undefined ? String(ST.showW(sug.w, unit)) : K.free || K.hold ? '0' : unit)}" value="${esc(s.w)}" aria-label="${esc(t('Weight, set {n}', { n: si + 1 }))}">
        <input class="in" id="wk-r-${ei}-${si}" data-keep data-in="wk-set" data-i="${ei}" data-j="${si}" data-f="r" type="number" inputmode="numeric" min="0" step="1" placeholder="${esc(e.lo ? `${e.lo}–${e.hi}` : '')}" value="${esc(s.r)}" aria-label="${esc(K.hold ? t('Seconds, set {n}', { n: si + 1 }) : t('Reps, set {n}', { n: si + 1 }))}">
        <button class="ckb" data-act="wk-done" data-i="${ei}" data-j="${si}" aria-label="${esc(s.done ? t('Undo set {n}', { n: si + 1 }) : t('Finish set {n}', { n: si + 1 }))}" aria-pressed="${s.done}">${I.check}</button></div>`).join('')}</div>
      <div class="wkbtns"><button class="link" data-act="wk-addset" data-i="${ei}">${I.plus} ${esc(t('Add set'))}</button><button class="link" data-act="wk-addwu" data-i="${ei}">${esc(t('+ Warm-up'))}</button>${best ? `<span class="grow"></span><span class="dim small">${esc(t('Best: {set}', { set: setTxt(def, best.set, unit) }))}</span>` : ''}</div>
    </section>`;
  }).join('');
  const oneBtn = w.ex.length ? `<button class="wkmode" data-act="gw-simple">${I.dumbbell}<span>${esc(t('Show one exercise at a time'))}</span>${I.right}</button>` : '';
  const doneSets = w.ex.reduce((a, e) => a + e.s.filter((s) => s.done && !s.wu).length, 0);
  const allSets = w.ex.reduce((a, e) => a + e.s.filter((s) => !s.wu).length, 0);
  const coach = isCoachSide(ch);
  void sex; void bw;
  return `
  ${coach ? `<p class="hint" style="margin:0 4px 10px">${esc(t('Logging for {name}. It counts towards their ranks and XP.', { name: ch.profile.name || t('your client') }))}</p>` : ''}
  <div class="wkstat"><span>${I.timer}<b id="wk-el">${elapsed(w)}</b></span><span>${allSets ? esc(t('{a} of {b} sets', { a: doneSets, b: allSets })) : ''}</span><button class="chip sm" data-act="wk-date">${esc(w.d === S.today ? t('Today') : fmtDate(w.d, { rel: true }))} ${I.down}</button></div>
  ${oneBtn}
  ${body || (w.c.length ? '' : `<div class="empty">${esc(t('No exercises yet. Add one below.'))}</div>`)}
  ${cardioCards(ch, w)}${addButtons()}
  <button class="btn primary block" data-act="wk-finish" style="margin-top:10px">${I.check} ${esc(w.id ? t('Save changes') : t('Finish workout'))}</button>
  ${discardButton(w)}
  <div class="restbar hide" id="rest" role="timer" aria-live="off"><span class="rl">${esc(t('Rest'))}</span><b id="rest-n">0:00</b><span class="rbar"><i id="rest-bar"></i></span><button class="chip sm" data-act="rest-add">+15 s</button><button class="chip sm" data-act="rest-skip">${esc(t('Skip'))}</button></div>`;
}
export function workoutTop(ch) {
  const w = liveOf(ch);
  return `<header class="topbar"><a class="iconbtn" href="#${base(ch)}train" aria-label="${esc(t('Back to Train (the workout stays open)'))}">${I.back}</a><h1>${esc(w ? dayName(w.name) : t('Workout'))}<span class="sub">${esc(isCoachSide(ch) ? (ch.profile && ch.profile.name) || '' : w && w.id ? t('Editing a saved workout') : t('Saved on this phone until you finish'))}</span></h1>${w ? `<button class="btn primary sm" data-act="wk-finish">${I.check} ${esc(w.id ? t('Save') : t('Finish'))}</button>` : ''}</header>`;
}
const addButtons = () => `<div class="grid2 wkadd"><button class="btn" data-act="wk-add">${I.plus} ${esc(t('Add exercise'))}</button><button class="btn" data-act="wk-addc">${I.run} ${esc(t('Add cardio'))}</button></div>`;
/** Throwing a workout away is a big step: a red button of its own, away from Finish, and it always asks first. */
const discardButton = (w) => `<div class="wkdanger">${w.id ? `<button class="btn ghost block" data-act="wk-discard">${I.x} ${esc(t('Cancel editing'))}</button><p class="hint">${esc(t('The workout stays as it was.'))}</p>` : `<button class="btn danger block" data-act="wk-discard">${I.trash} ${esc(t('Discard this workout'))}</button><p class="hint">${esc(t('Deletes everything you entered in this workout.'))}</p>`}</div>`;
/** Cardio inside a workout: minutes, distance, effort and a tick, like one big set. */
function cardioCards(ch, w) {
  const bw = derive(ch).weight;
  return w.c.map((c, i) => {
    const def = CA.cardioById(c.k); if (!def) return '';
    const v = CA.cleanCardio(c), kcal = v ? CA.cardioKcal(v, bw) : 0;
    return `<section class="win wkex wkcard ${c.done ? 'complete' : ''}" aria-label="${esc(cName(c.k))}"><div class="wkhd"><span class="hic run">${I.run}</span><div class="gwh"><b class="gwname sm">${esc(cName(c.k))}</b><small>${esc(t('Cardio'))}</small></div><button class="iconbtn" data-act="wk-crm" data-i="${i}" aria-label="${esc(t('Remove {ex}', { ex: cName(c.k) }))}">${I.trash}</button></div>
      <div class="crow ${def.dist ? '' : 'nod'}"><label><span>${esc(t('Minutes'))}</span><input class="in" id="wc-m-${i}" data-in="wk-cardio" data-i="${i}" data-f="min" type="number" inputmode="numeric" min="1" max="${CA.MIN_MAX}" value="${esc(c.min)}"></label>
      ${def.dist ? `<label><span>${esc(t('Distance (km)'))}</span><input class="in" id="wc-k-${i}" data-in="wk-cardio" data-i="${i}" data-f="km" type="number" inputmode="decimal" min="0" step="0.1" placeholder="${esc(t('optional'))}" value="${esc(c.km)}"></label>` : ''}
      <button class="ckb" data-act="wk-cdone" data-i="${i}" aria-pressed="${!!c.done}" aria-label="${esc(c.done ? t('Undo {ex}', { ex: cName(c.k) }) : t('Finish {ex}', { ex: cName(c.k) }))}">${I.check}</button></div>
      <div class="seg effseg" role="radiogroup" aria-label="${esc(t('Effort'))}">${CA.EFFORTS.map((e) => `<button type="button" role="radio" aria-checked="${c.ef === e.id}" class="${c.ef === e.id ? 'on' : ''}" data-act="wk-cef" data-i="${i}" data-v="${e.id}">${esc(t(e.name))}</button>`).join('')}</div>
      <p class="hint" style="margin:8px 0 0"><span id="wc-e-${i}">${esc(kcal ? t('About {n} kcal, on top of resting', { n: fmtN(kcal) }) : t('Enter the minutes to see the calories.'))}</span></p></section>`;
  }).join('');
}
INPUTS['wk-cardio'] = (el) => {
  const ch = S.ch, w = liveOf(ch), c = w && w.c[Number(el.dataset.i)]; if (!c) return;
  c[el.dataset.f] = el.value.slice(0, 6); c.touched = true; saveLive(ch, w);
  const v = CA.cleanCardio(c), kcal = v ? CA.cardioKcal(v, derive(ch).weight) : 0, o = $(`#wc-e-${el.dataset.i}`);
  if (o) o.textContent = kcal ? t('About {n} kcal, on top of resting', { n: fmtN(kcal) }) : t('Enter the minutes to see the calories.');
};
ACTIONS['wk-cef'] = (el) => { const ch = S.ch, w = liveOf(ch), c = w && w.c[Number(el.dataset.i)]; if (!c) return; c.ef = el.dataset.v; c.touched = true; saveLive(ch, w); rerender(); };
ACTIONS['wk-cdone'] = async (el) => {
  const ch = S.ch, w = liveOf(ch), c = w && w.c[Number(el.dataset.i)]; if (!c) return;
  if (c.done) { c.done = false; saveLive(ch, w); rerender(); return; }
  if (!(await cardioOk(c))) return;
  c.done = true; saveLive(ch, w); rerender();
};
ACTIONS['wk-crm'] = async (el) => {
  const ch = S.ch, w = liveOf(ch), i = Number(el.dataset.i), c = w && w.c[i]; if (!c) return;
  if (c.done && !(await confirmBox(t('Remove {ex} from this workout?', { ex: cName(c.k) }), { ok: t('Remove'), danger: true }))) return;
  w.c.splice(i, 1); saveLive(ch, w); rerender();
};
ACTIONS['wk-addc'] = () => {
  const ch = S.ch, w = liveOf(ch); if (!w) return;
  if (w.c.length >= CA.CARDIO_MAX) { toast(t('{n} cardio activities per workout at most.', { n: CA.CARDIO_MAX }), true); return; }
  cardioPicker(ch, t('Add cardio'), (k) => { const cur = liveOf(ch); if (!cur) return; cur.c.push({ k, min: '20', km: '', ef: 'mod', done: false }); saveLive(ch, cur); rerender(); setTimeout(() => { const a = $$('.wkcard'); if (a.length) a[a.length - 1].scrollIntoView({ block: 'center' }); }, 80); });
};
/** Minutes and distance make sense? Says what is wrong, and asks about impossible speeds. */
async function cardioOk(c) {
  const min = Number(c.min);
  if (c.min === '' || !(min >= 1 && min <= CA.MIN_MAX)) { toast(t('Enter how many minutes you did (1–600).'), true); return false; }
  if (c.km !== '' && c.km !== undefined && c.km !== null && !(Number(c.km) >= 0 && Number(c.km) <= CA.KM_MAX)) { toast(t('Distance must be 0–300 km.'), true); return false; }
  const v = CA.cleanCardio(c);
  if (v && CA.oddSpeed(v)) return confirmBox(t('{km} km in {min} minutes is faster than world-class. Is it right?', { km: fmtN(v.km, 1), min: v.min }), { ok: t('Yes, it\'s right') });
  return !!v;
}
/** Activities this person does most come first. */
function cardioOrder(ch) {
  const best = ch && ch.profile && derive(ch).tr ? derive(ch).tr.cardio.best : {};
  return CA.CARDIO.slice().sort((a, b) => ((best[b.id] || {}).n || 0) - ((best[a.id] || {}).n || 0));
}
function cardioPicker(ch, title, onPick) {
  sheet({
    title, html: `<div class="cpick">${cardioOrder(ch).map((a) => `<button type="button" data-k="${a.id}">${esc(t(a.name))}</button>`).join('')}</div>`,
    onMount(el, api) { el.onclick = (e) => { const b = e.target.closest('[data-k]'); if (!b) return; api.close(); onPick(b.dataset.k); }; },
  });
}
ACTIONS['cardio-log'] = () => cardioSheet(S.ch);
/** Log cardio on its own: what, how long, how hard. Distance and date are optional. w = a saved cardio session to change. */
export function cardioSheet(ch, w = null) {
  if (!ready(ch)) return;
  const old = w ? w.c[0] : null, list = cardioOrder(ch);
  const st = { k: old ? old.k : list[0].id, min: old ? String(old.min) : '30', km: old && old.km ? String(old.km) : '', ef: old ? old.ef : 'mod', d: w ? w.d : S.today, all: !!old };
  const was = JSON.stringify(st);
  sheet({
    title: w ? t('Edit cardio') : t('Log cardio'),
    guard: async () => { const now = { ...st, all: !!old, k: st.k }; return JSON.stringify(now) === was || !w ? true : confirmBox(t('Close without saving your changes?'), { ok: t('Close'), danger: true }); },
    html: `<div class="stack">
      <div class="f"><span class="ppq">${esc(t('What did you do?'))}</span><div class="cpick" id="cs-k"></div></div>
      <div class="f"><span class="ppq">${esc(t('How long?'))}</span><div class="gctl wide"><button class="gbtn" type="button" data-step="-5" aria-label="${esc(t('5 minutes less'))}">${I.minus}</button><input class="in gin" id="cs-m" type="number" inputmode="numeric" min="1" max="${CA.MIN_MAX}" value="${esc(st.min)}" aria-label="${esc(t('Minutes'))}"><span class="gu">${esc(t('min'))}</span><button class="gbtn" type="button" data-step="5" aria-label="${esc(t('5 minutes more'))}">${I.plus}</button></div></div>
      <div class="f"><span class="ppq">${esc(t('How hard was it?'))}</span><div class="seg effseg" id="cs-e">${CA.EFFORTS.map((e) => `<button type="button" data-v="${e.id}"><b>${esc(t(e.name))}</b><small>${esc(t(e.desc))}</small></button>`).join('')}</div></div>
      <div class="grid2"><label class="f" id="cs-kw"><span>${esc(t('Distance (optional)'))}</span><span class="unit" data-u="km"><input class="in" id="cs-d" type="number" inputmode="decimal" min="0" step="0.1" value="${esc(st.km)}"></span></label>
      <label class="f"><span>${esc(t('Date'))}</span><input class="in" id="cs-t" type="date" min="${C.addDays(S.today, -60)}" max="${S.today}" value="${esc(st.d)}"></label></div>
      <p class="hint" style="margin:0">${esc(cardioShare(ch.plan) ? t('Calories are an estimate, on top of resting. They are added to the daily limit.') : t('Calories are an estimate, on top of resting. They don\'t change the daily limit.'))}</p></div>
      <div class="sfoot"><div class="preview" id="cs-p"></div><button class="btn primary block" id="cs-ok">${I.check} ${esc(w ? t('Save changes') : t('Save cardio'))}</button></div>`,
    onMount(el, api) {
      const m = $('#cs-m', el), dist = $('#cs-d', el);
      const prev = () => {
        const v = CA.cleanCardio(st), bw = C.weightOn(ch.profile, ch.items || [], st.d);
        $('#cs-p', el).innerHTML = v ? [`<b class="num">${esc(t('About {n} kcal', { n: fmtN(CA.cardioKcal(v, bw)) }))}</b>`, esc(t('{n} active min', { n: fmtN(CA.activeMin(v)) })), CA.pace(v) && ['run', 'walk'].includes(v.k) ? esc(t('{p} per km', { p: CA.pace(v) })) : ''].filter(Boolean).join(' <span class="dim">·</span> ') : `<span class="hint">${esc(t('Enter how many minutes you did (1–600).'))}</span>`;
      };
      const draw = () => {
        const shown = st.all ? list.slice() : list.slice(0, 6); if (!shown.some((a) => a.id === st.k)) shown.push(CA.cardioById(st.k));
        $('#cs-k', el).innerHTML = shown.map((a) => `<button type="button" class="${a.id === st.k ? 'on' : ''}" aria-pressed="${a.id === st.k}" data-k="${a.id}">${esc(t(a.name))}</button>`).join('') + (st.all ? '' : `<button type="button" class="mo" data-more="1">${esc(t('More…'))}</button>`);
        $$('#cs-e button', el).forEach((b) => b.classList.toggle('on', b.dataset.v === st.ef));
        $('#cs-kw', el).style.visibility = (CA.cardioById(st.k) || {}).dist ? '' : 'hidden';
        prev();
      };
      $('#cs-k', el).onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.more) st.all = true; else st.k = b.dataset.k; draw(); };
      $('#cs-e', el).onclick = (e) => { const b = e.target.closest('[data-v]'); if (b) { st.ef = b.dataset.v; draw(); } };
      el.querySelectorAll('[data-step]').forEach((b) => { b.onclick = () => { const v = Math.round(Number(m.value) || 0), n = Number(b.dataset.step); m.value = String(Math.max(5, Math.min(CA.MIN_MAX, n > 0 ? (Math.floor(v / 5) + 1) * 5 : (Math.ceil(v / 5) - 1) * 5))); st.min = m.value; prev(); }; });
      m.oninput = () => { st.min = m.value; prev(); }; dist.oninput = () => { st.km = dist.value; prev(); };
      $('#cs-t', el).onchange = (e) => { st.d = e.target.value; prev(); };
      $('#cs-ok', el).onclick = async () => {
        const c = { k: st.k, min: st.min, km: (CA.cardioById(st.k) || {}).dist ? st.km : '', ef: st.ef };
        if (!(C.isValidKey(st.d) && st.d <= S.today && st.d >= (w && w.d < C.addDays(S.today, -60) ? w.d : C.addDays(S.today, -60)))) { toast(t('Pick a day in the last 60 days.'), true); return; }
        if (!(await cardioOk(c))) return;
        const entry = CA.cleanCardio(c), d = derive(ch), before = d.tr ? d.tr.xp : 0, plan = planOf(ch);
        const end = w ? w.end || Date.now() : Date.now();
        const rec = { ...(w || {}), id: w ? w.id : D.newId(), d: st.d, at: w ? w.at || end : end - entry.min * 60000, end, name: w ? w.name : 'Cardio', ex: [], c: [entry, ...(w ? w.c.slice(1) : [])], bw: C.weightOn(ch.profile, ch.items || [], st.d) || null, goal: plan ? plan.days : null, by: w ? w.by || ch.role : ch.role };
        api.close();
        const p = D.saveWorkout(ch, rec);
        const gain = Math.max(0, ((derive(ch).tr || {}).xp || 0) - before);
        toast(w ? t('Saved') : gain ? t('{what} saved · +{n} XP', { what: `${cName(entry.k)} ${cardioTxt(entry)}`, n: gain }) : t('{what} saved', { what: `${cName(entry.k)} ${cardioTxt(entry)}` }));
        if (ch.role === 'client' && !w) L.playFx();
        try { await p; } catch (e) { toast(D.errText(e), true); }
      };
      draw();
    },
  });
}
INPUTS['wk-set'] = (el) => {
  const ch = S.ch, w = liveOf(ch); if (!w) return;
  const e = w.ex[Number(el.dataset.i)]; const s = e && e.s[Number(el.dataset.j)]; if (!s) return;
  s[el.dataset.f] = el.value.slice(0, 8);
  saveLive(ch, w);
};
/** Start (or resume) the day shown on the card. A different day than the next one moves the plan there. */
ACTIONS['wk-start'] = () => {
  const ch = S.ch; if (liveOf(ch)) return go(base(ch) + 'workout');
  const plan = planOf(ch), i = plan ? pickedIndex(ch, plan) : 0, day = plan ? plan.cycle[i] : null;
  if (plan && i !== plan.next % plan.cycle.length) D.fire(D.saveTrain(ch, { plan: { ...ch.train.plan, next: i } }, { replacePlan: true }));
  S.ui.dayPick = null;
  saveLive(ch, prefill(ch, newLive(ch, day)));
  go(base(ch) + 'workout');
};
ACTIONS['wk-free'] = () => {
  const ch = S.ch; if (liveOf(ch)) return go(base(ch) + 'workout');
  saveLive(ch, newLive(ch, null));
  go(base(ch) + 'workout');
  setTimeout(() => exPicker(ch, { title: t('Add exercise'), onPick: (x) => addExercise(ch, x) }), 300);
};
ACTIONS['wk-done'] = async (el) => {
  const ch = S.ch, w = liveOf(ch); if (!w) return;
  const e = w.ex[Number(el.dataset.i)], s = e && e.s[Number(el.dataset.j)]; if (!s) return;
  if (s.done) { s.done = false; saveLive(ch, w); rerender(); return; }
  const def = exDef(e.x); const unit = e.lb ? 'lb' : 'kg';
  // read the boxes straight from the screen (typing doesn't redraw)
  const wi = $(`#wk-w-${el.dataset.i}-${el.dataset.j}`), ri = $(`#wk-r-${el.dataset.i}-${el.dataset.j}`);
  if (wi) s.w = wi.value; if (ri) s.r = ri.value;
  const K = kindOf(def);
  if (s.w === '' && !def.bw && !K.hold && wi && wi.placeholder && !isNaN(Number(wi.placeholder))) s.w = wi.placeholder; // empty = the suggested weight shown
  if (K.hold && S.ui.hold && S.ui.hold.i === Number(el.dataset.i) && S.ui.hold.j === Number(el.dataset.j)) { s.r = String(holdSecs()); S.ui.hold = null; }
  const r = Math.round(Number(s.r)), kgv = ST.fromUnit(Number(s.w || 0), unit);
  if (K.hold && !(r >= 1 && r <= 3600)) { toast(t('Enter how many seconds you held (1–3600).'), true); if (ri) ri.focus(); return; }
  if (!K.hold && !(r >= 1 && r <= 100)) { toast(t('Enter the reps you did (1–100).'), true); if (ri) ri.focus(); return; }
  if ((!def.bw || K.assist) && !(kgv >= 0 && kgv <= 700)) { toast(t('Enter the weight (0–700 kg).'), true); if (wi) wi.focus(); return; }
  if (def.bw && !K.assist && !(kgv > -300 && kgv <= 300)) { toast(t('Extra weight must be between −300 and 300 kg.'), true); return; }
  const d = derive(ch);
  const prev = d.tr && d.tr.ex[e.x];
  if (!s.wu && ST.looksWrong(def, { w: kgv, r }, sexOf(ch), d.weight, prev)) {
    if (!(await confirmBox(t('{set} is far above anything logged before for {ex}. Is it right?', { set: setTxt(def, { w: kgv, r }, unit), ex: exName(e.x) }), { ok: t('Yes, it\'s right') }))) return;
  }
  s.done = true; s.r = String(r);
  saveLive(ch, w);
  // a new record?
  if (!s.wu && prev) {
    const v = ST.setValue(def, { w: kgv, r }, sexOf(ch), d.weight).v;
    const already = w.ex[Number(el.dataset.i)].s.some((x, k) => k !== Number(el.dataset.j) && x.done && !x.wu && ST.setValue(def, { w: ST.fromUnit(Number(x.w || 0), unit), r: Number(x.r) }, sexOf(ch), d.weight).v >= v);
    if (v > prev.v * 1.01 && !already) { toast(t('New record: {ex} {set}', { ex: exName(e.x), set: setTxt(def, { w: kgv, r }, unit) })); if (ch.role === 'client') L.playFx(); }
  }
  const sec = s.wu ? 45 : restFor(def, (planOf(ch) || {}).level, !!w.quick);
  // the next sets start at the weight just lifted (simple view: always; table: only empty boxes)
  if (!s.wu) for (const x of e.s) if (!x.done && !x.wu && (oneMode() || x.w === '')) x.w = s.w;
  saveLive(ch, w);
  S.ui.rest = { end: Date.now() + sec * 1000, total: sec };
  rerender(); startTicker();
};
ACTIONS['rest-add'] = () => { if (S.ui.rest) { S.ui.rest.end += 15000; S.ui.rest.total += 15; } };
ACTIONS['rest-skip'] = () => { S.ui.rest = null; const rb = $('#rest'); if (rb) rb.classList.add('hide'); };
ACTIONS['wk-addset'] = (el) => { const ch = S.ch, w = liveOf(ch); const e = w && w.ex[Number(el.dataset.i)]; if (!e) return; const lastS = [...e.s].reverse().find((s) => !s.wu); e.s.push({ w: lastS ? lastS.w : '', r: '', done: false }); saveLive(ch, w); rerender(); };
ACTIONS['wk-addwu'] = (el) => { const ch = S.ch, w = liveOf(ch); const e = w && w.ex[Number(el.dataset.i)]; if (!e) return; const first = e.s.find((s) => !s.wu); const wv = first && first.w !== '' ? String(Math.round(Number(first.w) * 0.5 * 2) / 2) : ''; const at = e.s.findIndex((s) => !s.wu); e.s.splice(at < 0 ? e.s.length : at, 0, { w: wv, r: '', done: false, wu: true }); saveLive(ch, w); rerender(); };
function addExercise(ch, x, at = null) {
  const w = liveOf(ch); if (!w || !exDef(x)) return;
  const e = { x, ...targetsFor(x), sets: 3, lb: unitOf(ch) === 'lb', s: [{ w: '', r: '', done: false }, { w: '', r: '', done: false }, { w: '', r: '', done: false }] };
  prefill(ch, { ex: [e] });
  if (at === null) { w.ex.push(e); w.cur = w.ex.length - 1; } else w.ex.splice(at, 1, e);
  saveLive(ch, w); rerender();
}
ACTIONS['wk-add'] = () => { const ch = S.ch; exPicker(ch, { title: t('Add exercise'), onPick: (x) => { addExercise(ch, x); setTimeout(() => { const all = $$('.wkex:not(.wkcard)'); if (all.length) all[all.length - 1].scrollIntoView({ block: 'center' }); }, 60); } }); };
ACTIONS['wk-exmenu'] = (el) => {
  const ch = S.ch, w = liveOf(ch); const i = Number(el.dataset.i); const e = w && w.ex[i]; if (!e) return;
  const def = exDef(e.x);
  const unit = e.lb ? 'lb' : 'kg';
  sheet({
    title: exName(e.x),
    html: `<div class="stack">
      <button class="opt" data-a="swap"><b>${I.swap} ${esc(t('Swap for another exercise'))}</b><span>${esc(t('Machine taken or not in your gym? Pick one for the same muscles.'))}</span></button>
      ${planOf(ch) && w.plan && w.day && (isCoachSide(ch) || planOf(ch).by !== 'coach') ? `<button class="opt" data-a="swapplan"><b>${I.swap} ${esc(t('Swap it in my plan too'))}</b><span>${esc(t('Use the new exercise every time this day comes round.'))}</span></button>` : ''}
      <button class="opt" data-a="unit"><b>${esc(t('Switch this exercise to {u}', { u: unit === 'kg' ? 'lb' : 'kg' }))}</b><span>${esc(t('For machines or dumbbells marked in {u}. Ranks work the same.', { u: unit === 'kg' ? 'lb' : 'kg' }))}</span></button>
      ${i > 0 ? `<button class="opt" data-a="up"><b>${I.up} ${esc(t('Move up'))}</b></button>` : ''}
      ${i < w.ex.length - 1 ? `<button class="opt" data-a="down"><b>${I.down} ${esc(t('Move down'))}</b></button>` : ''}
      <button class="opt" data-a="info"><b>${I.book} ${esc(t('How to do it'))}</b></button>
      <button class="opt danger" data-a="rm"><b>${I.trash} ${esc(t('Remove from this workout'))}</b></button></div>`,
    onMount(sb, api) {
      sb.onclick = async (ev) => {
        const b = ev.target.closest('[data-a]'); if (!b) return;
        const a = b.dataset.a; api.close();
        if (a === 'swap' || a === 'swapplan') exPicker(ch, { title: t('Swap {ex}', { ex: exName(e.x) }), group: def.p[0], exclude: e.x, onPick: (x) => {
          if (a === 'swapplan') { const plan = ch.train.plan; const day = plan.cycle.find((dd) => dd.id === w.day); if (day) { const sl = day.slots.find((s) => s.x === e.x); if (sl) { sl.x = x; D.fire(D.saveTrain(ch, { plan: { ...plan, edited: true, by: isCoachSide(ch) ? 'coach' : plan.by || 'client' } }, { replacePlan: true }), t('Plan updated')); } } }
          const keep = { lo: e.lo, hi: e.hi, sets: e.sets };
          addExercise(ch, x, i); Object.assign(liveOf(ch).ex[i], keep); saveLive(ch, liveOf(ch)); rerender();
        } });
        else if (a === 'unit') { const to = unit === 'kg' ? 'lb' : 'kg'; for (const s of e.s) if (s.w !== '' && !isNaN(Number(s.w))) s.w = String(ST.showW(ST.fromUnit(Number(s.w), unit), to)); e.lb = to === 'lb'; e.sug = null; saveLive(ch, w); rerender(); }
        else if (a === 'up' || a === 'down') { const j = a === 'up' ? i - 1 : i + 1; [w.ex[i], w.ex[j]] = [w.ex[j], w.ex[i]]; saveLive(ch, w); rerender(); }
        else if (a === 'info') exSheet(ch, e.x);
        else if (a === 'rm') { if (e.s.some((s) => s.done) && !(await confirmBox(t('Remove {ex} and its finished sets?', { ex: exName(e.x) }), { ok: t('Remove'), danger: true }))) return; w.ex.splice(i, 1); saveLive(ch, w); rerender(); }
      };
    },
  });
};
ACTIONS['wk-date'] = () => {
  const ch = S.ch, w = liveOf(ch); if (!w) return;
  sheet({
    title: t('Workout date'),
    html: `<div class="stack"><p class="dim small" style="margin:0">${esc(t('Forgot to log a workout? Pick the day you trained (up to 60 days back).'))}</p>
      <input class="in" type="date" id="wd-d" min="${C.addDays(S.today, -60)}" max="${S.today}" value="${esc(w.d)}"><button class="btn primary block" id="wd-ok">${esc(t('Use this date'))}</button></div>`,
    onMount(el, api) { $('#wd-ok', el).onclick = () => { const v = $('#wd-d', el).value; if (C.isValidKey(v) && v <= S.today && v >= C.addDays(S.today, -60)) { w.d = v; saveLive(ch, w); api.close(); rerender(); } else toast(t('Pick a day in the last 60 days.'), true); }; },
  });
};
ACTIONS['wk-discard'] = async () => {
  const ch = S.ch, w = liveOf(ch); if (!w) return;
  if (!w.id) {
    const done = w.ex.reduce((a, e) => a + e.s.filter((s) => s.done).length, 0) + w.c.filter((c) => c.done).length;
    if (!(await confirmBox(done ? t('Discard this workout? Finished sets will be lost.') : t('Discard this workout? Nothing is saved yet.'), { ok: t('Yes, discard'), no: t('Keep training'), danger: true, title: t('Discard this workout') }))) return;
  }
  saveLive(ch, null); S.ui.rest = null; S.ui.hold = null; go(base(ch) + 'train');
};
ACTIONS['wk-finish'] = async () => {
  const ch = S.ch, w = liveOf(ch); if (!w) return;
  // take what's typed in the boxes even if ✓ wasn't tapped on the last set
  const ex = [];
  let unticked = 0;
  for (const e of w.ex) {
    const unit = e.lb ? 'lb' : 'kg', def = exDef(e.x); if (!def) continue;
    const sets = [];
    for (const s of e.s) {
      const r = Math.round(Number(s.r)); const wv = Number(s.w || 0);
      if (!s.done) { if (s.r !== '' && r >= 1) unticked++; continue; }
      if (!(r >= 1)) continue;
      const o = { w: Math.round(ST.fromUnit(isFinite(wv) ? wv : 0, unit) * 100) / 100, r };
      if (s.wu) o.wu = 1;
      sets.push(o);
    }
    if (sets.length) ex.push(e.lb ? { x: e.x, s: sets, lb: true } : { x: e.x, s: sets });
  }
  const cardio = [];
  for (const c of w.c) {
    if (c.done) { const v = CA.cleanCardio(c); if (v) cardio.push(v); } else if (c.touched && Number(c.min) > 0 && !(await confirmBox(t('{ex} has minutes typed but isn\'t ticked. Finish without it?', { ex: cName(c.k) }), { ok: t('Finish anyway') }))) return;
  }
  if (unticked && !(await confirmBox(tn(unticked, '{n} set has reps typed but isn\'t ticked. Finish without it?', '{n} sets have reps typed but aren\'t ticked. Finish without them?'), { ok: t('Finish anyway') }))) return;
  if (!ex.length && !cardio.length) {
    if (await confirmBox(t('No sets are ticked, so there is nothing to save. Discard this workout?'), { ok: t('Yes, discard'), no: t('Keep training'), danger: true })) { saveLive(ch, null); go(base(ch) + 'train'); }
    return;
  }
  const d = derive(ch); const before = d.tr;
  const plan = planOf(ch);
  const rec = { d: w.d, at: w.at, end: w.id ? (w.end || Date.now()) : Date.now(), name: w.name || 'Workout', ex, ...(cardio.length ? { c: cardio } : {}), bw: d.weight || null, goal: plan ? plan.days : null, by: ch.role };
  if (w.day) rec.day = w.day;
  const advance = !w.id && !!(plan && w.plan && w.day && P.nextDay(plan) && (P.nextDay(plan).id === w.day || (P.dayBase(w.day) && P.dayBase(w.day) === P.dayBase(P.nextDay(plan).id))));
  const id = w.id || D.newId();
  // what this workout earns (compare stats with and without it)
  const others = (ch.workouts || []).filter((x) => x.id !== id);
  const p = ch.profile, items = ch.items || [];
  const bwOn = (dd) => C.weightOn(p, items, dd);
  const after = ST.trainStats([...others, { ...rec, id }], p.sex, { bwOn, today: S.today, goalNow: plan ? plan.days : null });
  const prevStats = w.id ? ST.trainStats(others, p.sex, { bwOn, today: S.today, goalNow: plan ? plan.days : null }) : before;
  saveLive(ch, null); S.ui.rest = null;
  try { await D.saveWorkout(ch, { ...rec, id }, { advance }); } catch (e) { toast(D.errText(e), true); saveLive(ch, w); return; }
  go(base(ch) + 'train');
  if (w.id) { toast(t('Workout updated')); return; }
  const per = after.per[id] || { prs: [], ups: [], xp: 0 };
  const xpGain = after.xp - ((prevStats && prevStats.xp) || 0);
  const ups = per.ups.filter((u) => ST.tierOf(after.mus[u.g].score));
  const lines = [];
  if (per.prs.length) lines.push(`<div class="cel-h">${I.trophy} ${esc(tn(per.prs.length, '{n} new record', '{n} new records'))}</div><div class="cel-l">${per.prs.map((x) => `<span>${esc(exName(x))}: ${esc(setTxt(exDef(x), after.ex[x].set, unitOf(ch)))}</span>`).join('')}</div>`);
  if (ups.length) lines.push(`<div class="cel-h">${esc(t('Rank up'))}</div><div class="cel-l">${ups.map((u) => { const ti = ST.tierOf(after.mus[u.g].score); return `<span>${tierBadge(ti, 'xs')} ${esc(grpName(u.g))}: <b style="color:${ti.tier.color}">${esc(tierLabel(ti))}</b></span>`; }).join('')}</div>`);
  const pups = (per.pups || []).filter((u) => !ups.some((x) => x.g === partById(u.q).g));
  if (pups.length) lines.push(`<div class="cel-h">${esc(t('Catching up'))}</div><div class="cel-l">${pups.slice(0, 4).map((u) => { const ti = ST.tierOf(after.parts[u.q].score); return `<span>${tierBadge(ti, 'xs')} ${esc(partName(u.q))}: <b style="color:${ti.tier.color}">${esc(tierLabel(ti))}</b></span>`; }).join('')}</div>`);
  const firstRanks = Object.keys(after.mus).filter((g) => !(prevStats && prevStats.mus[g]));
  if (firstRanks.length) lines.push(`<div class="cel-h">${esc(tn(firstRanks.length, '{n} muscle ranked for the first time', '{n} muscles ranked for the first time'))}</div><div class="cel-l">${firstRanks.slice(0, 6).map((g) => { const ti = ST.tierOf(after.mus[g].score); return `<span>${tierBadge(ti, 'xs')} ${esc(grpName(g))}: <b style="color:${ti.tier.color}">${esc(tierLabel(ti))}</b></span>`; }).join('')}${firstRanks.length > 6 ? `<span class="dim">${esc(t('+{n} more', { n: firstRanks.length - 6 }))}</span>` : ''}</div>`);
  const ov = after.overall !== null ? ST.tierOf(after.overall) : null;
  if (ch.role === 'client') L.playFx('big');
  setTimeout(() => systemAlert({
    title: t('Workout complete'), extraClass: 'wkdone',
    bigHtml: `<div class="cel">${ov && per.sets ? tierBadge(ov, 'md') : ''}<div class="big c-blue">+${fmtN(Math.max(0, xpGain))} XP</div>${per.sets ? `<div class="dim small">${esc(t('{sets} sets · {vol} {u} lifted', { sets: per.sets, vol: fmtN(ST.toUnit(per.vol, unitOf(ch))), u: unitOf(ch) }))}</div>` : ''}${per.cMin ? `<div class="dim small">${esc(t('{n} min cardio · about {k} kcal', { n: per.cMin, k: fmtN(per.cKcal) }))}</div>` : ''}${lines.join('')}</div>`,
    text: isCoachSide(ch) ? t('Saved to {name}\'s log.', { name: p.name || t('your client') }) : after.week && plan && after.week.n === plan.days ? t('Weekly goal reached: {n} workouts this week!', { n: plan.days }) : t('Logged. Rest, eat your protein, and come back stronger.'),
    btn: t('Nice'),
  }), 250);
};

// ---------------------------------------------------------------------------
// sheets: workout detail, records, exercise info, muscle info, picker, library
// ---------------------------------------------------------------------------
ACTIONS['wk-all'] = () => { S.ui.wkAll = !S.ui.wkAll; rerender(); };
ACTIONS['wk-open'] = (el) => {
  const ch = S.ch, w = (ch.workouts || []).find((x) => x.id === el.dataset.id); if (!w) return;
  const d = derive(ch), p = (d.tr && d.tr.per[w.id]) || {}, unit = unitOf(ch);
  sheet({
    title: isCardioOnly(w) && !w.day ? w.c.map((c) => cName(c.k)).join(' + ') : dayName(w.name || 'Workout'),
    html: `<div class="stack"><p class="dim small" style="margin:0">${esc(fmtDate(w.d, { dow: true, year: true }))}${!isCardioOnly(w) && w.end && w.at ? ' · ' + esc(t('{n} min', { n: Math.max(1, Math.round((w.end - w.at) / 60000)) })) : ''}${p.sets ? ` · ${esc(tn(p.sets, '{n} set', '{n} sets'))}` : ''} · ${esc(t('{n} XP', { n: p.xp || 0 }))}${w.by === 'coach' && !isCoachSide(ch) ? ' · ' + esc(t('logged by coach')) : ''}</p>
      ${w.ex.map((e) => { const def = exDef(e.x); const u = e.lb ? 'lb' : unit; return `<div class="wkd"><b>${esc(exName(e.x))}${(p.prs || []).includes(e.x) ? ` <span class="pr">${I.trophy} ${esc(t('Record'))}</span>` : ''}</b><small>${e.s.map((s) => `${s.wu ? 'W ' : ''}${esc(setTxt(def, s, u))}`).join(' · ')}</small></div>`; }).join('')}
      ${(w.c || []).map((c) => `<div class="wkd"><b>${esc(cName(c.k))}</b><small>${[cardioTxt(c), t((CA.EFFORTS.find((e) => e.id === c.ef) || CA.EFFORTS[1]).name), ['run', 'walk'].includes(c.k) && CA.pace(c) ? t('{p} per km', { p: CA.pace(c) }) : '', t('about {n} kcal', { n: fmtN(CA.cardioKcal(c, C.weightOn(ch.profile, ch.items || [], w.d) || w.bw)) })].filter(Boolean).map(esc).join(' · ')}</small></div>`).join('')}
      <div class="grid2"><button class="btn" id="wd-edit">${I.edit} ${esc(t('Edit'))}</button><button class="btn danger" id="wd-del">${I.trash} ${esc(t('Delete'))}</button></div></div>`,
    onMount(sb, api) {
      $('#wd-edit', sb).onclick = () => {
        if (liveOf(ch)) { toast(t('Finish or discard the workout in progress first.'), true); return; }
        api.close();
        if (isCardioOnly(w) && w.c.length === 1) { cardioSheet(ch, w); return; }
        saveLive(ch, { c: (w.c || []).map((c) => ({ k: c.k, min: String(c.min), km: c.km ? String(c.km) : '', ef: c.ef, done: true })), id: w.id, uid: ch.uid, d: w.d, at: w.at, end: w.end, day: w.day || null, name: w.name, plan: false, ex: w.ex.filter((e) => exDef(e.x)).map((e) => { const u = e.lb ? 'lb' : 'kg'; return { x: e.x, lb: !!e.lb, s: e.s.map((s) => ({ w: String(ST.showW(s.w, u)), r: String(s.r), done: true, wu: !!s.wu })) }; }) });
        go(base(ch) + 'workout');
      };
      $('#wd-del', sb).onclick = async () => { if (await confirmBox(t('Delete this workout? Ranks and XP are worked out again without it.'), { ok: t('Delete'), danger: true })) { api.close(); D.deleteWorkout(ch, w); } };
    },
  });
};
ACTIONS['wk-records'] = () => {
  const ch = S.ch, d = derive(ch), tr = d.tr, unit = unitOf(ch); if (!tr) return;
  const rows = Object.entries(tr.ex).sort((a, b) => b[1].score - a[1].score);
  sheet({ title: t('Personal records'), html: `<div class="stack">${rows.map(([x, r]) => { const def = exDef(x); const rk = ST.rankable(def); const ti = ST.tierOf(r.score); return `<button class="rec" data-x="${esc(x)}">${rk ? tierBadge(ti, 'xs') : `<span class="eqi">${def.hold ? I.timer : I.trophy}</span>`}<span class="grow"><b>${esc(exName(x))}</b><small>${esc(setTxt(def, r.set, unit))}${oneRep(def, r.v) ? ' · ' + esc(t('≈ {kg} for 1 rep', { kg: wTxt(r.v, unit) })) : ''} · ${esc(fmtDate(r.d, { rel: true }))}</small></span>${rk ? `<span class="small" style="color:${ti.tier.color}">${esc(tierLabel(ti))}</span>` : `<span class="small dim">${esc(def.hold ? t('Longest hold') : t('Your best'))}</span>`}</button>`; }).join('')}</div>`, onMount(sb) { sb.onclick = (e) => { const b = e.target.closest('[data-x]'); if (b) exSheet(ch, b.dataset.x); }; } });
};
ACTIONS['ex-info'] = (el) => exSheet(S.ch, el.dataset.x);
ACTIONS['ex-library'] = () => exPicker(S.ch, { title: t('Exercise library'), browse: true, onPick: (x) => exSheet(S.ch, x) });
/** How to do it, which muscles, your best, the next standard to beat, and your history. */
export function exSheet(ch, x) {
  const def = exDef(x); if (!def || !ch) return;
  const d = ch.profile ? derive(ch) : null, tr = d && d.tr, unit = unitOf(ch), sex = sexOf(ch);
  const best = tr && tr.ex[x];
  const bw = d ? d.weight : null;
  const thr = ST.standards(def, sex, bw);
  const cur = best ? best.score : 0;
  const nextI = Math.min(4, Math.floor(cur)); // next standard index to beat
  const lvl = ['Warrior', 'Knight', 'Hero', 'Legend', 'Demigod'];
  let hist = tr ? tr.list.filter((w) => w.ex.some((e) => e.x === x)).map((w) => { const e = w.ex.find((y) => y.x === x); let b = 0; for (const s of ST.workSets(e)) b = Math.max(b, ST.setValue(def, s, sex, C.weightOn(ch.profile, ch.items, w.d) || bw).v); return { d: w.d, v: b }; }).filter((h) => h.v > 0) : [];
  const rk = ST.rankable(def), plain = def.hold || def.bw || (def.custom && def.kind !== 'w'); // plain = chart the number itself
  if (def.custom && def.kind === 'w' && hist.some((h) => h.v < 1)) hist = []; // mixed weighted and unweighted sets: no fair line
  const own = def.custom && !def.pending;
  const need = (i) => {
    if (!thr) return '';
    if (def.bw) { const reps = def.bw.reps[sex === 'female' ? 'f' : 'm'][i]; return t('{n} reps at body weight', { n: reps }); }
    const kg1 = thr[i]; const r8 = kg1 / (1 + 8 / 30);
    return t('{one} for 1 rep, or {eight} for 8', { one: wTxt(kg1, unit), eight: wTxt(r8, unit) });
  };
  sheet({
    title: exName(x),
    html: `<div class="stack exs">
      <div class="exhero"><div class="exmap">${bodySvg(sex, 'front', (q) => (def.pp.includes(q) ? 'var(--acc)' : def.sp.includes(q) ? 'rgba(var(--acc-rgb),.38)' : null), { tap: false })}${bodySvg(sex, 'back', (q) => (def.pp.includes(q) ? 'var(--acc)' : def.sp.includes(q) ? 'rgba(var(--acc-rgb),.38)' : null), { tap: false })}</div>
      <div class="exmus"><span class="dim small">${esc(t((EQUIP.find((q) => q.id === def.eq) || {}).name || ''))}</span><b>${esc(mainNames(def))}</b>${def.sp.length ? `<span class="dim small">${esc(t('Also: {list}', { list: def.sp.map(partName).join(', ') }))}</span>` : ''}${def.ph ? `<span class="hint">${esc(t('Log the weight of ONE dumbbell (or one cable side).'))}</span>` : ''}${def.bw ? `<span class="hint">${esc(t('Log extra weight (a belt or vest) as plus, machine help as minus. Body weight is counted for you.'))}</span>` : ''}</div></div>
      ${def.how.length ? `<div><h4 class="regh">${esc(t('How to do it'))}</h4><ol class="how">${def.how.map((h) => `<li>${esc(t(h))}</li>`).join('')}</ol></div>` : ''}
      ${def.hold ? `<p class="hint" style="margin:0">${esc(t('A timed hold: log the seconds. It gets records, not a strength rank.'))}</p>` : ''}
      ${own ? `<div class="ownex"><p class="hint" style="margin:0">${esc(t('Your own exercise. It gets records from your own best, not a strength rank.'))}</p><div class="grid2"><button class="btn" id="ox-edit">${I.edit} ${esc(t('Edit'))}</button><button class="btn ghost" id="ox-del">${I.trash} ${esc(t('Remove'))}</button></div></div>` : ''}
      ${best ? `<div class="exbest">${rk ? tierBadge(ST.tierOf(best.score)) : `<span class="eqi">${def.hold ? I.timer : I.trophy}</span>`}<span class="grow"><b>${esc(t('Your best: {set}', { set: setTxt(def, best.set, unit) }))}</b><small>${rk ? esc(tierLabel(ST.tierOf(best.score))) + ' · ' : ''}${esc(fmtDate(best.d, { rel: true }))}${oneRep(def, best.v) ? ' · ' + esc(t('≈ {kg} for 1 rep', { kg: wTxt(best.v, unit) })) : ''}</small></span></div>` : `<p class="dim small" style="margin:0">${esc(t('Not logged yet.'))}</p>`}
      ${thr ? `<div><h4 class="regh">${esc(t('Standards for you'))}</h4><div class="stds">${lvl.map((nm, i) => { const ti = ST.TIERS[i + 1]; const got = cur >= i + 1; return `<div class="${got ? 'got' : i === nextI && !got ? 'nx' : ''}"><i style="--tc:${ti.color}"></i><b style="color:${ti.color}">${esc(t(nm))}</b><span>${esc(need(i))}</span>${got ? I.check : ''}</div>`; }).join('')}</div>
        <p class="hint" style="margin:6px 0 0">${esc(t('For {sex}, {kg} body weight. Heavier people need more, lighter people less.', { sex: sex === 'female' ? t('women') : t('men'), kg: bw ? `${fmtN(bw, 1)} kg` : '–' }))}</p></div>` : ''}
      ${hist.length >= 2 ? `<div><h4 class="regh">${esc(def.hold ? t('Longest hold (seconds)') : def.custom && def.kind === 'r' ? t('Most reps') : def.bw ? t('Progress (strength score)') : t('Estimated 1-rep max'))}</h4><div class="chart" id="ex-chart" style="height:170px"></div></div>` : ''}
    </div>`,
    onMount(sb, api) {
      const el = $('#ex-chart', sb);
      if (el) lineChart(el, [{ color: 'var(--acc)', dots: true, label: t('Best set'), pts: hist.map((h) => ({ x: h.d, y: plain ? Math.floor(h.v) : ST.showW(h.v, unit) })) }], { unit: def.hold ? t('s') : plain ? '' : unit, dp: 0 });
      const ed = $('#ox-edit', sb); if (ed) ed.onclick = () => { api.close(); ownExSheet(ch, { id: x }); };
      const dl = $('#ox-del', sb); if (dl) dl.onclick = async () => {
        if (!(await confirmBox(t('Remove {ex} from the exercise list? Workouts you already logged keep it.', { ex: exName(x) }), { ok: t('Remove'), danger: true }))) return;
        const c = cleanCustom(x, (ch.train.custom || {})[x]); if (!c) return;
        api.close(); D.fire(D.saveCustom(ch, x, { ...c, del: 1 }), t('Removed from the list'));
      };
    },
  });
}
ACTIONS.muscle = (el) => muscleSheet(S.ch, el.dataset.g);
/** Exercises that mainly train a part, the most direct ones first. */
const buildsFor = (q) => EXERCISES.filter((e) => e.pp.includes(q) && ST.rankable(e)).sort((a, b) => a.pp.length - b.pp.length);
/** One part: its rank, where it sits, and what trains it. The chips switch to the other parts of the same muscle. */
function muscleSheet(ch, id) {
  const P0 = partById(id) || partsOf(id)[0]; if (!ch || !P0) return;
  const sib = partsOf(P0.g), tr = derive(ch).tr, sex = sexOf(ch), unit = unitOf(ch);
  const body = (q) => {
    const m = tr && tr.parts[q]; const ti = m ? ST.tierOf(m.score) : null, col = ti ? ti.tier.color : 'var(--acc)';
    const next = ti && ti.i < 6 ? ST.tierOf(ST.nextStepScore(m.score) + 1e-9) : null;
    const best = m ? tr.ex[m.x] : null;
    const main = buildsFor(q).slice(0, 8);
    const side = ['front', 'back'].filter((v) => BODY[sex][v].m[q]);
    return `${sib.length > 1 ? `<div class="chips" role="tablist" aria-label="${esc(grpName(P0.g))}">${sib.map((x) => `<button type="button" role="tab" aria-selected="${x.id === q}" class="chip sm ${x.id === q ? 'on' : ''}" data-q="${x.id}">${esc(partName(x.id))}</button>`).join('')}</div>` : ''}
      <div class="mhero">${tierBadge(ti, 'md')}<div class="grow"><span class="dim small">${esc(t(partById(q).desc))}</span><b class="tname" style="color:${ti ? ti.tier.color : 'var(--dim)'}">${esc(tierLabel(ti))}</b>
        ${ti && next ? `<span class="meter tm" style="--tc:${ti.tier.color}"><i style="width:${Math.round(ti.frac * 100)}%"></i></span><span class="dim small">${esc(t('{pct}% of the way to {next}', { pct: Math.round(ti.frac * 100), next: tierLabel(next) }))}</span>` : ''}
        ${best ? `<span class="small">${esc(t('From {ex}: {set}', { ex: exName(m.x), set: setTxt(exDef(m.x), best.set, unit) }))}${exDef(m.x).pp.includes(q) ? '' : ' ' + esc(t('(helper muscle: 85% of that lift\'s score)'))}</span>` : `<span class="dim small">${esc(t('Do any exercise below to get a rank.'))}</span>`}</div></div>
      <div class="exmap sm">${side.map((v) => bodySvg(sex, v, (x) => (x === q ? col : null), { tap: false })).join('')}</div>
      <h4 class="regh">${esc(t('Best exercises for it'))}</h4>
      ${main.map((e) => { const b = tr && tr.ex[e.id]; const et = b ? ST.tierOf(b.score) : null; return `<button class="rec" data-x="${esc(e.id)}">${tierBadge(et, 'xs')}<span class="grow"><b>${esc(exName(e.id))}</b><small>${esc(b ? t('Best: {set}', { set: setTxt(e, b.set, unit) }) : t((EQUIP.find((x) => x.id === e.eq) || {}).name || ''))}</small></span>${I.right}</button>`; }).join('')}`;
  };
  sheet({
    title: sib.length > 1 ? grpName(P0.g) : partName(P0.id),
    html: `<div class="stack" id="ms-b">${body(P0.id)}</div>`,
    onMount(sb) { sb.onclick = (e) => { const c = e.target.closest('[data-q]'); if (c) { $('#ms-b', sb).innerHTML = body(c.dataset.q); return; } const b = e.target.closest('[data-x]'); if (b) exSheet(ch, b.dataset.x); }; },
  });
}
/**
 * 1.14 own exercise: name, how it's logged, equipment and up to 3 main muscles. Saved in the client's
 * meta/train (the coach can add one for a client too). Shown exactly as typed, never translated.
 */
export function ownExSheet(ch, { id = null, name = '', group = '', onSaved = null } = {}) {
  if (!ch) return;
  const map = (ch.train && ch.train.custom) || {};
  const cur = id ? cleanCustom(id, map[id]) : null;
  if (!id && customsOf(map).length >= CUSTOM_MAX) { toast(t('You have {n} own exercises, the most there can be. Remove one you no longer use first.', { n: CUSTOM_MAX }), true); return; }
  const st = { n: cur ? cur.n : name.slice(0, 40), k: cur ? cur.k : 'w', eq: cur ? cur.eq : 'machine', p: cur ? cur.p.slice() : (group ? [group] : []) };
  const eqName = (q) => (q === 'other' ? t('Other') : t((EQUIP.find((x) => x.id === q) || {}).name || q));
  const kinds = [['w', t('Weight × reps'), t('Machines, dumbbells, cables…')], ['r', t('Body-weight reps'), t('Reps without added weight (you can still add some)')], ['t', t('Hold for time'), t('Logged in seconds, like a plank')]];
  sheet({
    title: cur ? t('Edit your exercise') : t('Add your own exercise'),
    html: `<div class="stack">
      <div class="f"><label class="ppq" for="ox-n">${esc(t('Name'))}</label><input class="in" id="ox-n" maxlength="40" autocomplete="off" value="${esc(st.n)}" placeholder="${esc(t('e.g. Glute drive machine'))}"></div>
      <div class="f"><span class="ppq">${esc(t('How do you log it?'))}</span><div class="stack" id="ox-k">${kinds.map(([v, n, d]) => `<button class="opt ${st.k === v ? 'on' : ''}" data-v="${v}"><b>${esc(n)}</b><span>${esc(d)}</span></button>`).join('')}</div>${cur ? `<span class="hint">${esc(t('Changing this later makes old and new sets hard to compare.'))}</span>` : ''}</div>
      <div class="f"><span class="ppq">${esc(t('Equipment'))}</span><div class="chips" id="ox-eq">${CUSTOM_EQUIP.map((q) => `<button class="chip sm ${st.eq === q ? 'on' : ''}" data-v="${q}">${esc(eqName(q))}</button>`).join('')}</div></div>
      <div class="f"><span class="ppq">${esc(t('Main muscles (up to 3)'))}</span><div class="chips" id="ox-p">${GROUPS.map((g) => `<button class="chip sm ${st.p.includes(g.id) ? 'on' : ''}" data-v="${g.id}">${esc(mt(g.name))}</button>`).join('')}</div></div>
      <p class="hint" style="margin:0">${esc(t('Your own exercises get records from your own best. They don\'t count towards muscle ranks, because there is no standard to compare them with.'))}</p>
      </div><div class="sfoot"><p class="err hide" id="ox-err"></p><button class="btn primary block" id="ox-save">${esc(cur ? t('Save changes') : t('Add exercise'))}</button></div>`,
    onMount(el, api) {
      const pick = (sel, key, multi = false) => { $(sel, el).onclick = (e) => {
        const b = e.target.closest('[data-v]'); if (!b) return; const v = b.dataset.v;
        if (multi) { if (st[key].includes(v)) st[key] = st[key].filter((x) => x !== v); else if (st[key].length < 3) st[key].push(v); else { toast(t('Pick up to 3 main muscles.'), true); return; } }
        else st[key] = v;
        $$(`${sel} [data-v]`, el).forEach((x) => x.classList.toggle('on', multi ? st[key].includes(x.dataset.v) : x.dataset.v === st[key]));
      }; };
      pick('#ox-k', 'k'); pick('#ox-eq', 'eq'); pick('#ox-p', 'p', true);
      const err = (m) => { const e = $('#ox-err', el); e.textContent = m; e.classList.remove('hide'); };
      $('#ox-save', el).onclick = () => {
        let n = $('#ox-n', el).value.replace(/\s+/g, ' ').trim();
        if (/^[a-z]/.test(n)) n = n[0].toUpperCase() + n.slice(1); // "glute drive" → "Glute drive", like the library
        if (!n) { err(t('Give it a name.')); $('#ox-n', el).focus(); return; }
        const low = n.toLowerCase();
        const lib = EXERCISES.find((e) => e.name.toLowerCase() === low || t(e.name).toLowerCase() === low);
        if (lib) { err(t('That one is already in the list as {ex}. Use it instead, so it counts towards your ranks.', { ex: exName(lib.id) })); return; }
        if (customsOf(map).some((c) => c.id !== id && c.name.toLowerCase() === low)) { err(t('You already have an exercise with this name.')); return; }
        if (!st.p.length) { err(t('Pick at least one main muscle.')); return; }
        const nid = id || newCustomId();
        const def = cleanCustom(nid, { n, k: st.k, eq: st.eq, p: st.p, at: cur && cur.at ? cur.at : Date.now() });
        if (!def) { err(t('Something is wrong with this exercise. Check the name.')); return; }
        api.close();
        D.fire(D.saveCustom(ch, nid, def), cur ? t('Saved') : t('Added {ex}', { ex: n }));
        if (onSaved) onSaved(nid);
      };
      if (!st.n) setTimeout(() => { const i = $('#ox-n', el); if (i) i.focus(); }, 50);
    },
  });
}
/** Search + muscle filter. browse = library (tap opens info); otherwise tap picks. */
export function exPicker(ch, { title, group = '', exclude = '', onPick, browse = false }) {
  const st = { q: '', g: group, p: '' };
  const s = sheet({
    title,
    html: `<div class="stack"><input class="in" id="xp-q" placeholder="${esc(t('Search exercises'))}" autocomplete="off">
      <div class="chips xpg" id="xp-g"><button class="chip sm ${!st.g ? 'on' : ''}" data-g="">${esc(t('All'))}</button>${GROUPS.map((x) => `<button class="chip sm ${st.g === x.id ? 'on' : ''}" data-g="${x.id}">${esc(mt(x.name))}</button>`).join('')}</div>
      <div class="chips xpg xpp hide" id="xp-p"></div><div id="xp-list" class="xplist"></div></div>`,
    onMount(sb, api) {
      const list = $('#xp-list', sb);
      const drawP = () => { const ps = st.g ? partsOf(st.g) : [], el = $('#xp-p', sb); el.classList.toggle('hide', ps.length < 2); el.innerHTML = ps.length < 2 ? '' : [{ id: '' }, ...ps].map((x) => `<button class="chip sm ${st.p === x.id ? 'on' : ''}" data-p="${x.id}">${esc(x.id ? partName(x.id) : t('All parts'))}</button>`).join(''); };
      $('#xp-p', sb).onclick = (e) => { const b = e.target.closest('[data-p]'); if (!b) return; st.p = b.dataset.p; drawP(); draw(); };
      const draw = () => {
        const own = customsOf(ch && ch.train && ch.train.custom);
        const rows = searchExercises(st.q, { group: st.g, part: st.p, th: isTh() ? (n) => t(n) : null, extra: own }).filter((e) => e.id !== exclude);
        const tr = ch && ch.profile ? derive(ch).tr : null;
        list.innerHTML = rows.map((e) => { const b = tr && tr.ex[e.id]; return `<button class="rec" data-x="${esc(e.id)}"><span class="eqi eq-${esc(e.eq)}" aria-hidden="true">${e.hold ? I.timer : I.dumbbell}</span><span class="grow"><b>${esc(exName(e.id))}</b><small>${e.custom ? `<span class="owntag">${esc(t('Yours'))}</span> ` : ''}${esc(mainNames(e))}${e.s.length ? ' · ' + esc(t('also {list}', { list: e.s.map(grpName).join(', ') })) : ''}${e.hold ? ' · ' + esc(t('timed hold')) : ''}</small></span>${b && ST.rankable(e) ? tierBadge(ST.tierOf(b.score), 'xs') : ''}${browse ? I.right : I.plus}</button>`; }).join('') || `<div class="empty">${esc(t('No exercise found.'))}</div>`;
        list.insertAdjacentHTML('beforeend', `<button class="wkmode" data-own="1" style="margin-top:10px">${I.plus}<span>${esc(st.q.trim() && !rows.length ? t('Can\'t find it? Add "{name}" as your own exercise', { name: st.q.trim().slice(0, 40) }) : t('Can\'t find it? Add your own exercise'))}</span>${I.right}</button>`);
      };
      $('#xp-q', sb).oninput = (e) => { st.q = e.target.value; draw(); };
      $('#xp-g', sb).onclick = (e) => { const b = e.target.closest('[data-g]'); if (!b) return; st.g = b.dataset.g; st.p = ''; drawP(); $$('#xp-g .chip', sb).forEach((x) => x.classList.toggle('on', x === b)); draw(); };
      list.onclick = (e) => {
        if (e.target.closest('[data-own]')) { const none = !list.querySelector('[data-x]'); api.close(); ownExSheet(ch, { name: none ? st.q.trim() : '', group: st.g, onSaved: (x) => (browse ? exSheet(ch, x) : onPick(x)) }); return; }
        const b = e.target.closest('[data-x]'); if (!b) return; if (!browse) api.close(); onPick(b.dataset.x);
      };
      drawP(); draw();
    },
  });
  return s;
}

// ---------------------------------------------------------------------------
// PLAN: pick (by days, experience, time) and edit
// ---------------------------------------------------------------------------
ACTIONS['plan-pick'] = () => planPicker(S.ch);
export function planPicker(ch) {
  const cur = planOf(ch);
  const st = { days: cur ? cur.days : 3, level: cur ? cur.level : 'some', len: cur ? cur.len : 60, focus: cur ? cur.focus || 'bal' : 'bal', wd: cur && cur.wd.length ? cur.wd.slice() : P.defaultWeekdays(cur ? cur.days : 3) };
  const sex = sexOf(ch);
  const s = sheet({ title: t('Choose a workout plan'), html: '<div id="pp-body"></div>' });
  const draw = () => {
    const el = $('#pp-body', s.el);
    const opts = P.options(st.days, st.level);
    el.innerHTML = `<div class="stack">
      ${isCoachSide(ch) ? '' : `<button class="wkmode" id="pp-wiz">${I.dumbbell}<span>${esc(t('Not sure? Answer 5 quick questions instead'))}</span>${I.right}</button>`}
      <div class="f"><span class="ppq">${esc(t('How many days a week can you train?'))}</span><div class="chips" id="pp-days">${[2, 3, 4, 5, 6].map((n) => `<button class="chip ${st.days === n ? 'on' : ''}" data-v="${n}">${esc(tn(n, '{n} day', '{n} days'))}</button>`).join('')}</div></div>
      <div class="f"><span class="ppq">${esc(t('Which days?'))} <span class="dim small">${esc(t('(for reminders; you can still train any day)'))}</span></span><div class="chips" id="pp-wd">${[1, 2, 3, 4, 5, 6, 0].map((x) => `<button class="chip sm ${st.wd.includes(x) ? 'on' : ''}" data-v="${x}">${esc(wdName(x))}</button>`).join('')}</div>
        ${st.wd.length !== st.days ? `<span class="hint c-amber">${esc(t('You picked {a} days; your plan has {b}.', { a: st.wd.length, b: st.days }))}</span>` : ''}</div>
      <div class="f"><span class="ppq">${esc(t('Gym experience'))}</span><div class="stack" id="pp-lv">${P.LEVELS.map((l) => `<button class="opt ${st.level === l.id ? 'on' : ''}" data-v="${l.id}"><b>${esc(t(l.name))}</b><span>${esc(t(l.desc))}</span></button>`).join('')}</div></div>
      <div class="f"><span class="ppq">${esc(t('Time per session'))}</span><div class="chips" id="pp-len">${P.LENGTHS.map((n) => `<button class="chip ${st.len === n ? 'on' : ''}" data-v="${n}">${esc(t('{n} min', { n }))}</button>`).join('')}</div></div>
      <div class="f"><span class="ppq">${esc(t('Focus'))}</span><div class="chips" id="pp-focus">${P.FOCUS.map((f) => `<button class="chip ${st.focus === f.id ? 'on' : ''}" data-v="${f.id}">${esc(t(f.name))}</button>`).join('')}</div></div>
      <h4 class="regh" style="margin-top:6px">${esc(t('Plans for {n} days a week', { n: st.days }))}</h4>
      ${opts.map((id, k) => {
        const ty = TYPE(id); const plan = P.buildPlan({ type: id, days: st.days, level: st.level, len: st.len, wd: st.wd, sex, focus: st.focus });
        return `<div class="plancard ${k === 0 ? 'best' : ''}"><div class="pc-t">
          ${k === 0 ? `<span class="pc-rec">${esc(t('Recommended'))}</span>` : ''}<b>${esc(t(ty.name))}</b><span class="dim small">${esc(t(P.fitNote(id, st.days, st.level), { n: st.days }))}</span>
          <p class="small" style="margin:6px 0">${esc(t(ty.what))}</p>
          <span class="dim small">${plan.cycle.map((dd) => esc(dayName(dd.name))).join(' → ')}</span>
          <button class="btn ${k === 0 ? 'primary' : ''} block sm" data-pick="${id}" style="margin-top:10px">${esc(t('Use {plan}', { plan: t(ty.short) }))}</button></div></div>`;
      }).join('')}
      <p class="hint">${esc(t('Every plan is built from gym basics: big compound lifts first, then smaller muscles. Add weight when you hit the top of the rep range on every set.'))}</p></div>`;
    const pick = (id, key, num = true) => { const b = $(`#${id}`, el); if (!b) return; b.onclick = (e) => { const x = e.target.closest('[data-v]'); if (!x) return; const v = num ? Number(x.dataset.v) : x.dataset.v; if (key === 'wd') { st.wd = st.wd.includes(v) ? st.wd.filter((y) => y !== v) : [...st.wd, v].sort((a, b2) => ((a + 6) % 7) - ((b2 + 6) % 7)); } else { st[key] = v; if (key === 'days') st.wd = P.defaultWeekdays(v); } draw(); }; };
    pick('pp-days', 'days'); pick('pp-wd', 'wd'); pick('pp-lv', 'level', false); pick('pp-len', 'len'); pick('pp-focus', 'focus', false);
    const wz = $('#pp-wiz', el); if (wz) wz.onclick = () => { s.close(); planWizard(ch); };
    el.querySelectorAll('[data-pick]').forEach((b) => { b.onclick = async () => {
      if (cur && cur.edited && cur.by === 'coach' && !isCoachSide(ch) && !(await confirmBox(t('{coach} adjusted your current plan. A new plan replaces those changes. Continue?', { coach: (S.coachCard && S.coachCard.name) || t('Your coach') }), { ok: t('Replace plan') }))) return;
      const plan = { ...P.buildPlan({ type: b.dataset.pick, days: st.days, level: st.level, len: st.len, wd: st.wd, sex, focus: st.focus }), by: ch.role, at: Date.now() };
      s.close();
      await D.saveTrain(ch, { plan }, { replacePlan: true });
      if (isCoachSide(ch)) D.queuePush(ch, 'plan');
      toast(t('Plan set: {plan}', { plan: t(TYPE(plan.type).name) }));
      rerender();
    }; });
  };
  draw();
}
ACTIONS['plan-edit'] = () => planEditor(S.ch);
/**
 * Coach (or the client, for a plan they picked) changes days, exercises, sets, reps and cardio. 1.15: one day at a
 * time behind day buttons, whole days can be added, copied, moved and removed, and Save is always in reach.
 */
export function planEditor(ch) {
  const cur = planOf(ch); if (!cur) return;
  const pl = JSON.parse(JSON.stringify(cur));
  let at = S.ui.dayPick && S.ui.dayPick.uid === ch.uid ? Math.max(0, pl.cycle.findIndex((d) => d.id === S.ui.dayPick.id)) : 0;
  const shape = () => JSON.stringify(pl.cycle), was = shape();
  const nextId = (P.nextDay(pl) || {}).id;
  const s = sheet({
    title: t('Edit plan'), html: '<div class="pedays" id="pe-days" role="tablist"></div><div id="pe-body"></div><div class="sfoot"><p class="err hide" id="pe-err"></p><button class="btn primary block" id="pe-save"></button></div>',
    guard: async () => shape() === was || confirmBox(t('Close without saving your changes?'), { ok: t('Close without saving'), no: t('Keep editing'), danger: true }),
  });
  const root = s.el, errEl = $('#pe-err', root);
  const err = (m) => { errEl.textContent = m; errEl.classList.toggle('hide', !m); };
  const draw = ({ top = false } = {}) => {
    at = Math.max(0, Math.min(pl.cycle.length - 1, at));
    const di = at, dd = pl.cycle[di], el = $('#pe-body', root), cs = dd.c || [];
    err('');
    $('#pe-days', root).innerHTML = `${pl.cycle.map((d, i) => `<button type="button" role="tab" aria-selected="${i === di}" class="${i === di ? 'on' : ''}" data-day="${i}">${esc(dayName(d.name))}</button>`).join('')}<button type="button" class="add" data-a="day-add">${I.plus}${esc(t('Add day'))}</button>`;
    el.innerHTML = `<section class="peday"><label class="f"><span>${esc(t('Day name'))}</span><input class="in" data-dn="${di}" value="${esc(dayName(dd.name))}" maxlength="40"></label>
      <div class="petools">${di > 0 ? `<button type="button" data-a="day-left">${I.left}<span>${esc(t('Move earlier'))}</span></button>` : ''}${di < pl.cycle.length - 1 ? `<button type="button" data-a="day-right">${I.right}<span>${esc(t('Move later'))}</span></button>` : ''}<button type="button" data-a="day-copy">${I.copy}<span>${esc(t('Copy day'))}</span></button>${pl.cycle.length > 1 ? `<button type="button" class="rm" data-a="day-rm">${I.trash}<span>${esc(t('Remove day'))}</span></button>` : ''}</div>
      ${dd.slots.map((sl, si) => `<div class="peslot"><div class="perow"><button class="pex" data-a="swap" data-s="${si}"><b>${esc(exName(sl.x))}</b><small>${esc(exDef(sl.x).p.map(grpName).join(', '))} · ${esc(t('tap to swap'))}</small></button>
        <span class="pemv">${si > 0 ? `<button data-a="up" data-s="${si}" aria-label="${esc(t('Move up'))}">${I.up}</button>` : ''}<button data-a="rm" data-s="${si}" aria-label="${esc(t('Remove {ex}', { ex: exName(sl.x) }))}">${I.trash}</button></span></div>
        <div class="pectl"><span class="stepper"><button data-a="sets-" data-s="${si}" aria-label="${esc(t('Fewer sets'))}">${I.minus}</button><b>${esc(tn(sl.sets, '{n} set', '{n} sets'))}</b><button data-a="sets+" data-s="${si}" aria-label="${esc(t('More sets'))}">${I.plus}</button></span>
        <span class="reps"><input class="in" type="number" inputmode="numeric" min="1" max="${repMax(sl.x)}" data-lo="${di}-${si}" value="${sl.lo}" aria-label="${esc(holdish(sl.x) ? t('Fewest seconds') : t('Lowest reps'))}">–<input class="in" type="number" inputmode="numeric" min="1" max="${repMax(sl.x)}" data-hi="${di}-${si}" value="${sl.hi}" aria-label="${esc(holdish(sl.x) ? t('Most seconds') : t('Highest reps'))}"> ${esc(holdish(sl.x) ? t('s') : t('reps'))}</span></div></div>`).join('')}
      ${cs.map((c, ci) => `<div class="peslot"><div class="perow"><div class="pex"><b>${I.run} ${esc(cName(c.k))}</b><small>${esc(t('Cardio'))}</small></div><span class="pemv"><button data-a="crm" data-s="${ci}" aria-label="${esc(t('Remove {ex}', { ex: cName(c.k) }))}">${I.trash}</button></span></div>
        <div class="pectl"><span class="stepper"><button data-a="min-" data-s="${ci}" aria-label="${esc(t('5 minutes less'))}">${I.minus}</button><b>${esc(t('{n} min', { n: c.min }))}</b><button data-a="min+" data-s="${ci}" aria-label="${esc(t('5 minutes more'))}">${I.plus}</button></span></div></div>`).join('')}
      ${!dd.slots.length && !cs.length ? `<p class="dim small" style="margin:4px 0">${esc(t('This day is empty. Add an exercise or cardio below.'))}</p>` : `<p class="hint" style="margin:2px 0 0">${esc(dayParts(dd, cur.len).join(' · '))}</p>`}
      <div class="grid2"><button class="btn sm" data-a="add">${I.plus} ${esc(t('Add exercise'))}</button><button class="btn sm" data-a="cadd">${I.run} ${esc(t('Add cardio'))}</button></div></section>`;
    $('#pe-save', root).textContent = shape() === was ? t('Done') : t('Save plan');
    if (top) root.scrollTop = 0;
    const on = $('#pe-days .on', root); if (on) { const r = on.parentElement; r.scrollLeft = Math.max(0, on.offsetLeft - r.clientWidth / 2 + on.offsetWidth / 2); }
  };
  root.oninput = (e) => {
    const x = e.target;
    if (x.dataset.dn !== undefined) { pl.cycle[at].name = x.value.slice(0, 40); const b = $(`#pe-days [data-day="${at}"]`, root); if (b) b.textContent = x.value || '…'; }
    if (x.dataset.lo) { const [di, si] = x.dataset.lo.split('-').map(Number); pl.cycle[di].slots[si].lo = Number(x.value); }
    if (x.dataset.hi) { const [di, si] = x.dataset.hi.split('-').map(Number); pl.cycle[di].slots[si].hi = Number(x.value); }
    $('#pe-save', root).textContent = shape() === was ? t('Done') : t('Save plan');
  };
  const full = () => { if (pl.cycle.length < P.DAYS_MAX) return false; toast(t('{n} days per plan at most.', { n: P.DAYS_MAX }), true); return true; };
  const insert = (d) => { pl.cycle.splice(at + 1, 0, d); at++; draw({ top: true }); };
  root.onclick = async (e) => {
    const tab = e.target.closest('[data-day]'); if (tab) { at = Number(tab.dataset.day); draw({ top: true }); return; }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const si = Number(b.dataset.s), day = pl.cycle[at], a = b.dataset.a;
    if (a === 'sets-' || a === 'sets+') { const sl = day.slots[si]; sl.sets = Math.max(1, Math.min(8, sl.sets + (a === 'sets+' ? 1 : -1))); draw(); }
    else if (a === 'up') { [day.slots[si - 1], day.slots[si]] = [day.slots[si], day.slots[si - 1]]; draw(); }
    else if (a === 'rm') { day.slots.splice(si, 1); draw(); }
    else if (a === 'swap') exPicker(ch, { title: t('Swap {ex}', { ex: exName(day.slots[si].x) }), group: (exDef(day.slots[si].x).p || [])[0] || '', exclude: day.slots[si].x, onPick: (x) => { const h0 = (exDef(day.slots[si].x) || {}).hold, h1 = (exDef(x) || {}).hold; day.slots[si].x = x; if (!!h0 !== !!h1) Object.assign(day.slots[si], targetsFor(x)); draw(); } });
    else if (a === 'add') exPicker(ch, { title: t('Add exercise'), onPick: (x) => { if (day.slots.length >= 12) { toast(t('12 exercises per day at most.'), true); return; } day.slots.push({ x, sets: 3, ...targetsFor(x) }); draw(); } });
    else if (a === 'cadd') { if ((day.c || []).length >= 4) { toast(t('4 cardio activities per day at most.'), true); return; } cardioPicker(ch, t('Add cardio'), (k) => { (day.c ||= []).push({ k, min: 20 }); draw(); }); }
    else if (a === 'crm') { day.c.splice(si, 1); if (!day.c.length) delete day.c; draw(); }
    else if (a === 'min-' || a === 'min+') { const c = day.c[si]; c.min = Math.max(5, Math.min(180, c.min + (a === 'min+' ? 5 : -5))); draw(); }
    else if (a === 'day-left' || a === 'day-right') { const j = at + (a === 'day-left' ? -1 : 1); [pl.cycle[at], pl.cycle[j]] = [pl.cycle[j], pl.cycle[at]]; at = j; draw(); }
    else if (a === 'day-copy') { if (full()) return; insert({ ...JSON.parse(JSON.stringify(day)), id: P.newDayId(), name: P.nextName(day.name, pl.cycle) }); toast(t('Day copied')); }
    else if (a === 'day-rm') { if (!(await confirmBox(t('Remove {day} from the plan? Workouts you already logged are kept.', { day: dayName(day.name) }), { ok: t('Remove'), danger: true }))) return; pl.cycle.splice(at, 1); at = Math.max(0, at - 1); draw({ top: true }); }
    else if (a === 'day-add') { if (full()) return; dayAdder(); }
  };
  /** Ready-made days, a cardio day, or an empty one. */
  function dayAdder() {
    const opts = { level: cur.level, len: cur.len, sex: sexOf(ch), focus: cur.focus };
    const tpl = P.DAY_TEMPLATES.map((x) => ({ ...x, day: P.templateDay(x.b, pl.cycle, opts) }));
    sheet({
      title: t('Add a day'),
      html: `<div class="stack">${tpl.map((x, i) => `<button class="opt" data-t="${i}"><b>${esc(dayName(x.day.name))}</b><span>${x.day.slots.map((q) => esc(exName(q.x))).join(' · ')}</span></button>`).join('')}
        <button class="opt" data-t="cardio"><b>${I.run} ${esc(t('Cardio day'))}</b><span>${esc(t('Pick an activity and how long'))}</span></button>
        <button class="opt" data-t="empty"><b>${I.plus} ${esc(t('Empty day'))}</b><span>${esc(t('Start from nothing and add what you like'))}</span></button></div>`,
      onMount(el, api) {
        el.onclick = (e) => {
          const b = e.target.closest('[data-t]'); if (!b) return; const v = b.dataset.t; api.close();
          if (v === 'cardio') cardioPicker(ch, t('Cardio day'), (k) => insert({ id: P.newDayId(), name: P.nextName('Cardio', pl.cycle), slots: [], c: [{ k, min: 30 }] }));
          else if (v === 'empty') insert({ id: P.newDayId(), name: P.nextName('New day', pl.cycle), slots: [] });
          else insert(tpl[Number(v)].day);
        };
      },
    });
  }
  $('#pe-save', root).onclick = async () => {
    if (shape() === was) { s.close(); return; }
    // the English preset names stay English in the data; typed names are kept as typed
    for (const dd of pl.cycle) { const orig = cur.cycle.find((c) => c.id === dd.id); dd.name = dd.name.replace(/\s+/g, ' ').trim(); if (orig && dd.name === dayName(orig.name)) dd.name = orig.name; if (!dd.name) dd.name = P.nextName('New day', pl.cycle); }
    for (const [i, dd] of pl.cycle.entries()) {
      if (!dd.slots.length && !(dd.c || []).length) { at = i; draw({ top: true }); err(t('{day} is empty. Add an exercise or cardio, or remove the day.', { day: dayName(dd.name) })); return; }
      for (const sl of dd.slots) if (!(sl.lo >= 1 && sl.hi >= sl.lo && sl.hi <= repMax(sl.x))) { if (at !== i) { at = i; draw(); } err(holdish(sl.x) ? t('Seconds must be 1–600, and the second number at least the first ({day}: {ex}).', { day: dayName(dd.name), ex: exName(sl.x) }) : t('Reps must be 1–50, and the second number at least the first ({day}: {ex}).', { day: dayName(dd.name), ex: exName(sl.x) })); return; }
    }
    const plan = { ...P.cleanPlan(pl), type: cur.type, level: cur.level, len: cur.len, focus: cur.focus || 'bal', edited: true, by: ch.role, at: Date.now(), v: 2 };
    plan.next = Math.max(0, plan.cycle.findIndex((d) => d.id === nextId)); // the same day stays next, wherever it moved
    s.close();
    await D.saveTrain(ch, { plan }, { replacePlan: true });
    if (isCoachSide(ch)) D.queuePush(ch, 'plan');
    toast(t('Plan saved'));
  };
  draw();
}
ACTIONS['wk-unit'] = (el) => { const ch = S.ch; const u = el.dataset.u === 'lb' ? 'lb' : 'kg'; if (unitOf(ch) === u) return; D.fire(D.saveTrain(ch, { unit: u })); };

// ---------------------------------------------------------------------------
// Coach roster / overview helpers
// ---------------------------------------------------------------------------
/** One line for the roster: "Trained 2 days ago · Knight II". wk = status/client.wk */
export function rosterTrainLine(wk) {
  if (!wk || !(Number(wk.n) > 0 || wk.last)) return '';
  const ti = Number.isFinite(wk.ov) ? ST.tierOf(Math.max(0, Math.min(7, wk.ov))) : null;
  const ago = typeof wk.last === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(wk.last) ? Math.max(0, C.diffDays(wk.last, S.today)) : null;
  return `${ago === null ? '' : ago === 0 ? t('Trained today') : tn(ago, 'Trained {n} day ago', 'Trained {n} days ago')}${ti ? ' · ' + tierLabel(ti) : ''}`;
}
/** Small training card for the coach's client Overview. */
export function overviewTrainCard(ch) {
  if (!ready(ch)) return '';
  const d = derive(ch), tr = d.tr, plan = planOf(ch);
  const ov = tr && tr.overall !== null ? ST.tierOf(tr.overall) : null;
  const last = tr && tr.list.length ? tr.list[tr.list.length - 1] : null;
  return `<section class="win" aria-label="${esc(t('Training'))}"><div class="win-h"><span class="tag">${esc(t('Training'))}</span><span class="grow"></span><a href="#c/${esc(ch.uid)}/train">${esc(t('Open'))}</a></div>
    <div class="nwrow">${tierBadge(ov, 'md')}<div class="grow"><b class="tname" style="color:${ov ? ov.tier.color : 'var(--dim)'};font-size:18px">${esc(ov ? tierLabel(ov) : t('Unranked'))}</b>
    <span class="small">${esc(plan ? `${t(TYPE(plan.type).name)} · ${tn(plan.days, '{n} day a week', '{n} days a week')}` : t('No workout plan yet'))}</span>
    <span class="dim small">${esc(last ? t('Last workout {date}: {name}', { date: fmtDate(last.d, { rel: true }), name: isCardioOnly(last) && !last.day ? cName(last.c[0].k) : dayName(last.name || 'Workout') }) : t('No workouts logged yet'))}${tr && tr.week && plan ? ' · ' + esc(t('{a}/{b} this week', { a: tr.week.n, b: plan.days })) : ''}</span></div></div></section>`;
}
// keep the training summary the coach's roster reads up to date (client app only)
export function syncTrainStatus(ch) { if (ch && ch.role === 'client' && ready(ch)) D.syncWkStatus(ch, trainOf(ch)); }
