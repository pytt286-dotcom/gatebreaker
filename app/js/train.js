// ============================================================================
// train.js — the Train tab (1.11): muscle strength ranks on a body map, gym plans
// (Full body, Upper/Lower, Push/Pull/Legs, UL + PPL) picked by days per week,
// a workout logger with last-time numbers, suggestions, rest timer and records,
// and the coach's view + plan editor. Numbers come from strength.js (tested).
// Clicks inside #app go through ACTIONS (registered in app.js); sheets wire their own.
// ============================================================================
import * as C from './calc.js';
import { S, rerender, derive, trainOf } from './state.js';
import { I, esc, fmtN, fmtDate, toast, sheet, confirmBox, systemAlert, lineChart, $, $$ } from './ui.js';
import * as D from './data.js';
import * as L from './looks.js';
import { t, tn, N_, isTh, weekdaysShort } from './i18n.js';
import { EXERCISES, exDef, GROUPS, EQUIP, CUSTOM_EQUIP, CUSTOM_MAX, groupById, searchExercises, customsOf, newCustomId, cleanCustom, restFor, nudgeStep, stepKg } from './exercises.js';
import * as ST from './strength.js';
import * as P from './programs.js';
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
const loadingBox = () => `<div class="empty">${esc(t('Loading…'))}</div>`;
const ready = (ch) => ch && ch.loaded.profile && ch.loaded.plan && ch.loaded.summary && ch.loaded.progress && ch.loaded.train && ch.loaded.workouts;
const planOf = (ch) => P.cleanPlan(ch && ch.train && ch.train.plan);
const dowN = (k) => C.weekdayOf(k);
const wdName = (i) => weekdaysShort()[i];
const TYPE = (id) => P.TYPES.find((x) => x.id === id) || P.TYPES[0];

// ---------------------------------------------------------------------------
// art + tier badges
// ---------------------------------------------------------------------------
// 1.12 Liftoff-style ladder (same as the strength tiers): wood, bronze, silver, gold, platinum, diamond, champion
export const RANK_COLOR = { E: '#a87552', D: '#e08a3c', C: '#cdd6e3', B: '#f2c335', A: '#3fd1c0', S: '#4d8dff', N: '#ff3b4f' };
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
const SLUG_GROUP = { chest: 'chest', deltoids: 'shoulders', trapezius: 'traps', 'upper-back': 'back', 'lower-back': 'lowback', biceps: 'biceps', triceps: 'triceps', forearm: 'forearms', abs: 'abs', obliques: 'abs', gluteal: 'glutes', quadriceps: 'quads', hamstring: 'hams', calves: 'calves', tibialis: 'calves', adductors: 'adductors' };
export function bodySvg(sex, side, fill, { tap = true, hi = null, label = '' } = {}) {
  const B = BODY[sex === 'female' ? 'female' : 'male'][side];
  let h = '';
  for (const [slug, ds] of Object.entries(B.parts)) {
    const g = SLUG_GROUP[slug];
    const col = g ? fill(g) : null;
    const paths = ds.map((d) => `<path d="${d}"/>`).join('');
    if (!g) { h += `<g class="${slug === 'hair' ? 'hair' : 'sk'}">${paths}</g>`; continue; }
    h += `<g class="mu${hi && hi.includes(g) ? ' hi' : ''}${col ? ' on' : ''}" ${col ? `style="--mc:${col}"` : ''} ${tap ? `data-act="muscle" data-g="${g}"` : ''}>${paths}</g>`;
  }
  return `<svg viewBox="${B.vb}" class="bmap" role="img" aria-label="${esc(label || (side === 'front' ? t('Body map, front') : t('Body map, back')))}"><path class="ol" d="${B.outline}"/>${h}</svg>`;
}
/** Front + back side by side, coloured by each muscle's tier. */
function bodyPair(sex, tr, opts = {}) {
  const fill = (g) => { const m = tr && tr.mus[g]; return m ? ST.tierOf(m.score).tier.color : null; };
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
  try { const v = JSON.parse(localStorage.getItem(liveKey(ch)) || 'null'); if (v && Array.isArray(v.ex)) { S.ui.wk = { ...v, uid: ch.uid, owner: S.user.uid }; return S.ui.wk; } } catch (e) { /* ignore */ }
  return null;
}
function saveLive(ch, w) { if (w) w.owner = S.user && S.user.uid; S.ui.wk = w; try { if (w) localStorage.setItem(liveKey(ch), JSON.stringify(w)); else localStorage.removeItem(liveKey(ch)); } catch (e) { /* storage full */ } }
const elapsed = (w) => { const s = Math.max(0, Math.floor((Date.now() - (w.at || Date.now())) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function newLive(ch, day, opts = {}) {
  const unit = unitOf(ch);
  const ex = (day ? day.slots : []).map((s) => ({ x: s.x, lo: s.lo, hi: s.hi, sets: s.sets, lb: unit === 'lb', s: Array.from({ length: s.sets }, () => ({ w: '', r: '', done: false })) }));
  const plan = planOf(ch);
  return { id: opts.id || null, uid: ch.uid, d: opts.d || S.today, at: Date.now(), day: day ? day.id : null, name: day ? day.name : 'Workout', ex, plan: !!day, cur: 0, quick: !!(day && plan && P.isQuick(plan.len)) };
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
function trainViewDetailed(ch) {
  const d = derive(ch), tr = d.tr, sex = sexOf(ch), coach = isCoachSide(ch);
  const plan = planOf(ch), unit = unitOf(ch);
  const live = liveOf(ch);
  const ov = tr && tr.overall !== null ? ST.tierOf(tr.overall) : null;
  const next = ov && ov.i < 6 ? ST.nextStepScore(tr.overall) : null;
  const pct = ov ? Math.round(ov.frac * 100) : 0;
  const who = coach ? (ch.profile.name || t('Client')) : null;
  const parts = [];
  const dock = dockBar(ch, plan, tr, live);
  if (live) startTicker();
  if (live) parts.push(`<a class="livebar" href="#${base(ch)}workout">${I.timer}<span class="grow"><b>${esc(t('Workout in progress'))}</b><small>${esc(t(live.name))} · <span id="wk-el">${elapsed(live)}</span></small></span><span class="go">${esc(t('Resume'))} ${I.right}</span></a>`);
  // hero: overall strength rank + body map
  parts.push(`<section class="win strhero" aria-label="${esc(t('Strength rank'))}">
    <div class="win-h"><span class="tag">${esc(t('Strength rank'))}</span><span class="grow"></span><span class="dim small">${esc(tn(tr ? tr.ranked : 0, '{n} of 14 muscles ranked', '{n} of 14 muscles ranked'))}</span></div>
    <div class="shtop">${tierBadge(ov, 'lg')}<div class="shtxt">
      <span class="kick">${esc(coach ? t('{name}\'s overall rank', { name: who }) : t('Your overall rank'))}</span>
      <b class="tname" style="color:${ov ? ov.tier.color : 'var(--dim)'}">${esc(ov ? tierLabel(ov) : t('Unranked'))}</b>
      ${ov ? `${next ? `<span class="meter tm" style="--tc:${ov.tier.color}"><i style="width:${pct}%"></i></span><span class="dim small">${esc(t('{pct}% of the way to {next}', { pct, next: tierLabel(ST.tierOf(next + 1e-9)) }))}</span>` : `<span class="dim small">${esc(t('The highest rank there is.'))}</span>`}`
        : `<span class="dim small">${esc(t('Finish a workout to get your first ranks. Every muscle you train gets its own rank.'))}</span>`}
      ${tr && tr.n ? `<span class="small">${esc(tn(tr.n, '{n} workout', '{n} workouts'))} · ${esc(tn(tr.prs, '{n} record', '{n} records'))}</span>` : ''}
    </div></div>
    ${bodyPair(sex, tr)}
    ${tierLegend()}
    <p class="hint" style="margin:8px 0 0">${esc(t('Tap a muscle to see its rank and how to raise it.'))}</p>
  </section>`);
  // next workout or plan picker
  if (plan) parts.push(nextCard(ch, plan, tr, live));
  else {
    parts.push(`<section class="win pickplan" aria-label="${esc(t('Workout plan'))}"><div class="win-h"><span class="tag">${esc(t('Workout plan'))}</span></div>
      <p style="margin:0 0 4px"><b>${esc(coach ? t('{name} has no plan yet.', { name: who }) : t('Let\'s build your gym plan.'))}</b></p>
      <p class="dim small" style="margin:0 0 12px">${esc(coach ? t('Full body, Upper/Lower or Push/Pull/Legs, built for how many days you can train and how experienced you are.') : t('Answer 5 quick questions and you get a plan that fits your week, with every exercise explained.'))}</p>
      ${coach ? `<button class="btn primary block" data-act="plan-pick">${esc(t('Choose a plan for {name}', { name: who }))}</button>` : `<button class="btn primary block" data-act="plan-wiz">${I.dumbbell} ${esc(t('Build my plan'))}</button><button class="link" data-act="plan-pick" style="margin:10px auto 0;display:block">${esc(t('See every plan instead'))}</button>`}
      <button class="btn ghost block" data-act="wk-free" style="margin-top:8px">${esc(t('Log a workout without a plan'))}</button></section>`);
  }
  parts.push(weekCard(ch, plan, tr));
  // muscle ranks
  parts.push(`<section class="win" aria-label="${esc(t('Muscle ranks'))}"><div class="win-h"><span class="tag">${esc(t('Muscle ranks'))}</span></div>${muscleList(tr)}</section>`);
  // records
  const recs = tr ? Object.entries(tr.ex).sort((a, b) => (a[1].d < b[1].d ? 1 : -1)).slice(0, 5) : [];
  if (recs.length) parts.push(`<section class="win" aria-label="${esc(t('Personal records'))}"><div class="win-h"><span class="tag">${esc(t('Personal records'))}</span><span class="grow"></span><button class="link" data-act="wk-records">${esc(t('All records'))}</button></div>
    ${recs.map(([x, r]) => `<button class="rec" data-act="ex-info" data-x="${esc(x)}">${I.trophy}<span class="grow"><b>${esc(exName(x))}</b><small>${esc(setTxt(exDef(x), r.set, unit))} · ${esc(fmtDate(r.d, { rel: true }))}</small></span>${ST.rankable(exDef(x)) ? tierBadge(ST.tierOf(r.score), 'xs') : ''}</button>`).join('')}</section>`);
  parts.push(historyCard(ch, tr, unit));
  // plan
  if (plan) {
    const ty = TYPE(plan.type);
    const canEdit = coach || plan.by !== 'coach';
    parts.push(`<section class="win" aria-label="${esc(t('Workout plan'))}"><div class="win-h"><span class="tag">${esc(t('Plan'))}</span><span class="grow"></span>${plan.by === 'coach' && !coach ? `<span class="dim small">${esc(t('Set by {coach}', { coach: (S.coachCard && S.coachCard.name) || t('your coach') }))}</span>` : ''}</div>
      <div class="planhead"><div class="grow"><b>${esc(t(ty.name))}</b><span class="dim small">${esc(planLine(plan))}</span><span class="dim small">${esc(t((P.LEVELS.find((l) => l.id === plan.level) || P.LEVELS[1]).name))} · ${esc(plan.wd.map((x) => wdName(x)).join(', '))}</span></div></div>
      ${cycleList(plan)}
      <p class="hint" style="margin:6px 0 10px">${esc(t('Train the days in order whenever you come in. Missed a day? Just do the next one.'))}</p>
      <div class="grid2">${canEdit ? `<button class="btn" data-act="plan-edit">${I.edit} ${esc(t('Edit plan'))}</button>` : '<span></span>'}<button class="btn ghost" data-act="plan-pick">${esc(t('Change plan'))}</button></div></section>`);
  }
  parts.push(settingsCard(ch));
  if (dock) parts.push(dock);
  return parts.join('');
}

// Logger layout (1.13): every workout opens as the full table; "One exercise at a time" (big buttons) is one tap
// away and remembered on this phone.
const ONE_KEY = 'pt-wk-one';
const oneMode = () => { try { return localStorage.getItem(ONE_KEY) === '1'; } catch (e) { return false; } };
const setOneMode = (on) => { try { localStorage.setItem(ONE_KEY, on ? '1' : '0'); } catch (e) { /* private mode */ } };
const focusName = (f) => t((P.FOCUS.find((x) => x.id === f) || P.FOCUS[0]).name);
const planLine = (plan) => [tn(plan.days, '{n} day a week', '{n} days a week'), t('{n} min sessions', { n: plan.len }), plan.focus && plan.focus !== 'bal' ? focusName(plan.focus) : ''].filter(Boolean).join(' · ');

export function trainView(ch) {
  if (!ready(ch)) return loadingBox();
  return trainViewDetailed(ch);
}
/** The muscles a plan day works (primary muscles of its exercises, in body order). */
function dayGroups(day) {
  const on = new Set();
  for (const sl of day.slots) { const def = exDef(sl.x); if (def) def.p.forEach((g) => on.add(g)); }
  return GROUPS.map((g) => g.id).filter((g) => on.has(g));
}
function worksLine(gs) {
  if (gs.length >= 9) return t('Works your whole body');
  const names = gs.map((g) => (isTh() ? grpName(g) : grpName(g).toLowerCase())), sep = isTh() ? ' ' : ', ';
  return names.length > 5 ? t('Works {list} and {n} more', { list: names.slice(0, 4).join(sep), n: names.length - 4 }) : t('Works {list}', { list: names.join(sep) });
}
/** "Today / Next workout" card (1.13): glows when it's time to train; a mini body shows what the session works. */
function nextCard(ch, plan, tr, live) {
  const coach = isCoachSide(ch), who = coach ? (ch.profile.name || t('Client')) : null, sex = sexOf(ch);
  const day = P.nextDay(plan);
  const today = plan.wd.includes(dowN(S.today));
  const doneToday = tr && tr.list.some((w) => w.d === S.today);
  const hot = !!live || (today && !doneToday);
  const gs = dayGroups(day), on = new Set(gs);
  const fill = (g) => (on.has(g) ? 'var(--acc)' : null);
  const label = t('Muscles this workout trains');
  return `<section class="win nextwk ${hot ? 'hot' : ''}" id="nextwk" aria-label="${esc(t('Next workout'))}"><div class="win-h"><span class="tag">${esc(live ? t('Workout in progress') : doneToday ? t('Trained today') : today ? t('Today\'s workout') : t('Next workout'))}</span><span class="grow"></span>${live ? '' : `<button class="link" data-act="wk-pickday">${esc(t('Pick another day'))}</button>`}</div>
    <div class="nwbody"><div class="nwfig" aria-hidden="true">${bodySvg(sex, 'front', fill, { tap: false, label })}${bodySvg(sex, 'back', fill, { tap: false, label })}</div>
    <div class="grow"><b class="nwname">${esc(t(day.name))}</b>
    <div class="nwmeta"><span>${esc(tn(day.slots.length, '{n} exercise', '{n} exercises'))}</span><span>${esc(t('about {n} min', { n: P.dayMinutes(day, plan.len) }))}</span>${live ? `<span class="live">${I.timer}<b id="wk-el">${elapsed(live)}</b></span>` : ''}</div>
    <span class="small nwworks">${esc(worksLine(gs))}</span></div></div>
    <details class="nwlistd"><summary class="dim small">${esc(t('See the exercises'))} ${I.down}</summary><span class="small nwlist">${day.slots.map((sl) => `${esc(exName(sl.x))} <span class="dim">${esc(slotTxt(sl))}</span>`).join('<br>')}</span></details>
    ${!today && !doneToday && !live ? `<p class="dim small" style="margin:10px 0 0">${esc(coach ? t('Rest day on {name}\'s schedule. Training anyway is fine: the plan simply moves on.', { name: who }) : t('Rest day by your schedule. Training anyway is fine: the plan simply moves on.'))}</p>` : ''}
    ${doneToday && !live ? `<p class="small c-green" style="margin:10px 0 0">${esc(t('Done for today. Recovery is where muscle is built.'))}</p>` : ''}
    <button class="btn ${hot ? 'primary big' : ''} block" data-act="wk-start" style="margin-top:12px">${I.dumbbell} ${esc(live ? t('Resume workout') : coach ? t('Start a session for {name}', { name: who }) : t('Start {day}', { day: t(day.name) }))}</button>${live ? '' : `<button class="link small" data-act="wk-free" style="margin:8px auto 0;display:block">${esc(t('Log a different workout'))}</button>`}</section>`;
}
/** Slim start bar over the tab bar while today's card is still further down the page (client only). */
function dockBar(ch, plan, tr, live) {
  if (isCoachSide(ch) || !plan) return '';
  const today = plan.wd.includes(dowN(S.today));
  const doneToday = tr && tr.list.some((w) => w.d === S.today);
  if (!live && (!today || doneToday)) return '';
  const day = P.nextDay(plan);
  return `<div class="dockbar" id="wk-dock" hidden><span class="grow"><b>${esc(live ? t('Workout in progress') : t('Today: {day}', { day: t(day.name) }))}</b><small>${live ? esc(t(live.name)) : `${esc(tn(day.slots.length, '{n} exercise', '{n} exercises'))} · ${esc(t('about {n} min', { n: P.dayMinutes(day, plan.len) }))}`}</small></span><button class="btn primary" data-act="wk-start">${I.dumbbell} ${esc(live ? t('Resume') : t('Start'))}</button><button class="iconbtn" data-act="dock-go" aria-label="${esc(t('Show today\'s workout'))}">${I.down}</button></div>`;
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
  const goal = plan ? plan.days : 0;
  const wk = ST.weekOf(S.today);
  const daysTrained = new Set(tr ? tr.list.filter((w) => w.d >= wk && w.d <= S.today).map((w) => w.d) : []);
  const cells = Array.from({ length: 7 }, (_, i) => { const k = C.addDays(wk, i); const did = daysTrained.has(k), plannedDay = plan && plan.wd.includes(dowN(k)); return `<span class="wd ${did ? 'did' : ''} ${plannedDay ? 'plan' : ''} ${k === S.today ? 'today' : ''}"><small>${esc(wdName(dowN(k)))}</small><i>${did ? I.check : ''}</i></span>`; }).join('');
  return `<section class="win" aria-label="${esc(t('This week'))}"><div class="win-h"><span class="tag">${esc(t('This week'))}</span><span class="grow"></span>${tr && tr.streak ? `<span class="streak">${I.flame}${esc(tn(tr.streak, '{n}-week streak', '{n}-week streak'))}</span>` : ''}</div>
    <div class="wkrow">${cells}</div>
    <p class="small" style="margin:10px 0 0">${goal ? esc(t('{n} of {goal} workouts this week. Hit your goal for +{xp} XP.', { n: tr && tr.week ? tr.week.n : 0, goal, xp: ST.XP.week })) : esc(t('Choose a plan to set a weekly goal.'))}</p>
    ${tr && tr.xp ? `<p class="dim small" style="margin:4px 0 0">${esc(t('Training has earned {n} XP towards your level.', { n: fmtN(tr.xp) }))}</p>` : ''}</section>`;
}
function historyCard(ch, tr, unit) {
  const hist = tr ? tr.list.slice().reverse() : [];
  if (!hist.length) return '';
  const showAll = S.ui.wkAll;
  void unit;
  return `<section class="win" aria-label="${esc(t('Workout history'))}"><div class="win-h"><span class="tag">${esc(t('History'))}</span></div>
    ${(showAll ? hist : hist.slice(0, 3)).map((w) => { const p = tr.per[w.id] || {}; return `<button class="hist" data-act="wk-open" data-id="${esc(w.id)}"><span class="hd"><b>${esc(t(w.name || 'Workout'))}</b><small>${esc(fmtDate(w.d, { rel: true, dow: true }))}${w.end && w.at ? ' · ' + esc(t('{n} min', { n: Math.max(1, Math.round((w.end - w.at) / 60000)) })) : ''}</small></span><span class="hs small">${esc(tn(p.sets || 0, '{n} set', '{n} sets'))}${p.prs && p.prs.length ? ` · <span class="c-amber">${esc(tn(p.prs.length, '{n} record', '{n} records'))}</span>` : ''}</span>${I.right}</button>`; }).join('')}
    ${hist.length > 3 ? `<button class="link" data-act="wk-all" style="margin-top:6px">${esc(showAll ? t('Show less') : t('Show all {n}', { n: hist.length }))}</button>` : ''}</section>`;
}
/** Show "≈ X for 1 rep" only where an estimated max means something. */
const oneRep = (def, v) => !!def && !def.bw && !def.hold && !(def.custom && def.kind !== 'w') && v >= 1;
/** "3×8–12" (holds: "3×20–60 s"). */
const slotTxt = (sl) => `${sl.sets}×${sl.lo}–${sl.hi}${(exDef(sl.x) || {}).hold ? ' ' + t('s') : ''}`;
/** Sensible starting targets for an exercise added to a plan or a workout. */
const targetsFor = (x) => { const d = exDef(x) || {}; return d.hold || (d.custom && d.kind === 't') ? { lo: 20, hi: 60 } : d.iso ? { lo: 10, hi: 15 } : { lo: 8, hi: 12 }; };
const holdish = (x) => { const d = exDef(x) || {}; return !!(d.hold || (d.custom && d.kind === 't')); };
const repMax = (x) => (holdish(x) ? 600 : 50);
const cycleList = (plan) => `<ol class="cycle">${plan.cycle.map((dd, i) => `<li class="${i === (plan.next % plan.cycle.length) ? 'nx' : ''}"><b>${esc(t(dd.name))}</b><small>${dd.slots.map((s) => `${esc(exName(s.x))} ${esc(slotTxt(s))}`).join(' · ')}</small></li>`).join('')}</ol>`;
/** Settings card: units, library, how ranks work. */
function settingsCard(ch) {
  const unit = unitOf(ch);
  return `<section class="win" aria-label="${esc(t('Training settings'))}"><div class="win-h"><span class="tag">${esc(t('Settings'))}</span></div>
    <div class="f"><span class="dim small" style="font-weight:500">${esc(t('Weights in'))}</span><div class="seg" role="radiogroup">${['kg', 'lb'].map((u) => `<button type="button" role="radio" aria-checked="${unit === u}" class="${unit === u ? 'on' : ''}" data-act="wk-unit" data-u="${u}">${u}</button>`).join('')}</div></div>
    <p class="hint" style="margin:6px 0 12px">${esc(t('You can still switch one exercise to the other unit while logging (e.g. a machine marked in lb).'))}</p>
    <button class="btn block" data-act="ex-library">${I.book} ${esc(t('Exercise library'))}</button>
    <details style="margin-top:12px"><summary class="dim small" style="cursor:pointer;min-height:36px">${esc(t('How muscle ranks work'))}</summary>${howRanks()}</details></section>`;
}
const howRanks = () => `<p class="dim small">${esc(t('Each set is turned into an estimated one-rep max (weight × (1 + reps ÷ 30)) and compared with strength standards for your sex and body weight. Seven ranks: Mortal, Warrior, Knight, Hero, Legend, Demigod, Immortal, each with steps III, II, I. Warrior is about where a beginner starts after a few weeks of training; Demigod is the level of top competitive lifters. A muscle keeps the best rank it has ever reached, so ranks never go down. Your overall rank is the average of all 14 muscles, so training everything ranks you highest. Machines differ between gyms, so treat machine ranks as a guide.'))}</p>
  <p class="dim small">${esc(t('XP: finished workout (3+ sets) +{a}, each new record +{b} (up to 5 per workout), each muscle step up +{c} (up to 5 per workout), weekly goal reached +{d}. It adds to the same level as food logging.', { a: ST.XP.workout, b: ST.XP.pr, c: ST.XP.step, d: ST.XP.week }))}</p>
  <p class="mute small" style="margin:8px 0 0">${esc(t('Body map: react-native-body-highlighter (MIT licence). Badges: openclipart.org (public domain).'))}</p>`;
function muscleList(tr) {
  const regions = [[N_('Upper body'), ['chest', 'shoulders', 'back', 'traps', 'biceps', 'triceps', 'forearms']], [N_('Core'), ['abs', 'lowback']], [N_('Lower body'), ['glutes', 'quads', 'hams', 'adductors', 'calves']]];
  return regions.map(([rn, gs]) => `<h4 class="regh">${esc(t(rn))}</h4><div class="mranks">${gs.map((g) => {
    const m = tr && tr.mus[g]; const ti = m ? ST.tierOf(m.score) : null;
    const frac = ti ? (ti.i === 6 ? 1 : ti.frac) : 0;
    return `<button class="mr" data-act="muscle" data-g="${g}">${tierBadge(ti, 'sm')}<span class="grow"><b>${esc(grpName(g))}</b><small>${esc(ti ? tierLabel(ti) : t('Not trained yet'))}${m ? ' · ' + esc(exName(m.x)) : ''}</small></span><span class="mbar" ${ti ? `style="--tc:${ti.tier.color}"` : ''}><i style="width:${(frac * 100).toFixed(0)}%"></i></span>${I.right}</button>`;
  }).join('')}</div>`).join('');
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
        <ol class="pwweek">${plan.wd.map((x, i) => `<li><b>${esc(wdName(x))}</b><span>${esc(t(plan.cycle[i % plan.cycle.length].name))}</span><small class="dim">${esc(tn(plan.cycle[i % plan.cycle.length].slots.length, '{n} exercise', '{n} exercises'))} · ${esc(t('about {n} min', { n: P.dayMinutes(plan.cycle[i % plan.cycle.length], plan.len) }))}</small></li>`).join('')}</ol>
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
  const foot = `<button class="btn block" data-act="wk-add" style="margin-top:12px">${I.plus} ${esc(t('Add exercise'))}</button>
    <button class="btn ${w.ex.length && w.ex.every((e) => e.s.every((s) => s.done || s.wu)) ? 'primary' : ''} block" data-act="wk-finish" style="margin-top:10px">${I.check} ${esc(w.id ? t('Save changes') : t('Finish workout'))}</button>
    <div class="gwlinks"><button class="link" data-act="gw-table">${esc(t('Show all sets in a table'))}</button><button class="link" data-act="wk-discard" style="color:var(--mute)">${esc(w.id ? t('Cancel editing') : t('Discard this workout'))}</button></div>
    <div class="restbar big hide" id="rest" role="timer" aria-live="off"><span class="rl">${esc(t('Rest'))}</span><b id="rest-n">0:00</b><span class="rbar"><i id="rest-bar"></i></span><button class="chip sm" data-act="rest-add">+15 s</button><button class="chip sm" data-act="rest-skip">${esc(t('Skip'))}</button></div>`;
  if (!n) return `${head}<div class="empty">${esc(t('No exercises yet. Add one below.'))}</div>${foot}`;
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
      <div class="wkhd"><div class="gwh"><b class="gwname">${esc(exName(e.x))}</b><small>${esc(def.p.map(grpName).join(', '))}</small></div><button class="iconbtn" data-act="wk-exmenu" data-i="${i}" aria-label="${esc(t('Options for {ex}', { ex: exName(e.x) }))}">${I.dots}</button></div>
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
  const did = d.tr.list.find((w) => w.d === S.today);
  if (did) return { done: true, t: t('Workout done: {day}', { day: t(did.name || 'Workout') }), s: t('+{n} XP from training today', { n: (d.tr.per[did.id] || {}).xp || 0 }), v: '' };
  if (!plan.wd.includes(dowN(S.today))) return null;
  const day = P.nextDay(plan);
  return { done: false, t: t('Workout: {day}', { day: t(day.name) }), s: t('{n} exercises · about {m} min · +{xp} XP', { n: day.slots.length, m: P.dayMinutes(day, plan.len), xp: ST.XP.workout }), v: t('Start'), act: 'go-train' };
}
export function liveBanner(ch) {
  const live = liveOf(ch); if (!live) return '';
  startTicker();
  return `<a class="livebar" href="#${base(ch)}workout">${I.timer}<span class="grow"><b>${esc(t('Workout in progress'))}</b><small>${esc(t(live.name))} · <span id="wk-el">${elapsed(live)}</span></small></span><span class="go">${esc(t('Resume'))} ${I.right}</span></a>`;
}
ACTIONS['go-train'] = () => go('train');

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
      <div class="wkhd"><button class="exn" data-act="ex-info" data-x="${esc(e.x)}"><b>${esc(exName(e.x))}</b><small>${esc(def.p.map(grpName).join(', '))}${def.ph ? ' · ' + esc(t('weight = one dumbbell')) : ''}${def.custom ? ' · ' + esc(t('your own exercise')) : ''}</small></button>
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
  const doneSets = w.ex.reduce((a, e) => a + e.s.filter((s) => s.done && !s.wu).length, 0);
  const allSets = w.ex.reduce((a, e) => a + e.s.filter((s) => !s.wu).length, 0);
  const coach = isCoachSide(ch);
  void sex; void bw;
  return `
  ${coach ? `<p class="hint" style="margin:0 4px 10px">${esc(t('Logging for {name}. It counts towards their ranks and XP.', { name: ch.profile.name || t('your client') }))}</p>` : ''}
  <div class="wkstat"><span>${I.timer}<b id="wk-el">${elapsed(w)}</b></span><span>${esc(t('{a} of {b} sets', { a: doneSets, b: allSets }))}</span><button class="chip sm" data-act="wk-date">${esc(w.d === S.today ? t('Today') : fmtDate(w.d, { rel: true }))} ${I.down}</button></div>
  <button class="wkmode" data-act="gw-simple">${I.dumbbell}<span>${esc(t('Show one exercise at a time'))}</span>${I.right}</button>
  ${body || `<div class="empty">${esc(t('No exercises yet. Add one below.'))}</div>`}
  <button class="btn block" data-act="wk-add">${I.plus} ${esc(t('Add exercise'))}</button>
  <button class="btn primary block" data-act="wk-finish" style="margin-top:10px">${I.check} ${esc(w.id ? t('Save changes') : t('Finish workout'))}</button>
  <button class="link" data-act="wk-discard" style="margin:14px auto 0;display:block;color:var(--mute)">${esc(w.id ? t('Cancel editing') : t('Discard this workout'))}</button>
  <div class="restbar hide" id="rest" role="timer" aria-live="off"><span class="rl">${esc(t('Rest'))}</span><b id="rest-n">0:00</b><span class="rbar"><i id="rest-bar"></i></span><button class="chip sm" data-act="rest-add">+15 s</button><button class="chip sm" data-act="rest-skip">${esc(t('Skip'))}</button></div>`;
}
export function workoutTop(ch) {
  const w = liveOf(ch);
  return `<header class="topbar"><a class="iconbtn" href="#${base(ch)}train" aria-label="${esc(t('Back to Train (the workout stays open)'))}">${I.back}</a><h1>${esc(w ? t(w.name) : t('Workout'))}<span class="sub">${esc(isCoachSide(ch) ? (ch.profile && ch.profile.name) || '' : t('Saved on this phone until you finish'))}</span></h1></header>`;
}
INPUTS['wk-set'] = (el) => {
  const ch = S.ch, w = liveOf(ch); if (!w) return;
  const e = w.ex[Number(el.dataset.i)]; const s = e && e.s[Number(el.dataset.j)]; if (!s) return;
  s[el.dataset.f] = el.value.slice(0, 8);
  saveLive(ch, w);
};
/** Start (or resume) today's planned day. */
ACTIONS['wk-start'] = () => {
  const ch = S.ch; if (liveOf(ch)) return go(base(ch) + 'workout');
  const plan = planOf(ch); const day = plan ? P.nextDay(plan) : null;
  saveLive(ch, prefill(ch, newLive(ch, day)));
  go(base(ch) + 'workout');
};
ACTIONS['wk-free'] = () => {
  const ch = S.ch; if (liveOf(ch)) return go(base(ch) + 'workout');
  saveLive(ch, newLive(ch, null));
  go(base(ch) + 'workout');
  setTimeout(() => exPicker(ch, { title: t('Add exercise'), onPick: (x) => addExercise(ch, x) }), 300);
};
ACTIONS['wk-pickday'] = () => {
  const ch = S.ch, plan = planOf(ch); if (!plan) return;
  const s = sheet({
    title: t('Which day?'),
    html: `<div class="stack">${plan.cycle.map((dd, i) => `<button class="opt ${i === plan.next % plan.cycle.length ? 'on' : ''}" data-i="${i}"><b>${esc(t(dd.name))}${i === plan.next % plan.cycle.length ? ` · ${esc(t('next in your plan'))}` : ''}</b><span>${dd.slots.map((x) => esc(exName(x.x))).join(' · ')}</span></button>`).join('')}
      <p class="hint">${esc(t('Your plan continues from the day you choose.'))}</p></div>`,
    onMount(el, api) {
      el.onclick = (e) => {
        const b = e.target.closest('[data-i]'); if (!b) return;
        const i = Number(b.dataset.i); api.close();
        if (liveOf(ch)) { toast(t('Finish or discard the workout in progress first.'), true); return; }
        if (i !== plan.next % plan.cycle.length) D.fire(D.saveTrain(ch, { plan: { ...ch.train.plan, next: i } }, { replacePlan: true }));
        saveLive(ch, prefill(ch, newLive(ch, plan.cycle[i])));
        go(base(ch) + 'workout');
      };
    },
  });
  return s;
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
ACTIONS['wk-add'] = () => { const ch = S.ch; exPicker(ch, { title: t('Add exercise'), onPick: (x) => { addExercise(ch, x); setTimeout(() => { const all = $$('.wkex'); if (all.length) all[all.length - 1].scrollIntoView({ block: 'center' }); }, 60); } }); };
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
  const any = w.ex.some((e) => e.s.some((s) => s.done));
  if (any && !w.id && !(await confirmBox(t('Discard this workout? Finished sets will be lost.'), { ok: t('Discard'), danger: true }))) return;
  saveLive(ch, null); S.ui.rest = null; go(base(ch) + 'train');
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
  if (unticked && !(await confirmBox(tn(unticked, '{n} set has reps typed but isn\'t ticked. Finish without it?', '{n} sets have reps typed but aren\'t ticked. Finish without them?'), { ok: t('Finish anyway') }))) return;
  if (!ex.length) {
    if (await confirmBox(t('No sets are ticked, so there is nothing to save. Discard this workout?'), { ok: t('Discard'), danger: true })) { saveLive(ch, null); go(base(ch) + 'train'); }
    return;
  }
  const d = derive(ch); const before = d.tr;
  const plan = planOf(ch);
  const rec = { d: w.d, at: w.at, end: w.id ? (w.end || Date.now()) : Date.now(), name: w.name || 'Workout', ex, bw: d.weight || null, goal: plan ? plan.days : null, by: ch.role };
  if (w.day) rec.day = w.day;
  const advance = !w.id && !!(plan && w.plan && w.day && P.nextDay(plan) && P.nextDay(plan).id === w.day);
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
  const firstRanks = Object.keys(after.mus).filter((g) => !(prevStats && prevStats.mus[g]));
  if (firstRanks.length) lines.push(`<div class="cel-h">${esc(tn(firstRanks.length, '{n} muscle ranked for the first time', '{n} muscles ranked for the first time'))}</div><div class="cel-l">${firstRanks.slice(0, 6).map((g) => { const ti = ST.tierOf(after.mus[g].score); return `<span>${tierBadge(ti, 'xs')} ${esc(grpName(g))}: <b style="color:${ti.tier.color}">${esc(tierLabel(ti))}</b></span>`; }).join('')}${firstRanks.length > 6 ? `<span class="dim">${esc(t('+{n} more', { n: firstRanks.length - 6 }))}</span>` : ''}</div>`);
  const ov = after.overall !== null ? ST.tierOf(after.overall) : null;
  if (ch.role === 'client') L.playFx('big');
  setTimeout(() => systemAlert({
    title: t('Workout complete'), extraClass: 'wkdone',
    bigHtml: `<div class="cel">${ov ? tierBadge(ov, 'md') : ''}<div class="big c-blue">+${fmtN(Math.max(0, xpGain))} XP</div><div class="dim small">${esc(t('{sets} sets · {vol} {u} lifted', { sets: per.sets, vol: fmtN(ST.toUnit(per.vol, unitOf(ch))), u: unitOf(ch) }))}</div>${lines.join('')}</div>`,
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
    title: t(w.name || 'Workout'),
    html: `<div class="stack"><p class="dim small" style="margin:0">${esc(fmtDate(w.d, { dow: true, year: true }))}${w.end && w.at ? ' · ' + esc(t('{n} min', { n: Math.max(1, Math.round((w.end - w.at) / 60000)) })) : ''} · ${esc(tn(p.sets || 0, '{n} set', '{n} sets'))} · ${esc(t('{n} XP', { n: p.xp || 0 }))}${w.by === 'coach' && !isCoachSide(ch) ? ' · ' + esc(t('logged by coach')) : ''}</p>
      ${w.ex.map((e) => { const def = exDef(e.x); const u = e.lb ? 'lb' : unit; return `<div class="wkd"><b>${esc(exName(e.x))}${(p.prs || []).includes(e.x) ? ` <span class="pr">${I.trophy} ${esc(t('Record'))}</span>` : ''}</b><small>${e.s.map((s) => `${s.wu ? 'W ' : ''}${esc(setTxt(def, s, u))}`).join(' · ')}</small></div>`; }).join('')}
      <div class="grid2"><button class="btn" id="wd-edit">${I.edit} ${esc(t('Edit'))}</button><button class="btn danger" id="wd-del">${I.trash} ${esc(t('Delete'))}</button></div></div>`,
    onMount(sb, api) {
      $('#wd-edit', sb).onclick = () => {
        if (liveOf(ch)) { toast(t('Finish or discard the workout in progress first.'), true); return; }
        api.close();
        saveLive(ch, { id: w.id, uid: ch.uid, d: w.d, at: w.at, end: w.end, day: w.day || null, name: w.name, plan: false, ex: w.ex.filter((e) => exDef(e.x)).map((e) => { const u = e.lb ? 'lb' : 'kg'; return { x: e.x, lb: !!e.lb, s: e.s.map((s) => ({ w: String(ST.showW(s.w, u)), r: String(s.r), done: true, wu: !!s.wu })) }; }) });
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
      <div class="exhero"><div class="exmap">${bodySvg(sex, 'front', (g) => (def.p.includes(g) ? 'var(--acc)' : def.s.includes(g) ? 'rgba(var(--acc-rgb),.38)' : null), { tap: false })}${bodySvg(sex, 'back', (g) => (def.p.includes(g) ? 'var(--acc)' : def.s.includes(g) ? 'rgba(var(--acc-rgb),.38)' : null), { tap: false })}</div>
      <div class="exmus"><span class="dim small">${esc(t((EQUIP.find((q) => q.id === def.eq) || {}).name || ''))}</span><b>${esc(def.p.map(grpName).join(', '))}</b>${def.s.length ? `<span class="dim small">${esc(t('Also: {list}', { list: def.s.map(grpName).join(', ') }))}</span>` : ''}${def.ph ? `<span class="hint">${esc(t('Log the weight of ONE dumbbell (or one cable side).'))}</span>` : ''}${def.bw ? `<span class="hint">${esc(t('Log extra weight (a belt or vest) as plus, machine help as minus. Body weight is counted for you.'))}</span>` : ''}</div></div>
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
function muscleSheet(ch, g) {
  if (!ch || !groupById(g)) return;
  const d = derive(ch), tr = d.tr, sex = sexOf(ch), unit = unitOf(ch);
  const m = tr && tr.mus[g]; const ti = m ? ST.tierOf(m.score) : null;
  const next = ti && ti.i < 6 ? ST.tierOf(ST.nextStepScore(m.score) + 1e-9) : null;
  const best = m ? tr.ex[m.x] : null;
  const builds = EXERCISES.filter((e) => e.p.includes(g) && ST.rankable(e)).slice(0, 8);
  sheet({
    title: grpName(g),
    html: `<div class="stack">
      <div class="mhero">${tierBadge(ti, 'md')}<div class="grow"><span class="dim small">${esc(t((groupById(g) || {}).desc || ''))}</span><b class="tname" style="color:${ti ? ti.tier.color : 'var(--dim)'}">${esc(tierLabel(ti))}</b>
        ${ti && next ? `<span class="meter tm" style="--tc:${ti.tier.color}"><i style="width:${Math.round(ti.frac * 100)}%"></i></span><span class="dim small">${esc(t('{pct}% of the way to {next}', { pct: Math.round(ti.frac * 100), next: tierLabel(next) }))}</span>` : ''}
        ${best ? `<span class="small">${esc(t('From {ex}: {set}', { ex: exName(m.x), set: setTxt(exDef(m.x), best.set, unit) }))}${exDef(m.x).p.includes(g) ? '' : ' ' + esc(t('(helper muscle: 85% of that lift\'s score)'))}</span>` : `<span class="dim small">${esc(t('Do any exercise below to get a rank.'))}</span>`}</div></div>
      <div class="exmap sm">${bodySvg(sex, 'front', (x) => (x === g ? (ti ? ti.tier.color : 'var(--acc)') : null), { tap: false })}${bodySvg(sex, 'back', (x) => (x === g ? (ti ? ti.tier.color : 'var(--acc)') : null), { tap: false })}</div>
      <h4 class="regh">${esc(t('Exercises that build it'))}</h4>
      ${builds.map((e) => { const b = tr && tr.ex[e.id]; const et = b ? ST.tierOf(b.score) : null; return `<button class="rec" data-x="${esc(e.id)}">${tierBadge(et, 'xs')}<span class="grow"><b>${esc(exName(e.id))}</b><small>${esc(b ? t('Best: {set}', { set: setTxt(e, b.set, unit) }) : t((EQUIP.find((q) => q.id === e.eq) || {}).name || ''))}</small></span>${I.right}</button>`; }).join('')}
    </div>`,
    onMount(sb) { sb.onclick = (e) => { const b = e.target.closest('[data-x]'); if (b) exSheet(ch, b.dataset.x); }; },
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
      <p class="err hide" id="ox-err"></p>
      <button class="btn primary block" id="ox-save">${esc(cur ? t('Save changes') : t('Add exercise'))}</button></div>`,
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
  const st = { q: '', g: group };
  const s = sheet({
    title,
    html: `<div class="stack"><input class="in" id="xp-q" placeholder="${esc(t('Search exercises'))}" autocomplete="off">
      <div class="chips xpg" id="xp-g"><button class="chip sm ${!st.g ? 'on' : ''}" data-g="">${esc(t('All'))}</button>${GROUPS.map((x) => `<button class="chip sm ${st.g === x.id ? 'on' : ''}" data-g="${x.id}">${esc(mt(x.name))}</button>`).join('')}</div>
      <div id="xp-list" class="xplist"></div></div>`,
    onMount(sb, api) {
      const list = $('#xp-list', sb);
      const draw = () => {
        const own = customsOf(ch && ch.train && ch.train.custom);
        const rows = searchExercises(st.q, { group: st.g, th: isTh() ? (n) => t(n) : null, extra: own }).filter((e) => e.id !== exclude);
        const tr = ch && ch.profile ? derive(ch).tr : null;
        list.innerHTML = rows.map((e) => { const b = tr && tr.ex[e.id]; return `<button class="rec" data-x="${esc(e.id)}"><span class="eqi eq-${esc(e.eq)}" aria-hidden="true">${e.hold ? I.timer : I.dumbbell}</span><span class="grow"><b>${esc(exName(e.id))}</b><small>${e.custom ? `<span class="owntag">${esc(t('Yours'))}</span> ` : ''}${esc(e.p.map(grpName).join(', '))}${e.s.length ? ' · ' + esc(t('also {list}', { list: e.s.map(grpName).join(', ') })) : ''}${e.hold ? ' · ' + esc(t('timed hold')) : ''}</small></span>${b && ST.rankable(e) ? tierBadge(ST.tierOf(b.score), 'xs') : ''}${browse ? I.right : I.plus}</button>`; }).join('') || `<div class="empty">${esc(t('No exercise found.'))}</div>`;
        list.insertAdjacentHTML('beforeend', `<button class="wkmode" data-own="1" style="margin-top:10px">${I.plus}<span>${esc(st.q.trim() && !rows.length ? t('Can\'t find it? Add "{name}" as your own exercise', { name: st.q.trim().slice(0, 40) }) : t('Can\'t find it? Add your own exercise'))}</span>${I.right}</button>`);
      };
      $('#xp-q', sb).oninput = (e) => { st.q = e.target.value; draw(); };
      $('#xp-g', sb).onclick = (e) => { const b = e.target.closest('[data-g]'); if (!b) return; st.g = b.dataset.g; $$('#xp-g .chip', sb).forEach((x) => x.classList.toggle('on', x === b)); draw(); };
      list.onclick = (e) => {
        if (e.target.closest('[data-own]')) { const none = !list.querySelector('[data-x]'); api.close(); ownExSheet(ch, { name: none ? st.q.trim() : '', group: st.g, onSaved: (x) => (browse ? exSheet(ch, x) : onPick(x)) }); return; }
        const b = e.target.closest('[data-x]'); if (!b) return; if (!browse) api.close(); onPick(b.dataset.x);
      };
      draw();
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
          <span class="dim small">${plan.cycle.map((dd) => esc(t(dd.name))).join(' → ')}</span>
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
/** Coach (or the client, for a plan they picked) changes days, exercises, sets and reps. */
export function planEditor(ch) {
  const cur = planOf(ch); if (!cur) return;
  const pl = JSON.parse(JSON.stringify(cur));
  const s = sheet({ title: t('Edit plan'), html: '<div id="pe-body"></div>' });
  const draw = () => {
    const el = $('#pe-body', s.el);
    el.innerHTML = `<div class="stack">${pl.cycle.map((dd, di) => `<section class="peday"><div class="row"><input class="in" data-dn="${di}" value="${esc(t(dd.name))}" maxlength="40" aria-label="${esc(t('Day name'))}"></div>
      ${dd.slots.map((sl, si) => `<div class="peslot"><button class="pex" data-a="swap" data-d="${di}" data-s="${si}"><b>${esc(exName(sl.x))}</b><small>${esc(exDef(sl.x).p.map(grpName).join(', '))}</small></button>
        <div class="pectl"><span class="stepper"><button data-a="sets-" data-d="${di}" data-s="${si}" aria-label="${esc(t('Fewer sets'))}">${I.minus}</button><b>${esc(tn(sl.sets, '{n} set', '{n} sets'))}</b><button data-a="sets+" data-d="${di}" data-s="${si}" aria-label="${esc(t('More sets'))}">${I.plus}</button></span>
        <span class="reps"><input class="in" type="number" inputmode="numeric" min="1" max="${repMax(sl.x)}" data-lo="${di}-${si}" value="${sl.lo}" aria-label="${esc(holdish(sl.x) ? t('Fewest seconds') : t('Lowest reps'))}">–<input class="in" type="number" inputmode="numeric" min="1" max="${repMax(sl.x)}" data-hi="${di}-${si}" value="${sl.hi}" aria-label="${esc(holdish(sl.x) ? t('Most seconds') : t('Highest reps'))}"> ${esc(holdish(sl.x) ? t('s') : t('reps'))}</span>
        <span class="pemv">${si > 0 ? `<button data-a="up" data-d="${di}" data-s="${si}" aria-label="${esc(t('Move up'))}">${I.up}</button>` : ''}<button data-a="rm" data-d="${di}" data-s="${si}" aria-label="${esc(t('Remove'))}">${I.trash}</button></span></div></div>`).join('')}
      <button class="link" data-a="add" data-d="${di}">${I.plus} ${esc(t('Add exercise'))}</button></section>`).join('')}
      <p class="err hide" id="pe-err"></p><button class="btn primary block" id="pe-save">${esc(t('Save plan'))}</button></div>`;
    el.oninput = (e) => {
      const x = e.target;
      if (x.dataset.dn !== undefined) pl.cycle[Number(x.dataset.dn)].name = x.value.slice(0, 40);
      if (x.dataset.lo) { const [di, si] = x.dataset.lo.split('-').map(Number); pl.cycle[di].slots[si].lo = Number(x.value); }
      if (x.dataset.hi) { const [di, si] = x.dataset.hi.split('-').map(Number); pl.cycle[di].slots[si].hi = Number(x.value); }
    };
    el.onclick = (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const di = Number(b.dataset.d), si = Number(b.dataset.s), day = pl.cycle[di], a = b.dataset.a;
      if (a === 'sets-' || a === 'sets+') { const sl = day.slots[si]; sl.sets = Math.max(1, Math.min(8, sl.sets + (a === 'sets+' ? 1 : -1))); draw(); }
      else if (a === 'up') { [day.slots[si - 1], day.slots[si]] = [day.slots[si], day.slots[si - 1]]; draw(); }
      else if (a === 'rm') { if (day.slots.length <= 1) { toast(t('A day needs at least one exercise.'), true); return; } day.slots.splice(si, 1); draw(); }
      else if (a === 'swap') exPicker(ch, { title: t('Swap {ex}', { ex: exName(day.slots[si].x) }), group: exDef(day.slots[si].x).p[0], exclude: day.slots[si].x, onPick: (x) => { const was = (exDef(day.slots[si].x) || {}).hold, now = (exDef(x) || {}).hold; day.slots[si].x = x; if (!!was !== !!now) Object.assign(day.slots[si], targetsFor(x)); draw(); } });
      else if (a === 'add') exPicker(ch, { title: t('Add exercise'), onPick: (x) => { if (day.slots.length >= 12) { toast(t('12 exercises per day at most.'), true); return; } day.slots.push({ x, sets: 3, ...targetsFor(x) }); draw(); } });
    };
    $('#pe-save', el).onclick = async () => {
      // the English preset names stay English in the data; typed names are kept as typed
      for (const dd of pl.cycle) { const orig = cur.cycle.find((c) => c.id === dd.id); if (orig && dd.name === t(orig.name)) dd.name = orig.name; }
      for (const dd of pl.cycle) for (const sl of dd.slots) if (!(sl.lo >= 1 && sl.hi >= sl.lo && sl.hi <= repMax(sl.x))) { const er = $('#pe-err', el); er.textContent = holdish(sl.x) ? t('Seconds must be 1–600, and the second number at least the first ({day}: {ex}).', { day: t(dd.name), ex: exName(sl.x) }) : t('Reps must be 1–50, and the second number at least the first ({day}: {ex}).', { day: t(dd.name), ex: exName(sl.x) }); er.classList.remove('hide'); return; }
      const plan = { ...P.cleanPlan(pl), type: cur.type, level: cur.level, len: cur.len, focus: cur.focus || 'bal', edited: true, by: ch.role, at: Date.now() };
      s.close();
      await D.saveTrain(ch, { plan }, { replacePlan: true });
      if (isCoachSide(ch)) D.queuePush(ch, 'plan');
      toast(t('Plan saved'));
    };
  };
  draw();
}
ACTIONS['wk-unit'] = (el) => { const ch = S.ch; const u = el.dataset.u === 'lb' ? 'lb' : 'kg'; if (unitOf(ch) === u) return; D.fire(D.saveTrain(ch, { unit: u })); };

// ---------------------------------------------------------------------------
// Coach roster / overview helpers
// ---------------------------------------------------------------------------
/** One line for the roster: "Trained 2 days ago · Knight II". wk = status/client.wk */
export function rosterTrainLine(wk) {
  if (!wk || !(Number(wk.n) > 0)) return '';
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
    <span class="dim small">${esc(last ? t('Last workout {date}: {name}', { date: fmtDate(last.d, { rel: true }), name: t(last.name || 'Workout') }) : t('No workouts logged yet'))}${tr && tr.week && plan ? ' · ' + esc(t('{a}/{b} this week', { a: tr.week.n, b: plan.days })) : ''}</span></div></div></section>`;
}
// keep the training summary the coach's roster reads up to date (client app only)
export function syncTrainStatus(ch) { if (ch && ch.role === 'client' && ready(ch)) D.syncWkStatus(ch, trainOf(ch)); }
