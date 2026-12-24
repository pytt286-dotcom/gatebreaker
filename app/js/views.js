// ============================================================================
// views.js — every screen and sheet. Views return HTML strings; user data is
// always escaped with esc(). Clicks are routed through ACTIONS (data-act).
// ============================================================================
import * as C from './calc.js';
import { CONFIG } from './config.js';
import { S, rerender, derive, dayLimit } from './state.js';
import { I, esc, fmtN, fmtKg, signed, fmtDate, dowShort, fmtTime, ago, toast, sheet, confirmBox, lightbox, systemAlert, rankBadge, compressImage, lineChart, barChart, $, $$ } from './ui.js';
import { THEMES, themeFor, applyTheme } from './theme.js';
import * as D from './data.js';
import { searchFoods, localName, loadMoreFoods, foodMeta, foodsIn, FOOD_CATS, UNITS } from './foods.js';
import { scanSheet } from './scan.js';
import { lookupCode, sameCode, OFF } from './off.js';
import { MICROS } from './foods-micro.js';
import { avatar, avatarSheet } from './avatar.js';
import { foodTags, dailyTip, goalOf, GOALS, GUIDE, quizCard } from './guide.js';
import { cleanQuiz, dailyQuiz, DUEL_Q } from './quiz.js';
import * as L from './looks.js';
import { coachTheme, setCoachTheme } from './theme.js';
import { t, tn, N_, lang, isTh, loadLang, LANGS } from './i18n.js';
import * as STR from './strength.js';

export const ACTIONS = {};
export const INPUTS = {};
const go = (h) => { if (location.hash !== '#' + h) location.hash = h; else rerender(); };
const MEALS = [['breakfast', N_('Breakfast')], ['lunch', N_('Lunch')], ['dinner', N_('Dinner')], ['snack', N_('Snacks')]];
const ADD_TO = { breakfast: N_('Add to breakfast'), lunch: N_('Add to lunch'), dinner: N_('Add to dinner'), snack: N_('Add to snacks') };
const isDemo = () => S.store && S.store.mode === 'demo';
const coachName = () => (S.coachCard && S.coachCard.name) || t('your coach');

// ---------------------------------------------------------------------------
// Language (1.10): English / ไทย. Saved on this device; also on the person's push settings so
// closed-app notifications come in the same language and a new phone picks it up.
// ---------------------------------------------------------------------------
export function deviceLang() { try { const v = localStorage.getItem('pt-lang'); return v === 'en' || v === 'th' ? v : null; } catch (e) { return null; } }
export function guessLang() {
  try { const ls = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || '']); return ls.some((x) => /^th\b/i.test(String(x))) ? 'th' : 'en'; } catch (e) { return 'en'; }
}
/** English | ไทย switch. Each option is written in its own language so anyone can find theirs. */
export function langSwitch(cls = 'langsw') {
  return `<div class="seg ${cls}" role="radiogroup" aria-label="Language · ภาษา">${LANGS.map(([id, label]) => `<button type="button" role="radio" lang="${id}" aria-checked="${lang() === id}" class="${lang() === id ? 'on' : ''}" data-act="set-lang" data-l="${id}">${esc(label)}</button>`).join('')}</div>`;
}
ACTIONS['set-lang'] = async (el) => {
  const l = el.dataset.l === 'th' ? 'th' : 'en';
  try { localStorage.setItem('pt-lang', l); } catch (e) { /* ignore */ }
  if (l === lang()) return;
  try { await loadLang(l); } catch (e) { toast('ภาษาไทยยังโหลดไม่ได้ ลองใหม่เมื่อมีอินเทอร์เน็ต · Thai could not load. Try again online.', true); return; }
  langSaved = null; syncLang(true);
  rerender();
};
/** Language on the push settings doc: keep it equal to the device's choice; a new device adopts it. */
let langSaved = null;
export function syncLang(force = false) {
  const u = S.user; if (!u || !S.store) return;
  const doc = u.isCoach ? (S.coach && S.coach.push) : (S.ch && S.ch.profile ? S.ch.push : undefined);
  if (doc === undefined || doc === null) return; // not loaded yet (or client not joined yet)
  const mine = deviceLang();
  if (!mine && (doc.lang === 'en' || doc.lang === 'th') && doc.lang !== lang()) { // new device: use the saved choice
    try { localStorage.setItem('pt-lang', doc.lang); } catch (e) { /* ignore */ }
    loadLang(doc.lang).then(rerender).catch(() => {});
    return;
  }
  if (doc.lang === lang() || (!force && langSaved === lang())) return;
  langSaved = lang();
  Promise.resolve(S.store.merge(D.pushDoc(), { lang: lang() })).catch((e) => console.warn('lang not saved', e && e.code));
}

// ---------------------------------------------------------------------------
// shell pieces
// ---------------------------------------------------------------------------
export function demoBar() {
  if (!isDemo()) return '';
  return `<div class="demo-bar">${esc(t('Demo mode · sample data on this device only'))} <button data-act="demo-switch">${esc(t('Switch user'))}</button></div>`;
}
export function topbar({ title, sub = '', left = '', right = '' }) {
  return `<header class="topbar">${left}<h1>${esc(title)}${sub ? `<span class="sub">${sub}</span>` : ''}</h1>${right}</header>`;
}
/** Bottom tab bar. `prime` (1.13): the one tab that always stands out (clients: Train); `primeLive` = a workout is open. */
export function nav(items, active, prime = '', primeLive = false) {
  return `<nav class="nav" aria-label="${esc(t('Main'))}"><div class="inner">${items.map(([id, label, icon, badge]) =>
    `<a href="#${id}" class="${active === id ? 'on' : ''}${id === prime ? ' prime' : ''}${id === prime && primeLive ? ' live' : ''}" ${active === id ? 'aria-current="page"' : ''}><span class="ic">${I[icon]}</span><span>${label}</span>${badge === 'dot' ? `<span class="badge dot" role="img" aria-label="${esc(t('New looks'))}"></span>` : badge ? `<span class="badge">${badge > 99 ? '99+' : badge}</span>` : ''}</a>`).join('')}</div></nav>`;
}
export function clientNav(active) {
  const ch = S.ch;
  const unread = ch ? unreadFor(ch) : 0;
  const d = ch && derive(ch);
  // 1.5: five clear tabs. Chat + Notes live together under "Coach"; profile, rank and settings under "Me".
  const tab = { notes: 'chat', rank: 'me', guide: 'food', look: 'me', workout: 'train' }[active] || active;
  const fresh = ch && ch.profile ? L.unseen(ch.uid, (ch.profile.look || {}).got).length : 0; // new looks not opened yet
  return nav([['home', t('Status'), 'home'], ['food', t('Food'), 'food'], ['train', t('Train'), 'dumbbell'], ['progress', t('Progress'), 'chart', d ? d.due.length : 0], ['chat', t('Coach'), 'chat', unread], ['me', t('Profile'), 'user', fresh ? 'dot' : 0]], tab, 'train', !!(ch && tab !== 'train' && S.trainHooks && S.trainHooks.live(ch)));
}
/** Chat | Notes switch at the top of the client's Coach tab. */
export function coachSubnav(cur) {
  const ch = S.ch; const unread = ch ? unreadFor(ch) : 0;
  return `<nav class="subnav" aria-label="${esc(t('Coach'))}"><a href="#chat" class="${cur === 'chat' ? 'on' : ''}" ${cur === 'chat' ? 'aria-current="page"' : ''}>${I.chat}${esc(t('Chat'))}${unread && cur !== 'chat' ? ` <span class="badge">${unread}</span>` : ''}</a><a href="#notes" class="${cur === 'notes' ? 'on' : ''}" ${cur === 'notes' ? 'aria-current="page"' : ''}>${I.notes}${esc(t('Notes'))}</a></nav>`;
}
export function unreadFor(ch) {
  const side = ch.role === 'coach' ? 'coach' : 'client', other = side === 'coach' ? 'client' : 'coach';
  const read = (ch.status[side] && ch.status[side].chatReadAt) || 0;
  return ch.messages.filter((m) => m.from === other && m.at > read).length;
}
const loading = (msg = t('Loading…')) => `<div class="empty">${esc(msg)}</div>`;
const needs = (ch) => ch.loaded.profile && ch.loaded.plan && ch.loaded.summary && ch.loaded.progress && ch.loaded.workouts;

// ---------------------------------------------------------------------------
// CLIENT: Status (home)
// ---------------------------------------------------------------------------
const LV_TEXT = {
  ok: (b) => t('On track. <b>{n}</b> kcal left to eat today.', { n: fmtN(b.left) }),
  p30: () => t('<b>[Warning]</b> 30% of today\'s calories left.'),
  p20: () => t('<b>[Warning]</b> 20% of today\'s calories left. Plan your next meal.'),
  p10: () => t('<b>[Warning]</b> 10% of today\'s calories left. Choose light, high-protein food.'),
  p5: () => t('<b>[Critical]</b> 5% of today\'s calories left. You are almost at your limit.'),
  over: (b) => t('<b>[Limit exceeded]</b> {n} kcal over. Keep logging honestly, it still earns XP.', { n: fmtN(-b.left) }),
};
/** Rings with artist-drawn decoration around them (1.8): an image overlay; the ring itself keeps its colours. */
const RDECO = new Set(['ornate', 'wyrm', 'runic']);
export function gauge(bud, { small = false, ring = (S.lookNow && S.lookNow.ring) || 'classic' } = {}) {
  const r = 88, Cc = 2 * Math.PI * r;
  const leftFrac = bud.target > 0 ? Math.max(0, Math.min(1, bud.left / bud.target)) : 0;
  const off = bud.level === 'over' ? 0 : Cc * (1 - leftFrac);
  // ring style (Appearance) changes only the shape; the colour still comes from lv-* (amber/red warnings)
  return `<div class="gauge lv-${bud.level} rg-${esc(ring)}" ${small ? 'style="width:min(56vw,200px)"' : ''}>
    <svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="gg-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--acc)"/><stop offset="1" style="stop-color:var(--alt)"/></linearGradient></defs>
    ${ring === 'double' ? '<circle class="outer" cx="100" cy="100" r="99" fill="none" stroke-width="1.5"/>' : ''}<circle class="trk" cx="100" cy="100" r="${r}" fill="none" stroke-width="12"/>
    <circle class="bar" cx="100" cy="100" r="${r}" fill="none" stroke="currentColor" stroke-width="12" stroke-linecap="round" stroke-dasharray="${Cc.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/>
    ${ring === 'segments' ? `<circle class="seg" cx="100" cy="100" r="${r}" fill="none" stroke-width="16" stroke-dasharray="2.2 ${(Cc / 40 - 2.2).toFixed(2)}"/>` : ''}</svg>${RDECO.has(ring) ? '<i class="rdeco" aria-hidden="true"></i>' : ''}
    <div class="mid"><span class="lbl">${esc(bud.level === 'over' ? t('Over by') : t('kcal left'))}</span>
    <span class="big num">${fmtN(Math.abs(bud.left))}</span>
    <span class="dim small">${esc(t('of {limit} kcal limit · {pct}% left', { limit: fmtN(bud.target), pct: Math.max(0, Math.round(bud.pctLeft)) }))}</span></div></div>`;
}
function weekStrip(d, n = 7) {
  let h = '';
  for (let i = n - 1; i >= 0; i--) {
    const k = C.addDays(S.today, -i);
    const st = C.dayStatus(d.days[k], (k === S.today ? d.ep : d.epBase).target, d.plan, k === S.today);
    h += `<div class="d"><span>${dowShort(k)}</span><span class="dot st-${st}" title="${esc(t(ST_WORD[st] || st))}">${Number(k.slice(8))}</span></div>`;
  }
  return `<div class="week">${h}</div>`;
}
const ST_WORD = { cleared: N_('Cleared'), over: N_('Over limit'), under: N_('Ate too little'), none: N_('Not logged'), progress: N_('Today so far') };
const legend = () => `<div class="legend"><span><i class="st-cleared"></i>${esc(t('Cleared'))}</span><span><i class="st-over"></i>${esc(t('Over limit'))}</span><span><i class="st-under"></i>${esc(t('Ate too little'))}</span><span><i class="st-none" style="border-color:var(--line2)"></i>${esc(t('Not logged'))}</span></div>`;

export function clientHome() {
  const ch = S.ch; if (!needs(ch)) return loading();
  const d = derive(ch), b = d.bud, j = d.j;
  const n = d.today.n || 0;
  const q = [];
  const over = b.level === 'over';
  const { lo, hi } = C.clearRange(d.ep.target, d.plan);
  const overBand = b.used > hi;
  q.push({ done: false, fail: overBand, t: t('Eat {lo}–{hi} kcal today', { lo: fmtN(lo), hi: fmtN(hi) }), s: overBand ? t('Above the range today. Tomorrow is a new quest.') : t('Your limit is {n} kcal. Finish today anywhere in this range to clear the day.', { n: fmtN(d.ep.target) }), v: t('{n} eaten', { n: fmtN(b.used) }) });
  q.push({ done: n >= 3, t: t('Log at least 3 foods'), s: t('Every meal and snack counts, even small ones'), v: `${Math.min(n, 3)} / 3` });
  if (d.ep.protein) q.push({ done: (d.today.p || 0) >= d.ep.protein * 0.95, t: t('Hit {n} g protein', { n: d.ep.protein }), s: d.ep.deficit < 0 ? t('Builds muscle with your training') : d.ep.deficit > 0 ? t('Protects muscle while you lose fat') : t('Keeps the muscle you have'), v: `${fmtN(d.today.p || 0)} / ${d.ep.protein} g` });
  for (const c of d.due) q.push({ done: false, t: t('{metric} check-in', { metric: mLabel(c.m) }), s: c.status === 'overdue' ? tn(c.lateDays, 'Overdue by {n} day', 'Overdue by {n} days') : t('Due today'), v: t('Log now'), act: `checkin" data-m="${esc(c.m.id)}` });
  const tq = S.trainHooks && S.trainHooks.quest(ch, d); // 1.11: today's workout from the training plan
  if (tq) q.push(tq);
  const quests = q.map((x) => `<div class="quest ${x.done ? 'done' : ''} ${x.fail ? 'fail' : ''}" ${x.act ? `data-act="${x.act}" role="button" tabindex="0" style="cursor:pointer"` : ''}>
      <span class="ck">${x.done ? I.check : x.fail ? I.x : ''}</span><span class="t">${esc(x.t)}<small>${esc(x.s)}</small></span>${x.act ? `<span class="go">${esc(x.v)}${I.right}</span>` : `<span class="v">${esc(x.v)}</span>`}</div>`).join('');
  const pr = d.pr;
  const notif = notifCard();
  return `${S.trainHooks ? S.trainHooks.banner(ch) : ''}
  <section class="win ${b.level === 'over' || b.level === 'p5' ? 'danger' : b.level === 'p10' || b.level === 'p20' ? 'warn' : ''}" aria-label="${esc(t('Today\'s energy'))}">
    <div class="win-h"><span class="tag">${esc(t('Status'))}</span><span class="grow"></span><span class="dim small">${esc(fmtDate(S.today, { dow: true }))}</span></div>
    <p class="sysline" style="margin:0 0 6px">${n === 0 ? t('Daily quest has arrived. <b>Log your first meal.</b>') : LV_TEXT[b.level](b)}</p>
    <div class="statgrid">${gauge(b)}
    <div class="kpis"><div><b class="num">${fmtN(b.used)}</b><span>${esc(t('Eaten'))}</span></div><div><b class="num">${fmtN(d.ep.target)}</b><span>${esc(t('Daily limit'))}</span></div><div><b class="num">${fmtN(d.ep.tdee)}</b><span>${esc(t('Daily burn'))}</span></div></div></div>
    ${cardioNote(d)}${macroRow(d.today, d.ep)}
    ${d.today.w ? `<p class="small c-amber" style="margin:10px 0 0">${esc(tn(d.today.w, '{n} food is waiting for {coach}\'s calorie estimate. Your total goes up when it is added.', '{n} foods are waiting for {coach}\'s calorie estimate. Your total goes up when they are added.', { coach: coachName() }))}</p>` : ''}
  </section>
  ${ch.loaded.status ? quizCard({ qz: quizState(ch, d), today: S.today, open: S.ui.quizOpen === S.today }) : ''}
  <section class="win" aria-label="${esc(t('Daily quest'))}">
    <div class="win-h"><span class="tag">${esc(t('Daily quest'))}</span><span class="grow"></span><span class="dim small">${esc(t('Clear the day: +100 XP'))}</span></div>
    ${quests}
  </section>
  ${notif}
  <section class="win" aria-label="${esc(t('Record'))}">
    <div class="win-h"><span class="tag">${esc(t('Last 7 days'))}</span><span class="grow"></span><span class="small">${tn(j.streak, 'Streak: <span class="c-blue num">{n}</span> day · best <span class="num">{best}</span>', 'Streak: <span class="c-blue num">{n}</span> days · best <span class="num">{best}</span>', { best: j.best })}</span></div>
    ${weekStrip(d)}<div style="margin-top:10px">${legend()}</div>
  </section>
  ${pr ? `<section class="win" aria-label="${esc(t('Forecast'))}"><div class="win-h"><span class="tag">${esc(t('Forecast'))}</span><span class="grow"></span><a class="link" style="display:inline-grid;align-items:center;text-decoration:none" href="#progress">${esc(t('Full forecast'))}</a></div>
    <p class="dim small" style="margin:0 0 10px">${t('Your expected weight on your goal date, <span class="nowrap">{date}</span> ({n} days to go)', { date: esc(fmtDate(d.p.goalDate, { year: true })), n: pr.left })}</p>
    ${forecastCards(d)}</section>` : ''}
  <button class="fab" data-act="add-food" aria-label="${esc(t('Log food'))}">${I.plus}</button>`;
}
/** 1.15: says where the extra calories come from on a day the coach lets cardio count. */
const cardioNote = (d) => (d.ep.cardio ? `<p class="cardnote small">${I.run}<span>${esc(t('+{n} kcal today from your cardio', { n: fmtN(d.ep.cardio) }))}</span></p>` : '');
const GUIDE_ID = { 'm-p': 'protein', 'm-c': 'carbs', 'm-f': 'fat', 'm-fb': 'fibre' };
/** Protein / carbs / fat / fibre eaten vs target (protein, carbs, fat targets come from the coach's plan; fibre is automatic unless the coach changes it). */
export function macroRow(rec, ep) {
  rec = rec || {};
  const one = (cls, label, have, tgt, aria) => {
    const h = Number(have) || 0;
    const pct = tgt ? Math.min(100, (h / tgt) * 100) : 0;
    const atLeast = cls === 'm-p' || cls === 'm-fb'; // targets to reach, not limits: never shown as "over"
    const over = !atLeast && tgt && h > tgt * 1.1;
    const dp = cls === 'm-fb' && h < 10 && h % 1 ? 1 : 0;
    return `<div class="${cls}"><a class="mk" href="#guide/${GUIDE_ID[cls]}" aria-label="${esc(t('{what}: what to eat', { what: aria }))}"><i></i>${esc(label)}</a><span class="mv" aria-label="${esc(tgt ? t('{what}: {n} grams of {of}', { what: aria, n: fmtN(h, dp), of: fmtN(tgt) }) : t('{what}: {n} grams', { what: aria, n: fmtN(h, dp) }))}">${fmtN(h, dp)}${tgt ? `<small> / ${fmtN(tgt)} g</small>` : '<small> g</small>'}</span>${tgt ? `<span class="meter ${over ? 'over' : ''}"><i style="width:${pct.toFixed(1)}%"></i></span>` : ''}</div>`;
  };
  return `<div class="macros" aria-label="${esc(t('Protein, carbs, fat and fibre'))}">${one('m-p', t('Protein'), rec.p, ep.protein, t('Protein'))}${one('m-c', t('Carbs'), rec.c, ep.carbs, t('Carbs'))}${one('m-f', t('Fat'), rec.f, ep.fat, t('Fat'))}${one('m-fb', t('Fibre'), rec.fb, ep.fibre, t('Fibre'))}</div>`;
}
/** Coloured protein / carbs / fat / fibre pills (same colours as the macro bars). */
export const macroPills = (e) => {
  const one = (v, cls, word) => (v !== undefined && v !== null ? `<span class="mp mp-${cls}"><i></i><b>${fmtN(v, v < 10 && v % 1 ? 1 : 0)} g</b>${word}</span>` : '');
  const h = one(e.p, 'p', t('protein')) + one(e.c, 'c', t('carbs')) + one(e.f, 'f', t('fat')) + (Number(e.fb) > 0 ? one(e.fb, 'fb', t('fibre')) : ''); // 0 g fibre is left out: most foods have none
  return h ? `<span class="mps">${h}</span>` : '';
};
const hasMicro = (e) => MICROS.some((m) => e[m.k] !== undefined && e[m.k] !== null);
const MICRO_SHORT = { sg: N_('Sugar'), na: N_('Sodium'), po: N_('Potassium'), sf: N_('Sat. fat'), cl: N_('Cholest.') };
const MICRO_WHY = {
  sg: N_('Easy to overdo in drinks and sauces. It leaves you hungry again soon.'),
  na: N_('Too much makes you hold water, and over years it raises blood pressure.'),
  po: N_('Helps your muscles and nerves work, and balances out sodium.'),
  sf: N_('From fatty meat, coconut milk and fried food. Less is better for your heart.'),
  cl: N_('Mostly from eggs, seafood and organ meat. Saturated fat matters more.'),
};
/**
 * "More nutrients": sugar, sodium, potassium, saturated fat, cholesterol. 1.15: five small rings that are always
 * visible, so people see at a glance how the day is going and that there is more behind a tap. Opened, each one
 * says what it does and which food today added most. Still no XP and no alerts; amber (never red) over a limit.
 */
export function microRow(rec, ep, plan, entries) {
  rec = rec || {};
  const tg = C.microTargets(ep.target, plan);
  let open = false; try { open = localStorage.getItem('pt-micro-open') === '1'; } catch (e) { /* ignore */ }
  const all = entries ? Object.values(entries).filter((e) => e && !e.est) : [];
  const missing = all.filter((e) => !hasMicro(e)).length;
  const fmt = (m, v) => fmtN(v, m.dp && v < 10 && v % 1 ? 1 : 0);
  const info = MICROS.map((m) => {
    const have = Number(rec[m.k]) || 0, tgt = tg[m.k], lim = tgt.max ?? tgt.min;
    const top = all.reduce((x, e) => ((Number(e[m.k]) || 0) > (x ? Number(x[m.k]) || 0 : 0) ? e : x), null);
    return { m, have, tgt, lim, pct: lim ? (have / lim) * 100 : 0, over: !!(tgt.max && have > tgt.max), met: !!(tgt.min && have >= tgt.min), top };
  });
  const overs = info.filter((x) => x.over), any = info.some((x) => x.have > 0);
  const R = 17, Q = 2 * Math.PI * R;
  const ring = (x) => `<span class="mr5 ${x.over ? 'over' : x.met ? 'met' : ''}"><svg viewBox="0 0 42 42" aria-hidden="true"><circle class="t" cx="21" cy="21" r="${R}"/><circle class="b" cx="21" cy="21" r="${R}" stroke-dasharray="${Q.toFixed(1)}" stroke-dashoffset="${(Q * (1 - Math.min(1, x.pct / 100))).toFixed(1)}"/></svg><b class="num">${Math.min(999, Math.round(x.pct))}<i>%</i></b><small>${esc(t(MICRO_SHORT[x.m.k]))}</small></span>`;
  const state = !any ? t('Fills in as you log food') : overs.length ? tn(overs.length, '{n} over the limit', '{n} over the limit') : t('All within limits');
  const rows = info.map(({ m, have, tgt, lim, pct, over, met, top }) => `<div class="mi ${over ? 'over' : ''} ${met ? 'met' : ''}"><span class="mn">${esc(t(m.name))}</span><span class="mv num">${fmt(m, have)}<small> / ${esc(fmt(m, lim))} ${m.unit}</small></span><span class="mm"><i style="width:${Math.min(100, pct).toFixed(1)}%"></i></span><small class="ml">${esc(tgt.max ? (over ? t('over the limit') : t('limit')) : met ? t('reached') : t('aim for at least'))}</small><small class="mw">${esc(t(MICRO_WHY[m.k]))}${top && have > 0 ? ` <b>${esc(t('Most today: {food} ({n} {u})', { food: localName(top.name), n: fmt(m, Number(top[m.k]) || 0), u: m.unit }))}</b>` : ''}</small></div>`).join('');
  return `<div class="micro ${open ? 'open' : ''}"><button type="button" class="mic-h" data-act="micro-tog" aria-expanded="${open}"><span class="mic-t"><b>${esc(t('More nutrients'))}</b><small class="${overs.length ? 'c-amber' : any ? 'c-green' : 'dim'}">${esc(state)}</small><span class="mic-go">${esc(open ? t('Close') : t('See details'))}${I.down}</span></span><span class="mic-r">${info.map(ring).join('')}</span></button>
    ${open ? `<div class="mic-b">${rows}<p class="hint" style="margin:6px 0 0">${esc(t('Limits: sugar 13% of your daily limit (Thai label guide), sodium 2,000 mg and saturated fat under 10% of calories (WHO), cholesterol 300 mg (Thai label). Potassium: at least 3,510 mg (WHO); follow your doctor if you have kidney problems.'))}${missing ? ' ' + esc(tn(missing, 'Only counts foods that have these numbers ({n} food without).', 'Only counts foods that have these numbers ({n} foods without).')) : ''}</p></div>` : ''}</div>`;
}
ACTIONS['micro-tog'] = () => { let o = false; try { o = localStorage.getItem('pt-micro-open') === '1'; localStorage.setItem('pt-micro-open', o ? '0' : '1'); } catch (e) { /* ignore */ } rerender(); };
const hasMacros = (e) => [e.p, e.c, e.f, e.fb].some((v) => v !== undefined && v !== null);
const hasFibre = (e) => e.fb !== undefined && e.fb !== null;

// ---------------------------------------------------------------------------
// Appearance (1.6): levels, ranks and titles unlock looks to mix and match
// ---------------------------------------------------------------------------
/** "Knight II" for a strength score (1.11). */
export function tierText(score) { const ti = STR.tierOf(score); return ti ? (ti.step ? `${t(ti.tier.name)} ${ti.step}` : t(ti.tier.name)) : t('Unranked'); }
/** The signed-in person's name in their equipped name style, with their title. */
export function nameHtml(name) {
  const eq = S.lookNow || L.DEFAULTS;
  const ttl = L.titleText(eq);
  return `<span class="nm nm-${esc(eq.name || 'plain')}">${esc(name)}</span>${ttl ? `<span class="ttl">${esc(t(ttl))}</span>` : ''}`;
}
function lookCounts(j, got, coach) {
  const n = L.ITEMS.filter((i) => L.isUnlocked(i, j, got, coach)).length;
  return { n, of: L.ITEMS.length };
}
export function appearanceRow(ch, j) {
  const got = (ch.profile.look || {}).got || [];
  const fresh = L.unseen(ch.uid, got).length;
  const { n, of } = lookCounts(j, got, false);
  return `<a class="linkrow" href="#look">${I.palette}<span class="grow">${esc(t('Appearance'))}${fresh ? ` <span class="badge new">${esc(t('{n} new', { n: fresh }))}</span>` : ''}<small>${esc(t('Colours, backgrounds, frames, ring, titles · {n} of {of} unlocked', { n, of }))}</small></span><span class="chev">${I.right}</span></a>`;
}
/** What the next rewards are (for the Rank screen). */
export function rewardsSection(ch, j) {
  const got = (ch.profile.look || {}).got || [];
  const next = L.nextRewards(j, got, 4);
  const { n, of } = lookCounts(j, got, false);
  return `<section class="win" aria-label="${esc(t('Rewards'))}"><div class="win-h"><span class="tag">${esc(t('Rewards'))}</span><span class="grow"></span><span class="dim small">${esc(t('{n} / {of} looks', { n, of }))}</span></div>
    <p class="dim small" style="margin:0 0 8px">${esc(t('Levels, ranks and titles unlock new looks for the app. They only change how it looks.'))}</p>
    ${next.length ? next.map((i) => `<div class="quest"><span class="lthumb sm">${thumb(i, j)}</span><div class="t"><b>${esc(t(i.name))}</b><small>${esc(slotName(i.slot))} · ${esc(needText(i.need))}</small></div>${i.need.lv || i.need.rank ? `<span class="v num small">${Math.round(L.needProgress(i.need, j) * 100)}%</span>` : ''}</div>`).join('') : `<p style="margin:0">${esc(t('Every look is unlocked. Legendary.'))}</p>`}
    <a class="btn block" href="#look" style="margin-top:10px">${esc(t('Open Appearance'))}</a></section>`;
}
const slotName = (id) => t((L.SLOTS.find((x) => x.id === id) || {}).name || id);
/** Plain-words requirement for a look, in the reader's language. */
function needText(need) {
  if (!need || (!need.lv && !need.rank && !need.title)) return t('Free');
  if (need.lv) return t('Reach Lv {n}', { n: need.lv });
  if (need.rank) return t('Reach {rank}', { rank: t((C.RANKS.find((r) => r.id === need.rank) || {}).name || need.rank) });
  const ti = C.TITLES.find((x) => x.id === need.title);
  return t('Earn the title "{name}"', { name: t(ti ? ti.name : need.title) });
}
/** The same, without the verb (for "Next: Frost (Lv 8)"). */
function needShort(need) {
  if (need && need.lv) return `Lv ${need.lv}`;
  if (need && need.rank) return t((C.RANKS.find((r) => r.id === need.rank) || {}).name || need.rank);
  return needText(need);
}
/** Check-in names and units the coach picked from the presets show in the reader's language; custom ones as typed. */
const PRESET_LABEL = { weight: N_('Weight'), bodyfat: N_('Body fat'), waist: N_('Waist'), hips: N_('Hips'), chest: N_('Chest'), arm: N_('Arm'), thigh: N_('Thigh'), photo: N_('Progress photo'), steps: N_('Steps'), sleep: N_('Sleep'), rhr: N_('Resting heart rate') };
N_('steps'); N_('h');
export const mLabel = (m) => (m && PRESET_LABEL[m.id] === m.label ? t(m.label) : (m && m.label) || '');
export const mUnit = (u) => (u === 'steps' || u === 'h' ? t(u) : u || '');
/** Small picture of a look for its tile. */
function thumb(i, j) {
  const v = esc(i.v);
  switch (i.slot) {
    case 'theme': return `<span class="sw" style="background:${i.sw}"></span>`;
    case 'bg': { // art backgrounds are masks tinted with the theme colour
      const m = /url\(([^)]+)\)/.exec(i.sw);
      return m ? `<span class="sw bgm" style="background:var(--bar-bg);--m:url(${m[1]}) center / ${i.v === 'citadel' ? '140% auto' : '90%'} no-repeat"></span>` : `<span class="sw" style="background:${i.sw}"></span>`;
    }
    case 'frame': return `<span class="fthumb f-${v}"><i></i></span>`;
    case 'ring': { const tr = 88, tc = (2 * Math.PI * tr).toFixed(1); return `<span class="rthumb rg-${v} lv-ok"><svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="gg-t-${v}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--acc)"/><stop offset="1" style="stop-color:var(--alt)"/></linearGradient></defs>${i.v === 'double' ? '<circle class="outer" cx="100" cy="100" r="99" fill="none" stroke-width="1.5"/>' : ''}<circle class="trk" cx="100" cy="100" r="${tr}" fill="none" stroke-width="12"/><circle class="bar" cx="100" cy="100" r="${tr}" fill="none" stroke="${i.v === 'gradient' ? `url(#gg-t-${v})` : 'currentColor'}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${tc}" stroke-dashoffset="${(tc * 0.31).toFixed(1)}"/>${i.v === 'segments' ? '<circle class="seg" cx="100" cy="100" r="88" fill="none" stroke-width="16" stroke-dasharray="2.2 11.62"/>' : ''}</svg>${RDECO.has(i.v) ? '<i class="rdeco" aria-hidden="true"></i>' : ''}</span>`; }
    case 'bar': return `<span class="meter xp bthumb b-${v}"><i style="width:68%"></i></span>`;
    case 'emblem': return rankBadge(j ? j.rank.id : 'S', 'sm', i.v);
    case 'name': return `<span class="nm nm-${v}">Aa</span>`;
    case 'title': return i.v === 'none' ? `<span class="dim small">${esc(t('Nothing next to your name'))}</span>` : `<span class="ttl">${esc(t(i.name))}</span>`;
    case 'fx': return `<span class="fxthumb ft-${v}">${i.v === 'none' ? '—' : '<i></i><i></i><i></i><i></i><i></i><i></i>'}</span>`;
    default: return '';
  }
}
export function lookView() {
  const coach = !!(S.user && S.user.isCoach);
  const ch = S.ch;
  let j = null, got = [], saved;
  if (coach) saved = L.equipped(L.coachLook(), coachTheme(), null, true);
  else {
    if (!needs(ch)) return loading();
    j = derive(ch).j; got = (ch.profile.look || {}).got || [];
    saved = L.equipped(ch.profile.look, themeFor(ch.profile), j);
  }
  const slot = L.SLOTS.find((x) => x.id === S.ui.lookSlot) ? S.ui.lookSlot : 'theme';
  const fresh = coach ? [] : (S.ui.lookFresh || []);
  const items = L.ITEMS.filter((i) => i.slot === slot);
  const { n, of } = lookCounts(j, got, coach);
  const next = coach ? [] : L.nextRewards(j, got, 1);
  const tryIt = S.ui.tryOn ? L.itemById(S.ui.tryOn) : null;
  const now = S.lookNow || saved;
  const sample = { level: 'ok', left: 1180, target: 1800, pctLeft: 66 };
  const nm = coach ? ((S.coachCard && S.coachCard.name) || t('Coach')) : ch.profile.name;
  const prevRank = j ? j.rank.id : 'S';
  return `
  ${tryIt ? `<div class="trybar" role="status"><span class="grow">${t('Trying on <b>{name}</b>. {need} to keep it.', { name: esc(t(tryIt.name)), need: esc(needText(tryIt.need)) })}</span><button class="btn sm" data-act="look-tryoff">${esc(t('Stop'))}</button></div>` : ''}
  <section class="win lookprev" aria-label="${esc(t('Preview'))}">
    <div class="row" style="gap:12px;align-items:center">${rankBadge(prevRank)}<div class="grow" style="display:grid;gap:4px"><b class="h-name">${nameHtml(nm)}</b>
      <div class="row" style="gap:8px"><span class="small num c-blue">Lv ${j ? j.level : 50}</span><div class="meter xp grow" style="height:6px"><i style="width:62%"></i></div></div></div></div>
    <div class="row" style="gap:14px;margin-top:12px;align-items:center">${gauge(sample, { ring: now.ring }).replace('class="gauge', 'class="gauge mini')}
      <div class="grow" style="display:grid;gap:8px"><div class="small dim">${esc(tryIt ? t('This is how your app looks with the part you are trying on.') : t('This is how your app looks.'))}</div>
      <div class="meter"><i style="width:45%"></i></div><div class="small">${esc(t('{n} of {of} looks unlocked', { n, of }))}${next.length ? `<br><span class="dim">${esc(t('Next: {name} ({need})', { name: t(next[0].name), need: needShort(next[0].need) }))}</span>` : ''}</div></div></div>
  </section>
  <nav class="chips lslots" aria-label="${esc(t('Parts'))}">${L.SLOTS.map((x) => {
    const nNew = fresh.filter((id) => id.startsWith(x.id + ':')).length;
    return `<button type="button" class="chip ${x.id === slot ? 'on' : ''}" data-act="look-slot" data-s="${x.id}" ${x.id === slot ? 'aria-current="true"' : ''}>${esc(t(x.name))}${nNew ? ` <span class="badge new">${nNew}</span>` : ''}</button>`;
  }).join('')}</nav>
  <section class="win" aria-label="${esc(slotName(slot))}"><div class="win-h"><span class="tag">${esc(slotName(slot))}</span></div>
    <p class="dim small" style="margin:-6px 0 12px">${esc(t((L.SLOTS.find((x) => x.id === slot) || {}).desc || ''))}</p>
    <div class="ltiles">${items.map((i) => {
      const un = L.isUnlocked(i, j, got, coach), on = saved[slot] === i.v, trying = tryIt && tryIt.id === i.id, isNew = fresh.includes(i.id);
      const prog = !un && (i.need.lv || i.need.rank) ? L.needProgress(i.need, j) : null;
      const tt = i.slot === 'title';
      return `<button type="button" class="ltile ${tt ? 'ttile' : ''} ${on ? 'on' : ''} ${un ? '' : 'locked'} ${trying ? 'try' : ''}" data-act="look-pick" data-id="${esc(i.id)}" aria-pressed="${on}" aria-label="${esc(t(i.name))}">
        <span class="lthumb">${thumb(i, j)}</span>${tt ? '' : `<b>${esc(t(i.name))}</b>`}
        <span class="lstate">${on ? `${I.check} ${esc(t('Equipped'))}` : un ? (isNew ? `<span class="c-green">${esc(t('New'))}</span> · ${esc(t('tap to equip'))}` : esc(t('Tap to equip'))) : `${I.lock}${esc(needText(i.need))}`}</span>
        ${prog !== null ? `<span class="meter" style="height:4px"><i style="width:${(prog * 100).toFixed(0)}%"></i></span>` : ''}
        ${i.desc ? `<span class="ldesc">${esc(t(i.desc))}</span>` : ''}</button>`;
    }).join('')}</div>
    <p class="dim small" style="margin:12px 0 0">${esc(coach ? t('As the coach you can use every look. Clients unlock them by levelling up, ranking up and earning titles.') : t('Tap a locked look to try it on. Looks you earn stay yours, and none of them change how the app works.'))}</p>
  </section>
  <button class="btn ghost block" data-act="look-reset">${esc(t('Back to the default look'))}</button>
  <p class="dim small" style="margin:4px 0 0;text-align:center">${t('Artwork by artists on <a href="https://openclipart.org" target="_blank" rel="noopener noreferrer">openclipart.org</a> (public domain), finished for Gatebreaker. Runes: Noto Sans Runic.')}</p>`;
}
ACTIONS['look-slot'] = (el) => { S.ui.lookSlot = el.dataset.s; S.ui.tryOn = null; rerender(); };
ACTIONS['look-tryoff'] = () => { S.ui.tryOn = null; rerender(); };
ACTIONS['look-pick'] = (el) => {
  const it = L.itemById(el.dataset.id); if (!it) return;
  const coach = !!(S.user && S.user.isCoach), ch = S.ch;
  const j = coach ? null : derive(ch).j;
  const got = coach ? [] : ((ch.profile.look || {}).got || []);
  if (!L.isUnlocked(it, j, got, coach)) { // locked: try it on (or stop trying)
    S.ui.tryOn = S.ui.tryOn === it.id ? null : it.id; rerender();
    if (S.ui.tryOn && it.slot === 'fx') setTimeout(() => L.playFx('big'), 50);
    return;
  }
  S.ui.tryOn = null;
  equipLook(it.slot, it.v);
  if (it.slot === 'fx') setTimeout(() => L.playFx('big'), 50);
};
function equipLook(slot, v) {
  const coach = !!(S.user && S.user.isCoach), ch = S.ch;
  if (slot === 'theme') {
    if (coach) { setCoachTheme(v); rerender(); return; }
    applyTheme(v); ch.profile = { ...ch.profile, theme: v }; rerender(); D.fire(D.saveTheme(ch, v)); return;
  }
  if (coach) { const cur = L.coachLook() || {}; L.saveCoachLook({ ...cur, eq: { ...(cur.eq || {}), [slot]: v } }); rerender(); return; }
  const cur = ch.profile.look || {};
  const look = L.cleanLook({ eq: { ...L.equipped(cur, themeFor(ch.profile), derive(ch).j), [slot]: v }, got: cur.got || [] });
  delete look.eq.theme;
  ch.profile = { ...ch.profile, look }; rerender();
  D.fire(D.saveLook(ch, look));
}
ACTIONS['look-reset'] = async () => {
  if (!(await confirmBox(t('Go back to the default look? Everything you unlocked stays unlocked.'), { ok: t('Reset look'), title: t('Default look') }))) return;
  const coach = !!(S.user && S.user.isCoach), ch = S.ch;
  S.ui.tryOn = null;
  if (coach) { L.saveCoachLook({ eq: {} }); setCoachTheme('blue'); rerender(); return; }
  const look = L.cleanLook({ eq: {}, got: (ch.profile.look || {}).got || [] });
  const th = themeFor({ sex: ch.profile.sex });
  applyTheme(th);
  ch.profile = { ...ch.profile, look, theme: th }; rerender();
  D.fire(D.saveLook(ch, look)); D.fire(D.saveTheme(ch, th));
};

function notifCard() {
  let dismissed = false; try { dismissed = localStorage.getItem('pt-notif-dismiss') === '1'; } catch (e) { /* ignore */ }
  if (dismissed) return '';
  const st = notifState();
  if (st === 'granted' || st === 'denied') return '';
  return `<section class="win" aria-label="${esc(t('Alerts'))}"><div class="win-h"><span class="tag">${esc(t('Alerts'))}</span></div>
    <p style="margin:0 0 12px">${esc(st === 'install' ? t('To get phone alerts at 30%, 20%, 10% and 5% calories left, add this app to your Home Screen first.') : t('Get a phone alert when your calories drop to 30%, 20%, 10% and 5%.'))}</p>
    <div class="grid2"><button class="btn ghost" data-act="notif-later">${esc(t('Later'))}</button><button class="btn primary" data-act="${st === 'install' ? 'install-guide' : 'notif-on'}">${esc(st === 'install' ? t('Show me how') : t('Turn on'))}</button></div></section>`;
}
export function notifState() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (!('Notification' in window)) return ios && !standalone ? 'install' : 'unsupported';
  return Notification.permission; // default | granted | denied
}
function forecastCards(d) {
  const pr = d.pr; if (!pr) return '';
  const gain = d.ep.deficit < 0;
  const card = (cls, k, r, s) => `<div class="${cls}"><span class="k">${esc(k)}</span><span class="v num">${fmtKg(r.weight)}</span>
    <span class="s">${esc(!gain && r.fat > 0 ? t('{kg} kg from start, about {fat} kg of it fat', { kg: signed(r.change), fat: fmtN(r.fat, 1) }) : t('{kg} kg from start', { kg: signed(r.change) }))}</span>${s ? `<span class="s">${esc(s)}</span>` : ''}</div>`;
  return `<div class="fc">${card('perfect', t('If 100% on track'), pr.perfect, t('If you hit your plan every day'))}${card('current', t('At your current pace'), pr.current, t('Based on {n} of {of} days logged', { n: pr.logged, of: pr.elapsed }))}</div>`;
}

// ---------------------------------------------------------------------------
// Food diary (client and coach)
// ---------------------------------------------------------------------------
export function foodView(ch, opts = {}) {
  if (!needs(ch)) return loading();
  const date = S.ui.foodDate || S.today;
  D.watchDay(ch, date);
  const d = derive(ch);
  const entries = ch.dayDocs[date];
  const yday = C.addDays(date, -1);
  D.watchDay(ch, yday);
  const yEntries = Object.values(ch.dayDocs[yday] || {});
  const rec = d.days[date] || { k: 0, p: 0, n: 0 };
  const target = dayLimit(ch, d, date).t; // past days keep the limit they had
  const b = C.budget(rec.k, target);
  const st = C.dayStatus(rec, target, d.plan, date === S.today);
  const stLabel = { cleared: t('Cleared: on target'), over: t('Over the limit'), under: t('Ate too little (under {n}% of limit)', { n: Math.round(C.clearBand(d.plan).low * 100) }), progress: t('Today so far'), none: t('Nothing logged') }[st];
  let body;
  const coachSide = ch.role === 'coach';
  const who = coachSide ? ((ch.profile && ch.profile.name) || t('Client')) : coachName();
  if (entries === undefined) body = loading();
  else {
    const list = Object.entries(entries).map(([id, e]) => ({ id, ...e }));
    body = MEALS.map(([m, mealEn]) => {
      const label = t(mealEn);
      const es = list.filter((e) => (e.meal || 'snack') === m).sort((a, b2) => (a.at || 0) - (b2.at || 0));
      const sum = es.reduce((a, e) => a + (Number(e.kcal) || 0), 0);
      const ys = !es.length ? yEntries.filter((e) => (e.meal || 'snack') === m && !e.est) : [];
      const item = (e) => {
        const bits = [e.g ? `${fmtN(e.g)} g` : t('amount unknown')];
        if (e.by === 'coach' && !coachSide) bits.push(t('added by coach'));
        if (e.estBy === 'coach' && !e.est) bits.push(coachSide ? t('your estimate') : t('estimated by coach'));
        const pend = e.est ? `<small class="flag-est">${esc(coachSide ? t('Tap to estimate') : t('Waiting for {who}', { who }))}</small>` : '';
        return `<div class="fi ${e.est ? 'pending' : ''}">
          ${e.ph ? `<button class="ph" data-act="view-photo" data-ph="${esc(e.ph)}" data-title="${esc(localName(e.name))}" data-sub="${esc(fmtDate(date, { rel: true }))}" aria-label="${esc(t('View photo of {food}', { food: localName(e.name) }))}"></button>` : `<span class="ph" aria-hidden="true">${I.food}</span>`}
          <button class="tap" data-act="edit-food" data-id="${esc(e.id)}" aria-label="${esc(e.est && coachSide ? t('Estimate {food}', { food: localName(e.name) }) : t('Edit {food}', { food: localName(e.name) }))}"><span class="t"><b>${esc(localName(e.name))}</b><small>${esc(bits.filter(Boolean).join(' · '))}</small>${macroPills(e)}${pend}</span>
          <span class="k num">${e.est ? '?' : fmtN(e.kcal)}<small>kcal</small></span></button></div>`;
      };
      return `<section class="win meal" aria-label="${esc(label)}"><h3>${esc(label)}<span>${es.length ? fmtN(sum) + ' kcal' : esc(t('Nothing yet'))}</span></h3>
        ${es.length ? `<div class="items">${es.map(item).join('')}</div>` : ''}
        <div class="meal-foot"><button class="addbtn" data-act="add-food" data-meal="${m}">${I.plus} ${esc(t(ADD_TO[m]))}</button>
        ${ys.length ? `<button class="addbtn alt" data-act="copy-meal" data-meal="${m}">${esc(tn(ys.length, 'Same as yesterday · {n} food · {kcal} kcal', 'Same as yesterday · {n} foods · {kcal} kcal', { kcal: fmtN(ys.reduce((a, e) => a + (Number(e.kcal) || 0), 0)) }))}</button>` : ''}</div></section>`;
    }).join('');
  }
  const noMacro = entries ? Object.values(entries).filter((e) => e && !e.est && !hasMacros(e)).length : 0;
  const noFibre = entries ? Object.values(entries).filter((e) => e && !e.est && hasMacros(e) && !hasFibre(e)).length : 0;
  return `
  <div class="datenav"><button class="iconbtn" data-act="food-day" data-d="-1" aria-label="${esc(t('Previous day'))}">${I.left}</button>
    <div class="grow">${esc(fmtDate(date, { rel: true, dow: date !== S.today }))}<small>${esc(stLabel)}</small></div>
    <button class="iconbtn" data-act="food-day" data-d="1" aria-label="${esc(t('Next day'))}" ${date >= S.today ? 'disabled style="opacity:.35"' : ''}>${I.right}</button></div>
  <section class="win ${b.level === 'over' ? 'danger' : ''}" aria-label="${esc(t('Day total'))}">
    <div class="row"><div class="grow"><b class="num" style="font-size:22px">${fmtN(rec.k)}</b> <span class="dim">/ ${fmtN(target)} kcal</span></div>
    <div class="num ${b.level === 'over' ? 'c-red' : 'c-blue'}" style="font-weight:600">${esc(b.left >= 0 ? t('{n} kcal left', { n: fmtN(b.left) }) : t('{n} kcal over', { n: fmtN(-b.left) }))}</div></div>
    <div class="meter ${b.level === 'over' ? 'red' : b.level === 'p5' || b.level === 'p10' || b.level === 'p20' ? 'amber' : ''}" style="margin-top:8px"><i style="width:${Math.min(100, b.pctUsed).toFixed(1)}%"></i></div>
    ${date === S.today ? cardioNote(d) : ''}${macroRow(rec, d.ep)}
    ${microRow(rec, d.ep, d.plan, entries)}
    ${rec.w ? `<p class="small c-amber" style="margin:10px 0 0">${esc(coachSide ? tn(rec.w, '{n} food waiting for your estimate (counted as 0 kcal until then).', '{n} foods waiting for your estimate (counted as 0 kcal until then).') : tn(rec.w, '{n} food waiting for {who}\'s estimate (counted as 0 kcal until then).', '{n} foods waiting for {who}\'s estimate (counted as 0 kcal until then).', { who }))}</p>` : ''}
    ${noMacro ? `<p class="hint" style="margin:8px 0 0">${esc(tn(noMacro, 'Protein, carbs, fat and fibre only count foods that have them ({n} food without).', 'Protein, carbs, fat and fibre only count foods that have them ({n} foods without).'))}</p>` : ''}
    ${noFibre ? `<p class="hint" style="margin:${noMacro ? 4 : 8}px 0 0">${esc(tn(noFibre, 'Fibre is missing on {n} food, so the real total is probably higher. Tap a food to add it.', 'Fibre is missing on {n} foods, so the real total is probably higher. Tap a food to add it.'))}</p>` : ''}
  </section>
  ${!coachSide && date === S.today && entries !== undefined ? guideNudge(rec, d.ep, b, ch.profile, { quiz: !!ch.loaded.status && quizState(ch, d).d !== S.today }) : ''}
  ${body}
  ${opts.coach ? '' : `<button class="fab" data-act="add-food" aria-label="${esc(t('Log food'))}">${I.plus}</button>`}`;
}

/** Answers to the question of the day, made safe (nobody can have answered on more days than they have been here). */
export const quizState = (ch, d) => cleanQuiz(ch.status && ch.status.client && ch.status.client.qz, d.daysIn);
/**
 * Food guide card (1.7): one useful line for right now, chosen from today's numbers, then today's question
 * if it is still open, then a tip. Always opens the matching Guide topic on the client's own goal.
 * front = the bigger version at the top of the Guide (never the question, which has its own card there).
 */
export function guideNudge(rec, ep, b, profile, { front = false, quiz = false } = {}) {
  const goal = goalOf(profile), gn = t(GOALS.find((g) => g.id === goal).short);
  const pLeft = ep.protein ? Math.round(ep.protein - ((rec && rec.p) || 0)) : 0;
  const fLeft = ep.fibre ? Math.round(ep.fibre - ((rec && rec.fb) || 0)) : 0;
  let to, kick, big, sub;
  if (pLeft >= 20) { to = 'protein'; kick = t('Protein'); big = t('{n} g protein to go today', { n: fmtN(pLeft) }); sub = t('Best protein picks for {goal}', { goal: gn }); }
  else if (fLeft >= 8) { to = 'fibre'; kick = t('Fibre'); big = t('{n} g fibre to go today', { n: fmtN(fLeft) }); sub = t('Easy fibre picks for {goal}', { goal: gn }); }
  else if (goal !== 'gain' && ['p10', 'p5', 'over'].includes(b.level)) { to = 'basics'; kick = t('Still hungry?'); big = t('Foods that fill you up for very few calories'); sub = t('Open the guide'); }
  else if (quiz && !front) { const q = dailyQuiz(S.today); to = ''; kick = t('Question of the day'); big = q.kind === 'duel' ? t(DUEL_Q[q.x.m]) : `“${t(q.x.claim)}”`; sub = t('Take a guess'); }
  else { const tip = dailyTip(goal, S.today); to = tip.s.id; kick = t('Tip of the day · {topic}', { topic: t(tip.s.title) }); big = t(tip.text); sub = t('More picks for {goal}', { goal: gn }); }
  const topic = GUIDE.find((s) => s.id === to), gc = topic ? topic.color : to ? 'var(--acc)' : 'var(--alt)';
  if (front) return `<a class="gyou" href="#guide/${to}" style="--gc:${gc}"><small>${esc(t('For you today'))}</small><b>${esc(big)}</b><span>${esc(sub)} <i aria-hidden="true">›</i></span></a>`;
  return `<a class="gnudge" href="#guide${to ? `/${to}` : ''}" style="--gc:${gc}" aria-label="${esc(t('Food Guide: {what}', { what: big }))}">
    <span class="gn-ic" aria-hidden="true">${I.book}</span>
    <span class="gn-t"><small>${esc(t('Food Guide · {what}', { what: kick }))}</small><b>${esc(big)}</b><span>${esc(sub)} ${I.right}</span></span></a>`;
}

ACTIONS['food-day'] = (el) => {
  const cur = S.ui.foodDate || S.today;
  const next = C.addDays(cur, Number(el.dataset.d));
  if (next > S.today) return;
  S.ui.foodDate = next;
  if (S.ch) D.unwatchOtherDays(S.ch, [next, C.addDays(next, -1)]);
  rerender();
};
ACTIONS['copy-meal'] = async (el) => {
  const ch = S.ch, date = S.ui.foodDate || S.today, m = el.dataset.meal;
  const src = Object.values(ch.dayDocs[C.addDays(date, -1)] || {}).filter((e) => (e.meal || 'snack') === m && !e.est);
  if (!src.length) return;
  const res = await D.saveFoods(ch, date, src.map((e) => { const c = { ...e }; delete c.ph; delete c.at; delete c.by; delete c.estBy; return c; }));
  D.fire(res.p);
  toast(tn(src.length, 'Repeated {n} item from yesterday', 'Repeated {n} items from yesterday'));
  if (ch.role === 'client') L.playFx();
  if (date === S.today && ch.role === 'client' && S.onKcalChange) S.onKcalChange(ch, res.before, res.after);
};
ACTIONS['view-photo'] = async (el) => openPhoto(S.ch, el.dataset.ph, el.dataset.title, el.dataset.sub);
/** Open a stored photo full-screen (loads it first if needed). */
export async function openPhoto(ch, id, title = '', sub = '') {
  let src = S.photoCache[id];
  if (!src || src === 1) { try { src = await D.getPhoto(ch.base, id); } catch (e) { src = null; } }
  if (!src) return toast(t('Photo not available.'), true);
  lightbox(src, { title, sub });
}
ACTIONS['add-food'] = (el) => foodSheet(S.ch, S.ui.foodDate && S.route.name !== 'home' ? S.ui.foodDate : S.today, null, el.dataset.meal);
ACTIONS['edit-food'] = (el) => foodSheet(S.ch, S.ui.foodDate || S.today, el.dataset.id);

/**
 * Add / edit food. Picks from "My foods" + the built-in list; grams auto-calculate
 * calories, protein, carbs and fat. The amount is optional (clients often don't
 * know the weight). A client can also leave the calories for the coach to estimate.
 */
export function foodSheet(ch, date, id, meal) {
  if (!ch || !ch.profile) return;
  const old = id ? (ch.dayDocs[date] || {})[id] : null;
  const coachSide = ch.role === 'coach';
  const v = (x) => (x === undefined || x === null ? '' : x);
  const f = {
    k100: old ? old.k100 ?? null : null, p100: old ? old.p100 ?? null : null, c100: old ? old.c100 ?? null : null, f100: old ? old.f100 ?? null : null, fb100: old ? old.fb100 ?? null : null,
    ...Object.fromEntries(MICROS.map((m) => [m.k + '100', old ? old[m.k + '100'] ?? null : null])),
    meal: old ? old.meal : (meal || C.mealFor()), manual: !!old && (old.k100 === null || old.k100 === undefined),
    photo: null, removePhoto: false, ph: old && old.ph, ask: !!(old && old.est && !coachSide), serving: null,
    units: [], u: -1, n: 1, est: false, bc: old ? old.bc || null : null,
  };
  const mine = () => Object.values(ch.foods || {}).sort((a, b) => (b.count || 0) - (a.count || 0) || (b.at || 0) - (a.at || 0));
  const estFor = old && old.est && coachSide;
  const s = sheet({
    title: estFor ? t('Estimate this food') : old ? t('Edit food') : t('Log food · {date}', { date: fmtDate(date, { rel: true }) }),
    html: `<div class="stack">
      ${estFor ? `<p class="preview" style="margin:0">${esc(t('{name} didn\'t know the calories and asked you to estimate. Enter them below; they\'ll be told when you save.', { name: ch.profile.name || t('Your client') }))}</p>` : ''}
      <div class="f"><label for="fs-name">${esc(t('Food'))}</label><div class="row fs-s"><input class="in grow" id="fs-name" autocomplete="off" placeholder="${esc(t('Search or type a food name'))}" value="${esc(old ? old.name : '')}" maxlength="80"><button type="button" class="btn scanb" id="fs-scan" aria-label="${esc(t('Scan a barcode'))}">${I.scan}<span>${esc(t('Scan'))}</span></button></div></div>
      <p class="preview hide" id="fs-src" style="margin:0"></p>
      <div class="sugg" id="fs-sugg" role="listbox" aria-label="${esc(t('Suggestions'))}"></div>
      <div class="grid2">
        <label class="f"><span>${esc(t('Amount'))} <span class="mute">${esc(t('(optional)'))}</span></span><span class="unit" data-u="g"><input class="in" id="fs-g" type="number" inputmode="decimal" min="0" max="5000" step="1" placeholder="${esc(t('Unsure? Skip'))}" value="${esc(v(old && old.g))}"></span></label>
        <div class="f"><span class="lab-row"><span>${esc(t('Calories'))}</span>${coachSide ? '' : `<label class="mini-tog"><input type="checkbox" id="fs-ask" ${f.ask ? 'checked' : ''}>${esc(t('Ask coach'))}</label>`}</span>
          <span class="unit" data-u="kcal"><input class="in" id="fs-k" type="number" inputmode="decimal" min="0" max="10000" step="1" aria-label="${esc(t('Calories'))}" value="${esc(old && !old.est ? v(old.kcal) : '')}"></span></div>
      </div>
      <div class="units hide" id="fs-units"></div>
      <p class="hint" id="fs-per" style="margin:-4px 0 0"></p>
      <div class="f"><span style="font-weight:500">${esc(t('Protein, carbs, fat and fibre'))} <span class="mute">${esc(t('(optional)'))}</span></span>
        <div class="mgrid"><label><span class="mlab p"><i></i>${esc(t('Protein'))}</span><span class="unit" data-u="g"><input class="in mp-in-p" id="fs-p" type="number" inputmode="decimal" min="0" max="500" step="0.1" aria-label="${esc(t('Protein in grams'))}" value="${esc(v(old && old.p))}"></span></label>
        <label><span class="mlab c"><i></i>${esc(t('Carbs'))}</span><span class="unit" data-u="g"><input class="in mp-in-c" id="fs-c" type="number" inputmode="decimal" min="0" max="1000" step="0.1" aria-label="${esc(t('Carbs in grams'))}" value="${esc(v(old && old.c))}"></span></label>
        <label><span class="mlab f"><i></i>${esc(t('Fat'))}</span><span class="unit" data-u="g"><input class="in mp-in-f" id="fs-f" type="number" inputmode="decimal" min="0" max="500" step="0.1" aria-label="${esc(t('Fat in grams'))}" value="${esc(v(old && old.f))}"></span></label>
        <label><span class="mlab fb"><i></i>${esc(t('Fibre'))}</span><span class="unit" data-u="g"><input class="in mp-in-fb" id="fs-fb" type="number" inputmode="decimal" min="0" max="200" step="0.1" aria-label="${esc(t('Fibre in grams'))}" value="${esc(v(old && old.fb))}"></span></label></div>
        <p class="hint" style="margin:6px 0 0">${esc(t('Fibre on a label: "dietary fibre" (ใยอาหาร).'))}</p></div>
      <details class="f mic" ${old && hasMicro(old) ? 'open' : ''}><summary>${esc(t('More nutrients'))} <span class="mute">${esc(t('(optional)'))}</span></summary>
        <div class="mgrid m5">${MICROS.map((m) => `<label><span class="mlab">${esc(t(m.name))}</span><span class="unit" data-u="${m.unit}"><input class="in" id="fs-${m.k}" type="number" inputmode="decimal" min="0" max="${m.max}" step="${m.unit === 'g' ? '0.1' : '1'}" aria-label="${esc(t('{what} in {unit}', { what: t(m.name), unit: m.unit }))}" value="${esc(v(old && old[m.k]))}"></span></label>`).join('')}</div>
        <p class="hint" style="margin:6px 0 0">${esc(t('Built-in foods fill these in. On a Thai label: น้ำตาล sugar, โซเดียม sodium, ไขมันอิ่มตัว saturated fat, คอเลสเตอรอล cholesterol.'))}</p></details>
      <div class="seg" role="group" aria-label="${esc(t('Meal'))}">${MEALS.map(([m, l]) => `<button type="button" data-meal="${m}" class="${f.meal === m ? 'on' : ''}">${esc(t(l))}</button>`).join('')}</div>
      <div class="photo-pick"><button type="button" class="thumb" id="fs-thumb" aria-label="${esc(t('Photo'))}" ${f.ph ? `data-ph="${esc(f.ph)}"` : ''}>${f.ph ? '' : I.camera}</button>
        <div class="grow"><b>${esc(t('Photo'))}</b> <span class="dim small">${esc(t('(optional)'))}</span><br><span class="dim small" id="fs-phl">${esc(f.ph ? t('Tap the photo to see it full-screen') : t('Tap to take or choose a photo'))}</span>
        <div class="acts"><label class="link" id="fs-pickl" style="cursor:pointer">${esc(f.ph ? t('Change photo') : t('Add photo'))}<input type="file" accept="image/*" id="fs-file" class="hide"></label>${f.ph ? `<button class="link" id="fs-rmph" type="button">${esc(t('Remove photo'))}</button>` : ''}</div></div></div>
      ${old ? `<button class="btn danger block" id="fs-del">${I.trash} ${esc(t('Delete'))}</button>` : ''}
    </div><div class="sfoot"><div class="preview" id="fs-prev"></div>
      <p class="err hide" id="fs-err"></p>
      <button class="btn primary block" id="fs-save">${esc(estFor ? t('Save estimate') : old ? t('Save changes') : t('Add to food log'))}</button></div>`,
    onMount(el, api) {
      const name = $('#fs-name', el), g = $('#fs-g', el), k = $('#fs-k', el), p = $('#fs-p', el), c = $('#fs-c', el), fat = $('#fs-f', el), fib = $('#fs-fb', el), sugg = $('#fs-sugg', el), ask = $('#fs-ask', el);
      const mi = Object.fromEntries(MICROS.map((m) => [m.k, $('#fs-' + m.k, el)]));
      const NOMICRO = Object.fromEntries(MICROS.map((m) => [m.k + '100', null]));
      hydratePhotos(el, ch);
      // ---- amounts people think in (1.16): "3 eggs", "1 cup", "10 cherries" ----
      const ub = $('#fs-units', el);
      const drawUnits = () => {
        const on = f.units.length && !f.ask;
        ub.classList.toggle('hide', !on); if (!on) { ub.innerHTML = ''; return; }
        const u = f.units[f.u];
        ub.innerHTML = `<div class="chips" role="group" aria-label="${esc(t('Measure by'))}"><button type="button" class="chip ${u ? '' : 'on'}" data-u="-1" aria-pressed="${!u}">${esc(t('Grams'))}</button>${f.units.map(([c, w], i) => `<button type="button" class="chip ${i === f.u ? 'on' : ''}" data-u="${i}" aria-pressed="${i === f.u}">${esc(t(UNITS[c]))} <small>${fmtN(w, w % 1 ? 1 : 0)} g</small></button>`).join('')}</div>${u ? `<div class="ustep"><button type="button" class="btn" data-n="-" aria-label="${esc(t('Less'))}">−</button><b class="num" role="status">${fmtN(f.n, f.n % 1 ? 1 : 0)}</b><button type="button" class="btn" data-n="+" aria-label="${esc(t('More'))}">+</button><span class="dim">× ${esc(t(UNITS[u[0]]))} = ${fmtN(Math.round(f.n * u[1]))} g</span></div>` : ''}`;
      };
      const setN = (n) => { f.n = Math.min(100, Math.max(0.5, n)); g.value = Math.max(1, Math.round(f.n * f.units[f.u][1])); drawUnits(); recalc(); };
      /** Which measure fits the amount already there (180 g apple = 1 each). */
      const fitUnit = () => { const w = Number(g.value); f.u = -1; if (w > 0) f.units.some(([, x], i) => { const n = w / x, m = Math.round(n * 2) / 2; if (m >= 0.5 && m <= 12 && Math.abs(n - m) * x <= 0.6) { f.u = i; f.n = m; return true; } return false; }); };
      ub.onclick = (e) => {
        const c = e.target.closest('[data-u]'), b = e.target.closest('[data-n]');
        if (c) { const i = Number(c.dataset.u); f.u = i; if (i < 0) { drawUnits(); g.focus(); g.select(); return; } const n = Number(g.value) / f.units[i][1]; setN(n > 0 ? (n < 3 ? Math.max(0.5, Math.round(n * 2) / 2) : Math.round(n)) : 1); }
        else if (b) setN(b.dataset.n === '+' ? (f.n < 1 ? 1 : Math.floor(f.n) + 1) : (f.n <= 1 ? 0.5 : Math.ceil(f.n) - 1));
      };
      const per = () => {
        const per_ = $('#fs-per', el);
        if (f.ask) { per_.textContent = t('{coach} will fill in the calories. A photo helps them estimate.', { coach: coachName() }); return; }
        if (f.k100 !== null && !f.manual) {
          const m = [f.p100 !== null ? t('{n} g protein', { n: fmtN(f.p100, 1) }) : '', f.c100 !== null ? t('{n} g carbs', { n: fmtN(f.c100, 1) }) : '', f.f100 !== null ? t('{n} g fat', { n: fmtN(f.f100, 1) }) : '', f.fb100 !== null ? t('{n} g fibre', { n: fmtN(f.fb100, 1) }) : ''].filter(Boolean).join(' · ');
          const tags = foodTags({ kcal100: f.k100, p100: f.p100, fb100: f.fb100 }).map((x) => t(x)); if (f.est) tags.push((foodMeta(name.value) || {}).cat === 'store' ? t('typical pack label; scan yours for the exact numbers') : t('typical recipe, so portions and shops differ'));
          per_.textContent = (g.value === '' ? t('Amount unknown: the numbers are for a typical serving ({n} g). Change them if your portion was bigger or smaller.', { n: fmtN(f.serving || 100) }) : t('{kcal} kcal{macros} per 100 g · the numbers follow the amount', { kcal: fmtN(f.k100, 0), macros: m ? ' · ' + m : '' })) + (tags.length ? ` · ${tags.join(', ')}` : '');
        } else if (f.serving === 0) per_.textContent = t('Your usual serving. Change the numbers if this one was different.');
        else per_.textContent = g.value === '' ? t('No weight? That\'s fine: type your best guess of the calories, or tick "Ask coach".') : t('Type calories from the label, or pick a food to auto-calculate.');
      };
      const preview = () => {
        if (f.ask) { $('#fs-prev', el).textContent = t('Counted as 0 kcal until your coach adds the estimate.'); return; }
        if (date !== S.today && !old) { $('#fs-prev', el).textContent = t('Logging for {date}.', { date: fmtDate(date, { dow: true }) }); return; }
        const d = derive(ch);
        const rec = d.days[date] || { k: 0 };
        const tgt = dayLimit(ch, d, date).t;
        const after = rec.k - (old ? Number(old.kcal) || 0 : 0) + (Number(k.value) || 0);
        const b = C.budget(after, tgt);
        const col = b.level === 'over' || b.level === 'p5' ? 'c-red' : b.level === 'p10' || b.level === 'p20' ? 'c-amber' : 'c-blue';
        $('#fs-prev', el).innerHTML = `${esc(coachSide ? t('Their day after this:') : t('After logging this:'))} <b class="${col} num">${esc(b.left >= 0 ? t('{n} kcal left', { n: fmtN(b.left) }) : t('{n} kcal over', { n: fmtN(-b.left) }))}</b> <span class="dim">${esc(t('({pct}% of the {limit} kcal limit)', { pct: Math.max(0, Math.round(b.pctLeft)), limit: fmtN(tgt) }))}</span>`;
      };
      const setAsk = (on) => {
        f.ask = on;
        for (const i of [k, p, c, fat, fib, ...Object.values(mi)]) { i.disabled = on; if (on) i.value = ''; }
        k.placeholder = on ? t('Coach fills in') : '';
        drawUnits(); per(); preview();
      };
      const recalc = () => {
        if (f.k100 !== null && !f.manual && g.value !== '') {
          const r = C.scaleFood({ kcal100: f.k100, p100: f.p100, c100: f.c100, f100: f.f100, fb100: f.fb100, ...Object.fromEntries(MICROS.map((m) => [m.k + '100', f[m.k + '100']])) }, Number(g.value) || 0);
          k.value = r.kcal; p.value = r.p ?? ''; c.value = r.c ?? ''; fat.value = r.f ?? ''; fib.value = r.fb ?? '';
          for (const m of MICROS) mi[m.k].value = r[m.k] ?? '';
        }
        per(); preview();
      };
      /** Numbers the app filled in belong to that food only: a new name starts empty. Anything typed by hand stays. */
      const dropAuto = () => {
        if (old || !((f.k100 !== null && !f.manual) || f.serving === 0)) return;
        for (const i of [k, p, c, fat, fib, ...Object.values(mi)]) i.value = '';
        if (f.auto || f.serving === 0) g.value = '';
        f.auto = false; preview();
      };
      const clearFood = () => { Object.assign(f, { k100: null, p100: null, c100: null, f100: null, fb100: null, ...NOMICRO, manual: true, serving: null, units: [], u: -1, est: false }); };
      const source = (h) => { const b = $('#fs-src', el); b.classList.toggle('hide', !h); b.innerHTML = h || ''; };
      /** Fill the form from a food in the list, "My foods" or a scanned pack. */
      const pick = (x, keep = {}) => {
        name.value = x.name;
        if (ask && ask.checked) { ask.checked = false; setAsk(false); }
        f.bc = keep.bc || x.bc || (f.pend ? f.bc : null); f.pend = false; source(keep.src || '');
        if (x.kcal100 !== undefined) {
          const m = keep.bc ? null : foodMeta(x.name);
          Object.assign(f, { k100: x.kcal100, p100: x.p100 ?? null, c100: x.c100 ?? null, f100: x.f100 ?? null, fb100: x.fb100 ?? null, ...Object.fromEntries(MICROS.map((y) => [y.k + '100', x[y.k + '100'] ?? null])), manual: false, serving: x.serving || 100, units: keep.units || (m ? m.units : []), est: !!(m && m.est) });
          if (!g.value || f.auto) g.value = x.serving || 100;
          f.auto = true; fitUnit(); drawUnits(); recalc();
        } else { // per-serving food (amount was unknown when it was logged)
          clearFood(); f.serving = 0; drawUnits();
          g.value = ''; k.value = x.kcalServ ?? ''; p.value = x.pServ ?? ''; c.value = x.cServ ?? ''; fat.value = x.fServ ?? ''; fib.value = x.fbServ ?? '';
          for (const m of MICROS) mi[m.k].value = x[m.k + 'Serv'] ?? '';
          per(); preview();
        }
        sugg.innerHTML = ''; sugg.classList.add('hide');
        if (x.kcal100 !== undefined) { g.focus(); g.select(); } else k.focus();
      };
      let browse = null; // the open group while browsing
      const row = (x, i) => `<button type="button" data-i="${i}" role="option"><span>${esc(x.name)}${x.mine ? `<span class="mine">${esc(t('RECENT'))}</span>` : ''}</span><small>${x.pack ? esc(t('{n} kcal · {g} g', { n: fmtN((x.kcal100 * x.serving) / 100), g: fmtN(x.serving) })) : x.kcal100 !== undefined ? `${fmtN(x.kcal100)} kcal/100 g` : esc(t('{n} kcal/serving', { n: fmtN(x.kcalServ) }))}</small></button>`;
      const showSugg = () => {
        const q = name.value.trim();
        if (q) browse = null;
        const list = browse ? foodsIn(browse) : searchFoods(q, mine(), q ? 25 : 8, { th: isTh() });
        const chosen = (f.k100 !== null || f.serving === 0) && list.length >= 1 && list[0].name === name.value;
        if (chosen || (!q && !browse && f.pend)) { sugg.innerHTML = ''; sugg.classList.add('hide'); return; }
        sugg.classList.remove('hide');
        const cats = `<div class="browse"><span class="hint">${esc(t('Browse'))}</span><div class="chips">${FOOD_CATS.map(([c, l]) => `<button type="button" class="chip sm" data-cat="${c}">${esc(t(l))}</button>`).join('')}</div></div>`;
        const head = browse ? `<div class="bh"><button type="button" class="link" data-cat="">‹ ${esc(t('Back'))}</button><b>${esc(t(FOOD_CATS.find(([c]) => c === browse)[1]))}</b><small class="dim">${list.length}</small></div>`
          : !q ? cats + (list.length ? `<div class="hint" style="padding:8px 12px">${esc(t('Your recent foods'))}</div>` : '')
            : list.length && list[0].typo ? `<div class="hint" style="padding:8px 12px">${esc(t('Did you mean:'))}</div>` : '';
        sugg.innerHTML = head + list.map((x, i) => (browse && x.sec && x.sec !== (list[i - 1] || {}).sec ? `<div class="bsec">${esc(t(x.sec))}</div>` : '') + row(x, i)).join('') + (q && !list.length ? `<p class="hint" style="padding:10px 12px;margin:0">${esc(coachSide ? t('Not in the list. Type the calories yourself.') : t('Not in the list. Type the calories yourself, scan the barcode, or tick "Ask coach".'))}</p>` : '');
        sugg.scrollTop = 0;
        sugg.onclick = (e) => {
          const cb = e.target.closest('[data-cat]'); if (cb) { browse = cb.dataset.cat || null; showSugg(); return; }
          const b = e.target.closest('button[data-i]'); if (b) pick(list[Number(b.dataset.i)]);
        };
      };
      // ---- barcode (1.16): first this client's own remembered packs, then Open Food Facts ----
      const useCode = async (code) => {
        const own = mine().find((m) => sameCode(m.bc, code));
        if (own) { pick(searchFoods('', [own], 1, { th: isTh() })[0], { bc: code, src: esc(t('You logged this pack before.')) }); return; }
        source(esc(t('Looking up {code}…', { code })));
        const res = await lookupCode(code, { th: isTh() });
        if (!el.isConnected) return;
        const link = `<a href="${OFF}/product/${encodeURIComponent(code)}" target="_blank" rel="noopener noreferrer">Open Food Facts ↗</a>`;
        if (res.st === 'ok') {
          const x = res.item;
          pick(x, { bc: code, units: x.pack ? [['pack', x.pack]] : [], src: `${esc(x.whole ? t('Found. The database had this box\'s numbers for the whole pack, so they were worked out per 100 g. Check them against the label.') : t('Found. Check the numbers against the label before you save.'))} <span class="dim">© ${link}</span>` });
          return;
        }
        dropAuto(); clearFood(); drawUnits(); f.bc = code; f.pend = true;
        name.value = (res.item && res.item.name) || '';
        sugg.innerHTML = ''; sugg.classList.add('hide');
        source(esc(res.st === 'offline' ? t('No connection to the food database. Type the numbers from the label; this barcode will remember them.') : t('This pack isn\'t in the database yet. Type the numbers from its label once, and this barcode will fill them in next time.')) + ` <button type="button" class="link" id="fs-like">${esc(t('Or pick a similar 7-Eleven food'))}</button>`);
        const like = $('#fs-like', el); if (like) like.onclick = () => { name.value = ''; browse = 'store'; showSugg(); };
        per(); (name.value ? k : name).focus();
      };
      $('#fs-scan', el).onclick = async () => { name.blur(); const code = await scanSheet(); if (code) useCode(code); };
      loadMoreFoods().then((ok) => {
        if (!ok || !el.isConnected) return;
        if (old && f.k100 !== null && !f.bc) { const m = foodMeta(old.name); if (m) { f.units = m.units; f.est = m.est; fitUnit(); drawUnits(); per(); } }
        else if (document.activeElement === name || !name.value) showSugg();
      });
      name.oninput = () => { if ((f.k100 !== null || f.serving === 0) && !old) { dropAuto(); clearFood(); f.bc = null; f.pend = false; source(''); drawUnits(); } showSugg(); per(); };
      name.onfocus = showSugg;
      g.oninput = () => { f.auto = false; if (f.u >= 0) { f.u = -1; drawUnits(); } recalc(); };
      const typed = () => { if (f.k100 !== null) { f.manual = true; per(); } preview(); };
      k.oninput = typed; p.oninput = typed; c.oninput = typed; fat.oninput = typed; fib.oninput = typed;
      for (const i of Object.values(mi)) i.oninput = typed;
      if (ask) ask.onchange = () => setAsk(ask.checked);
      el.querySelector('.seg').onclick = (e) => { const b = e.target.closest('button[data-meal]'); if (!b) return; f.meal = b.dataset.meal; $$('.seg button', el).forEach((x) => x.classList.toggle('on', x === b)); };
      const thumb = $('#fs-thumb', el), fileIn = $('#fs-file', el);
      thumb.onclick = () => {
        if (f.photo) lightbox(f.photo, { title: name.value || t('Photo') });
        else if (f.ph && !f.removePhoto) openPhoto(ch, f.ph, name.value || t('Photo'));
        else fileIn.click();
      };
      const markThumb = () => { thumb.classList.toggle('has', !!(f.photo || (f.ph && !f.removePhoto))); };
      markThumb();
      fileIn.onchange = async (e) => {
        const file = e.target.files[0]; if (!file) return;
        try {
          f.photo = await compressImage(file); f.removePhoto = false;
          thumb.style.backgroundImage = `url("${f.photo}")`; thumb.innerHTML = '';
          $('#fs-phl', el).textContent = t('Photo added · tap it to see it full-screen'); $('#fs-pickl', el).firstChild.textContent = t('Change photo'); markThumb();
        } catch (err) { toast(err.message, true); }
      };
      const rm = $('#fs-rmph', el); if (rm) rm.onclick = () => { f.removePhoto = true; f.photo = null; thumb.style.backgroundImage = ''; thumb.innerHTML = I.camera; $('#fs-phl', el).textContent = t('Photo will be removed when you save'); rm.remove(); markThumb(); };
      $('#fs-save', el).onclick = async () => {
        const err = $('#fs-err', el);
        const num = (i) => (i.value === '' ? null : Number(i.value));
        const nm = name.value.trim(), gv = num(g), kv = num(k), pv = num(p), cv = num(c), fv = num(fat), fbv = num(fib);
        const bad = (m, inp) => { err.textContent = m; err.classList.remove('hide'); inp && inp.classList.add('bad'); inp && inp.focus(); };
        $$('.in', el).forEach((x) => x.classList.remove('bad'));
        if (!nm) return bad(t('Name the food.'), name);
        if (g.validity && g.validity.badInput) g.value = ''; // e.g. "." typed = I don't know
        if (gv !== null && g.value !== '' && (!(gv > 0) || gv > 5000)) return bad(t('Amount must be 1–5000 g, or leave it empty if you don\'t know.'), g);
        if (!f.ask && (kv === null || !(kv >= 0) || kv > 10000)) return bad(g.value === '' && !coachSide ? t('Enter your best guess of the calories, or tick "Ask coach".') : t('Enter calories (0–10000).'), k);
        for (const [val, inp, lbl, max] of [[pv, p, t('Protein'), 500], [cv, c, t('Carbs'), 1000], [fv, fat, t('Fat'), 500], [fbv, fib, t('Fibre'), 200]]) if (val !== null && (!(val >= 0) || val > max)) return bad(t('{what} must be 0–{max} g.', { what: lbl, max }), inp);
        const mv = Object.fromEntries(MICROS.map((m) => [m.k, num(mi[m.k])]));
        for (const m of MICROS) if (mv[m.k] !== null && (!(mv[m.k] >= 0) || mv[m.k] > m.max)) { mi[m.k].closest('details').open = true; return bad(t('{what} must be 0–{max} {unit}.', { what: t(m.name), max: fmtN(m.max), unit: m.unit }), mi[m.k]); }
        if (mv.sg !== null && cv !== null && mv.sg > cv + 0.5) { mi.sg.closest('details').open = true; return bad(t('Sugar is part of carbs, so it can\'t be more than the carbs.'), mi.sg); }
        if (mv.sf !== null && fv !== null && mv.sf > fv + 0.5) { mi.sf.closest('details').open = true; return bad(t('Saturated fat is part of fat, so it can\'t be more than the fat.'), mi.sf); }
        const entry = { name: nm.slice(0, 80), meal: f.meal };
        const grams = g.value === '' ? null : Math.round(gv);
        if (grams) entry.g = grams;
        if (f.bc) entry.bc = f.bc; // remembered with "My foods", so the next scan fills itself in
        if (f.ask) { entry.kcal = 0; entry.est = true; }
        else {
          entry.kcal = Math.round(kv);
          if (pv !== null) entry.p = C.round(pv, 1);
          if (cv !== null) entry.c = C.round(cv, 1);
          if (fv !== null) entry.f = C.round(fv, 1);
          if (fbv !== null) entry.fb = C.round(fbv, 1);
          for (const m of MICROS) if (mv[m.k] !== null) entry[m.k] = m.unit === 'g' ? C.round(mv[m.k], 1) : Math.round(mv[m.k]);
          if (f.k100 !== null && !f.manual && grams) { entry.k100 = f.k100; for (const key of ['p100', 'c100', 'f100', 'fb100', ...MICROS.map((m) => m.k + '100')]) if (f[key] !== null && f[key] !== undefined) entry[key] = f[key]; }
          if (old && old.est && coachSide) entry.estBy = 'coach';
          else if (old && old.estBy && Number(old.kcal) === entry.kcal) entry.estBy = old.estBy;
        }
        $('#fs-save', el).disabled = true;
        const res = await D.saveFood(ch, date, id || D.newId(), entry, { photo: f.photo, removePhoto: f.removePhoto });
        api.close();
        D.fire(res.p, old ? (estFor ? t('Estimate saved. {name} will see it.', { name: ch.profile.name || t('Your client') }) : t('Saved')) : null);
        if (!old) toast(f.ask ? t('{food} logged · {coach} will estimate the calories', { food: entry.name, coach: coachName() }) : t('{food} · {n} kcal logged', { food: entry.name, n: fmtN(entry.kcal) }));
        if (!old && ch.role === 'client') L.playFx();
        if (estFor || (f.ask && !(old && old.est))) D.queuePush(ch, estFor ? 'est-done' : 'est-req', { date });
        if (date === S.today && ch.role === 'client' && S.onKcalChange) S.onKcalChange(ch, res.before, res.after);
      };
      if (old) $('#fs-del', el).onclick = async () => { if (await confirmBox(t('Delete "{food}"?', { food: old.name }), { ok: t('Delete'), danger: true })) { api.close(); D.deleteFood(ch, date, id); } };
      if (f.ask) setAsk(true); else { per(); preview(); }
      if (!old) { showSugg(); setTimeout(() => name.focus(), 250); }
      else { sugg.classList.add('hide'); if (estFor) setTimeout(() => k.focus(), 250); }
    },
  });
  return s;
}

/** Load stored photos into any element with data-ph. */
export function hydratePhotos(root, ch) {
  if (!ch) return;
  for (const el of $$('[data-ph]', root)) {
    const id = el.dataset.ph;
    const set = (src) => {
      if (!src) return;
      if (el.tagName === 'IMG') el.src = src; else el.style.backgroundImage = `url("${src}")`;
      if (!el.dataset.lb) { el.dataset.lb = '1'; if (el.tagName === 'IMG') el.onclick = (e) => { e.stopPropagation(); lightbox(src, { title: el.dataset.title || el.alt || '' }); }; }
    };
    const c = S.photoCache[id];
    if (c && c !== 1) set(c);
    else if (c !== 1) { S.photoCache[id] = 1; D.getPhoto(ch.base, id).then((src) => { if (!src) delete S.photoCache[id]; else { S.photoCache[id] = src; set(src); for (const o of $$(`[data-ph="${id}"]`)) if (o !== el) o.tagName === 'IMG' ? (o.src = src) : (o.style.backgroundImage = `url("${src}")`); } }).catch(() => { delete S.photoCache[id]; }); }
  }
}

// ---------------------------------------------------------------------------
// Progress: check-ins (coach's basis) + forecast + history
// ---------------------------------------------------------------------------
const STATUS_FLAG = { due: ['amber', N_('Due today')], overdue: ['red', N_('Overdue')], done: ['green', N_('Done')], upcoming: ['blue', N_('Not due yet')] };
export function progressView(ch, opts = {}) {
  if (!needs(ch)) return loading();
  const d = derive(ch);
  const coach = !!opts.coach;
  const rows = d.checkins.map((c) => {
    const [cls, lbl] = STATUS_FLAG[c.status] || ['blue', ''];
    const flagText = c.status === 'overdue' ? tn(c.lateDays, 'Overdue by {n} day', 'Overdue by {n} days') : t(lbl);
    const val = c.item ? (c.m.kind === 'photo' ? esc(t('Photo')) : `${fmtN(c.item.v, c.m.unit === 'steps' ? 0 : 1)} ${esc(mUnit(c.m.unit))}`) : '';
    return `<div class="quest ${c.status === 'done' ? 'done' : ''}">
      <span class="ck">${c.status === 'done' ? I.check : ''}</span>
      <span class="t">${esc(mLabel(c.m))} <span class="flag ${cls}">${esc(flagText)}</span><small>${esc(freqText(c.m))}${c.next && c.status !== 'due' && c.status !== 'overdue' ? ` · ${esc(t('next due {date}', { date: fmtDate(c.next, { rel: true, dow: true }) }))}` : ''}${val ? ` · ${val}` : ''}</small></span>
      ${!coach && (c.status === 'due' || c.status === 'overdue') ? `<button class="btn sm primary" data-act="checkin" data-m="${esc(c.m.id)}">${esc(t('Log'))}</button>` : ''}
      ${!coach && c.status === 'done' ? `<button class="btn sm ghost" data-act="checkin" data-m="${esc(c.m.id)}" data-id="${esc(c.item.id)}">${esc(t('Edit'))}</button>` : ''}</div>`;
  }).join('');
  const pr = d.pr;
  const metrics = (d.plan.metrics || []);
  const hist = metrics.map((m) => {
    const its = d.items.filter((i) => i.m === m.id).sort((a, b) => (a.d < b.d ? 1 : -1));
    if (!its.length) return '';
    if (m.kind === 'photo') {
      return `<section class="win" id="sec-${esc(m.id)}" aria-label="${esc(mLabel(m))}"><div class="win-h"><span class="tag">${esc(mLabel(m))}</span></div><div class="grid3">${its.map((i) => `<div><img data-ph="${esc(i.ph || '')}" alt="${esc(mLabel(m))} ${esc(i.d)}" style="width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:8px;border:1px solid var(--line2);background:#071022"><div class="tiny dim">${esc(fmtDate(i.d))}</div></div>`).join('')}</div></section>`;
    }
    const first = m.id === 'weight' ? Number(d.p.startWeight) : Number(its[its.length - 1].v);
    const lastV = Number(its[0].v);
    const open = !!(S.ui.histOpen && S.ui.histOpen[m.id]), shown = open ? its : its.slice(0, 3);
    return `<section class="win" id="sec-${esc(m.id)}" aria-label="${esc(mLabel(m))}"><div class="win-h"><span class="tag">${esc(mLabel(m))}</span><span class="grow"></span><span class="num">${fmtN(lastV, m.unit === 'steps' ? 0 : 1)} ${esc(mUnit(m.unit))}</span></div>
      ${its.length > 1 || m.id === 'weight' ? `${rangeBar(m.id, 'metric', d)}<div class="chart" data-chart="${esc(m.id)}" style="height:180px"></div><p class="chart-hint">${esc(t('Tap or drag on the chart to read exact values.'))}</p>` : ''}
      <p class="dim small" style="margin:8px 0 4px">${esc(m.id === 'weight' ? t('Change since you started:') : t('Change since the first check-in:'))} <b class="num">${signed(lastV - first, m.unit === 'steps' ? 0 : 1)} ${esc(mUnit(m.unit))}</b></p>
      <div>${shown.map((i) => `<div class="quest" ${coach ? '' : `data-act="checkin" data-m="${esc(m.id)}" data-id="${esc(i.id)}" role="button" tabindex="0" style="cursor:pointer"`}><span class="t">${esc(fmtDate(i.d, { dow: true }))}</span><span class="v num">${fmtN(i.v, m.unit === 'steps' ? 0 : 1)} ${esc(mUnit(m.unit))}</span>${coach ? '' : `<span class="chev dim" style="width:16px;height:16px;display:inline-block">${I.right}</span>`}</div>`).join('')}</div>
      ${its.length > 3 ? `<div class="more"><button class="link" data-act="hist-toggle" data-m="${esc(m.id)}">${esc(open ? t('Show fewer') : t('Show all {n} check-ins', { n: its.length }))}</button></div>` : ''}</section>`;
  }).join('');
  const jumps = [['sec-checkins', t('Check-ins')], ...(coach ? [] : [['sec-kcal', t('Calories')]]), ['sec-forecast', t('Forecast')],
    ...metrics.filter((m) => d.items.some((i) => i.m === m.id)).map((m) => ['sec-' + m.id, mLabel(m)])];
  return `
  <nav class="jumps" aria-label="${esc(t('Jump to'))}">${jumps.map(([id, l]) => `<button type="button" class="chip" data-act="jump" data-to="${esc(id)}">${esc(l)}</button>`).join('')}</nav>
  <section class="win" id="sec-checkins" aria-label="${esc(t('Check-ins'))}">
    <div class="win-h"><span class="tag">${esc(t('Check-ins'))}</span><span class="grow"></span>${coach ? `<a href="#c/${esc(ch.uid)}/plan">${esc(t('Change what they track'))}</a>` : ''}</div>
    ${rows || `<p class="dim" style="margin:0">${esc(coach ? t('No check-ins set. Open Plan to choose what this client tracks and how often.') : t('{coach} hasn\'t set any check-ins for you yet.', { coach: coachName() }))}</p>`}
    ${!coach && rows ? `<p class="hint" style="margin:10px 0 0">${esc(t('{coach} decides what you track and how often.', { coach: coachName() }))}</p>` : ''}
  </section>
  ${coach ? '' : kcalSection(d)}
  ${pr ? forecastSection(d) : `<section class="win" id="sec-forecast"><div class="win-h"><span class="tag">${esc(t('Forecast'))}</span></div><p class="dim" style="margin:0">${esc(coach ? t('Set a goal date to see your forecast.') : t('Set a goal date in your profile to see your forecast.'))}</p>${coach ? '' : `<button class="btn block" style="margin-top:12px" data-act="edit-goal">${esc(t('Set goal'))}</button>`}</section>`}
  ${hist}`;
}
function freqText(m) {
  if (m.freq === 'daily') return t('Every day');
  if (m.freq === 'weekly') return t('Every {day}', { day: t(C.WEEKDAYS[m.weekday ?? 1]) });
  if (m.freq === 'biweekly') return t('Every other {day}', { day: t(C.WEEKDAYS[m.weekday ?? 1]) });
  if (m.freq === 'everyN') return t('Every {n} days', { n: m.n || 1 });
  if (m.freq === 'monthly') { const n = m.dom || 1; return t('Monthly, on the {nth}', { nth: isTh() ? n : `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}` }); }
  return t('Off');
}
function forecastSection(d) {
  const pr = d.pr, p = d.p, gain = d.ep.deficit < 0;
  const gw = Number(p.goalWeight);
  const etaLine = (k, v) => `<div class="quest"><span class="t">${esc(k)}</span><span class="v">${v}</span></div>`;
  return `<section class="win" id="sec-forecast" aria-label="${esc(t('Forecast'))}">
    <div class="win-h"><span class="tag">${esc(t('Forecast'))}</span><span class="grow"></span><span class="dim small">${esc(t('{n} days left', { n: pr.left }))}</span></div>
    <p class="dim small" style="margin:0 0 10px">${t('Your expected weight on your goal date, <span class="nowrap">{date}</span>. You started at {kg} on {start}.', { date: esc(fmtDate(p.goalDate, { dow: true, year: true })), kg: fmtKg(Number(p.startWeight)), start: esc(fmtDate(p.startDate)) })}</p>
    ${forecastCards(d)}
    <div style="margin-top:14px">${rangeBar('forecast', 'forecast', d)}</div>
    <div class="chart" data-chart="forecast" style="height:220px"></div>
    <p class="chart-hint">${esc(t('Tap or drag on the chart to see the expected weight on any date.'))}</p>
    <div class="legend" style="margin-top:6px"><span><i class="ln dash" style="border-color:var(--acc)"></i>${esc(t('If 100% on track'))}</span><span><i class="ln" style="border-color:var(--alt)"></i>${esc(t('At your current pace'))}</span><span><i style="border-color:#fff;background:#fff;border-radius:50%"></i>${esc(t('Weigh-ins'))}</span><span><i class="sw-goal"></i>${esc(hasGoal(p) ? t('Goal weight and goal date') : t('Goal date'))}</span></div>
    <div style="margin-top:10px">
      ${etaLine(t('Goal-date weight if 100% on track from today'), `<b class="num">${fmtKg(pr.fromToday.weight)}</b>`)}
      ${p.mode !== 'maintain' && isFinite(gw) && p.goalWeight !== null && p.goalWeight !== '' ? etaLine(t('Reach {kg} by (if 100% on track)', { kg: fmtKg(gw) }), esc(pr.etaPerfect ? fmtDate(pr.etaPerfect, { year: true }) : '–'))
        + etaLine(t('Reach {kg} by (at your current pace)', { kg: fmtKg(gw) }), esc(pr.etaCurrent ? fmtDate(pr.etaCurrent, { year: true }) : t('Not at this pace'))) : ''}
      ${etaLine(t('Average eaten per logged day'), `<span class="num">${fmtN(pr.avgIntake)} kcal</span>`)}
      ${etaLine(gain ? t('Average daily surplus so far') : t('Average daily deficit so far'), `<span class="num">${fmtN(Math.abs(pr.avgDaily))} kcal</span> <span class="dim small">${esc(t('(planned {n})', { n: fmtN(Math.abs(pr.plannedDaily)) }))}</span>`)}
    </div>
    <details style="margin-top:8px"><summary class="dim small" style="cursor:pointer;min-height:36px">${esc(t('How this is calculated'))}</summary>
      <p class="dim small">${esc(gain ? t('"If 100% on track" assumes you eat exactly your daily limit (a surplus of {n} kcal) every day from your start date to your goal date. "At your current pace" adds up what you really logged so far (daily burn minus what you ate, each day), counts days with nothing logged as eating at maintenance, then assumes you keep the same average until your goal date. 7,700 kcal ≈ 1 kg; about 80% of weight lost is fat when you train and eat enough protein. Scale weight also moves with water, salt and hormones, so look at the trend.', { n: fmtN(Math.abs(pr.plannedDaily)) }) : t('"If 100% on track" assumes you eat exactly your daily limit (a deficit of {n} kcal) every day from your start date to your goal date. "At your current pace" adds up what you really logged so far (daily burn minus what you ate, each day), counts days with nothing logged as eating at maintenance, then assumes you keep the same average until your goal date. 7,700 kcal ≈ 1 kg; about 80% of weight lost is fat when you train and eat enough protein. Scale weight also moves with water, salt and hormones, so look at the trend.', { n: fmtN(Math.abs(pr.plannedDaily)) }))}</p></details>
  </section>`;
}
// ---------------------------------------------------------------------------
// Chart time ranges. Each chart opens on the System's default period; chips and
// "Pick dates" change it. Every period is trimmed to dates that can have data
// (nothing before the plan started, nothing after today for real data, nothing
// after the goal is reached for forecasts) and the chart says when it trimmed.
// ---------------------------------------------------------------------------
const RANGES = {
  metric: [['1m', N_('1 month'), 30], ['3m', N_('3 months'), 91], ['6m', N_('6 months'), 182], ['1y', N_('1 year'), 365], ['all', N_('All')]],
  forecast: [['journey', N_('Whole journey')], ['plan', N_('Start to goal date')], ['sofar', N_('So far')], ['last30', N_('Last 30 days'), 30], ['next90', N_('Next 3 months'), 90]],
  kcal: [['7', N_('7 days'), 7], ['14', N_('14 days'), 14], ['30', N_('30 days'), 30], ['90', N_('90 days'), 90]],
};
const DEFAULT_RANGE = { metric: 'all', forecast: 'journey', kcal: '14' };
const rangeOf = (id, kind) => { const r = ((S.ui.ranges || {})[id]) || DEFAULT_RANGE[kind]; return kind === 'forecast' && r === 'goal' ? 'journey' : r; };
const maxKey = (...ks) => ks.filter(Boolean).reduce((m, k) => (k > m ? k : m));
const minKey = (...ks) => ks.filter(Boolean).reduce((m, k) => (k < m ? k : m));
/** Latest value per date for one metric (several check-ins on one day → the last one counts). */
function metricPoints(d, id) {
  const by = new Map();
  for (const i of d.items) if (i.m === id && i.v !== undefined && i.v !== null && isFinite(Number(i.v)) && C.isValidKey(i.d)) {
    const o = by.get(i.d); if (!o || (i.at || 0) >= (o.at || 0)) by.set(i.d, i);
  }
  const pts = [...by.values()].map((i) => ({ x: i.d, y: Number(i.v) }));
  if (id === 'weight' && C.isValidKey(d.p.startDate) && isFinite(Number(d.p.startWeight)) && !by.has(d.p.startDate)) pts.push({ x: d.p.startDate, y: Number(d.p.startWeight), start: true });
  return pts.sort((a, b) => (a.x < b.x ? -1 : 1));
}
const hasGoal = (p) => p.mode !== 'maintain' && p.goalWeight !== null && p.goalWeight !== '' && p.goalWeight !== undefined && isFinite(Number(p.goalWeight));
/**
 * The whole journey, as a client thinks of it: from the first day (or the first weigh-in, if the
 * forecast was restarted later) until the goal is reached. That is the latest of the goal date,
 * the two "reach the goal weight" dates and today (so weigh-ins after a passed goal date still
 * show). Max 10 years.
 */
function journeyStart(d) {
  const w = metricPoints(d, 'weight');
  return minKey(d.p.startDate, w.length ? w[0].x : null);
}
function forecastEnd(d) {
  const p = d.p, pr = d.pr;
  const cap = C.addDays(p.startDate, 3650);
  const w = metricPoints(d, 'weight');
  return minKey(maxKey(p.goalDate, hasGoal(p) ? pr.etaPerfect : null, hasGoal(p) ? pr.etaCurrent : null, S.today, w.length ? w[w.length - 1].x : null), cap);
}
/** Why the whole journey ends on that date, in plain words. */
function journeyEndWhy(d, end) {
  const p = d.p, pr = d.pr, g = hasGoal(p) ? fmtKg(Number(p.goalWeight)) : '';
  if (hasGoal(p) && end === pr.etaCurrent && end !== S.today) return t('the day you reach {kg} at your current pace', { kg: g });
  if (hasGoal(p) && end === pr.etaPerfect && end !== S.today) return t('the day you reach {kg} if 100% on track', { kg: g });
  if (end === p.goalDate) return t('your goal date');
  if (end === S.today) return t('today');
  return t('your last weigh-in');
}
/** Dates a chart can cover: {min, max}. */
function chartBounds(id, kind, d) {
  const start = C.isValidKey(d.p.startDate) ? d.p.startDate : null;
  if (kind === 'forecast') return { min: journeyStart(d), max: forecastEnd(d) };
  if (kind === 'kcal') {
    const logged = Object.keys(d.days).filter((k) => d.days[k] && d.days[k].n).sort()[0];
    const min = minKey(start, logged) || S.today;
    return { min: min > S.today ? S.today : min, max: S.today };
  }
  const pts = metricPoints(d, id);
  const min = pts.length ? pts[0].x : S.today;
  return { min: min > S.today ? S.today : min, max: S.today };
}
/** The period a chart shows now: {from, to, note}. note explains any trimming in plain words. */
export function chartWindow(id, kind, d) {
  const cur = rangeOf(id, kind), b = chartBounds(id, kind, d);
  let from, to;
  if (typeof cur === 'object') ({ from, to } = cur);
  else if (kind === 'forecast') {
    const F = {
      journey: [b.min, b.max], plan: [d.p.startDate, d.p.goalDate], sofar: [b.min, S.today], last30: [C.addDays(S.today, -29), S.today],
      next90: [S.today, C.addDays(S.today, 90)],
    };
    [from, to] = F[cur] || F.journey;
  } else if (cur === 'all') { from = b.min; to = b.max; }
  else { const def = RANGES[kind].find((x) => x[0] === cur); const n = def ? def[2] : 14; from = C.addDays(S.today, -(n - 1)); to = S.today; }
  const asked = { from, to };
  if (from < b.min) from = b.min;
  if (to > b.max) to = b.max;
  if (from > to) { from = b.min; to = b.max; }
  const notes = [];
  if (kind === 'forecast' && cur === 'journey') {
    notes.push(from < d.p.startDate ? t('From your first weigh-in to {end}', { end: journeyEndWhy(d, to) }) : t('From your start to {end}', { end: journeyEndWhy(d, to) }));
    if (d.p.goalDate > from && d.p.goalDate < to) notes.push(t('your goal date ({date}) is the green line', { date: fmtDate(d.p.goalDate, { year: true }) }));
  } else {
    if (asked.from < from) notes.push(kind === 'forecast' || kind === 'kcal' ? t('Starts {date}, the first day of the plan', { date: fmtDate(from, { year: true }) }) : t('Starts {date}, the first check-in', { date: fmtDate(from, { year: true }) }));
    if (asked.to > to) notes.push(kind === 'forecast' ? t('ends {date}, {why}', { date: fmtDate(to, { year: true }), why: journeyEndWhy(d, to) }) : t('ends today'));
  }
  const note = notes.length ? notes.join(isTh() ? ' · ' : '; ') + (isTh() ? '' : '.') : '';
  return { from, to, note: note.charAt(0).toUpperCase() + note.slice(1), b };
}
export function rangeBar(id, kind, d) {
  const cur = rangeOf(id, kind);
  const custom = typeof cur === 'object';
  let opts = RANGES[kind];
  if (kind === 'forecast' && d) {
    // "Start to goal date" only when it differs from the whole journey
    const b = chartBounds(id, kind, d);
    if (b.min === d.p.startDate && b.max === d.p.goalDate) opts = opts.filter((o) => o[0] !== 'plan');
    if (d.p.goalDate <= S.today) opts = opts.filter((o) => o[0] !== 'next90');
  }
  const w = d ? chartWindow(id, kind, d) : null;
  const label = (o) => t(o[1]);
  return `<div class="ranges" role="group" aria-label="${esc(t('Time range'))}">${opts.map((o) => `<button type="button" class="chip ${cur === o[0] ? 'on' : ''}" aria-pressed="${cur === o[0]}" data-act="chart-range" data-c="${esc(id)}" data-k="${kind}" data-r="${o[0]}">${esc(label(o))}</button>`).join('')}<button type="button" class="chip ${custom ? 'on' : ''}" aria-pressed="${custom}" data-act="chart-range" data-c="${esc(id)}" data-k="${kind}" data-r="custom">${esc(t('Pick dates'))}</button></div>
    ${custom && w ? `<div class="range-custom"><label class="f"><span class="tiny">${esc(t('From'))}</span><input class="in" type="date" data-ch="chart-date" data-c="${esc(id)}" data-k="${kind}" data-end="from" value="${esc(w.from)}" min="${esc(w.b.min)}" max="${esc(w.to)}"></label><label class="f"><span class="tiny">${esc(t('To'))}</span><input class="in" type="date" data-ch="chart-date" data-c="${esc(id)}" data-k="${kind}" data-end="to" value="${esc(w.to)}" min="${esc(w.from)}" max="${esc(w.b.max)}"></label></div>` : ''}
    ${w ? `<p class="range-note">${esc(fmtDate(w.from, { year: true }))} – ${esc(w.to === S.today ? t('today') : fmtDate(w.to, { year: true }))}${w.note ? ` · ${esc(w.note)}` : ''}${custom && S.ui.rangeMsg && S.ui.rangeMsg[id] ? `<br><span class="c-amber">${esc(S.ui.rangeMsg[id])}</span>` : ''}</p>` : ''}`;
}
ACTIONS['chart-range'] = (el) => {
  S.ui.ranges ||= {};
  const id = el.dataset.c, kind = el.dataset.k, r = el.dataset.r;
  if (r === 'custom') {
    if (typeof rangeOf(id, kind) === 'object') return;
    const d = S.ch ? derive(S.ch) : null;
    const w = d ? chartWindow(id, kind, d) : { from: C.addDays(S.today, -29), to: S.today };
    S.ui.ranges[id] = { from: w.from, to: w.to }; // start from what is on screen now
  } else S.ui.ranges[id] = r;
  if (S.ui.rangeMsg) S.ui.rangeMsg[id] = '';
  rerender();
};
INPUTS['chart-date'] = (el) => {
  S.ui.ranges ||= {}; S.ui.rangeMsg ||= {};
  const id = el.dataset.c, kind = el.dataset.k;
  const cur = S.ui.ranges[id]; if (typeof cur !== 'object' || !C.isValidKey(el.value) || !S.ch) return;
  const b = chartBounds(id, kind, derive(S.ch));
  let v = el.value; S.ui.rangeMsg[id] = '';
  const why = kind === 'forecast' ? t('Forecasts run from {from} (start) to {to}.', { from: fmtDate(b.min, { year: true }), to: fmtDate(b.max, { year: true }) }) : t('There is data from {from} to today.', { from: fmtDate(b.min, { year: true }) });
  if (v < b.min) { v = b.min; S.ui.rangeMsg[id] = t('Moved to {date}.', { date: fmtDate(v, { year: true }) }) + ' ' + why; }
  if (v > b.max) { v = b.max; S.ui.rangeMsg[id] = t('Moved to {date}.', { date: b.max === S.today ? t('today') : fmtDate(v, { year: true }) }) + ' ' + why; }
  cur[el.dataset.end] = v;
  if (cur.from > cur.to) { if (el.dataset.end === 'from') cur.to = cur.from; else cur.from = cur.to; }
  if (kind !== 'kcal' && C.diffDays(cur.from, cur.to) < 6) { // a line chart needs at least a week to show a trend
    if (el.dataset.end === 'from') cur.to = minKey(C.addDays(cur.from, 6), b.max);
    else cur.from = maxKey(C.addDays(cur.to, -6), b.min);
    if (C.diffDays(cur.from, cur.to) < 6) cur.from = maxKey(C.addDays(cur.to, -6), b.min);
  }
  rerender();
};
/** Daily calories chart (client Progress + coach Overview). */
export function kcalSection(d, title = t('Calories')) {
  const w = chartWindow('kcal', 'kcal', d);
  let sum = 0, cleared = 0, done = 0;
  for (let k = w.from; k <= w.to && k < S.today; k = C.addDays(k, 1)) {
    const r = d.days[k];
    if (r && r.n) { done++; sum += r.k; if (C.dayStatus(r, d.epBase.target, d.plan, false) === 'cleared') cleared++; }
  }
  const tr = w.to >= S.today ? d.days[S.today] : null;
  const summary = [done ? tn(done, 'Average <b class="num">{avg}</b> kcal over {n} finished day with food logged · {cleared} cleared', 'Average <b class="num">{avg}</b> kcal over {n} finished days with food logged · {cleared} cleared', { avg: fmtN(sum / done), cleared }) : esc(t('No finished days with food logged in this period')),
    tr && tr.n ? t('today so far <b class="num">{n}</b> kcal', { n: fmtN(tr.k) }) : ''].filter(Boolean).join(' · ');
  return `<section class="win" id="sec-kcal" aria-label="${esc(title)}"><div class="win-h"><span class="tag">${esc(title)}</span><span class="grow"></span><span class="small">${t('Streak: <b class="num c-blue">{n}</b> · best {best}', { n: d.j.streak, best: d.j.best })}</span></div>
    ${rangeBar('kcal', 'kcal', d)}
    <div class="chart" data-chart="kcal" style="height:180px"></div>
    <div class="legend" style="margin-top:8px"><span><i class="sw sw-cleared"></i>${esc(t('Cleared'))}</span><span><i class="sw sw-over"></i>${esc(t('Over limit'))}</span><span><i class="sw sw-under"></i>${esc(t('Ate too little'))}</span><span><i class="sw sw-today"></i>${esc(t('Today so far'))}</span><span><i class="sw sw-none"></i>${esc(t('Not logged'))}</span><span><i class="sw sw-limit"></i>${esc(t('Daily limit'))}</span></div>
    <p class="dim small" style="margin:8px 0 0">${summary}${esc(t('. Tap a bar for details.'))}</p></section>`;
}
export function drawCharts(root, ch) {
  if (!ch) return;
  const d = derive(ch); if (!d) return;
  for (const el of $$('[data-chart]', root)) {
    const id = el.dataset.chart;
    if (id === 'forecast' && d.pr) {
      const p = d.p, pr = d.pr, sw = Number(p.startWeight), gw = Number(p.goalWeight);
      const w = chartWindow('forecast', 'forecast', d);
      const todayK = S.today < p.goalDate ? S.today : p.goalDate;
      const perfect = [{ x: p.startDate, y: sw }, { x: p.goalDate, y: pr.perfect.weight }];
      const current = [{ x: p.startDate, y: sw }];
      if (todayK > p.startDate && todayK < p.goalDate) current.push({ x: todayK, y: pr.toDate.weight });
      current.push({ x: p.goalDate, y: pr.current.weight });
      // after the goal date the same daily pace continues until the goal weight ("Reach … by" dates)
      if (hasGoal(p)) {
        if (pr.etaPerfect && pr.etaPerfect > p.goalDate) perfect.push({ x: pr.etaPerfect, y: gw });
        if (pr.etaCurrent && pr.etaCurrent > p.goalDate) current.push({ x: pr.etaCurrent, y: gw });
      }
      const weighs = metricPoints(d, 'weight').map((q) => ({ ...q }));
      const marks = [{ k: p.goalDate, label: t('goal date'), color: 'var(--goal)' }];
      if (w.from < p.startDate) marks.push({ k: p.startDate, label: t('new start'), color: 'rgba(255,255,255,.55)' });
      lineChart(el, [
        { pts: perfect, color: 'var(--acc)', dash: true, above: true, label: t('If 100% on track') }, // dashed on top, so both show where they overlap
        { pts: current, color: 'var(--alt)', label: t('At current pace') },
        { pts: weighs, color: '#ffffff', dots: true, line: false, label: t('Weigh-in') },
      ], { goal: hasGoal(p) ? gw : null, goalFit: ['journey', 'plan'].includes(rangeOf('forecast', 'forecast')), from: w.from, to: w.to, dp: 1, unit: 'kg', marks });
    } else if (id === 'kcal') {
      const w = chartWindow('kcal', 'kcal', d);
      const days = [];
      for (let k = w.from; k <= w.to; k = C.addDays(k, 1)) {
        const r = d.days[k];
        days.push({ k, v: r ? r.k : 0, t: k === S.today ? d.ep.target : (r && r.t) || d.epBase.target, st: C.dayStatus(r, (k === S.today ? d.ep : d.epBase).target, d.plan, k === S.today), n: r ? r.n : 0 });
      }
      barChart(el, days, { statusText: { cleared: t('Cleared: in the target range'), over: t('Over the limit'), under: t('Ate too little (or logged too little)'), progress: t('Today so far (not finished)'), none: t('Nothing logged') } });
    } else {
      const m = (d.plan.metrics || []).find((x) => x.id === id); if (!m) continue;
      const pts = metricPoints(d, id);
      const w = chartWindow(id, 'metric', d);
      const before = pts.filter((q) => q.x < w.from).pop();
      const ml = isTh() ? mLabel(m) : m.label.toLowerCase();
      const empty = before ? t('No {metric} check-ins in this period. Last one: {v} on {date}.', { metric: ml, v: `${fmtN(before.y, 1)}${m.unit ? ' ' + mUnit(m.unit) : ''}`, date: fmtDate(before.x, { year: true }) }) : t('No {metric} check-ins yet.', { metric: ml });
      const inRange = pts.some((q) => q.x >= w.from && q.x <= w.to);
      lineChart(el, inRange ? [{ pts, color: 'var(--acc)', dots: true, label: mLabel(m) }] : [], { from: w.from, to: w.to, unit: mUnit(m.unit), dp: m.unit === 'steps' ? 0 : 1, empty });
    }
  }
}

ACTIONS['hist-toggle'] = (el) => { S.ui.histOpen ||= {}; S.ui.histOpen[el.dataset.m] = !S.ui.histOpen[el.dataset.m]; rerender(); };
ACTIONS.jump = (el) => {
  const tg = document.getElementById(el.dataset.to); if (!tg) return;
  const top = document.querySelector('.topbar'), tabs = document.querySelector('.tabs');
  const off = (top ? top.getBoundingClientRect().height : 0) + (tabs ? tabs.getBoundingClientRect().height : 0) + 8;
  window.scrollTo({ top: window.scrollY + tg.getBoundingClientRect().top - off, behavior: 'smooth' });
};
ACTIONS.checkin = (el) => checkinSheet(S.ch, el.dataset.m, el.dataset.id);
export function checkinSheet(ch, mid, itemId) {
  const d = derive(ch);
  const m = (d.plan.metrics || []).find((x) => x.id === mid); if (!m) return;
  const old = itemId ? d.items.find((i) => i.id === itemId) : null;
  const c = d.checkins.find((x) => x.m.id === mid);
  let photo = null;
  sheet({
    title: t('{metric} check-in', { metric: mLabel(m) }),
    html: `<div class="stack">
      <p class="dim" style="margin:0">${esc(freqText(m))} · ${esc(t('logging for {date}', { date: old ? fmtDate(old.d, { dow: true }) : t('today') }))}</p>
      ${m.kind === 'photo'
        ? `<div class="photo-pick"><label class="thumb" style="width:110px;height:140px" id="ck-thumb" ${old && old.ph ? `data-ph="${esc(old.ph)}"` : ''}>${old && old.ph ? '' : I.camera}<input type="file" accept="image/*" id="ck-file" class="hide"></label><span class="dim small">${esc(t('Same spot, same light, same pose each time makes changes easy to see.'))}</span></div>`
        : `<label class="f"><span>${esc(mLabel(m))}</span><span class="unit" data-u="${esc(mUnit(m.unit))}"><input class="in" id="ck-v" type="number" inputmode="decimal" step="${m.unit === 'steps' ? 1 : 0.1}" min="0" value="${esc(old ? old.v : '')}"></span></label>
           ${m.id === 'weight' ? `<p class="hint" style="margin:-4px 0 0">${esc(t('Weigh in the morning, after the toilet, before eating.'))}</p>` : ''}`}
      ${old ? `<button class="btn danger block" id="ck-del">${I.trash} ${esc(t('Delete'))}</button>` : ''}</div>
      <div class="sfoot"><p class="err hide" id="ck-err"></p><button class="btn primary block" id="ck-save">${esc(old ? t('Save') : t('Submit check-in'))}</button></div>`,
    onMount(el, api) {
      hydratePhotos(el, ch);
      const v = $('#ck-v', el); if (v) setTimeout(() => v.focus(), 250);
      const fi = $('#ck-file', el);
      if (fi) fi.onchange = async (e) => { try { photo = await compressImage(e.target.files[0], 1000, 0.72); const th = $('#ck-thumb', el); th.style.backgroundImage = `url("${photo}")`; th.innerHTML = ''; th.appendChild(fi); } catch (err) { toast(err.message, true); } };
      $('#ck-save', el).onclick = async () => {
        const err = $('#ck-err', el);
        let val = null;
        if (m.kind !== 'photo') {
          val = Number(v.value);
          const lim = m.id === 'weight' ? [25, 350] : m.id === 'bodyfat' ? [2, 70] : m.unit === 'steps' ? [0, 200000] : [0, 100000];
          if (v.value === '' || !(val >= lim[0] && val <= lim[1])) { err.textContent = t('Enter a value between {a} and {b}.', { a: lim[0], b: lim[1] }); err.classList.remove('hide'); v.classList.add('bad'); return; }
        } else if (!photo && !(old && old.ph)) { err.textContent = t('Add a photo first.'); err.classList.remove('hide'); return; }
        const before = derive(ch).ep.target;
        $('#ck-save', el).disabled = true;
        api.close();
        try {
          await D.saveCheckin(ch, { id: old ? old.id : undefined, m: m.id, d: old ? old.d : S.today, v: val }, { photo });
          toast(old ? t('Saved') : t('{metric} check-in complete · +50 XP', { metric: mLabel(m) }));
          if (m.id === 'weight') { const after = derive(ch).ep.target; if (after !== before) toast(t('Daily limit updated to {n} kcal for your new weight', { n: fmtN(after) })); }
        } catch (e) { toast(D.errText(e), true); }
      };
      if (old) $('#ck-del', el).onclick = async () => { if (await confirmBox(t('Delete this check-in?'), { ok: t('Delete'), danger: true })) { api.close(); D.deleteCheckin(ch, old); } };
      void c;
    },
  });
}

// ---------------------------------------------------------------------------
// Chat
// ---------------------------------------------------------------------------
/** Escape a message and turn web links into safe clickable links. */
const linkify = (raw) => {
  let out = '', i = 0;
  for (const m of String(raw).matchAll(/\bhttps?:\/\/[^\s<>"'`]+[^\s<>"'`.,;:!?)]/g)) {
    out += esc(raw.slice(i, m.index)) + `<a href="${esc(m[0])}" target="_blank" rel="noopener noreferrer">${esc(m[0])}</a>`; i = m.index + m[0].length;
  }
  return out + esc(raw.slice(i));
};
const whoName = (ch, from) => (from === 'coach' ? (ch.role === 'coach' ? t('You') : coachName()) : (ch.role === 'client' ? t('You') : (ch.profile && ch.profile.name) || t('Client')));
export function chatView(ch) {
  if (!ch.loaded.messages) return loading();
  const me = ch.role === 'coach' ? 'coach' : 'client';
  const otherRead = (ch.status[me === 'coach' ? 'client' : 'coach'] || {}).chatReadAt || 0;
  const myRead = (ch.status[me] || {}).chatReadAt || 0;
  if (ch._sepAt === undefined) ch._sepAt = myRead; // where "New messages" goes; kept while the chat is open
  const q = (S.ui.chatQ || '').trim().toLowerCase();
  const list = q ? ch.messages.filter((m) => (m.text || '').toLowerCase().includes(q)) : ch.messages;
  let lastDay = '', h = '', sepDone = false;
  h += `<div class="chat-tools">${S.ui.chatSearch ? `<input class="in" id="chatQ" data-keep placeholder="${esc(t('Search messages'))}" aria-label="${esc(t('Search messages'))}" value="${esc(S.ui.chatQ || '')}" style="min-height:40px;flex:1"><button class="link" data-act="chat-search" style="flex:none">${esc(t('Done'))}</button>`
    : `<span class="grow" style="flex:1"></span><button class="iconbtn" data-act="chat-search" aria-label="${esc(t('Search messages'))}" style="width:40px;height:40px">${I.search}</button>`}</div>`;
  if (q) h += `<div class="hint" style="align-self:center">${esc(ch.messages.length >= S.ui.chatLimit ? tn(list.length, '{n} message found in the loaded messages', '{n} messages found in the loaded messages') : tn(list.length, '{n} message found', '{n} messages found'))}</div>`;
  if (ch.messages.length >= S.ui.chatLimit) h += `<button class="link" data-act="chat-more" style="align-self:center">${esc(t('Load earlier messages'))}</button>`;
  if (!ch.messages.length) h += `<div class="empty">${esc(me === 'client' ? t('Say hi to {coach}. Ask anything about food, training or your plan.', { coach: coachName() }) : t('No messages yet. Start the conversation.'))}</div>`;
  const lastMine = [...ch.messages].reverse().find((m) => m.from === me);
  for (const m of list) {
    const day = C.dateKey(new Date(m.at));
    if (day !== lastDay) { h += `<div class="daysep">${esc(fmtDate(day, { rel: true, dow: true }))}</div>`; lastDay = day; }
    const mine = m.from === me;
    if (!q && !sepDone && !mine && m.at > ch._sepAt && ch._sepAt > 0) { h += `<div class="newsep" role="separator">${esc(t('New messages'))}</div>`; sepDone = true; }
    const rx = m.rx ? Object.values(m.rx).filter((x) => D.REACTIONS.includes(x)) : [];
    const quote = m.re && typeof m.re === 'object' ? `<span class="quote" data-act="jump-msg" data-id="${esc(m.re.id || '')}" role="button" tabindex="0"><b>${esc(whoName(ch, m.re.from))}</b>${m.re.ph && !m.re.text ? esc(t('Photo')) : esc(m.re.text || '')}</span>` : '';
    h += `<div class="msg ${mine ? 'me' : 'them'} ${rx.length ? 'has-rx' : ''}" id="m-${esc(m.id)}" data-act="msg-menu" data-id="${esc(m.id)}" role="button" tabindex="0" aria-label="${esc(t('Message options'))}">${I.reply.replace('<svg ', '<svg class="swipe-ic" ')}${quote}${m.ph ? `<img data-ph="${esc(m.ph)}" alt="${esc(t('Photo'))}" data-title="${esc(whoName(ch, m.from))}">` : ''}${m.text ? `<span class="body">${linkify(m.text)}</span>` : ''}<div class="meta">${m.broadcast && !mine ? esc(t('To everyone')) + ' · ' : ''}${m.edited ? esc(t('edited')) + ' · ' : ''}${fmtTime(m.at)}${mine && m === lastMine && otherRead >= m.at ? ' · ' + esc(t('Seen')) : ''}</div>${rx.length ? `<span class="rx" aria-label="${esc(t('Reactions'))}">${rx.map(esc).join('')}</span>` : ''}</div>`;
  }
  return `<div class="chat" id="chatlist">${h}</div>`;
}
export function composer(ch) {
  const qr = ch.role === 'coach' && S.coach && S.coach.settings && S.coach.settings.quickReplies || [];
  const re = S.ui.replyTo && ch.messages.find((m) => m.id === S.ui.replyTo);
  if (re) document.body.classList.add('has-reply');
  return `<button class="iconbtn jump hide" data-act="chat-bottom" aria-label="${esc(t('Jump to latest messages'))}">${I.down}</button><div class="composer">${qr.length ? `<div class="qr">${qr.map((q, i) => `<button class="chip" data-act="qr" data-i="${i}">${esc(q)}</button>`).join('')}</div>` : ''}
    ${re ? `<div class="replybar"><span class="t"><b>${esc(t('Replying to {who}', { who: whoName(ch, re.from) }))}</b>${re.text ? esc(re.text.slice(0, 140)) : esc(t('Photo'))}</span><button class="iconbtn" data-act="reply-cancel" aria-label="${esc(t('Cancel reply'))}">${I.x}</button></div>` : ''}
    <div class="inner"><label class="iconbtn" aria-label="${esc(t('Attach photo'))}">${I.image}<input type="file" accept="image/*" class="hide" id="msgFile"></label>
    <textarea class="in" id="msgText" data-keep rows="1" placeholder="${esc(re ? t('Write your reply') : t('Message'))}" maxlength="4000" aria-label="${esc(t('Message'))}"></textarea>
    <button class="iconbtn send" data-act="send" aria-label="${esc(t('Send'))}">${I.send}</button></div></div>`;
}
ACTIONS['chat-more'] = () => D.loadMoreMessages();
ACTIONS['chat-search'] = () => { S.ui.chatSearch = !S.ui.chatSearch; if (!S.ui.chatSearch) S.ui.chatQ = ''; rerender(); if (S.ui.chatSearch) setTimeout(() => { const i = $('#chatQ'); if (i) i.focus(); }, 50); };
INPUTS.chatQ = (el) => { S.ui.chatQ = el.value; rerender(); };
ACTIONS['chat-bottom'] = () => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
ACTIONS['reply-cancel'] = () => { S.ui.replyTo = null; rerender(); };
ACTIONS['jump-msg'] = (el, e) => {
  if (e) e.stopPropagation();
  const tg = document.getElementById('m-' + el.dataset.id);
  if (!tg) return toast(t('That message is not loaded. Tap "Load earlier messages" first.'));
  tg.scrollIntoView({ behavior: 'smooth', block: 'center' }); tg.classList.remove('flash'); void tg.offsetWidth; tg.classList.add('flash');
};
const replyTarget = () => S.ch && S.ui.replyTo ? S.ch.messages.find((m) => m.id === S.ui.replyTo) : null;
ACTIONS.send = async () => {
  const box = $('#msgText'); const text = box.value.trim(); if (!text) return;
  const re = replyTarget();
  box.value = ''; box.style.height = ''; S.ui.replyTo = null; if (re) rerender();
  try { await D.sendMessage(S.ch, text, null, re); } catch (e) { box.value = text; S.ui.replyTo = re ? re.id : null; toast(D.errText(e), true); }
};
ACTIONS.qr = (el) => { const box = $('#msgText'); const q = S.coach.settings.quickReplies[Number(el.dataset.i)]; box.value = q; box.focus(); };
function startReply(m) { S.ui.replyTo = m.id; rerender(); setTimeout(() => { const box = $('#msgText'); if (box) box.focus(); }, 60); }
ACTIONS['msg-menu'] = async (el, e) => {
  if (e && e.target.closest('img')) return; // photos open full-screen instead
  if (swipeJustHappened) return;
  const ch = S.ch; const m = ch.messages.find((x) => x.id === el.dataset.id); if (!m) return;
  const me = ch.role === 'coach' ? 'coach' : 'client';
  const mine = m.from === me;
  const myRx = m.rx && m.rx[me];
  const s = sheet({
    title: t('Message'),
    html: `${m.text ? `<div class="msg-peek">${esc(m.text)}</div>` : ''}
      <div class="rxpick" role="group" aria-label="${esc(t('React'))}">${D.REACTIONS.map((r) => `<button type="button" data-rx="${r}" class="${myRx === r ? 'on' : ''}" aria-label="${esc(t('React {emoji}', { emoji: r }))}">${r}</button>`).join('')}</div>
      <div class="menu">
        <button type="button" data-do="reply">${I.reply} ${esc(t('Reply'))}</button>
        ${m.text ? `<button type="button" data-do="copy">${I.copy} ${esc(t('Copy text'))}</button>` : ''}
        ${m.text ? `<button type="button" data-do="note">${I.note} ${esc(t('Save as a shared note'))}</button>` : ''}
        ${mine && m.text && !m.broadcast ? `<button type="button" data-do="edit">${I.edit} ${esc(t('Edit'))}</button>` : ''}
        ${mine ? `<button type="button" data-do="del" class="danger">${I.trash} ${esc(t('Delete for everyone'))}</button>` : ''}
      </div>`,
    onMount(box, api) {
      box.querySelector('.rxpick').onclick = (ev) => { const b = ev.target.closest('[data-rx]'); if (!b) return; api.close(); D.fire(D.reactMessage(ch, m, b.dataset.rx)); };
      box.querySelector('.menu').onclick = async (ev) => {
        const b = ev.target.closest('[data-do]'); if (!b) return;
        const what = b.dataset.do; api.close();
        if (what === 'reply') startReply(m);
        if (what === 'copy') { try { await navigator.clipboard.writeText(m.text); toast(t('Copied')); } catch (err) { toast(t('Could not copy here. Press and hold the text to copy it.'), true); } }
        if (what === 'note') D.fire(D.saveNote(ch, null, { title: t('From chat · {date}', { date: fmtDate(C.dateKey(new Date(m.at))) }), body: m.text.slice(0, 10000), pinned: false }), t('Saved to Notes'));
        if (what === 'edit') editSheet(ch, m);
        if (what === 'del' && await confirmBox(t('Delete this message for everyone?'), { ok: t('Delete'), danger: true, title: t('Message') })) D.deleteMessage(ch, m);
      };
    },
  });
  void s;
};
function editSheet(ch, m) {
  sheet({
    title: t('Edit message'),
    html: `<div class="stack"><textarea class="in" id="em-t" maxlength="4000" style="min-height:140px">${esc(m.text)}</textarea><p class="hint" style="margin:0">${esc(t('The message will show "edited".'))}</p></div><div class="sfoot"><button class="btn primary block" id="em-save">${esc(t('Save'))}</button></div>`,
    onMount(el, api) {
      const ta = $('#em-t', el); setTimeout(() => ta.focus(), 200);
      $('#em-save', el).onclick = () => {
        const v = ta.value.trim(); if (!v) return toast(t('A message can\'t be empty. Delete it instead.'), true);
        api.close(); if (v !== m.text) D.fire(D.editMessage(ch, m, v), t('Message edited'));
      };
    },
  });
}
// swipe a message to the right to reply (touch screens)
let swipeJustHappened = false;
(() => {
  let st = null;
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest && e.target.closest('#chatlist .msg'); if (!el || e.pointerType === 'mouse') return;
    st = { el, x: e.clientX, y: e.clientY, dx: 0, active: false };
  }, { passive: true });
  document.addEventListener('pointermove', (e) => {
    if (!st) return;
    const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (!st.active) { if (Math.abs(dy) > 12) { st = null; return; } if (dx > 14) { st.active = true; st.el.classList.add('swiping'); } else return; }
    st.dx = Math.max(0, Math.min(90, dx));
    st.el.style.transform = `translateX(${st.dx}px)`;
    const ic = st.el.querySelector('.swipe-ic'); if (ic) ic.style.opacity = String(Math.min(1, st.dx / 60));
  }, { passive: true });
  const end = () => {
    if (!st) return;
    const { el, dx, active } = st; st = null;
    if (!active) return;
    el.classList.remove('swiping'); el.style.transform = ''; const ic = el.querySelector('.swipe-ic'); if (ic) ic.style.opacity = '';
    swipeJustHappened = true; setTimeout(() => { swipeJustHappened = false; }, 350);
    if (dx >= 60 && S.ch) { const m = S.ch.messages.find((x) => x.id === el.dataset.id); if (m) startReply(m); }
  };
  document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
})();
INPUTS.msgText = (el) => { el.style.height = 'auto'; el.style.height = Math.min(140, el.scrollHeight) + 'px'; };
export async function onChatFile(file) {
  try {
    const ph = await compressImage(file); const box = $('#msgText'); const text = box ? box.value.trim() : ''; if (box) box.value = '';
    const re = replyTarget(); S.ui.replyTo = null; if (re) rerender();
    await D.sendMessage(S.ch, text, ph, re);
  } catch (e) { toast(D.errText(e), true); }
}

// ---------------------------------------------------------------------------
// Notes (shared between one client and the coach)
// ---------------------------------------------------------------------------
export function notesView(ch) {
  if (ch.notes === undefined) return loading();
  const q = (S.ui.noteQ || '').toLowerCase();
  const notes = ch.notes.filter((n) => !q || (n.title + ' ' + n.body).toLowerCase().includes(q))
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updatedAt || 0) - (a.updatedAt || 0));
  const coach = ch.role === 'coach';
  const who = (n) => n.by === (coach ? 'coach' : 'client') ? t('You') : coach ? (ch.profile && ch.profile.name) || t('Client') : coachName();
  return `
  ${coach ? `<section class="win" aria-label="${esc(t('Private notes'))}"><div class="win-h"><span class="tag">${esc(t('Private'))}</span><span class="grow"></span><span class="dim small">${esc(t('Only you can see this'))}</span></div>
    <textarea class="in" id="coachNote" data-keep placeholder="${esc(t('Injuries, preferences, things to remember about this client…'))}">${esc((ch.coachNote && ch.coachNote.body) || '')}</textarea>
    <p class="hint" id="coachNoteSt" style="margin:6px 0 0">${esc(t(S.ui.noteSt || N_('Saves automatically')))}</p></section>` : ''}
  <div class="row"><input class="in grow" id="noteQ" data-keep placeholder="${esc(t('Search notes'))}" aria-label="${esc(t('Search notes'))}" style="flex:1" value="${esc(S.ui.noteQ || '')}"><button class="btn primary" data-act="note-new">${I.plus} ${esc(t('New'))}</button></div>
  <p class="hint" style="margin:-6px 0 0">${esc(t('Shared notes: you and {who} can both read and edit these.', { who: coach ? (ch.profile && ch.profile.name) || t('this client') : coachName() }))}</p>
  ${notes.length ? notes.map((n) => `<button class="note ${n.pinned ? 'pin' : ''}" data-act="note-edit" data-id="${esc(n.id)}">
      <span class="row" style="justify-content:space-between"><b>${esc(n.title || t('Untitled'))}</b>${n.pinned ? `<span class="c-blue" style="width:18px;height:18px;display:inline-block">${I.pin}</span>` : ''}</span>
      <p>${esc(n.body)}</p><small>${esc(who(n))} · ${esc(ago(n.updatedAt))}</small></button>`).join('')
    : `<div class="empty">${esc(q ? t('No notes match.') : t('No notes yet. Goals, meal ideas, things to remember — keep them here.'))}</div>`}`;
}
INPUTS.noteQ = (el) => { S.ui.noteQ = el.value; rerender(); };
let noteTimer;
INPUTS.coachNote = (el) => {
  const ch = S.ch; const stEl = () => $('#coachNoteSt');
  S.ui.noteSt = N_('Saving…'); if (stEl()) stEl().textContent = t(S.ui.noteSt);
  clearTimeout(noteTimer);
  const body = el.value.slice(0, 20000);
  noteTimer = setTimeout(() => {
    S.store.set(`coachNotes/${ch.uid}`, { body, updatedAt: Date.now() })
      .then(() => { S.ui.noteSt = N_('Saved'); if (stEl()) stEl().textContent = t('Saved'); })
      .catch((e) => { S.ui.noteSt = t('Not saved: {why}', { why: D.errText(e) }); if (stEl()) stEl().textContent = S.ui.noteSt; });
  }, 800);
};
ACTIONS['note-new'] = () => noteSheet(S.ch, null);
ACTIONS['note-edit'] = (el) => noteSheet(S.ch, el.dataset.id);
function noteSheet(ch, id) {
  const n = id ? ch.notes.find((x) => x.id === id) : null;
  sheet({
    title: n ? t('Edit note') : t('New note'),
    html: `<div class="stack"><label class="f"><span>${esc(t('Title'))}</span><input class="in" id="nt-t" maxlength="100" value="${esc(n ? n.title : '')}"></label>
      <label class="f"><span>${esc(t('Note'))}</span><textarea class="in" id="nt-b" maxlength="10000" style="min-height:180px">${esc(n ? n.body : '')}</textarea></label>
      <label class="toggle"><span>${esc(t('Pin to top'))}</span><input type="checkbox" id="nt-p" ${n && n.pinned ? 'checked' : ''}></label>
      ${n ? `<button class="btn danger block" id="nt-del">${I.trash} ${esc(t('Delete'))}</button>` : ''}</div>
      <div class="sfoot"><p class="err hide" id="nt-err"></p><button class="btn primary block" id="nt-save">${esc(t('Save'))}</button></div>`,
    onMount(el, api) {
      setTimeout(() => $(n ? '#nt-b' : '#nt-t', el).focus(), 250);
      $('#nt-save', el).onclick = () => {
        const ti = $('#nt-t', el).value.trim(), b = $('#nt-b', el).value.trim();
        if (!ti && !b) { $('#nt-err', el).textContent = t('Write something first.'); $('#nt-err', el).classList.remove('hide'); return; }
        api.close();
        D.fire(D.saveNote(ch, id, { title: ti, body: b, pinned: $('#nt-p', el).checked }), t('Note saved'));
      };
      if (n) $('#nt-del', el).onclick = async () => { if (await confirmBox(t('Delete this note?'), { ok: t('Delete'), danger: true })) { api.close(); D.deleteNote(ch, id); } };
    },
  });
}

// ---------------------------------------------------------------------------
// Rank (Hunter status window)
// ---------------------------------------------------------------------------
export function rankView(ch) {
  if (!needs(ch)) return loading();
  const d = derive(ch), j = d.j;
  const pct = (v) => `${Math.round((v || 0) * 100)}%`;
  return `
  <section class="win" aria-label="${esc(t('Rank'))}">
    <div class="rankhero">${rankBadge(j.rank.id, 'lg')}<h2>${esc(t(j.rank.name))}</h2><div class="dim">${esc(t(j.rank.title))}</div></div>
    <div class="row" style="margin-top:8px"><b class="num">Lv ${j.level}</b><span class="grow"></span><span class="dim small num">${esc(t('{a} / {b} XP to Lv {n}', { a: fmtN(j.into), b: fmtN(j.need), n: j.level + 1 }))}</span></div>
    <div class="meter xp" style="margin-top:6px"><i style="width:${(j.frac * 100).toFixed(1)}%"></i></div>
    <p class="dim small" style="margin:6px 0 0">${esc(t('Total {n} XP', { n: fmtN(j.xp) }))}</p>
  </section>
  <section class="win" aria-label="${esc(t('Stats'))}"><div class="win-h"><span class="tag">${esc(t('Stats'))}</span></div>
    <div class="stats"><div><span>${esc(t('Days cleared'))}</span><b>${j.cleared}</b></div><div><span>${esc(t('Days logged'))}</span><b>${j.logged}</b></div>
    <div><span>${esc(t('Current streak'))}</span><b>${j.streak}</b></div><div><span>${esc(t('Best streak'))}</span><b>${j.best}</b></div>
    <div><span>${esc(t('Check-ins done'))}</span><b>${j.checkins}</b></div><div><span>${esc(t('Goal progress'))}</span><b>${j.goalBest === null ? '–' : pct(j.goalBest)}</b></div></div></section>
  <section class="win" aria-label="${esc(t('Next rank'))}"><div class="win-h"><span class="tag">${esc(j.next ? t('Promotion') : t('Max rank'))}</span>${j.next ? `<span class="grow"></span>${rankBadge(j.next.id, 'sm')}` : ''}</div>
    ${j.next ? `<p style="margin:0 0 10px">${t('Requirements for <b>{rank}</b>:', { rank: esc(t(j.next.name)) })}</p>${j.req.map((r) => {
      const f = Math.min(1, r.have / r.need);
      const rl = reqLabel(r);
      return `<div style="margin-bottom:10px"><div class="row"><span class="grow">${r.done ? `<span class="c-green">${esc(rl)}</span>` : esc(rl)}</span><span class="num small">${r.key === 'goal' ? pct(r.have) : r.have} / ${r.key === 'goal' ? pct(r.need) : r.need}</span></div><div class="meter" style="margin-top:4px"><i style="width:${(f * 100).toFixed(1)}%"></i></div></div>`;
    }).join('')}` : `<p style="margin:0">${esc(t('You have reached the highest rank. Legendary.'))}</p>`}
  </section>
  ${rewardsSection(ch, j)}
  <section class="win" aria-label="${esc(t('Titles'))}"><div class="win-h"><span class="tag">${esc(t('Titles'))}</span><span class="grow"></span><span class="dim small">${j.titles.filter((x) => x.unlocked).length} / ${j.titles.length}</span></div>
    <div class="titles">${j.titles.map((x) => `<div class="${x.unlocked ? 'on' : ''}"><b>${esc(t(x.name))}</b>${esc(t(x.desc))}</div>`).join('')}</div></section>
  <section class="win" aria-label="${esc(t('Ranks'))}"><div class="win-h"><span class="tag">${esc(t('Ranks'))}</span></div>
    <div class="ranks">${C.RANKS.map((r, i) => `<div class="r ${i === j.rankIndex ? 'cur' : i < j.rankIndex ? 'got' : ''}">${rankBadge(r.id, 'sm')}<span class="grow"><b>${esc(t(r.name))}</b><br><span class="dim small">${esc(rankNeedText(r))}</span></span></div>`).join('')}</div>
    <details style="margin-top:10px"><summary class="dim small" style="cursor:pointer;min-height:36px">${esc(t('How XP works'))}</summary>
    <p class="dim small">${esc(t('A day is cleared when you eat between {lo}% and {hi}% of your daily limit. Cleared day: +100 XP, plus +10 XP per streak day (up to +100). Any day you log food: +20 XP, so honest logging always pays, even on a bad day. Protein target hit: +20. Each check-in: +50. Goal milestones at 25/50/75/100%: +250/+500/+750/+1500. Training (Train tab) adds XP to the same level. Question of the day: +10, right or wrong. Ranks never go down.', { lo: Math.round(C.clearBand(d.plan).low * 100), hi: Math.round(C.clearBand(d.plan).high * 100) }))}</p></details>
  </section>`;
}
function rankNeedText(r) {
  const n = r.need; const parts = [];
  if (n.cleared) parts.push(t('{n} cleared days', { n: n.cleared }));
  if (n.best) parts.push(t('{n}-day streak', { n: n.best }));
  if (n.goal) parts.push(t('{n}% of goal', { n: Math.round(n.goal * 100) }));
  return parts.length ? parts.join(' · ') : t('Where every hunter starts');
}
/** A promotion requirement in plain words (calc.js gives the English one). */
function reqLabel(r) {
  if (r.key === 'cleared') return t('Clear {n} days', { n: r.need });
  if (r.key === 'best') return t('Reach a {n}-day streak', { n: r.need });
  if (r.key === 'goal') return t('Reach {n}% of goal', { n: Math.round(r.need * 100) });
  return t(r.label);
}

// ---------------------------------------------------------------------------
// Client profile & settings
// ---------------------------------------------------------------------------
export function meView(ch) {
  if (!needs(ch)) return loading();
  const d = derive(ch), p = d.p, ep = d.epBase; // 1.15: the plan's normal day, without today's cardio
  const act = C.ACTIVITY.find((a) => a.id === p.activity);
  const ns = notifState();
  const modeText = { lose: t('Lose fat'), maintain: t('Maintain'), gain: t('Build muscle') }[p.mode || 'lose'];
  const j = d.j;
  return `
  <section class="win" aria-label="${esc(t('You'))}"><div class="mehero"><button class="avbtn" data-act="my-av" aria-label="${esc(p.av ? t('Change your profile picture') : t('Add a profile picture'))}">${avatar(ch.uid, p.name, p.av, 64)}<span class="avcam">${I.camera}</span><span class="hb-rk">${rankBadge(j.rank.id, 'xs')}</span></button><div class="t"><b>${nameHtml(p.name)}</b><span>${esc(t(j.rank.name))} · Lv ${j.level} · ${fmtKg(d.weight)}</span>${p.av ? '' : `<button class="link small" data-act="my-av" style="justify-self:start;padding:0;min-height:28px">${esc(t('Add a profile picture (optional)'))}</button>`}</div></div>
    <div class="meter xp" style="margin-top:12px;height:6px"><i style="width:${(j.frac * 100).toFixed(1)}%"></i></div>
    <div style="margin-top:6px">
      <a class="linkrow" href="#train">${I.dumbbell}<span class="grow">${esc(t('Train: plan, workouts, muscle ranks'))}<small>${esc(d.tr && d.tr.overall !== null ? t('Strength rank: {rank}', { rank: tierText(d.tr.overall) }) : t('Pick a gym plan and start ranking your muscles'))}</small></span><span class="chev">${I.right}</span></a>
      <a class="linkrow" href="#rank">${I.bolt}<span class="grow">${esc(t('Hunter rank, titles and XP'))}<small>${esc(j.next ? t('Next: {rank}', { rank: t(j.next.name) }) : t('Highest rank reached'))}</small></span><span class="chev">${I.right}</span></a>
      ${appearanceRow(ch, j)}
      <a class="linkrow" href="#guide">${I.book}<span class="grow">${esc(t('Food Guide'))}<small>${esc(t('What to eat, insulin, bloating, and the Myth buster'))}</small></span><span class="chev">${I.right}</span></a>
      <a class="linkrow" href="#notes">${I.notes}<span class="grow">${esc(t('Notes with {coach}', { coach: coachName() }))}<small>${esc(t('Meal ideas, plans and reminders'))}</small></span><span class="chev">${I.right}</span></a>
    </div></section>
  ${langCard()}
  <section class="win"><div class="win-h"><span class="tag">${esc(t('Calories'))}</span></div>
    <dl class="kv"><dt>${esc(t('Resting burn (BMR)'))}</dt><dd>${fmtN(ep.bmr)} kcal</dd><dt>${esc(t('Daily burn (TDEE)'))}</dt><dd>${fmtN(ep.tdee)} kcal</dd>
    <dt>${esc(ep.deficit >= 0 ? t('Deficit') : t('Surplus'))}</dt><dd>${fmtN(Math.abs(ep.deficit))} kcal</dd><dt>${esc(t('Daily limit'))}</dt><dd class="c-blue">${fmtN(ep.target)} kcal</dd>
    <dt>${esc(t('Expected change per week'))}</dt><dd>${signed(-ep.weeklyKg, 2)} kg</dd>${ep.protein ? `<dt><i class="mdot p"></i>${esc(t('Protein target'))}</dt><dd>${ep.protein} g</dd>` : ''}${ep.carbs !== null ? `<dt><i class="mdot c"></i>${esc(t('Carbs target'))}</dt><dd>${ep.carbs} g</dd>` : ''}${ep.fat !== null ? `<dt><i class="mdot f"></i>${esc(t('Fat target'))}</dt><dd>${ep.fat} g</dd>` : ''}${ep.fibre !== null ? `<dt><i class="mdot fb"></i>${esc(t('Fibre target'))}</dt><dd>${esc(t('at least {n} g', { n: ep.fibre }))}</dd>` : ''}</dl>
    ${ep.source === 'coach' ? `<p class="hint" style="margin:10px 0 0">${esc(t('{coach} has set your daily limit.', { coach: coachName() }))}</p>` : ep.capped ? `<p class="hint c-amber" style="margin:10px 0 0">${esc(t('Your limit is held at the safe minimum of {n} kcal.', { n: fmtN(ep.floor) }))}</p>` : ''}
    <p class="hint" style="margin:8px 0 0">${esc(t('Resting burn uses the {formula} formula. All numbers update each time you log your weight.', { formula: ep.formula }))}</p></section>
  <section class="win"><div class="win-h"><span class="tag">${esc(t('Goal'))}</span><span class="grow"></span><button class="link" data-act="edit-goal">${esc(t('Edit'))}</button></div>
    <dl class="kv"><dt>${esc(t('Goal type'))}</dt><dd>${esc(modeText)}</dd>${p.mode !== 'maintain' ? `<dt>${esc(t('Goal weight'))}</dt><dd>${fmtKg(Number(p.goalWeight))}</dd>` : ''}
    <dt>${esc(t('Goal date'))}</dt><dd>${esc(fmtDate(p.goalDate, { year: true }))}</dd><dt>${esc(t('Journey started'))}</dt><dd>${esc(fmtDate(p.startDate, { year: true }))} · ${fmtKg(Number(p.startWeight))}</dd></dl></section>
  <section class="win"><div class="win-h"><span class="tag">${esc(t('Body'))}</span><span class="grow"></span><button class="link" data-act="edit-body">${esc(t('Edit'))}</button></div>
    <dl class="kv"><dt>${esc(t('Name'))}</dt><dd>${esc(p.name)}</dd><dt>${esc(t('Sex'))}</dt><dd>${esc(p.sex === 'female' ? t('Female') : t('Male'))}</dd><dt>${esc(t('Age'))}</dt><dd>${ep.age ?? '–'}</dd>
    <dt>${esc(t('Height'))}</dt><dd>${fmtN(p.heightCm)} cm</dd><dt>${esc(t('Current weight'))}</dt><dd>${fmtKg(d.weight)}</dd>${p.bodyFat ? `<dt>${esc(t('Body fat'))}</dt><dd>${fmtN(p.bodyFat, 1)}%</dd>` : ''}
    <dt>${esc(t('Activity'))}</dt><dd>${esc(act ? t(act.label) : '–')}</dd></dl></section>

  <section class="win"><div class="win-h"><span class="tag">${esc(t('Alerts'))}</span></div>
    <p style="margin:0 0 10px">${esc(ns === 'granted' ? t('Phone alerts are on. You will be warned at 30%, 20%, 10% and 5% calories left, and when you go over.') : ns === 'denied' ? t('Alerts are blocked for this app. Turn them on in your phone\'s settings for this site, then reopen the app.') : ns === 'install' ? t('On iPhone, add the app to your Home Screen to receive alerts.') : ns === 'unsupported' ? t('This browser can\'t show phone alerts. You will still see alerts inside the app.') : t('Turn on phone alerts for 30%, 20%, 10% and 5% calories left.'))}</p>
    <div class="grid2">${ns === 'default' ? `<button class="btn primary" data-act="notif-on">${esc(t('Turn on'))}</button>` : ns === 'granted' ? `<button class="btn" data-act="notif-test">${esc(t('Send a test'))}</button>` : '<span></span>'}<button class="btn ghost" data-act="install-guide">${esc(t('Install app'))}</button></div>
    ${pushPrefs(ch.push, D.PUSH_KINDS_CLIENT, ns)}</section>
  <section class="win"><div class="win-h"><span class="tag">${esc(t('Privacy'))}</span></div>
    <p style="margin:0 0 8px">${esc(t('Only you and {coach} can see your data. Other clients can never see it, and the server enforces this, not just the app.', { coach: coachName() }))}</p>
    <p class="dim small" style="margin:0 0 12px">${esc(t('Stored with Google Firebase (Singapore).'))}${p.consentAt ? ' ' + esc(t('You agreed on {date}.', { date: fmtDate(C.dateKey(new Date(p.consentAt)), { year: true }) })) : ''} ${esc(t('To delete everything, ask {coach}.', { coach: coachName() }))}</p>
    <button class="btn block" data-act="export-data">${esc(t('Download my data'))}</button></section>
  <section class="win"><div class="win-h"><span class="tag">${esc(t('Account'))}</span></div>
    <p class="dim small" style="margin:0 0 10px">${esc(S.user.email)}</p>
    <button class="btn danger block" data-act="sign-out">${I.out} ${esc(t('Sign out'))}</button>
    <p class="hint" style="margin:10px 0 0">${esc(CONFIG.appName)} v${esc(CONFIG.version)}</p></section>`;
}
/** Language card (Profile and coach Settings). The title is in both languages so anyone can find it. */
export function langCard() {
  return `<section class="win" aria-label="Language · ภาษา"><div class="win-h"><span class="tag" lang="${lang()}">${isTh() ? 'ภาษา · Language' : 'Language · ภาษา'}</span></div>
    <p class="dim small" style="margin:0 0 10px">${esc(t('Pick the language for this app. You can change it any time.'))}</p>
    ${langSwitch('langsw wide')}</section>`;
}
/** Colour theme picker (clients: saved on their profile; coach: on this device). */
export function themeCard(cur) {
  return `<section class="win" aria-label="${esc(t('Colour theme'))}"><div class="win-h"><span class="tag">${esc(t('Theme'))}</span></div>
    <div class="themes" role="radiogroup" aria-label="${esc(t('Colour theme'))}">${THEMES.map((th) => `<button type="button" role="radio" aria-checked="${th.id === cur}" class="${th.id === cur ? 'on' : ''}" data-act="set-theme" data-t="${th.id}"><span class="sw" style="background:${th.sw}"></span>${esc(t(th.name))}</button>`).join('')}</div></section>`;
}
ACTIONS['set-theme'] = (el) => {
  const th = el.dataset.t;
  if (S.user && S.user.isCoach) { import('./theme.js').then((m) => { m.setCoachTheme(th); rerender(); }); return; }
  const ch = S.ch; if (!ch || !ch.profile) return;
  applyTheme(th); ch.profile = { ...ch.profile, theme: th }; rerender();
  D.fire(D.saveTheme(ch, th));
};
/** Which kinds of closed-app notifications this person gets (only once push is set up). */
export function pushPrefs(doc, kinds, ns) {
  if (!D.pushReady()) return '';
  const prefs = (doc && doc.prefs) || {};
  const on = ns === 'granted';
  return `<div style="margin-top:12px"><p class="dim small" style="margin:0 0 4px">${esc(on ? t('Also tell me, even when the app is closed:') : t('Once alerts are on, you can also be told about these when the app is closed:'))}</p>
    ${kinds.map(([k, l]) => `<label class="toggle"><span>${esc(t(l))}</span><input type="checkbox" data-ch="push-pref" data-k="${k}" ${prefs[k] !== false ? 'checked' : ''} ${on ? '' : 'disabled'}></label>`).join('')}</div>`;
}
INPUTS['push-pref'] = (el) => { D.fire(S.store.merge(D.pushDoc(), { prefs: { [el.dataset.k]: el.checked } }), t('Saved')); };
ACTIONS['edit-body'] = () => bodySheet(S.ch);
ACTIONS['my-av'] = () => { const ch = S.ch; if (ch && ch.profile) avatarSheet(ch.uid, ch.profile.name, ch.profile.av); };
ACTIONS['export-data'] = async (el) => {
  el.disabled = true; el.textContent = t('Preparing…');
  try {
    const json = await D.exportChannel(S.ch);
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `my-data-${S.today}.json`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    toast(t('Your data was downloaded (photos not included).'));
  } catch (e) { toast(D.errText(e), true); }
  el.disabled = false; el.textContent = t('Download my data');
};
ACTIONS['edit-goal'] = () => goalSheet(S.ch);

function bodyFields(v) {
  return `<label class="f"><span>${esc(t('Name'))}</span><input class="in" id="b-name" maxlength="40" value="${esc(v.name || '')}" autocomplete="given-name"></label>
    <div class="f"><span class="dim small" style="font-weight:500">${esc(t('Sex (for the calorie formula)'))}</span><div class="seg" id="b-sex"><button type="button" data-v="male" class="${v.sex !== 'female' ? 'on' : ''}">${esc(t('Male'))}</button><button type="button" data-v="female" class="${v.sex === 'female' ? 'on' : ''}">${esc(t('Female'))}</button></div></div>
    <label class="f"><span>${esc(t('Date of birth'))}</span><input class="in" id="b-dob" type="date" max="${C.addDays(S.today, -365 * 13)}" min="1930-01-01" value="${esc(v.dob || '')}"></label>
    <div class="grid2"><label class="f"><span>${esc(t('Height'))}</span><span class="unit" data-u="cm"><input class="in" id="b-h" type="number" inputmode="decimal" min="120" max="230" value="${esc(v.heightCm ?? '')}"></span></label>
    <label class="f"><span>${esc(v.startWeight !== undefined && v.existing ? t('Start weight') : t('Weight'))}</span><span class="unit" data-u="kg"><input class="in" id="b-w" type="number" inputmode="decimal" step="0.1" min="30" max="300" value="${esc(v.startWeight ?? '')}"></span></label></div>
    <label class="f"><span>${esc(t('Body fat % (optional)'))}</span><span class="unit" data-u="%"><input class="in" id="b-bf" type="number" inputmode="decimal" step="0.1" min="3" max="60" value="${esc(v.bodyFat ?? '')}" placeholder="${esc(t('Skip if unsure'))}"></span></label>`;
}
function readBody(el, v) {
  const val = (id) => $(id, el).value.trim();
  const sx = $('#b-sex .on', el);
  const o = { name: val('#b-name'), sex: sx ? sx.dataset.v : 'male', dob: val('#b-dob'), heightCm: Number(val('#b-h')), startWeight: Number(val('#b-w')), bodyFat: val('#b-bf') === '' ? null : Number(val('#b-bf')) };
  const age = C.ageOn(o.dob, S.today);
  if (!o.name) return { err: t('Enter your name.'), at: '#b-name' };
  if (!C.isValidKey(o.dob) || age === null || age < 13 || age > 95) return { err: t('Enter a real date of birth (age 13–95).'), at: '#b-dob' };
  if (!(o.heightCm >= 120 && o.heightCm <= 230)) return { err: t('Height must be 120–230 cm.'), at: '#b-h' };
  if (!(o.startWeight >= 30 && o.startWeight <= 300)) return { err: t('Weight must be 30–300 kg.'), at: '#b-w' };
  if (o.bodyFat !== null && !(o.bodyFat >= 3 && o.bodyFat <= 60)) return { err: t('Body fat must be 3–60%, or leave it empty.'), at: '#b-bf' };
  void v; return { v: o };
}
function segPick(el, sel) { const s = $(sel, el); if (!s) return; s.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; $$('button', s).forEach((x) => x.classList.toggle('on', x === b)); s.dispatchEvent(new Event('pick')); }; }
function activityPicker(cur) {
  return `<div class="stack" id="b-act">${C.ACTIVITY.map((a) => `<button type="button" class="opt ${cur === a.id ? 'on' : ''}" data-v="${a.id}"><b>${esc(t(a.label))}</b><span>${esc(t(a.desc))}</span></button>`).join('')}</div>`;
}
function bodySheet(ch) {
  const p = ch.profile;
  sheet({
    title: t('Body data'),
    html: `<div class="stack">${bodyFields({ ...p, existing: true })}<div class="f"><span class="dim small" style="font-weight:500">${esc(t('Activity level'))}</span>${activityPicker(p.activity)}</div>
      <p class="hint">${esc(t('Your current weight comes from your weigh-ins. Start weight is where your journey began.'))}</p>
      </div><div class="sfoot"><p class="err hide" id="b-err"></p><button class="btn primary block" id="b-save">${esc(t('Save'))}</button></div>`,
    onMount(el, api) {
      segPick(el, '#b-sex');
      $('#b-act', el).onclick = (e) => { const b = e.target.closest('.opt'); if (!b) return; $$('.opt', el).forEach((x) => x.classList.toggle('on', x === b)); };
      $('#b-save', el).onclick = () => {
        const r = readBody(el, p);
        if (r.err) { $('#b-err', el).textContent = r.err; $('#b-err', el).classList.remove('hide'); $(r.at, el).focus(); return; }
        const act = $('#b-act .on', el);
        api.close();
        D.fire(S.store.merge(ch.base, { ...r.v, activity: act ? act.dataset.v : p.activity, updatedAt: Date.now() }), t('Saved · calories recalculated'));
      };
    },
  });
}

/** Deficit chooser with live numbers (used in onboarding and goal editing). */
export function deficitBlock(v) {
  const presets = v.mode === 'gain' ? [[-150, t('Lean')], [-250, t('Steady')], [-400, t('Fast')]] : v.mode === 'maintain' ? [[0, t('Maintain')]] : [[250, t('Gentle')], [500, t('Steady')], [750, t('Fast')]];
  return `<div class="chips" id="g-pre">${presets.map(([n, l]) => `<button type="button" class="chip ${Number(v.deficit) === n ? 'on' : ''}" data-v="${n}">${esc(l)} · ${n < 0 ? '+' : n > 0 ? '−' : ''}${fmtN(Math.abs(n))} ${esc(t('kcal/day'))}</button>`).join('')}</div>
    ${v.mode === 'maintain' ? '' : `<label class="f"><span>${esc(v.mode === 'gain' ? t('Daily surplus') : t('Daily deficit'))}: <b class="c-blue num" id="g-dv">${fmtN(Math.abs(v.deficit))}</b> kcal</span><input type="range" id="g-def" min="${v.mode === 'gain' ? 0 : 0}" max="${v.mode === 'gain' ? 600 : 1000}" step="25" value="${Math.abs(v.deficit)}"></label>`}
    <div class="preview" id="g-prev"></div>`;
}
export function deficitPreview(v) {
  const prof = { ...v, startWeight: v.startWeight };
  const ep = C.energyPlan(prof, (S.ch && S.ch.plan) || {}, v.weightNow ?? v.startWeight, S.today);
  const weeks = v.goalDate && v.goalDate > S.today ? C.diffDays(S.today, v.goalDate) / 7 : 0;
  const endW = (v.weightNow ?? v.startWeight) - (ep.deficit * weeks * 7) / C.KCAL_PER_KG;
  const pctBw = (ep.weeklyKg / (v.weightNow ?? v.startWeight)) * 100;
  let warn = '';
  if (ep.capped) warn = `<p class="c-amber small" style="margin:6px 0 0">${esc(t('Held at the safe minimum of {n} kcal. Pick a smaller deficit or ask your coach.', { n: fmtN(ep.floor) }))}</p>`;
  else if (pctBw > 1) warn = `<p class="c-amber small" style="margin:6px 0 0">${esc(t('That is more than 1% of body weight per week, which risks muscle loss. Consider a smaller deficit.'))}</p>`;
  return `<dl class="kv"><dt>${esc(t('Daily burn (TDEE)'))}</dt><dd>${fmtN(ep.tdee)} kcal</dd><dt>${esc(t('Your daily limit'))}</dt><dd class="c-blue">${fmtN(ep.target)} kcal</dd>
    <dt>${esc(t('Expected change per week'))}</dt><dd>${signed(-ep.weeklyKg, 2)} kg</dd>${weeks ? `<dt>${esc(t('Expected weight on goal date'))}</dt><dd>${fmtKg(endW)}</dd>` : ''}</dl>${warn}`;
}
function bindDeficit(el, v, onChange) {
  const upd = () => { $('#g-prev', el).innerHTML = deficitPreview(v); const dv = $('#g-dv', el); if (dv) dv.textContent = fmtN(Math.abs(v.deficit)); onChange && onChange(); };
  const pre = $('#g-pre', el);
  if (pre) pre.onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; v.deficit = Number(b.dataset.v); $$('.chip', pre).forEach((x) => x.classList.toggle('on', x === b)); const r = $('#g-def', el); if (r) r.value = Math.abs(v.deficit); upd(); };
  const r = $('#g-def', el);
  if (r) r.oninput = () => { v.deficit = (v.mode === 'gain' ? -1 : 1) * Number(r.value); $$('.chip', pre).forEach((x) => x.classList.toggle('on', Number(x.dataset.v) === v.deficit)); upd(); };
  upd();
}
function goalFields(v) {
  return `<div class="seg" id="g-mode"><button type="button" data-v="lose" class="${v.mode === 'lose' ? 'on' : ''}">${esc(t('Lose fat'))}</button><button type="button" data-v="maintain" class="${v.mode === 'maintain' ? 'on' : ''}">${esc(t('Maintain'))}</button><button type="button" data-v="gain" class="${v.mode === 'gain' ? 'on' : ''}">${esc(t('Build muscle'))}</button></div>
    <div class="grid2">${v.mode === 'maintain' ? '<span></span>' : `<label class="f"><span>${esc(t('Goal weight'))}</span><span class="unit" data-u="kg"><input class="in" id="g-w" type="number" inputmode="decimal" step="0.1" min="30" max="300" value="${esc(v.goalWeight ?? '')}"></span></label>`}
    <label class="f"><span>${esc(t('Goal date'))}</span><input class="in" id="g-date" type="date" min="${C.addDays(S.today, 7)}" max="${C.addDays(S.today, 730)}" value="${esc(v.goalDate || '')}"></label></div>
    <div class="chips" id="g-weeks">${[8, 12, 16, 24].map((w) => `<button type="button" class="chip" data-w="${w}">${esc(t('In {n} weeks', { n: w }))}</button>`).join('')}</div>`;
}
function readGoal(el, v) {
  const gw = $('#g-w', el);
  if (v.mode !== 'maintain') {
    const g = Number(gw.value);
    if (!(g >= 30 && g <= 300)) return { err: t('Enter a goal weight (30–300 kg).'), at: '#g-w' };
    const w0 = v.weightNow ?? v.startWeight;
    if (v.mode === 'lose' && g >= w0) return { err: t('For fat loss, the goal must be below your current weight.'), at: '#g-w' };
    if (v.mode === 'gain' && g <= w0) return { err: t('For muscle gain, the goal must be above your current weight.'), at: '#g-w' };
    v.goalWeight = g;
  } else v.goalWeight = null;
  const dt = $('#g-date', el).value;
  if (!C.isValidKey(dt) || dt < C.addDays(S.today, 7)) return { err: t('Pick a goal date at least a week away.'), at: '#g-date' };
  v.goalDate = dt;
  if (v.mode === 'lose' && !(v.deficit > 0)) return { err: t('Pick a deficit.'), at: null };
  if (v.mode === 'gain' && !(v.deficit < 0)) return { err: t('Pick a surplus.'), at: null };
  if (v.mode === 'maintain') v.deficit = 0;
  return { v };
}
function bindGoal(el, v, rebuild) {
  segPick(el, '#g-mode');
  $('#g-mode', el).addEventListener('pick', () => {
    const m = $('#g-mode .on', el).dataset.v; if (m === v.mode) return;
    v.mode = m; v.deficit = m === 'gain' ? -250 : m === 'maintain' ? 0 : 500;
    const gw = $('#g-w', el); if (gw) v.goalWeight = gw.value === '' ? null : Number(gw.value);
    v.goalDate = $('#g-date', el).value || v.goalDate; rebuild();
  });
  $('#g-weeks', el).onclick = (e) => { const b = e.target.closest('[data-w]'); if (!b) return; $('#g-date', el).value = C.addDays(S.today, Number(b.dataset.w) * 7); v.goalDate = $('#g-date', el).value; const pv = $('#g-prev', el); if (pv) pv.innerHTML = deficitPreview(v); };
  $('#g-date', el).onchange = () => { v.goalDate = $('#g-date', el).value; const pv = $('#g-prev', el); if (pv) pv.innerHTML = deficitPreview(v); };
}
function goalSheet(ch) {
  const p = ch.profile, d = derive(ch);
  const v = { ...p, weightNow: d.weight, mode: p.mode || 'lose', restart: false };
  const s = sheet({ title: t('Goal & calories'), html: '<div id="g-body"></div>' });
  const build = () => {
    const el = $('#g-body', s.el);
    el.innerHTML = `<div class="stack">${goalFields(v)}${deficitBlock(v)}
      <label class="toggle"><span>${esc(t('Restart my forecast from today'))}<br><span class="hint">${esc(t('Your start date becomes today and your start weight {kg}. Rank, XP and history are kept.', { kg: fmtKg(d.weight) }))}</span></span><input type="checkbox" id="g-restart" ${v.restart ? 'checked' : ''}></label>
      </div><div class="sfoot"><p class="err hide" id="g-err"></p><button class="btn primary block" id="g-save">${esc(t('Save'))}</button></div>`;
    bindGoal(el, v, build); bindDeficit(el, v);
    $('#g-restart', el).onchange = (e) => { v.restart = e.target.checked; };
    $('#g-save', el).onclick = () => {
      const r = readGoal(el, v);
      if (r.err) { const er = $('#g-err', el); er.textContent = r.err; er.classList.remove('hide'); if (r.at) $(r.at, el).focus(); return; }
      const upd = { mode: v.mode, goalWeight: v.goalWeight, goalDate: v.goalDate, deficit: v.deficit, updatedAt: Date.now() };
      if (v.restart) { upd.startDate = S.today; upd.startWeight = d.weight; }
      s.close();
      D.fire(S.store.merge(ch.base, upd), t('Goal saved'));
    };
  };
  build();
}

// ---------------------------------------------------------------------------
// Onboarding (first sign-in of a client)
// ---------------------------------------------------------------------------
export function onboardingView() {
  const o = S.draft.ob ||= { step: 0, mode: 'lose', deficit: 500, activity: 'moderate', sex: 'male', invite: (() => { try { return localStorage.getItem('pt-invite') || ''; } catch (e) { return ''; } })() || (isDemo() ? 'ARISE' : '') };
  const N = 5;
  const dots = `<div class="steps" aria-hidden="true">${Array.from({ length: N }, (_, i) => `<i class="${i <= o.step - 1 ? 'on' : ''}"></i>`).join('')}</div>`;
  let body = '';
  if (o.step === 0) {
    body = `${langSwitch()}<div class="win" style="text-align:center"><div class="win-h" style="justify-content:center"><span class="tag">${esc(t('Notification'))}</span></div>
      <p class="sysline" style="font-size:17px;margin:0 0 10px">${t('You have acquired the qualifications to be a <b>Player</b>.')}</p>
      <p class="dim" style="margin:0 0 16px">${esc(t('The System will work out how many calories you can eat each day, track every meal, and forecast your weight on your goal date. {coach} will see your progress and guide you.', { coach: coachName() }))}</p>
      <button class="btn primary block" data-act="ob-next">${esc(t('Accept'))}</button></div>`;
  } else if (o.step === 1) {
    body = `<div class="win"><div class="win-h"><span class="tag">${esc(t('About you'))}</span></div><div class="stack">${bodyFields(o)}</div></div>
      <p class="err hide" id="ob-err"></p><button class="btn primary block" data-act="ob-next">${esc(t('Continue'))}</button>`;
  } else if (o.step === 2) {
    body = `<div class="win"><div class="win-h"><span class="tag">${esc(t('Activity'))}</span></div><p class="dim" style="margin:0 0 12px">${esc(t('How active are you in a normal week? Be honest — this sets your calories.'))}</p>${activityPicker(o.activity)}</div>
      <button class="btn primary block" data-act="ob-next">${esc(t('Continue'))}</button>`;
  } else if (o.step === 3) {
    body = `<div class="win"><div class="win-h"><span class="tag">${esc(t('Goal'))}</span></div><div class="stack" id="ob-goal">${goalFields(o)}</div></div>
      <p class="err hide" id="ob-err"></p><button class="btn primary block" data-act="ob-next">${esc(t('Continue'))}</button>`;
  } else if (o.step === 4) {
    body = `<div class="win"><div class="win-h"><span class="tag">${esc(t('Calories'))}</span></div><p class="dim" style="margin:0 0 12px">${esc(o.mode === 'gain' ? t('How many calories above your daily burn do you want to eat? A smaller surplus adds less fat.') : o.mode === 'maintain' ? t('You will eat about what your body burns each day.') : t('How many calories below your daily burn do you want to eat each day? A 500 kcal deficit loses about 0.45 kg per week.'))}</p>
      <div class="stack" id="ob-def">${deficitBlock(o)}</div></div>
      ${S.store.mode === 'firebase' ? `<label class="f"><span>${esc(t('Invite code from your coach'))}</span><input class="in" id="ob-inv" autocapitalize="characters" value="${esc(o.invite)}" maxlength="20"></label>` : ''}
      <label class="toggle" style="align-items:flex-start"><span class="small">${esc(t('I agree that {coach} can see what I enter here (food, photos, body data, check-ins, messages, notes) to coach me. It is stored securely with Google Firebase in Singapore, and nobody else can see it. I can download it or ask my coach to delete it at any time.', { coach: coachName() }))}</span><input type="checkbox" id="ob-consent" ${o.consent ? 'checked' : ''} style="flex:none;margin-top:2px"></label>
      <p class="err ${o.err ? '' : 'hide'}" id="ob-err">${esc(t(o.err || ''))}</p><button class="btn primary block" data-act="ob-finish" id="ob-finish" ${o.saving ? 'disabled' : ''}>${esc(o.saving ? t('Saving…') : t('Begin the journey'))}</button>`;
  }
  return `<div class="auth" data-ob="${o.step}">${dots}${body}${o.step > 0 ? `<button class="link" data-act="ob-back" style="justify-self:center">${esc(t('Back'))}</button>` : ''}
    <button class="link" data-act="sign-out" style="justify-self:center;color:var(--mute)">${esc(t('Sign out'))}</button></div>`;
}
export function afterOnboardingRender() {
  const o = S.draft.ob; const el = $('#app');
  if (!o || !el.querySelector('[data-ob]')) return;
  if (o.step === 1) {
    segPick(el, '#b-sex');
    const keep = () => { if (!$('#b-name', el)) return; const sx = $('#b-sex .on', el); Object.assign(o, { name: $('#b-name', el).value, dob: $('#b-dob', el).value, heightCm: $('#b-h', el).value, startWeight: $('#b-w', el).value, bodyFat: $('#b-bf', el).value, sex: sx ? sx.dataset.v : 'male' }); };
    el.oninput = keep; $('#b-sex', el).addEventListener('pick', () => { keep(); applyTheme(themeFor({ sex: o.sex })); });
  }
  if (o.step === 2) $('#b-act', el).onclick = (e) => { const b = e.target.closest('.opt'); if (!b) return; o.activity = b.dataset.v; $$('.opt', el).forEach((x) => x.classList.toggle('on', x === b)); };
  if (o.step === 3) {
    const g = $('#ob-goal', el);
    bindGoal(g, o, () => { g.innerHTML = goalFields(o); afterOnboardingRender(); });
    el.oninput = () => { const gw = $('#g-w', el), gd = $('#g-date', el); if (gw) o.goalWeight = gw.value; if (gd) o.goalDate = gd.value; };
    if (!o.goalDate) { $('#g-date', el).value = C.addDays(S.today, 84); o.goalDate = $('#g-date', el).value; }
  }
  if (o.step === 4) {
    bindDeficit($('#ob-def', el), o);
    const inv = $('#ob-inv', el); if (inv) inv.oninput = () => { o.invite = inv.value.trim(); };
    const cs = $('#ob-consent', el); if (cs) cs.onchange = () => { o.consent = cs.checked; };
  }
}
const obErr = (m, at) => { const e = $('#ob-err'); if (e) { e.textContent = m; e.classList.remove('hide'); } if (at) $(at)?.focus(); };
ACTIONS['ob-next'] = () => {
  const o = S.draft.ob, el = $('#app');
  if (o.step === 1) {
    const r = readBody(el, o); if (r.err) return obErr(r.err, r.at);
    Object.assign(o, r.v);
  }
  if (o.step === 3) {
    o.startWeight = Number(o.startWeight);
    const r = readGoal(el, o); if (r.err) return obErr(r.err, r.at);
    if (o.mode === 'lose' && !(o.deficit > 0)) o.deficit = 500;
  }
  o.step++; rerender(); window.scrollTo(0, 0);
};
ACTIONS['ob-back'] = () => { const o = S.draft.ob; o.step = Math.max(0, o.step - 1); rerender(); };
ACTIONS['ob-finish'] = async () => {
  const o = S.draft.ob;
  if (o.saving) return;
  const inv = $('#ob-inv'); if (inv) o.invite = inv.value.trim();
  const cs = $('#ob-consent'); if (cs) o.consent = cs.checked;
  if (S.store.mode === 'firebase' && !o.invite) { o.err = N_('Enter the invite code from your coach.'); rerender(); return; }
  if (!o.consent) { o.err = N_('Please tick the box to agree before starting.'); rerender(); return; }
  o.saving = true; o.err = ''; rerender();
  const prof = {
    name: o.name, sex: o.sex, dob: o.dob, heightCm: Number(o.heightCm), startWeight: Number(o.startWeight), bodyFat: o.bodyFat === '' || o.bodyFat === null || o.bodyFat === undefined ? null : Number(o.bodyFat),
    activity: o.activity, mode: o.mode, goalWeight: o.mode === 'maintain' ? null : Number(o.goalWeight), goalDate: o.goalDate, deficit: o.mode === 'maintain' ? 0 : Number(o.deficit),
    startDate: S.today, invite: (o.invite || '').toUpperCase(), createdAt: Date.now(), updatedAt: Date.now(),
    consentAt: Date.now(), consentVersion: 1,
  };
  try {
    await S.store.set(`clients/${S.user.uid}`, prof);
    D.fire(S.store.merge(`clients/${S.user.uid}/status/client`, { lastActive: Date.now(), joinedAt: Date.now() }));
    S.draft.ob = null;
    try { localStorage.removeItem('pt-invite'); } catch (e) { /* ignore */ }
    location.hash = 'home'; rerender();
    setTimeout(() => systemAlert({ title: t('Quest accepted'), big: t('E-Rank'), text: t('Your journey begins today. Log everything you eat. Clear daily quests to rank up.'), btn: t('Arise') }), 300);
  } catch (e) {
    o.saving = false;
    o.err = e && e.code === 'permission-denied' ? N_('That invite code was not accepted. Check it with your coach.') : D.errText(e);
    rerender();
  }
};
