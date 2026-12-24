// ============================================================================
// app.js — boot, sign-in, routing, rendering, alerts. Start reading here.
// ============================================================================
import * as C from './calc.js';
import { CONFIG } from './config.js';
import { S, setRenderer, rerender, derive, whileDrawing } from './state.js';
import { I, esc, toast, sheet, systemAlert, rankBadge, fmtN, $, $$, closeAllSheets, anySheetOpen , setEmblem, confirmBox } from './ui.js';
import * as D from './data.js';
import * as V from './views.js';
import * as K from './coach.js';
import * as T from './train.js';
import { avatar, avatarSheet } from './avatar.js';
import { applyTheme, themeFor, coachTheme, currentTheme } from './theme.js';
import { guideView, goalOf } from './guide.js';
import { loadMoreFoods } from './foods.js';
import { dailyQuiz, quizRight, quizAnswerOk, cleanQuiz } from './quiz.js';
import { cleanGuesses, mythById } from './myths.js';
import * as L from './looks.js';
import { t, tn, lang, loadLang } from './i18n.js';

const { ACTIONS, INPUTS } = V;
Object.assign(ACTIONS, T.ACTIONS); Object.assign(INPUTS, T.INPUTS); // 1.11 Train tab
S.trainHooks = { quest: T.trainQuest, banner: T.liveBanner, live: T.liveOf };

// ---------------------------------------------------------------------------
// boot
// ---------------------------------------------------------------------------
async function boot() {
  // 1.10: English or Thai, before anything is drawn (this device's choice, else the phone's language)
  try { await loadLang(V.deviceLang() || V.guessLang()); } catch (e) { console.warn('language', e); }
  const params = new URLSearchParams(location.search);
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  let cfg = { ...CONFIG };
  if (local && params.get('emu')) cfg = { ...cfg, firebase: { apiKey: 'demo-key', authDomain: 'demo-pt.firebaseapp.com', projectId: 'demo-pt', appId: 'demo' }, coachEmail: params.get('coach') || 'coach@test.com', emulator: params.get('emu') };
  // demo: no Firebase config, ?demo in the URL, or the preview hosted on claude.ai (which can't reach Firebase)
  const demo = !cfg.firebase || params.has('demo') || /claudeusercontent\.com$|claude\.ai$/.test(location.hostname);
  try {
    if (demo) { const { createDemoStore } = await import('./store/demo.js'); S.store = createDemoStore(); }
    else { const { createFirebaseStore } = await import('./store/firebase.js'); S.store = await createFirebaseStore(cfg); }
  } catch (e) {
    console.error(e);
    setTimeout(() => { const b = $('#reloadBtn'); if (b) b.onclick = () => location.reload(); }, 0);
    $('#app').innerHTML = `<div class="auth"><div class="win danger"><h2>${esc(t('Could not start'))}</h2><p>${esc(e.message || e)}</p><p class="dim">${esc(t('Check your internet connection and reload.'))}</p><button class="btn primary block" id="reloadBtn">${esc(t('Reload'))}</button></div></div>`;
    return;
  }
  setRenderer(render);
  S.store.onAuth(onAuth);
  // a new day starts while the app is open
  setInterval(() => { const tk = C.dateKey(); if (tk !== S.today) { S.today = tk; if (S.ui.foodDate && S.ui.foodDate > tk) S.ui.foodDate = tk; if (S.ch) D.watchDay(S.ch, tk); rerender(); } }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { S.today = C.dateKey(); if (S.ch) { D.watchDay(S.ch, S.today); D.touchActive(S.ch); } rerender(); } });
  window.addEventListener('hashchange', onRoute);
  window.addEventListener('scroll', () => { // "jump to latest" in chat
    const j = $('.jump'); if (!j) return;
    j.classList.toggle('hide', window.innerHeight + window.scrollY >= document.body.scrollHeight - 400);
  }, { passive: true });
  registerSW();
}

let coachCardUnsub = null;
function onAuth(user) {
  const prev = S.user;
  S.user = user; S.authReady = true;
  if (!user || (prev && prev.uid !== user.uid)) { D.closeChannel(); D.closeCoach(); S.draft = {}; S.photoCache = {}; S.avatars = {}; S.ui.foodDate = null; S.ui.wk = null; S.ui.rest = null; }
  if (coachCardUnsub) { coachCardUnsub(); coachCardUnsub = null; }
  if (user) {
    coachCardUnsub = S.store.watchDoc('coach/profile', (d) => { S.coachCard = d || null; S.coachCardLoaded = true; rerender(); }, () => { S.coachCardLoaded = true; rerender(); });
    if (user.isCoach && user.verified) D.openCoach();
    if (!user.isCoach) D.openChannel(user.uid, 'client');
  }
  onRoute();
}

// ---------------------------------------------------------------------------
// routing (#home, #food … for clients; #clients, #inbox, #settings, #c/uid/tab for the coach)
// ---------------------------------------------------------------------------
const CLIENT_ROUTES = ['home', 'food', 'train', 'workout', 'progress', 'chat', 'notes', 'rank', 'me', 'guide', 'look'];
function onRoute() {
  const parts = location.hash.replace(/^#/, '').split('/').filter(Boolean);
  let name = parts[0] || '';
  const u = S.user;
  if (u && u.isCoach) {
    if (!['clients', 'inbox', 'settings', 'c', 'guide', 'look'].includes(name)) name = 'clients';
    if (name === 'c' && parts[1]) {
      if (!S.ch || S.ch.uid !== parts[1]) { S.ui.foodDate = null; S.ui.chatLimit = 60; S.ui.noteSt = ''; S.ui.noteQ = ''; D.openChannel(parts[1], 'coach'); }
    } else if (name === 'c') name = 'clients';
  } else if (u) {
    if (!CLIENT_ROUTES.includes(name)) name = 'home';
  }
  if (name !== 'food' && !(name === 'c' && parts[2] === 'food')) S.ui.foodDate = null;
  const onChat = name === 'chat' || (name === 'c' && parts[2] === 'chat');
  if (!onChat) { S.ui.replyTo = null; S.ui.chatSearch = false; S.ui.chatQ = ''; if (S.ch) S.ch._sepAt = undefined; }
  const changed = S.route.name !== name || S.route.parts.join('/') !== parts.join('/');
  // the Food guide's back button returns to wherever it was opened from
  if (name === 'guide' && S.route.name !== 'guide') S.ui.guideFrom = S.route.parts.length ? S.route.parts.join('/') : '';
  // the Myth buster opened from a topic goes back to that topic
  if (name === 'guide') S.ui.guideVia = parts[1] !== 'myths' ? '' : S.route.name !== 'guide' ? '' : S.route.parts[1] === 'myths' ? S.ui.guideVia : (S.route.parts[1] || 'basics');
  if (changed) S.ui.quizOpen = null;
  if (name === 'rank' && S.route.name !== 'rank') S.ui.rankFrom = S.route.parts.length ? S.route.parts.join('/') : '';
  if (name === 'look' && S.route.name !== 'look') S.ui.lookFrom = S.route.parts.length ? S.route.parts.join('/') : '';
  if (name !== 'look') S.ui.tryOn = null; // a try-on ends when you leave Appearance
  if (name === 'look' && S.route.name !== 'look' && S.ch && S.ch.profile && !(S.user && S.user.isCoach)) {
    // "New" stays on the tiles for this visit; the badge on Profile clears now that they've looked
    S.ui.lookFresh = L.unseen(S.ch.uid, (S.ch.profile.look || {}).got);
    L.seenAdd(S.ch.uid, S.ui.lookFresh);
  }
  if (name === 'guide' && changed) S.ui.guideQ = '';
  S.route = { name, parts };
  if (changed) { closeAllSheets(); window.scrollTo(0, 0); }
  render();
  if (name === 'guide' && S.ui.guideJump) { // "Next: …" goes straight to the text, not back up to the topic buttons
    const el = document.querySelector('.gsec'), bar = document.querySelector('.topbar');
    if (el) window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.scrollY - (bar ? bar.getBoundingClientRect().height : 60) - 12));
  }
  S.ui.guideJump = false;
}

// ---------------------------------------------------------------------------
// render
// ---------------------------------------------------------------------------
/**
 * Colour theme + appearance parts for whoever is signed in (see theme.js, looks.js).
 * S.lookNow = what to draw right now (equipped parts, or a locked part being tried on).
 */
function syncTheme() {
  const u = S.user; let t = null, eq = null;
  if (u && u.isCoach) {
    t = coachTheme();
    eq = L.equipped(L.coachLook(), t, null, true);
  } else if (u && S.ch) {
    if (S.draft.ob && !S.ch.profile) t = themeFor({ sex: S.draft.ob.sex });
    else if (S.ch.profile) {
      t = themeFor(S.ch.profile);
      const ch = S.ch, j = ch.loaded.summary && ch.loaded.plan && ch.loaded.progress && ch.loaded.workouts ? derive(ch).j : null;
      eq = L.equipped(ch.profile.look, t, j);
    }
  }
  const tryOn = S.route.name === 'look' && S.ui.tryOn ? L.itemById(S.ui.tryOn) : null;
  if (eq && tryOn) eq = { ...eq, [tryOn.slot]: tryOn.v };
  S.lookNow = eq || { ...L.DEFAULTS, theme: t || 'blue' };
  const showT = eq ? eq.theme : t;
  if (showT && showT !== currentTheme()) applyTheme(showT, { save: !tryOn || tryOn.slot !== 'theme' });
  if (eq || !u) L.applyLook(S.lookNow);
  setEmblem(S.lookNow.emblem);
}

// ---------------------------------------------------------------------------
// keep scroll positions: every tap redraws the screen, and a redraw must never throw people back to the
// start of a row of options (or jump the page) — 1.7. Works for any scrollable row or box, present and future.
// ---------------------------------------------------------------------------
const SCROLLED = new Set();
document.addEventListener('scroll', (e) => { if (e.target && e.target.nodeType === 1) SCROLLED.add(e.target); }, { capture: true, passive: true });
const VOLATILE = new Set(['on', 'hide', 'open', 'flash', 'sel', 'active', 'try', 'locked']);
const scrollSig = (el) => el.tagName.toLowerCase() + [...el.classList].filter((c) => !VOLATILE.has(c)).map((c) => '.' + CSS.escape(c)).join('');
const routeKey = () => S.route.name + '/' + S.route.parts.join('/');
function saveScroll(app) {
  const list = [];
  for (const el of SCROLLED) {
    if (!el.isConnected || !app.contains(el)) { SCROLLED.delete(el); continue; }
    if (!el.scrollLeft && !el.scrollTop) continue;
    const key = el.id ? '#' + CSS.escape(el.id) : scrollSig(el);
    list.push({ key, idx: el.id ? 0 : [...app.querySelectorAll(key)].indexOf(el), x: el.scrollLeft, y: el.scrollTop });
  }
  SCROLLED.clear();
  return { list, y: window.scrollY, route: routeKey() };
}
function restoreScroll(app, k) {
  const same = k.route === routeKey();
  if (same) for (const s of k.list) {
    const el = app.querySelectorAll(s.key)[s.idx];
    if (el) { el.scrollLeft = s.x; el.scrollTop = s.y; SCROLLED.add(el); }
  }
  // the chosen option is always in view (e.g. opening the guide straight on "Salt"), moving the row only if needed
  for (const on of app.querySelectorAll('.on, [aria-current=page], [aria-selected=true]')) {
    const row = on.parentElement;
    if (!row || row.scrollWidth <= row.clientWidth + 2 || on.offsetParent === null) continue;
    const rr = row.getBoundingClientRect(), cr = on.getBoundingClientRect();
    const l = cr.left - rr.left + row.scrollLeft, r = cr.right - rr.left + row.scrollLeft;
    // only when it is actually cut off; a fully visible option never moves the row
    if (l < row.scrollLeft - 1) row.scrollLeft = Math.max(0, l - 16);
    else if (r > row.scrollLeft + row.clientWidth + 1) row.scrollLeft = r - row.clientWidth + 16;
  }
  if (same && Math.abs(window.scrollY - k.y) > 1) window.scrollTo(0, k.y);
}

/** One redraw. Everything in it shares the same worked-out numbers (state.js). */
function render() { whileDrawing(draw); }
function draw() {
  syncTheme();
  const app = $('#app');
  const keep = saveInputs(app);
  const keepScroll = saveScroll(app);
  const folds = [...app.querySelectorAll('details[id]')].map((x) => [x.id, x.open]), foldRoute = routeKey(); // 1.16: opened lists stay open
  const chatEl = $('#chatlist');
  const nearBottom = !chatEl || (window.innerHeight + window.scrollY >= document.body.scrollHeight - 140);
  let html = '';
  document.body.classList.remove('has-composer', 'has-qr', 'has-reply', 'has-fab', 'has-rest');
  try { html = screen(); } catch (e) { console.error(e); html = `<div class="auth"><div class="win danger"><h2>${esc(t('Something broke'))}</h2><p class="dim">${esc(e.message)}</p><button class="btn primary block" id="reloadBtn">${esc(t('Reload'))}</button></div></div>`; }
  app.innerHTML = html;
  if (S.ui.foldRoute === foldRoute) for (const [id, o] of folds) { const x = document.getElementById(id); if (x && x.open !== o) x.open = o; }
  S.ui.foldRoute = foldRoute;
  if (app.querySelector('.fab')) document.body.classList.add('has-fab');
  if (app.querySelector('#rest')) document.body.classList.add('has-rest'); // room so the rest timer never covers the last buttons
  const rb = $('#reloadBtn'); if (rb) rb.onclick = () => location.reload();
  app.oninput = null; // onboarding steps attach their own handler
  restoreInputs(app, keep);
  V.afterOnboardingRender();
  const ch = S.ch;
  if (ch) { V.hydratePhotos(app, ch); V.drawCharts(app, ch); }
  restoreScroll(app, keepScroll);
  T.syncDock(); // 1.13: Today's start bar on the Train page
  if ($('#chatlist')) {
    if (nearBottom || !chatEl) window.scrollTo(0, document.body.scrollHeight);
    if (ch && !document.hidden) D.markRead(ch);
  }
  const f = $('#msgFile'); if (f) f.onchange = (e) => { const file = e.target.files[0]; e.target.value = ''; if (file) V.onChatFile(file); };
  afterClientRender();
  warmFoods();
  V.syncLang();
  if (S.user && 'Notification' in window && Notification.permission === 'granted') registerPush(false);
}
function saveInputs(root) {
  const out = { focus: document.activeElement && document.activeElement.id, vals: {} };
  // Workout set boxes save to the live workout on every keystroke, so the workout is the truth for them:
  // keeping the old box value would undo changes made by buttons (Too easy, carry-over, warm-up rows).
  for (const el of $$('[data-keep]', root)) if (el.id) out.vals[el.id] = { v: el.dataset.in === 'wk-set' ? undefined : el.value, s: el.selectionStart, e: el.selectionEnd };
  return out;
}
function restoreInputs(root, k) {
  for (const [id, o] of Object.entries(k.vals)) {
    const el = root.querySelector('#' + CSS.escape(id)); if (!el) continue;
    if (o.v !== undefined) el.value = o.v;
    if (id === 'msgText' && o.v) { el.style.height = 'auto'; el.style.height = Math.min(140, el.scrollHeight) + 'px'; }
  }
  if (k.focus) { const el = root.querySelector('#' + CSS.escape(k.focus)); if (el && !anySheetOpen()) { el.focus({ preventScroll: true }); const o = k.vals[k.focus]; if (o && el.setSelectionRange && o.s !== null) try { el.setSelectionRange(o.s, o.e); } catch (e) { /* ignore */ } } }
}

function screen() {
  if (!S.authReady) return `<div class="boot"><div class="boot-mark">GATEBREAKER</div><div class="boot-line">${esc(t('Connecting…'))}</div></div>`;
  const u = S.user;
  if (!u) return S.store.mode === 'demo' ? demoPicker() : authView();
  if (u.isCoach) return coachScreen();
  return clientScreen();
}

// ---------------- client ----------------
function clientScreen() {
  const ch = S.ch;
  if (!ch.loaded.profile) return `${V.demoBar()}<div class="boot"><div class="boot-mark">GATEBREAKER</div><div class="boot-line">${esc(ch.slow ? t('Still connecting… check your internet.') : t('Loading your status…'))}</div></div>`;
  if (!ch.profile || (S.draft.ob && S.draft.ob.saving)) return V.demoBar() + V.onboardingView(); // stay here until the server confirms
  const r = CLIENT_ROUTES.includes(S.route.name) ? S.route.name : 'home';
  const d = ch.loaded.summary && ch.loaded.plan && ch.loaded.progress && ch.loaded.workouts ? derive(ch) : null;
  let top, body;
  const coachT = (S.coachCard && S.coachCard.name) || t('Coach');
  const titles = { food: t('Food log'), train: t('Train'), progress: t('Progress'), chat: coachT, notes: coachT, rank: t('Hunter rank'), me: t('Profile'), guide: S.route.parts[1] === 'myths' ? t('Myth buster') : t('Food Guide'), look: t('Appearance') };
  if (r === 'home') {
    top = `<header class="topbar">${d ? `<button data-act="go-rank" aria-label="${esc(t('Open rank'))}" class="hbadge">${ch.profile.av ? `${avatar(ch.uid, ch.profile.name, ch.profile.av, 44)}<span class="hb-rk">${rankBadge(d.j.rank.id, 'xs')}</span>` : rankBadge(d.j.rank.id)}</button>` : ''}
      <div style="flex:1;display:grid;gap:4px"><h1 style="font-size:19px" class="h-name">${V.nameHtml(ch.profile.name)}</h1>
      ${d ? `<div class="row" style="gap:8px;flex-wrap:nowrap"><span class="small num c-blue nowrap">Lv ${d.j.level}</span><div class="meter xp grow" style="height:6px;flex:1"><i style="width:${(d.j.frac * 100).toFixed(1)}%"></i></div><span class="tiny dim nowrap">${esc(t(d.j.rank.name))}</span></div>` : ''}</div></header>`;
    body = V.clientHome();
  } else {
    const left = r === 'rank' ? backBtn(S.ui.rankFrom, 'me') : r === 'look' ? backBtn(S.ui.lookFrom, 'me') : r === 'guide' ? guideBack('food') : '';
    const book = r === 'food' ? `<a class="txtbtn gpill" href="#guide" aria-label="${esc(t('Food Guide: food, insulin and myths'))}">${I.book}${esc(t('Food Guide'))}</a>` : '';
    // Chat and Notes share the Coach tab; the switch sits in the header so it's always in reach (chat opens scrolled to the bottom)
    const cav = (r === 'chat' || r === 'notes') && S.coachCard && S.coachCard.av ? avatar('coach', S.coachCard.name, S.coachCard.av, 34) : ''; // 1.11 coach's picture
    if (r !== 'workout') top = V.topbar({ title: titles[r] || '', left: left || cav, right: r === 'chat' || r === 'notes' ? V.coachSubnav(r) : book });
    if (r === 'workout') top = T.workoutTop(ch);
    body = r === 'train' ? T.trainView(ch) : r === 'workout' ? T.workoutView(ch) : r === 'look' ? V.lookView() : r === 'guide' ? guideView(S.route.parts[1], S.ui.guideQ, { mine: goalOf(ch.profile), goal: S.ui.guideGoal, read: guideRead(S.route.parts[1]), ...mythState(), ...quizOpts(ch) }) : r === 'food' ? V.foodView(ch) : r === 'progress' ? V.progressView(ch) : r === 'chat' ? V.chatView(ch) : r === 'notes' ? V.notesView(ch) : r === 'rank' ? V.rankView(ch) : r === 'me' ? V.meView(ch) : '';
  }
  const comp = r === 'chat' ? V.composer(ch) : '';
  if (comp) document.body.classList.add('has-composer');
  return `${V.demoBar()}<div class="shell">${top}<main class="view" id="view">${body}</main></div>${comp}${V.clientNav(r)}`;
}
/** Back button: to the screen this one was opened from. */
function backBtn(from, fallback) {
  const to = from && from !== 'rank' && !from.startsWith('guide') ? from : fallback;
  return `<a class="iconbtn" href="#${esc(to)}" aria-label="${esc(t('Back'))}">${I.back}</a>`;
}
/** Back button for the Food guide: to the screen it was opened from. */
function guideBack(fallback) {
  if (S.ui.guideVia) return `<a class="iconbtn" href="#guide/${esc(S.ui.guideVia)}" aria-label="${esc(t('Back'))}">${I.back}</a>`;
  const from = S.ui.guideFrom && !S.ui.guideFrom.startsWith('guide') ? S.ui.guideFrom : fallback;
  return `<a class="iconbtn" href="#${esc(from)}" aria-label="${esc(t('Back'))}">${I.back}</a>`;
}

/** The big food list (1.16) loads in a quiet moment after the first screen, so search is ready before it is needed. */
let foodsWarm = false;
function warmFoods() {
  if (foodsWarm || !S.user || !S.ch) return;
  foodsWarm = true;
  setTimeout(() => loadMoreFoods().then((ok) => { if (!ok) foodsWarm = false; else if (lang() === 'th') rerender(); }), 1800);
}

/** Rank-up, level-up and new-title celebrations (client only, once per device). */
function afterClientRender() {
  const ch = S.ch, u = S.user;
  if (!ch || !u || u.isCoach || !ch.profile || !(ch.loaded.summary && ch.loaded.plan && ch.loaded.progress && ch.loaded.workouts)) return;
  const d = derive(ch); const j = d.j;
  T.syncTrainStatus(ch); // 1.11: small training summary for the coach's roster
  const key = 'pt-seen-' + ch.uid;
  let seen = null; try { seen = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { /* ignore */ }
  // Appearance: save looks earned since last time (they're never taken away again)
  const look = ch.profile.look || {};
  const fresh = L.newlyEarned(j, look.got || []);
  if (fresh.length) {
    const firstTime = !Array.isArray(look.got);
    const nl = L.cleanLook({ eq: look.eq || {}, got: [...(look.got || []), ...fresh] });
    ch.profile = { ...ch.profile, look: nl };
    D.fire(D.saveLook(ch, nl));
    // existing clients get one explanation; a brand-new client's first unlock is just a toast (no pop-up mid-log)
    if (firstTime && fresh.length >= 3) setTimeout(() => systemAlert({ title: t('Reward'), big: tn(fresh.length, '{n} look', '{n} looks'), text: t('Your level, rank and titles now unlock new looks for the app: colours, backgrounds, frames, the calorie ring, titles and more. You\'ve already earned {n}, on top of the free starter looks. Open Profile → Appearance to mix your own.', { n: fresh.length }), btn: t('Got it') }), 600);
    else {
      const names = fresh.map((id) => (L.itemById(id) || {}).name).filter(Boolean).map((x) => t(x));
      setTimeout(() => toast(t('New look unlocked: {names}. Profile → Appearance', { names: names.slice(0, 2).join(', ') + (names.length > 2 ? ' ' + t('+{n} more', { n: names.length - 2 }) : '') })), 900);
    }
  }
  const now = { r: j.rankIndex, l: j.level, t: j.titles.filter((t) => t.unlocked).map((t) => t.id) };
  if (!seen) { try { localStorage.setItem(key, JSON.stringify(now)); } catch (e) { /* ignore */ } return; }
  if (now.r === seen.r && now.l === seen.l && now.t.length === seen.t.length) return;
  try { localStorage.setItem(key, JSON.stringify(now)); } catch (e) { /* ignore */ }
  if (now.r > seen.r || now.l > seen.l) L.playFx('big');
  if (now.r > seen.r) {
    systemAlert({ title: t('Rank up'), extraClass: 'rankup', bigHtml: `<div style="display:grid;justify-items:center;gap:8px">${rankBadge(j.rank.id, 'lg')}<div class="big c-blue">${esc(t(j.rank.name))}</div></div>`, text: t('You have been promoted. New title: {title}.', { title: t(j.rank.title) }), btn: t('Arise') });
    notify(t('Rank up!'), t('You are now {rank}.', { rank: t(j.rank.name) }), 'rank');
  } else if (now.l > seen.l) toast(t('LEVEL UP · Lv {n}', { n: j.level }));
  for (const ti of j.titles) if (ti.unlocked && !seen.t.includes(ti.id)) toast(t('Title acquired: {name}', { name: t(ti.name) }));
}

// ---------------- coach ----------------
function coachScreen() {
  const u = S.user;
  if (!u.verified) return verifyView();
  if (!S.coachCardLoaded || !S.coach || S.coach.settings === undefined) return `<div class="boot"><div class="boot-mark">GATEBREAKER</div><div class="boot-line">${esc(t('Loading…'))}</div></div>`;
  if (!S.coachCard || !S.coach.settings) return K.coachSetupView();
  const r = S.route.name;
  if (r === 'c') {
    const tab = S.route.parts[2] || 'overview';
    const ch = S.ch;
    if (!ch) { setTimeout(() => { location.hash = 'clients'; }, 0); return `<div class="boot"><div class="boot-line">${esc(t('Loading…'))}</div></div>`; }
    if (tab === 'workout' && ch.profile) return `${V.demoBar()}<div class="shell">${T.workoutTop(ch)}<main class="view" id="view">${T.workoutView(ch)}</main></div>${K.coachNav('clients')}`;
    const comp = tab === 'chat' && ch && ch.profile ? V.composer(ch) : '';
    if (comp) { document.body.classList.add('has-composer'); if ((S.coach.settings.quickReplies || []).length) document.body.classList.add('has-qr'); }
    return `${V.demoBar()}<div class="shell">${K.clientHeader(ch)}${K.clientTabs(ch.uid, tab, ch)}<main class="view" id="view">${K.clientTabView(ch, tab)}</main></div>${comp}${K.coachNav('clients')}`;
  }
  if (r === 'look') return `${V.demoBar()}<div class="shell">${V.topbar({ title: t('Appearance'), sub: esc(t('Every look is open to you')), left: backBtn(S.ui.lookFrom, 'settings') })}<main class="view" id="view">${V.lookView()}</main></div>${K.coachNav('settings')}`;
  if (r === 'guide') return `${V.demoBar()}<div class="shell">${V.topbar({ title: t('Food Guide'), sub: esc(t('What your clients see')), left: guideBack('settings') })}<main class="view" id="view">${guideView(S.route.parts[1], S.ui.guideQ, { goal: S.ui.guideGoal, read: guideRead(S.route.parts[1]), ...mythState(), qz: S.ui.coachQz || cleanQuiz(null), coach: true, open: true })}</main></div>${K.coachNav('settings')}`;
  const body = r === 'inbox' ? K.inboxView() : r === 'settings' ? K.settingsView() : K.rosterView();
  const title = { clients: t('Clients'), inbox: t('Inbox'), settings: t('Settings') }[r];
  const sub = r === 'clients' && S.coachCard ? esc(S.coachCard.name) + (S.coachCard.gym ? ' · ' + esc(S.coachCard.gym) : '') : '';
  return `${V.demoBar()}<div class="shell">${V.topbar({ title, sub })}<main class="view" id="view">${body}</main></div>${K.coachNav(r)}`;
}
function verifyView() {
  return `<div class="auth">${V.langSwitch()}<div class="brand"><div class="mark">GATEBREAKER</div><div class="dim">FITNESS</div></div>
    <div class="win"><div class="win-h"><span class="tag">${esc(t('Verify'))}</span></div>
    <p style="margin:0 0 10px">${esc(t('You are signing in as the coach. To protect your clients\' data, confirm this email first.'))}</p>
    <p class="dim" style="margin:0 0 14px">${t('We sent a link to <b>{email}</b>. Open it (check spam), then come back and tap below.', { email: esc(S.user.email) })}</p>
    <div class="stack"><button class="btn primary block" data-act="verified">${esc(t('I\'ve verified'))}</button><button class="btn block" data-act="resend">${esc(t('Send the link again'))}</button><button class="link" data-act="sign-out">${esc(t('Sign out'))}</button></div></div></div>`;
}
ACTIONS.verified = async () => {
  try { const u = await S.store.refreshUser(); if (u && u.verified) { onAuth(u); toast(t('Email verified. Welcome, coach.')); } else toast(t('Not verified yet. Open the link in your email first.'), true); }
  catch (e) { toast(D.errText(e), true); }
};
ACTIONS.resend = async () => { try { await S.store.sendVerify(); toast(t('Link sent. Check your inbox and spam.')); } catch (e) { toast(D.errText(e), true); } };

// ---------------- sign in ----------------
function authView() {
  const mode = S.ui.authMode || 'in';
  let inv = ''; try { inv = new URLSearchParams(location.search).get('code') || localStorage.getItem('pt-invite') || ''; } catch (e) { /* ignore */ }
  return `<div class="auth">${V.langSwitch()}<div class="brand"><div class="mark">GATEBREAKER</div><div class="dim">FITNESS</div></div>
    <div class="seg" role="tablist"><button data-act="auth-mode" data-m="in" class="${mode === 'in' ? 'on' : ''}">${esc(t('Sign in'))}</button><button data-act="auth-mode" data-m="up" class="${mode === 'up' ? 'on' : ''}">${esc(t('Create account'))}</button></div>
    <form class="win stack" id="authForm" novalidate>
      <label class="f"><span>${esc(t('Email'))}</span><input class="in" id="au-email" data-keep type="email" autocomplete="email" inputmode="email" required></label>
      <label class="f"><span>${esc(t('Password'))}</span><input class="in" id="au-pw" data-keep type="password" autocomplete="${mode === 'up' ? 'new-password' : 'current-password'}" minlength="6" required></label>
      ${mode === 'up' ? `<label class="f"><span>${esc(t('Invite code from your coach'))}</span><input class="in" id="au-inv" data-keep autocapitalize="characters" maxlength="20" value="${esc(inv)}"><span class="hint">${esc(t('Coach: leave this empty.'))}</span></label>` : ''}
      <p class="err hide" id="au-err"></p>
      <button class="btn primary block" type="submit" id="au-go">${esc(mode === 'up' ? t('Create account') : t('Sign in'))}</button>
      ${mode === 'in' ? `<button class="link" type="button" data-act="forgot">${esc(t('Forgot password?'))}</button>` : ''}
    </form>
    <p class="hint" style="text-align:center">${esc(t('Your data is private: only you and your coach can see it.'))}</p></div>`;
}
ACTIONS['auth-mode'] = (el) => { S.ui.authMode = el.dataset.m; rerender(); };
ACTIONS.forgot = async () => {
  const e = $('#au-email').value.trim();
  if (!e) return showAuthErr(t('Type your email above first.'));
  try { await S.store.resetPassword(e); toast(t('Password reset link sent. Check your email.')); } catch (err) { showAuthErr(err.message); }
};
const showAuthErr = (m) => { const el = $('#au-err'); if (el) { el.textContent = m; el.classList.remove('hide'); } };
async function submitAuth() {
  const email = $('#au-email').value.trim(), pw = $('#au-pw').value;
  if (!/^\S+@\S+\.\S+$/.test(email)) return showAuthErr(t('Enter a valid email.'));
  if (pw.length < 6) return showAuthErr(t('Password must be at least 6 characters.'));
  const btn = $('#au-go'); btn.disabled = true;
  try {
    if (S.ui.authMode === 'up') {
      const inv = ($('#au-inv') && $('#au-inv').value.trim().toUpperCase()) || '';
      try { localStorage.setItem('pt-invite', inv); } catch (e) { /* ignore */ }
      await S.store.signUp(email, pw);
    } else await S.store.signIn(email, pw);
  } catch (e) { btn.disabled = false; showAuthErr(e.message); }
}
function demoPicker() {
  const users = S.store.demoUsers();
  return `<div class="auth">${V.langSwitch()}<div class="brand"><div class="mark">GATEBREAKER</div><div class="dim">FITNESS · demo</div></div>
    <div class="win"><div class="win-h"><span class="tag">${esc(t('Demo mode'))}</span></div>
    <p style="margin:0 0 6px">${esc(t('Try every screen with sample data. Nothing leaves this device.'))}</p>
    <p class="dim small" style="margin:0">${esc(t('Tip: open a second tab as a client to watch chat and logs update live on the coach side.'))}</p></div>
    <div class="demo-users">
      <button class="cl" data-act="demo-login" data-id="coach"><i class="dav coach" aria-hidden="true">${I.user}</i><span class="t"><b>${esc(t('Coach'))}</b><small>${esc(t('Roster, plans, chat, notes'))}</small></span></button>
      ${users.map((x) => `<button class="cl" data-act="demo-login" data-id="${esc(x.uid)}"><i class="dav" aria-hidden="true">${esc((x.name || '?').slice(0, 1).toUpperCase())}</i><span class="t"><b>${esc(x.name)}</b><small>${esc(t('Client'))}</small></span></button>`).join('')}
      <button class="btn block" data-act="demo-new">${I.plus} ${esc(t('Try as a brand-new client'))}</button>
      <button class="link" data-act="demo-reset" style="justify-self:center">${esc(t('Reset demo data'))}</button></div></div>`;
}
ACTIONS['demo-login'] = (el) => { location.hash = ''; S.store.demoLogin(el.dataset.id); };
ACTIONS['demo-new'] = () => { location.hash = ''; S.store.demoLogin('new' + Date.now().toString(36)); };
ACTIONS['demo-reset'] = () => { S.store.demoReset(); for (const k of Object.keys(localStorage)) if (k.startsWith('pt-seen-')) localStorage.removeItem(k); toast(t('Demo data reset')); if (S.user) { const u = S.user.uid; S.store.signOut(); setTimeout(() => S.store.demoLogin(u), 50); } };
ACTIONS['demo-switch'] = () => S.store.signOut();
ACTIONS['sign-out'] = async () => { closeAllSheets(); await unregisterPush(); S.store.signOut(); location.hash = ''; };
ACTIONS['go-rank'] = () => { location.hash = 'rank'; };

// ---------------------------------------------------------------------------
// calorie alerts (30 / 20 / 10 / 5 % left, and over the limit)
// ---------------------------------------------------------------------------
S.onKcalChange = (ch, before, after) => {
  const d = derive(ch);
  const hit = C.crossedAlert(before, after, d.ep.target);
  if (!hit) return;
  const left = d.ep.target - after;
  const msg = hit.level === 'over'
    ? { tone: 'red', title: t('Limit exceeded'), big: `+${fmtN(-left)} kcal`, text: t('You went over today\'s limit. No panic: one day doesn\'t decide your journey. Log the rest honestly and get back on track tomorrow.') }
    : { tone: hit.pct <= 10 ? 'red' : hit.pct <= 20 ? 'amber' : 'blue', title: t('Warning'), big: t('{n}% left', { n: hit.pct }), text: t('{n} kcal remain for today.', { n: fmtN(left) }) + ' ' + (hit.pct <= 10 ? t('Choose light, high-protein food for the rest of the day.') : t('Plan your next meal to fit.')) };
  setTimeout(() => systemAlert(msg), 250);
  notify(hit.level === 'over' ? t('Daily limit exceeded') : t('{n}% of today\'s calories left', { n: hit.pct }), hit.level === 'over' ? t('{n} kcal over your {limit} kcal limit.', { n: fmtN(-left), limit: fmtN(d.ep.target) }) : t('{n} kcal left of {limit}.', { n: fmtN(left), limit: fmtN(d.ep.target) }), 'kcal-' + S.today);
};
S.onIncoming = (ch, m) => {
  const who = ch.role === 'client' ? ((S.coachCard && S.coachCard.name) || t('Coach')) : ((ch.profile && ch.profile.name) || t('Client'));
  const onChat = (S.route.name === 'chat') || (S.route.name === 'c' && S.route.parts[2] === 'chat');
  if (document.hidden) notify(who, m.text || t('Photo'), 'chat-' + ch.uid);
  else if (!onChat) toast(t('New message from {who}', { who }));
};
async function notify(title, body, tag) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    const opts = { body, tag, renotify: true, icon: 'icons/icon-192.png', badge: 'icons/badge-96.png' };
    if (reg) await reg.showNotification(title, opts); else new Notification(title, opts);
  } catch (e) { console.warn('notify', e); }
}
ACTIONS['notif-on'] = async () => {
  const st = V.notifState();
  if (st === 'install') return installGuide();
  if (st === 'unsupported') return toast(t('This browser can\'t show alerts. You will still see them in the app.'), true);
  try {
    const p = await Notification.requestPermission();
    if (p === 'granted') { toast(t('Alerts on')); notify(t('Alerts are on'), S.user && S.user.isCoach ? t('You will be told about new client messages and requests.') : t('You will be warned at 30%, 20%, 10% and 5% calories left.'), 'hello'); registerPush(true); }
    else toast(t('Alerts were not allowed. You can turn them on later in settings.'), true);
  } catch (e) { toast(t('Could not turn on alerts here.'), true); }
  rerender();
};
// ---------------------------------------------------------------------------
// push notifications while the app is closed (needs CONFIG.vapidKey; see notifier/README.md)
// ---------------------------------------------------------------------------
const pushKey = () => 'pt-push-' + (S.user && S.user.uid);
const tokenId = (t) => { let h = 5381; for (const c of t) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return 't' + h.toString(36); };
let pushBusy = false;
async function registerPush(force) {
  if (pushBusy || !D.pushReady() || !S.user || !S.store.pushToken) return;
  if (!S.user.isCoach && !(S.ch && S.ch.profile)) return; // clients only after joining
  if (S.user.isCoach && !S.user.verified) return;
  let last = null; try { last = JSON.parse(localStorage.getItem(pushKey()) || 'null'); } catch (e) { /* ignore */ }
  if (!force && last && Date.now() - last.at < 864e5) return;
  pushBusy = true;
  try {
    const tk = await S.store.pushToken(CONFIG.vapidKey); if (!tk) return;
    const id = tokenId(tk);
    const ua = /iphone|ipad/i.test(navigator.userAgent) ? 'iPhone' : /android/i.test(navigator.userAgent) ? 'Android' : 'Computer';
    const upd = { tokens: { [id]: { t: tk, at: Date.now(), ua } }, lang: lang() };
    if (last && last.id && last.id !== id) upd.tokens[last.id] = S.store.DEL;
    await S.store.merge(D.pushDoc(), upd);
    try { localStorage.setItem(pushKey(), JSON.stringify({ id, at: Date.now() })); } catch (e) { /* ignore */ }
  } catch (e) { console.warn('push setup', e); }
  finally { pushBusy = false; }
}
async function unregisterPush() {
  if (!S.user) return;
  let last = null; try { last = JSON.parse(localStorage.getItem(pushKey()) || 'null'); localStorage.removeItem(pushKey()); } catch (e) { /* ignore */ }
  if (last && last.id && D.pushReady()) { try { await S.store.merge(D.pushDoc(), { tokens: { [last.id]: S.store.DEL } }); } catch (e) { /* offline: the notifier drops dead tokens itself */ } }
}
ACTIONS['notif-test'] = () => notify(t('Test alert'), t('Alerts work. You will be warned as your calories run low.'), 'test');
INPUTS.guideQ = (el) => { S.ui.guideQ = el.value.slice(0, 40); rerender(); };
ACTIONS['notif-later'] = () => { try { localStorage.setItem('pt-notif-dismiss', '1'); } catch (e) { /* ignore */ } rerender(); };
ACTIONS['install-guide'] = () => installGuide();
/** Guide topics this device has opened (for the ✓ on Essentials). Opening a topic counts it as read. */
function guideRead(cur) {
  let r = []; try { r = JSON.parse(localStorage.getItem('pt-guide-read') || '[]'); } catch (e) { r = []; }
  if (!Array.isArray(r)) r = [];
  const id = cur || 'basics';
  if (/^[a-z]{2,10}$/.test(id) && id !== 'myths' && !r.includes(id)) { r.push(id); try { localStorage.setItem('pt-guide-read', JSON.stringify(r.slice(0, 30))); } catch (e) { /* ignore */ } }
  return r.filter((x) => x !== id || true);
}
// 1.15 Myth buster: guesses stay on this device
function mythState() { let g = {}; try { g = cleanGuesses(JSON.parse(localStorage.getItem('pt-myths') || '{}')); } catch (e) { /* damaged or private mode */ } return { guesses: S.ui.myths || (S.ui.myths = g), mythCat: S.ui.mythCat || '', today: S.today, back: S.ui.guideVia || '' }; }
const saveMyths = () => { try { localStorage.setItem('pt-myths', JSON.stringify(S.ui.myths)); } catch (e) { /* ignore */ } };
ACTIONS['myth-guess'] = (el) => { if (!mythById(el.dataset.id)) return; mythState(); S.ui.myths = { ...S.ui.myths, [el.dataset.id]: el.dataset.v === 't' ? 't' : 'm' }; saveMyths(); rerender(); };
// 1.16 question of the day (the coach can try it too, without XP)
function quizOpts(ch) {
  if (!ch || !ch.loaded.status || !ch.loaded.summary || !ch.loaded.plan) return {};
  const d = derive(ch);
  return { qz: V.quizState(ch, d), open: true };
}
ACTIONS.quiz = (el) => {
  const q = dailyQuiz(S.today), v = el.dataset.v;
  if (el.dataset.id !== q.id || !quizAnswerOk(q, v)) return rerender(); // midnight passed while the question was open
  const right = quizRight(q, v);
  if (q.kind === 'myth') { mythState(); S.ui.myths = { ...S.ui.myths, [q.id]: v }; saveMyths(); }
  S.ui.quizOpen = S.today;
  if (S.user && S.user.isCoach) { S.ui.coachQz = { n: 0, r: 0, d: S.today, q: q.id, v }; return rerender(); }
  if (S.ch && S.ch.loaded.status) D.saveQuiz(S.ch, q, v, right);
};
ACTIONS['quiz-open'] = () => { S.ui.quizOpen = S.today; rerender(); };
ACTIONS['myth-cat'] = (el) => { S.ui.mythCat = el.dataset.v; rerender(); };
ACTIONS['myth-reset'] = async () => { if (!(await confirmBox(t('Clear your guesses and start again?'), { ok: t('Start again') }))) return; S.ui.myths = {}; saveMyths(); rerender(); window.scrollTo(0, 0); };
ACTIONS['guide-next'] = (el) => { S.ui.guideJump = true; location.hash = el.getAttribute('href'); };
ACTIONS['guide-goal'] = (el) => { S.ui.guideGoal = el.dataset.g; rerender(); };
function installGuide() {
  sheet({
    title: t('Install the app'),
    html: `<div class="stack"><p style="margin:0">${esc(t('Install once and it opens full-screen from your Home Screen, like a normal app.'))}</p>
      <div class="win"><div class="win-h"><span class="tag">iPhone</span></div><ol style="margin:0;padding-left:20px;line-height:1.8"><li>${t('Open this page in <b>Safari</b>')}</li><li>${t('Tap the <b>Share</b> button (square with arrow)')}</li><li>${t('Tap <b>Add to Home Screen</b> → <b>Add</b>')}</li><li>${t('Open the app from your Home Screen, then turn on alerts')}</li></ol></div>
      <div class="win"><div class="win-h"><span class="tag">Android</span></div><ol style="margin:0;padding-left:20px;line-height:1.8"><li>${t('Open this page in <b>Chrome</b>')}</li><li>${t('Tap the <b>⋮</b> menu')}</li><li>${t('Tap <b>Install app</b> or <b>Add to Home screen</b>')}</li></ol></div></div>`,
  });
}

// ---------------------------------------------------------------------------
// events (one delegated listener)
// ---------------------------------------------------------------------------
document.addEventListener('click', (e) => {
  const tab = e.target.closest && e.target.closest('.nav a[href="#train"], .tabs a'); // 1.15: the Train tab always opens on today's workout
  if (tab && S.ui.trainTab && S.ui.trainTab !== 'workout') { S.ui.trainTab = 'workout'; if (location.hash === tab.getAttribute('href')) rerender(); }
  if (e.target.closest && e.target.closest('a[target=_blank]')) return; // links in chat open normally
  const el = e.target.closest('[data-act]');
  if (!el || !document.getElementById('app').contains(el)) return;
  const fn = ACTIONS[el.dataset.act];
  if (fn) { e.preventDefault(); Promise.resolve(fn(el, e)).catch((err) => { console.error(err); toast(D.errText(err), true); }); }
});
document.addEventListener('keydown', (e) => {
  const el = e.target;
  if (el && el.id === 'msgText' && e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) { e.preventDefault(); ACTIONS.send(); }
  if (el && el.matches && el.matches('[data-act][role=button]') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); el.click(); }
});
document.addEventListener('input', (e) => {
  const el = e.target; if (!document.getElementById('app').contains(el)) return;
  const fn = INPUTS[el.id] || INPUTS[el.dataset.in];
  if (fn) fn(el);
});
document.addEventListener('change', (e) => {
  const el = e.target; if (!document.getElementById('app').contains(el)) return;
  const fn = el.dataset.ch && INPUTS[el.dataset.ch];
  if (fn) fn(el);
});
document.addEventListener('submit', (e) => { if (e.target.id === 'authForm') { e.preventDefault(); submitAuth(); } });

// ---------------------------------------------------------------------------
// service worker (offline shell + notifications)
// ---------------------------------------------------------------------------
function registerSW() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then((reg) => {
    // A Home Screen app brought back from the background doesn't reload, so look for updates then too.
    let lastCheck = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && Date.now() - lastCheck > 10 * 60e3) { lastCheck = Date.now(); reg.update().catch(() => {}); }
    });
  }).catch((e) => console.warn('sw', e));
  // The app opens from the copy stored on the phone. When a new version has been downloaded,
  // switch to it: right away if the app was only just opened and nothing is being typed,
  // otherwise the next time the app goes to the background (so nobody loses what they typed).
  navigator.serviceWorker.addEventListener('controllerchange', async () => {
    if (!hadController) return; // first install: this page is already the newest version
    let build = null;
    try { const src = await (await fetch('js/config.js', { cache: 'no-store' })).text(); build = (src.match(/build:\s*'([^']*)'/) || [])[1] || null; } catch (e) { /* offline */ }
    if (!build || build === CONFIG.build) return;
    const busy = () => anySheetOpen() || (document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName));
    if (performance.now() < 15000 && !busy() && !document.hidden) { location.reload(); return; }
    const later = () => { if (document.hidden) { document.removeEventListener('visibilitychange', later); location.reload(); } };
    document.addEventListener('visibilitychange', later);
  });
}

boot();
