// ============================================================================
// coach.js — the coach's side: roster, inbox, broadcast, settings, client
// overview and the per-client tracking plan ("basis").
// ============================================================================
import * as C from './calc.js';
import * as T from './train.js';
import { avatar, avatarSheet } from './avatar.js';
import { CONFIG } from './config.js';
import { S, rerender, derive, cardioShare } from './state.js';
import { I, esc, fmtN, fmtKg, signed, fmtDate, ago, toast, sheet, confirmBox, rankBadge, $, $$ } from './ui.js';
import * as D from './data.js';
import { ACTIONS, INPUTS, gauge, foodView, progressView, chatView, notesView, topbar, nav, unreadFor, macroRow, kcalSection, pushPrefs, notifState, langCard, langSwitch, mLabel, mUnit } from './views.js';
import { coachTheme } from './theme.js';
import { t, tn, N_, lang } from './i18n.js';
import { inOrder, hasOrder, isPinned } from './order.js';

export function coachNav(active) {
  const c = S.coach;
  let unread = 0;
  if (c && c.clients) for (const cl of c.clients) { const r = D.rosterRow(cl); if (r.unread && !(r.plan && r.plan.archived)) unread++; }
  return nav([['clients', t('Clients'), 'users'], ['inbox', t('Inbox'), 'inbox', unread], ['settings', t('Settings'), 'gear']], active);
}
const appLink = () => location.origin + location.pathname;

// ---------------------------------------------------------------------------
// Roster
// ---------------------------------------------------------------------------
/** How much a client needs the coach right now (0 = nothing waiting). */
const needScore = (r) => (r.unread ? 100 : 0) + (pendingEst(r.d) ? 60 : 0) + (!r.plan ? 50 : 0) + (r.d ? r.d.due.filter((x) => x.status === 'overdue').length * 10 : 0) + (r.d && r.d.bud.level === 'over' ? 5 : 0);
const byNeed = (a, b) => needScore(b) - needScore(a) || (a.cl.name || '').localeCompare(b.cl.name || '');
const sorted = (rows) => inOrder(rows, S.coach.settings, (r) => r.cl.id, byNeed);
export function rosterView() {
  const c = S.coach;
  if (c.error) return `<div class="win danger"><p style="margin:0">${esc(c.error)}</p></div>`;
  if (!c.clients) return `<div class="empty">${esc(t('Loading clients…'))}</div>`;
  const q = (S.ui.q || '').toLowerCase();
  const rows = c.clients.map(D.rosterRow);
  const active = rows.filter((r) => !(r.plan && r.plan.archived));
  const archived = rows.filter((r) => r.plan && r.plan.archived);
  const loggedToday = active.filter((r) => r.d && r.d.today.n > 0).length;
  const attention = active.filter((r) => needScore(r) > 0).length;
  const only = !!S.ui.needOnly && !S.ui.showArchived && attention > 0, own = hasOrder(c.settings);
  const list = sorted((S.ui.showArchived ? archived : active).filter((r) => (!q || (r.cl.name || '').toLowerCase().includes(q)) && (!only || needScore(r) > 0)));
  if (!c.clients.length) return inviteCard(true);
  return `
  <div class="grid3 r3">
    <div class="win" style="padding:12px;text-align:center"><b class="num" style="font-size:24px">${active.length}</b><div class="dim small">${esc(t('Clients'))}</div></div>
    <div class="win" style="padding:12px;text-align:center"><b class="num" style="font-size:24px">${loggedToday}</b><div class="dim small">${esc(t('Logged today'))}</div></div>
    <button type="button" class="win needb ${attention ? 'warn' : ''} ${only ? 'on' : ''}" data-act="need-only" aria-pressed="${only}" ${attention ? '' : 'disabled'}><b class="num" style="font-size:24px">${attention}</b><span class="dim small">${esc(t('Need attention'))}</span></button>
  </div>
  <input class="in" id="rosterQ" data-keep placeholder="${esc(t('Search clients'))}" aria-label="${esc(t('Search clients'))}" value="${esc(S.ui.q || '')}">
  ${S.ui.showArchived ? '' : `<div class="ordrow"><span class="dim small">${esc(only ? t('Only clients who need you') : own ? t('Your own order') : t('Sorted by who needs you first'))}</span>${only ? `<button class="link" data-act="need-only">${esc(t('Show everyone'))}</button>` : active.length > 1 ? `<button class="btn sm ordb" data-act="arrange">${I.grip} ${esc(t('Pin & arrange'))}</button>` : ''}</div>`}
  <div class="stack">${list.map(rosterItem).join('') || `<div class="empty">${esc(t('No clients match.'))}</div>`}</div>
  ${archived.length ? `<button class="link" data-act="toggle-archived" style="justify-self:center">${esc(S.ui.showArchived ? t('Show active clients') : t('Show archived ({n})', { n: archived.length }))}</button>` : ''}
  ${inviteCard(false)}`;
}
ACTIONS['need-only'] = () => { S.ui.needOnly = !S.ui.needOnly; rerender(); };
/**
 * Pin & arrange (1.16): one flat list with a line in it. Above the line = pinned. Drag by the handle (finger,
 * mouse or arrow keys) or tap the pin. Lives in a sheet, so live updates behind it never move a row under a finger.
 */
ACTIONS.arrange = () => {
  const st = S.coach.settings || {};
  const rows = sorted(S.coach.clients.map(D.rosterRow).filter((r) => !(r.plan && r.plan.archived)));
  const item = (r) => { const id = r.cl.id, n = r.cl.name || t('Client');
    return `<li class="ar" data-id="${esc(id)}"><button type="button" class="ar-h" aria-label="${esc(t('Move {name}', { name: n }))}">${I.grip}</button>${avatar(id, n, r.cl.av, 36)}<b>${esc(n)}</b><button type="button" class="ar-p" aria-label="${esc(t('Pin {name} to the top', { name: n }))}">${I.pin}</button></li>`; };
  const pins = rows.filter((r) => isPinned(st, r.cl.id)), rest = rows.filter((r) => !isPinned(st, r.cl.id));
  let dirty = false;
  const s = sheet({
    title: t('Pin & arrange'),
    guard: async () => !dirty || confirmBox(t('Your new order isn\'t saved yet.'), { ok: t('Discard'), no: t('Keep arranging'), danger: true }),
    html: `<p class="dim" style="margin:0 0 12px">${esc(t('Drag a client by the lines, or tap the pin to keep them on top. Only you see this order.'))}</p>
      <ul class="arr" id="arr"><li class="ar-t">${I.pin}<span>${esc(t('Pinned'))}</span></li>${pins.map(item).join('')}<li class="ar-e">${esc(t('Tap a pin, or drag a client here'))}</li><li class="ar-t ar-l"><span>${esc(t('Everyone else'))}</span></li>${rest.map(item).join('')}</ul>
      <p class="sr" id="ar-s" role="status"></p>
      <div class="sfoot"><button class="btn primary block" id="ar-save">${esc(t('Save my order'))}</button>${hasOrder(st) ? `<button class="btn ghost block" id="ar-auto">${esc(t('Back to automatic order'))}</button>` : ''}</div>`,
    onMount(el, api) {
      const ul = $('#arr', el), line = $('.ar-l', ul), first = ul.firstElementChild, scr = el;
      const items = () => $$('.ar', ul);
      const pinned = (li) => !!(li.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING);
      const hold = $('.ar-e', ul);
      const sync = () => { if (hold.nextElementSibling !== line) line.before(hold); let n = 0; for (const li of items()) { const p = pinned(li); if (p) n++; li.classList.toggle('pin', p); const b = $('.ar-p', li); b.setAttribute('aria-pressed', String(p)); } hold.classList.toggle('hide', n > 0); };
      const say = (li) => { const g = items().filter((x) => pinned(x) === pinned(li)); $('#ar-s', el).textContent = t('{name}: {a} of {b}', { name: $('b', li).textContent, a: g.indexOf(li) + 1, b: g.length }) + (pinned(li) ? ` · ${t('Pinned')}` : ''); };
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      /** Change the list, then let every row that moved glide to its new place. */
      const glide = (change, skip) => { const was = new Map([...ul.children].map((x) => [x, x.offsetTop])); change(); sync(); if (!calm) for (const [x, y] of was) { const d = y - x.offsetTop; if (d && x !== skip && x.animate) x.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 150, easing: 'ease-out' }); } };
      const step = (li, dir) => { // one place up or down; crossing the line pins or unpins
        let to = dir < 0 ? li.previousElementSibling : li.nextElementSibling;
        while (to && to.classList.contains('ar-e')) to = dir < 0 ? to.previousElementSibling : to.nextElementSibling;
        if (!to || to === first) return false;
        glide(() => (dir < 0 ? to.before(li) : to.after(li)), null); dirty = true; say(li); return true;
      };
      let drag = null;
      const follow = () => {
        if (!drag) return;
        const { li, dy } = drag, box = scr.getBoundingClientRect();
        const foot = $('.sfoot', el).getBoundingClientRect().top, top = box.top + 70;
        if (drag.y < top + 40) scr.scrollTop -= Math.min(14, (top + 40 - drag.y) / 3); else if (drag.y > foot - 40) scr.scrollTop += Math.min(14, (drag.y - foot + 40) / 3);
        const want = drag.y - dy - ul.getBoundingClientRect().top, mid = want + li.offsetHeight / 2;
        for (let k = 0; k < 60; k++) {
          // the neighbour moves, never the row itself: a row taken out of the page would lose the finger
          let p = li.previousElementSibling, n = li.nextElementSibling;
          if (p && p.classList.contains('hide')) p = p.previousElementSibling; if (n && n.classList.contains('hide')) n = n.nextElementSibling;
          if (p && p !== first && mid < p.offsetTop + p.offsetHeight / 2) { glide(() => li.after(p), li); dirty = true; } else if (n && mid > n.offsetTop + n.offsetHeight / 2) { glide(() => li.before(n), li); dirty = true; } else break;
        }
        li.style.transform = `translateY(${Math.round(want - li.offsetTop)}px)`;
        drag.raf = requestAnimationFrame(follow);
      };
      const drop = () => { if (!drag) return; const { li, raf } = drag; cancelAnimationFrame(raf); drag = null; li.classList.remove('drag'); li.style.transform = ''; sync(); say(li); };
      ul.addEventListener('pointerdown', (e) => {
        const h = e.target.closest('.ar-h'); if (!h || drag || (e.button && e.button > 0)) return;
        const li = h.closest('.ar'); e.preventDefault(); h.focus({ preventScroll: true });
        try { h.setPointerCapture(e.pointerId); } catch (err) { /* fine without */ }
        drag = { li, id: e.pointerId, y: e.clientY, dy: e.clientY - li.getBoundingClientRect().top, raf: 0 }; li.classList.add('drag'); follow();
      });
      ul.addEventListener('pointermove', (e) => { if (drag && e.pointerId === drag.id) drag.y = e.clientY; });
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) ul.addEventListener(ev, (e) => { if (drag && e.pointerId === drag.id) drop(); });
      ul.addEventListener('keydown', (e) => { const h = e.target.closest('.ar-h'); if (!h || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return; e.preventDefault(); if (step(h.closest('.ar'), e.key === 'ArrowUp' ? -1 : 1)) { h.focus(); h.scrollIntoView({ block: 'nearest' }); } });
      ul.addEventListener('click', (e) => { const b = e.target.closest('.ar-p'); if (!b) return; const li = b.closest('.ar'), on = pinned(li); glide(() => { if (on) line.after(li); else hold.before(li); }, null); dirty = true; say(li); });
      const put = (data, msg) => { dirty = false; api.close(); S.coach.settings = { ...(S.coach.settings || {}), ...data }; rerender(); D.fire(S.store.merge('coachPrivate/settings', data), msg); };
      $('#ar-save', el).onclick = () => put({ order: items().map((x) => x.dataset.id), pins: items().filter(pinned).map((x) => x.dataset.id) }, t('Your order is saved'));
      const auto = $('#ar-auto', el); if (auto) auto.onclick = async () => { if (await confirmBox(t('Remove your pins and order? Clients who need you will come first again.'), { ok: t('Back to automatic order') })) put({ order: [], pins: [] }, t('Automatic order is back')); };
      sync();
    },
  });
  return s;
};
/** Foods waiting for the coach's calorie estimate (last 30 days). */
export function pendingEst(d) {
  if (!d) return 0;
  let n = 0; const from = C.addDays(S.today, -30);
  for (const [k, r] of Object.entries(d.days || {})) if (k >= from && r && r.w) n += r.w;
  return n;
}
function rosterItem(r) {
  const d = r.d, cl = r.cl;
  if (!d) return '';
  const flags = [];
  if (r.unread) flags.push(`<span class="flag red">${esc(t('New message'))}</span>`);
  const pe = pendingEst(d);
  if (pe) flags.push(`<span class="flag amber">${esc(tn(pe, '{n} food to estimate', '{n} foods to estimate'))}</span>`);
  if (!r.plan) flags.push(`<span class="flag blue">${esc(t('New: set their plan'))}</span>`);
  const over = d.due.filter((x) => x.status === 'overdue');
  if (over.length) flags.push(`<span class="flag amber">${esc(tn(over.length, '{n} check-in overdue', '{n} check-ins overdue'))}</span>`);
  if (d.bud.level === 'over') flags.push(`<span class="flag red">${esc(t('Over today'))}</span>`);
  if (d.j.streak >= 3) flags.push(`<span class="flag green">${esc(t('{n}-day streak', { n: d.j.streak }))}</span>`);
  const lastAct = r.st.client && r.st.client.lastActive;
  const pct = Math.min(100, d.bud.pctUsed);
  const rg = C.clearRange(d.ep.target, d.plan);
  const tl = T.rosterTrainLine(r.st.client && r.st.client.wk);
  const pin = isPinned(S.coach.settings, cl.id), need = hasOrder(S.coach.settings) && needScore(r) > 0;
  return `<button class="cl ${need ? 'need' : ''}" data-act="open-client" data-id="${esc(cl.id)}"><span class="avrk">${avatar(cl.id, cl.name, cl.av, 42)}${rankBadge(d.j.rank.id, 'xs')}</span>
    <span class="t"><b>${esc(cl.name || t('Client'))}${pin ? `<i class="pinm" role="img" aria-label="${esc(t('Pinned'))}">${I.pin}</i>` : ''}</b>
    <small>${esc(t('{a} / {b} kcal today · Lv {lv} · last seen {ago}', { a: fmtN(d.bud.used), b: fmtN(d.ep.target), lv: d.j.level, ago: ago(lastAct) }))}</small>
    <small class="alw">${esc(t('Allowed {a}–{b} kcal', { a: fmtN(rg.lo), b: fmtN(rg.hi) }))}</small>
    <span class="meter ${d.bud.level === 'over' ? 'red' : pct >= 80 ? 'amber' : ''}"><i style="width:${pct.toFixed(1)}%"></i></span>
    ${tl ? `<small class="trl">${I.dumbbell}${esc(tl)}</small>` : ''}
    ${flags.length ? `<span class="row" style="gap:6px">${flags.join('')}</span>` : ''}</span></button>`;
}
function inviteCard(first) {
  const code = (S.coach.settings && S.coach.settings.inviteCode) || '…';
  return `<section class="win" aria-label="${esc(t('Invite'))}">
    <div class="win-h"><span class="tag">${esc(t('Invite clients'))}</span></div>
    ${first ? `<p style="margin:0 0 10px">${esc(t('No clients yet. Send new clients this link and code:'))}</p>` : `<p class="dim small" style="margin:0 0 10px">${esc(t('New client? Send them:'))}</p>`}
    <dl class="kv"><dt>${esc(t('Link'))}</dt><dd style="overflow-wrap:anywhere">${esc(appLink())}</dd><dt>${esc(t('Invite code'))}</dt><dd class="c-blue" style="font-size:20px">${esc(code)}</dd></dl>
    <button class="btn block" data-act="copy-invite" style="margin-top:12px">${I.copy} ${esc(t('Copy invite message'))}</button>
    ${S.store.mode === 'demo' ? `<p class="hint" style="margin:8px 0 0">${esc(t('In demo mode, new clients are added from the Switch user screen.'))}</p>` : ''}</section>`;
}
INPUTS.rosterQ = (el) => { S.ui.q = el.value; rerender(); };
ACTIONS['coach-av'] = () => avatarSheet('coach', (S.coachCard && S.coachCard.name) || '', S.coachCard && S.coachCard.av);
ACTIONS['toggle-archived'] = () => { S.ui.showArchived = !S.ui.showArchived; rerender(); };
ACTIONS['open-client'] = (el) => { location.hash = `c/${el.dataset.id}/overview`; };
ACTIONS['copy-invite'] = async () => {
  const name = (S.coachCard && S.coachCard.name) || t('your coach');
  const code = (S.coach.settings && S.coach.settings.inviteCode) || '';
  // one message in both languages: the coach doesn't always know which one a new client reads best
  const en = `Hi! Join me on ${CONFIG.appName} to log your meals and track progress.\n1. Open ${appLink()}\n2. Tap "Create account"\n3. Invite code: ${code}\nThen tap Share → "Add to Home Screen" so it works like an app. — ${name}`;
  const th = `สวัสดีครับ/ค่ะ มาใช้ ${CONFIG.appName} บันทึกอาหารและติดตามผลไปด้วยกันนะ\n1. เปิด ${appLink()}\n2. แตะ "สร้างบัญชี"\n3. รหัสเชิญ: ${code}\nจากนั้นแตะ แชร์ → "เพิ่มไปยังหน้าจอโฮม" เพื่อใช้เหมือนแอปทั่วไป (เปลี่ยนภาษาได้ที่หน้าเข้าสู่ระบบ) — ${name}`;
  const txt = `${th}\n\n${en}`;
  try { await navigator.clipboard.writeText(txt); toast(t('Invite copied. Paste it into LINE, WhatsApp or anywhere.')); }
  catch (e) { sheet({ title: t('Invite message'), html: `<textarea class="in" style="min-height:200px" readonly>${esc(txt)}</textarea><p class="hint">${esc(t('Copy this text and send it.'))}</p>` }); }
};

// ---------------------------------------------------------------------------
// Inbox + broadcast
// ---------------------------------------------------------------------------
export function inboxView() {
  const c = S.coach;
  if (!c.clients) return `<div class="empty">${esc(t('Loading…'))}</div>`;
  const rows = c.clients.filter((cl) => !(c.plans[cl.id] && c.plans[cl.id].archived)).map(D.rosterRow)
    .sort((a, b) => ((b.st.chat && b.st.chat.lastAt) || 0) - ((a.st.chat && a.st.chat.lastAt) || 0));
  return `
  <button class="btn primary block" data-act="broadcast">${I.megaphone} ${esc(t('Message all clients'))}</button>
  <div class="stack">${rows.map((r) => {
    const ch = r.st.chat;
    return `<button class="cl" data-act="open-chat" data-id="${esc(r.cl.id)}"><span class="avrk">${avatar(r.cl.id, r.cl.name, r.cl.av, 42)}${rankBadge(r.d ? r.d.j.rank.id : 'E', 'xs')}</span>
      <span class="t"><b>${esc(r.cl.name || t('Client'))}</b><small style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:block">${ch ? `${ch.lastFrom === 'coach' ? esc(t('You:')) + ' ' : ''}${esc(ch.lastText === 'Photo' ? t('Photo') : ch.lastText || '')}` : esc(t('No messages yet'))}</small></span>
      <span style="display:grid;justify-items:end;gap:4px"><small class="dim nowrap">${ch ? esc(ago(ch.lastAt)) : ''}</small>${r.unread ? `<span class="badge">${esc(t('new'))}</span>` : ''}</span></button>`;
  }).join('') || `<div class="empty">${esc(t('No clients yet.'))}</div>`}</div>`;
}
ACTIONS['open-chat'] = (el) => { location.hash = `c/${el.dataset.id}/chat`; };
ACTIONS.broadcast = () => {
  const c = S.coach;
  const list = inOrder(c.clients.filter((cl) => !(c.plans[cl.id] && c.plans[cl.id].archived)), c.settings, (cl) => cl.id);
  const sel = new Set(list.map((x) => x.id));
  sheet({
    title: t('Message all clients'),
    html: `<div class="stack"><p class="dim" style="margin:0">${esc(t('Each client gets this in their own private chat. Nobody sees who else received it.'))}</p>
      <textarea class="in" id="bc-t" maxlength="4000" placeholder="${esc(t('e.g. The gym is closed tomorrow for maintenance.'))}"></textarea>
      <div class="chips" id="bc-q">${((c.settings && c.settings.quickReplies) || []).map((q, i) => `<button type="button" class="chip" data-i="${i}">${esc(q)}</button>`).join('')}</div>
      <div class="f"><span class="dim small" style="font-weight:500">${esc(t('Send to'))}</span><div class="chips" id="bc-who">${list.map((cl) => `<button type="button" class="chip on" data-id="${esc(cl.id)}">${esc(cl.name || t('Client'))}</button>`).join('')}</div></div>
      </div><div class="sfoot"><button class="btn primary block" id="bc-send">${I.send} ${t('Send to <span id="bc-n">{n}</span>', { n: sel.size })}</button></div>`,
    onMount(el, api) {
      $('#bc-who', el).onclick = (e) => { const b = e.target.closest('[data-id]'); if (!b) return; b.classList.toggle('on'); b.classList.contains('on') ? sel.add(b.dataset.id) : sel.delete(b.dataset.id); $('#bc-n', el).textContent = sel.size; };
      $('#bc-q', el).onclick = (e) => { const b = e.target.closest('[data-i]'); if (!b) return; $('#bc-t', el).value = c.settings.quickReplies[Number(b.dataset.i)]; };
      $('#bc-send', el).onclick = async () => {
        const msg = $('#bc-t', el).value.trim();
        if (!msg) return toast(t('Write a message first.'), true);
        if (!sel.size) return toast(t('Pick at least one client.'), true);
        $('#bc-send', el).disabled = true;
        try { await D.broadcast([...sel], msg); api.close(); toast(tn(sel.size, 'Sent to {n} client', 'Sent to {n} clients')); }
        catch (e) { $('#bc-send', el).disabled = false; toast(D.errText(e), true); }
      };
    },
  });
};

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
export function settingsView() {
  const card = S.coachCard || {}, st = S.coach.settings || {};
  return `
  <section class="win"><div class="win-h"><span class="tag">${esc(t('Coach'))}</span></div><div class="stack">
    <button class="avedit" data-act="coach-av" aria-label="${esc(t('Change your profile picture'))}">${avatar('coach', card.name, card.av, 64)}<span class="grow"><b>${esc(t('Profile picture'))}</b><small>${esc(card.av ? t('Tap to change or remove') : t('Optional. Clients see it in chat and on their Coach tab.'))}</small></span>${I.camera}</button>
    <label class="f"><span>${esc(t('Your name (clients see this)'))}</span><input class="in" id="cs-name" data-keep maxlength="40" value="${esc(card.name || '')}"></label>
    <label class="f"><span>${esc(t('Gym / business'))}</span><input class="in" id="cs-gym" data-keep maxlength="60" value="${esc(card.gym || '')}"></label>
    <button class="btn primary" data-act="save-coach">${esc(t('Save'))}</button></div></section>
  ${langCard()}
  <section class="win"><div class="win-h"><span class="tag">${esc(t('Invite code'))}</span></div>
    <p class="dim small" style="margin:0 0 10px">${esc(t('New clients must enter this code to join. Change it any time; existing clients are not affected.'))}</p>
    <div class="row"><input class="in grow" id="cs-code" data-keep maxlength="20" autocapitalize="characters" value="${esc(st.inviteCode || '')}" style="flex:1;font-family:var(--f-d);letter-spacing:.1em"><button class="btn" data-act="gen-code">${esc(t('New'))}</button></div>
    <button class="btn primary block" data-act="save-code" style="margin-top:10px">${esc(t('Save code'))}</button>
    <button class="btn block ghost" data-act="copy-invite" style="margin-top:8px">${I.copy} ${esc(t('Copy invite message'))}</button></section>
  <section class="win"><div class="win-h"><span class="tag">${esc(t('Quick replies'))}</span></div>
    <p class="dim small" style="margin:0 0 10px">${esc(t('One tap in chat. One per line.'))}</p>
    <textarea class="in" id="cs-qr" data-keep style="min-height:140px">${esc((st.quickReplies || []).join('\n'))}</textarea>
    <button class="btn primary block" data-act="save-qr" style="margin-top:10px">${esc(t('Save quick replies'))}</button></section>
  <section class="win" aria-label="${esc(t('Food Guide'))}"><div class="win-h"><span class="tag">${esc(t('Food Guide'))}</span></div>
    <p class="dim small" style="margin:0 0 10px">${esc(t('The guide your clients see: what to eat for protein, carbs, fat and fibre, food groups, bloating (FODMAP), blood sugar (GI) and salt. Clients open it from the Guide button in their Food log, from Profile, or by tapping a nutrient.'))}</p>
    <a class="btn block" href="#guide">${I.book} ${esc(t('Open the food guide'))}</a></section>
  <section class="win" aria-label="${esc(t('Appearance'))}"><div class="win-h"><span class="tag">${esc(t('Appearance'))}</span></div>
    <p class="dim small" style="margin:0 0 10px">${esc(t('Colours, backgrounds, frames, the calorie ring and more. Clients unlock these by levelling up, ranking up and earning titles; you can use all of them (saved on this device).'))}</p>
    <a class="btn block" href="#look">${I.palette} ${esc(t('Open Appearance'))}</a></section>
  <section class="win"><div class="win-h"><span class="tag">${esc(t('Alerts'))}</span></div>
    <p style="margin:0 0 10px">${esc(notifState() === 'granted' ? t('Phone alerts are on for this device.') : notifState() === 'install' ? t('On iPhone, add the app to your Home Screen first to get alerts.') : notifState() === 'denied' ? t('Alerts are blocked for this app in your phone settings.') : t('Get a phone alert when clients message you.'))}</p>
    ${notifState() === 'default' ? `<button class="btn primary block" data-act="notif-on">${esc(t('Turn on alerts'))}</button>` : notifState() === 'install' ? `<button class="btn block" data-act="install-guide">${esc(t('Show me how'))}</button>` : ''}
    ${pushPrefs(S.coach.push, D.PUSH_KINDS_COACH, notifState())}</section>
  <section class="win"><div class="win-h"><span class="tag">${esc(t('Account'))}</span></div>
    <p class="dim small" style="margin:0 0 10px">${esc(S.user.email)} · ${esc(S.store.mode === 'demo' ? t('Demo mode') : t('Connected to Firebase'))}</p>
    <div class="grid2"><button class="btn ghost" data-act="install-guide">${esc(t('Install app'))}</button><button class="btn danger" data-act="sign-out">${I.out} ${esc(t('Sign out'))}</button></div>
    ${S.store.mode === 'demo' ? `<button class="btn ghost block" data-act="demo-reset" style="margin-top:10px">${esc(t('Reset demo data'))}</button>` : ''}
    <p class="hint" style="margin:10px 0 0">${esc(CONFIG.appName)} v${esc(CONFIG.version)}</p></section>`;
}
const genCode = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 6; i++) s += a[Math.floor(Math.random() * a.length)]; return s; };
ACTIONS['gen-code'] = () => { $('#cs-code').value = genCode(); };
ACTIONS['save-code'] = () => {
  const v = $('#cs-code').value.trim().toUpperCase();
  if (!/^[A-Z0-9-]{4,20}$/.test(v)) return toast(t('Use 4–20 letters or numbers.'), true);
  D.fire(S.store.merge('coachPrivate/settings', { inviteCode: v }), t('Invite code saved'));
};
ACTIONS['save-coach'] = () => {
  const name = $('#cs-name').value.trim(); if (!name) return toast(t('Enter your name.'), true);
  D.fire(S.store.merge('coach/profile', { name, gym: $('#cs-gym').value.trim() }), t('Saved'));
};
ACTIONS['save-qr'] = () => {
  const list = $('#cs-qr').value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 20).map((x) => x.slice(0, 200));
  D.fire(S.store.merge('coachPrivate/settings', { quickReplies: list }), t('Quick replies saved'));
};

// ---------------------------------------------------------------------------
// First-time coach setup
// ---------------------------------------------------------------------------
export function coachSetupView() {
  return `<div class="auth">${langSwitch()}<div class="brand"><div class="mark">GATEBREAKER</div><div class="dim">FITNESS · ${esc(t('coach setup'))}</div></div>
    <div class="win"><div class="stack">
      <label class="f"><span>${esc(t('Your name (clients see this)'))}</span><input class="in" id="su-name" maxlength="40" placeholder="${esc(t('Coach Pytt'))}"></label>
      <label class="f"><span>${esc(t('Gym / business (optional)'))}</span><input class="in" id="su-gym" maxlength="60"></label>
      <label class="f"><span>${esc(t('Invite code for new clients'))}</span><input class="in" id="su-code" maxlength="20" value="${genCode()}" style="font-family:var(--f-d);letter-spacing:.1em"></label>
      <p class="err hide" id="su-err"></p>
      <button class="btn primary block" data-act="coach-setup">${esc(t('Start coaching'))}</button></div></div></div>`;
}
ACTIONS['coach-setup'] = async () => {
  const name = $('#su-name').value.trim(), code = $('#su-code').value.trim().toUpperCase();
  const err = (m) => { $('#su-err').textContent = m; $('#su-err').classList.remove('hide'); };
  if (!name) return err(t('Enter your name.'));
  if (!/^[A-Z0-9-]{4,20}$/.test(code)) return err(t('Invite code: 4–20 letters or numbers.'));
  try {
    await S.store.batch([
      { op: 'set', path: 'coach/profile', data: { name, gym: $('#su-gym').value.trim() } },
      { op: 'merge', path: 'coachPrivate/settings', data: { inviteCode: code, quickReplies: [t('Session today at 5 PM.'), t('Class is cancelled today.'), t('Great work today!'), t('Remember to log your meals.')] } },
    ]);
  } catch (e) { err(D.errText(e)); }
};

// ---------------------------------------------------------------------------
// One client (coach view)
// ---------------------------------------------------------------------------
const TABS = [['overview', N_('Overview'), 'user'], ['food', N_('Food'), 'food'], ['train', N_('Train'), 'dumbbell'], ['progress', N_('Progress'), 'chart'], ['chat', N_('Chat'), 'chat'], ['notes', N_('Notes'), 'notes'], ['plan', N_('Plan'), 'gear']];
export function clientTabs(uid, tab, ch) {
  const unread = ch ? unreadFor(ch) : 0;
  if (tab === 'workout') tab = 'train';
  return `<nav class="tabs" aria-label="${esc(t('Client sections'))}">${TABS.map(([id, l, ic]) => `<a href="#c/${esc(uid)}/${id}" class="${tab === id ? 'on' : ''}" ${tab === id ? 'aria-current="page"' : ''}>${I[ic]}<span>${esc(t(l))}</span>${id === 'chat' && unread ? `<span class="badge">${unread}</span>` : ''}</a>`).join('')}</nav>`;
}
export function clientHeader(ch) {
  const p = ch.profile;
  const d = p && ch.loaded.summary && ch.loaded.plan && ch.loaded.progress && ch.loaded.workouts ? derive(ch) : null;
  const st = ch.status.client || {};
  return topbar({
    title: p ? p.name || t('Client') : t('Client'),
    sub: d ? esc(t('{rank} · Lv {lv} · last seen {ago}', { rank: t(d.j.rank.name), lv: d.j.level, ago: ago(st.lastActive) })) : '',
    left: `<a class="iconbtn" href="#clients" aria-label="${esc(t('Back to clients'))}">${I.back}</a>`,
    right: p ? `<span class="avrk">${avatar(ch.uid, p.name, p.av, 40)}${d ? rankBadge(d.j.rank.id, 'xs') : ''}</span>` : '',
  });
}
export function clientTabView(ch, tab) {
  if (ch.loaded.profile && !ch.profile) return `<div class="empty">${esc(t('This client has not finished setting up yet.'))}</div>`;
  if (tab === 'food') return foodView(ch, { coach: true }) + `<button class="fab" data-act="add-food" aria-label="${esc(t('Add food for client'))}">${I.plus}</button>`;
  if (tab === 'progress') return progressView(ch, { coach: true });
  if (tab === 'chat') return chatView(ch);
  if (tab === 'notes') return notesView(ch);
  if (tab === 'plan') return planView(ch);
  if (tab === 'train') return T.trainView(ch);
  return overviewView(ch);
}

function overviewView(ch) {
  if (!(ch.loaded.profile && ch.loaded.plan && ch.loaded.summary && ch.loaded.progress && ch.loaded.workouts)) return `<div class="empty">${esc(t('Loading…'))}</div>`;
  const d = derive(ch), p = d.p, ep = d.ep, eb = d.epBase, j = d.j; // eb = a normal day, ep = today with cardio if it counts
  const pr = d.pr;
  const pend = Object.entries(d.days).filter(([k, r]) => r && r.w && k >= C.addDays(S.today, -30)).sort((x, y) => (x[0] < y[0] ? 1 : -1));
  const age = ep.age;
  const ov = d.checkins.filter((c) => c.status === 'overdue');
  return `
  <section class="win"><div class="win-h"><span class="tag">${esc(t('Today'))}</span><span class="grow"></span><a href="#c/${esc(ch.uid)}/food">${esc(t('Food log'))}</a></div>
    ${gauge(d.bud, { small: true })}
    <div class="kpis"><div><b class="num">${fmtN(d.bud.used)}</b><span>${esc(t('Eaten'))}</span></div><div><b class="num">${fmtN(ep.target)}</b><span>${esc(t('Daily limit'))}</span></div><div><b class="num">${d.today.n || 0}</b><span>${esc(t('Foods logged'))}</span></div></div>
    ${(() => { const r = C.clearRange(ep.target, d.plan); return `<a class="alwrow" href="#c/${esc(ch.uid)}/plan"><span>${esc(t('Allowed today'))}</span><b class="num">${fmtN(r.lo)} – ${fmtN(r.hi)} kcal</b><em>${esc(t('Change'))}</em></a>`; })()}
    ${macroRow(d.today, ep)}</section>
  ${T.overviewTrainCard(ch)}
  ${pend.length ? `<section class="win warn" aria-label="${esc(t('Waiting for your estimate'))}"><div class="win-h"><span class="tag">${esc(t('Estimate'))}</span></div>
    <p style="margin:0 0 10px">${esc(t('{name} logged food without calories and asked you to estimate.', { name: p.name || t('This client') }))}</p>
    <div class="chips">${pend.map(([k, r]) => `<button class="chip" data-act="coach-food-day" data-d="${esc(k)}">${esc(fmtDate(k, { rel: true, dow: true }))} · ${esc(tn(r.w, '{n} food', '{n} foods'))}</button>`).join('')}</div></section>` : ''}
  ${kcalSection(d, t('Calories'))}
  <p class="dim small" style="margin:-6px 4px 0">${esc(t('{a} of {b} logged days cleared', { a: j.cleared, b: j.logged }))}${pr ? ' · ' + esc(t('logged food on {n}% of days since starting', { n: Math.round(pr.adherence * 100) })) : ''}</p>
  ${ov.length ? `<section class="win warn"><div class="win-h"><span class="tag">${esc(t('Overdue'))}</span></div>${ov.map((c) => `<div class="quest"><span class="t">${esc(mLabel(c.m))}<small>${esc(tn(c.lateDays, '{n} day late', '{n} days late'))}</small></span></div>`).join('')}
    <button class="btn block" data-act="nudge" style="margin-top:8px">${I.chat} ${esc(t('Send a reminder'))}</button></section>` : ''}
  ${pr ? `<section class="win"><div class="win-h"><span class="tag">${esc(t('Forecast'))}</span><span class="grow"></span><span class="dim small">${esc(fmtDate(p.goalDate, { year: true }))}</span></div>
    <div class="fc"><div class="perfect"><span class="k">${esc(t('If 100% on track'))}</span><span class="v num">${fmtKg(pr.perfect.weight)}</span><span class="s">${signed(pr.perfect.change)} kg${pr.perfect.fat > 0 ? ' · ' + esc(t('fat −{n} kg', { n: fmtN(pr.perfect.fat, 1) })) : ''}</span></div>
    <div class="current"><span class="k">${esc(t('At current pace'))}</span><span class="v num">${fmtKg(pr.current.weight)}</span><span class="s">${signed(pr.current.change)} kg${pr.current.fat > 0 ? ' · ' + esc(t('fat −{n} kg', { n: fmtN(pr.current.fat, 1) })) : ''}</span></div></div>
    <p class="dim small" style="margin:10px 0 0">${esc(t('Weight on goal date, {date}. Eats {kcal} kcal per logged day on average · average {kind} {avg} kcal (planned {plan}) · latest weight {kg}', { date: fmtDate(p.goalDate, { year: true }), kcal: fmtN(pr.avgIntake), kind: pr.avgDaily >= 0 ? t('deficit') : t('surplus'), avg: fmtN(Math.abs(pr.avgDaily)), plan: fmtN(Math.abs(pr.plannedDaily)), kg: fmtKg(d.weight) }))}</p></section>` : ''}
  <section class="win"><div class="win-h"><span class="tag">${esc(t('Profile'))}</span></div>
    <dl class="kv"><dt>${esc(t('Sex · age'))}</dt><dd>${esc(p.sex === 'female' ? t('Female') : t('Male'))} · ${age ?? '–'}</dd><dt>${esc(t('Height'))}</dt><dd>${fmtN(p.heightCm)} cm</dd>
    <dt>${esc(t('Start → now'))}</dt><dd>${fmtKg(Number(p.startWeight))} → ${fmtKg(d.weight)}</dd>${p.mode !== 'maintain' ? `<dt>${esc(t('Goal'))}</dt><dd>${fmtKg(Number(p.goalWeight))}</dd>` : `<dt>${esc(t('Goal'))}</dt><dd>${esc(t('Maintain'))}</dd>`}
    <dt>${esc(t('Activity'))}</dt><dd>${esc(t((C.ACTIVITY.find((a) => a.id === p.activity) || {}).label || '–'))}</dd>${p.bodyFat ? `<dt>${esc(t('Body fat'))}</dt><dd>${fmtN(p.bodyFat, 1)}%</dd>` : ''}
    <dt>${esc(t('Resting · daily burn'))}</dt><dd>${fmtN(eb.bmr)} · ${fmtN(eb.tdee)} kcal</dd><dt>${esc(eb.deficit >= 0 ? t('Deficit') : t('Surplus'))}</dt><dd>${fmtN(Math.abs(eb.deficit))} kcal${eb.capped ? ' ' + esc(t('(held by minimum)')) : ''}</dd>
    <dt>${esc(t('Daily limit'))}</dt><dd class="c-blue">${fmtN(eb.target)} kcal${eb.source === 'coach' ? ' ' + esc(t('(set by you)')) : ''}</dd>${eb.protein ? `<dt><i class="mdot p"></i>${esc(t('Protein'))}</dt><dd>${eb.protein} g</dd>` : ''}${eb.carbs !== null ? `<dt><i class="mdot c"></i>${esc(t('Carbs'))}</dt><dd>${eb.carbs} g</dd>` : ''}${eb.fat !== null ? `<dt><i class="mdot f"></i>${esc(t('Fat'))}</dt><dd>${eb.fat} g</dd>` : ''}${eb.fibre !== null ? `<dt><i class="mdot fb"></i>${esc(t('Fibre'))}</dt><dd>${esc(t('at least {n} g', { n: eb.fibre }))}${eb.fibreSource === 'coach' ? ' ' + esc(t('(set by you)')) : ''}</dd>` : ''}
    <dt>${esc(t('Joined'))}</dt><dd>${esc(fmtDate(p.startDate, { year: true }))}</dd></dl>
    <div class="grid2" style="margin-top:12px"><a class="btn" href="#c/${esc(ch.uid)}/chat">${I.chat} ${esc(t('Message'))}</a><a class="btn" href="#c/${esc(ch.uid)}/plan">${I.gear} ${esc(t('Plan'))}</a></div></section>`;
}
/** The check-in reminder, in the client's own language (from their app), else the coach's. Written as Pytt. */
function reminderText() {
  const l = (S.ch && S.ch.push && S.ch.push.lang) || lang();
  return l === 'th' ? 'สวัสดีครับ เตือนนิดนึงนะครับ ถึงเวลาเช็กอินแล้ว ว่างเมื่อไหร่บันทึกในหน้า "พัฒนาการ" ได้เลยครับ' : 'Hi! Friendly reminder: your check-in is due. Log it in Progress when you can.';
}
ACTIONS['coach-food-day'] = (el) => { S.ui.foodDate = el.dataset.d; location.hash = `c/${S.ch.uid}/food`; setTimeout(() => { S.ui.foodDate = el.dataset.d; rerender(); }, 0); };
ACTIONS.nudge = () => { location.hash = `c/${S.ch.uid}/chat`; setTimeout(() => { const box = $('#msgText'); if (box) { box.value = reminderText(); box.focus(); } }, 150); };

// ---------------------------------------------------------------------------
// Plan: the tracking basis per client (only the coach can change it)
// ---------------------------------------------------------------------------
// labels and units are stored in English (that is how plans have always been saved); screens translate them with mLabel()/mUnit()
const PRESETS = [
  ['weight', 'Weight', 'kg', 'number'], ['bodyfat', 'Body fat', '%', 'number'], ['waist', 'Waist', 'cm', 'number'], ['hips', 'Hips', 'cm', 'number'],
  ['chest', 'Chest', 'cm', 'number'], ['arm', 'Arm', 'cm', 'number'], ['thigh', 'Thigh', 'cm', 'number'], ['photo', 'Progress photo', '', 'photo'],
  ['steps', 'Steps', 'steps', 'number'], ['sleep', 'Sleep', 'h', 'number'], ['rhr', 'Resting heart rate', 'bpm', 'number'],
];
const defaultPlan = (ch) => ({ metrics: [{ id: 'weight', label: 'Weight', unit: 'kg', kind: 'number', freq: 'weekly', weekday: 1 }], anchor: (ch.profile && ch.profile.startDate) || S.today });
function draftFor(ch) {
  const k = 'plan-' + ch.uid;
  if (!S.draft[k]) {
    const base = ch.plan && Object.keys(ch.plan).length ? ch.plan : defaultPlan(ch);
    S.draft[k] = JSON.parse(JSON.stringify(base));
    S.draft[k].metrics ||= [];
    S.draft[k]._new = !(ch.plan && Object.keys(ch.plan).length);
  }
  return S.draft[k];
}
function planView(ch) {
  if (!ch.loaded.plan || !ch.loaded.profile) return `<div class="empty">${esc(t('Loading…'))}</div>`;
  const pl = draftFor(ch);
  const d = derive(ch);
  const dirty = JSON.stringify(stripMeta(pl)) !== JSON.stringify(stripMeta(ch.plan || {}));
  const used = new Set(pl.metrics.map((m) => m.id));
  const mrow = (m, i) => `<div class="metric"><div class="row"><b class="grow" style="font-family:var(--f-d)">${esc(mLabel(m))}${m.unit && m.unit.toLowerCase() !== m.label.toLowerCase() ? ` <span class="dim small">(${esc(mUnit(m.unit))})</span>` : ''}</b>
      <button class="iconbtn" data-act="plan-rm" data-i="${i}" aria-label="${esc(t('Remove {metric}', { metric: mLabel(m) }))}" style="width:40px;height:40px">${I.trash}</button></div>
    <div class="grid2"><select class="in" data-ch="plan-f" data-i="${i}" data-f="freq" aria-label="${esc(t('How often'))}">${C.FREQS.map((f) => `<option value="${f.id}" ${m.freq === f.id ? 'selected' : ''}>${esc(t(f.label))}</option>`).join('')}</select>
    ${m.freq === 'weekly' || m.freq === 'biweekly' ? `<select class="in" data-ch="plan-f" data-i="${i}" data-f="weekday" aria-label="${esc(t('Day'))}">${C.WEEKDAYS.map((w, wi) => `<option value="${wi}" ${Number(m.weekday ?? 1) === wi ? 'selected' : ''}>${esc(t(w))}</option>`).join('')}</select>`
      : m.freq === 'everyN' ? `<span class="unit" data-u="${esc(t('days'))}"><input class="in" type="number" min="1" max="60" data-ch="plan-f" data-i="${i}" data-f="n" value="${esc(m.n || 3)}" aria-label="${esc(t('Every N days'))}"></span>`
      : m.freq === 'monthly' ? `<span class="unit" data-u="${esc(t('day'))}"><input class="in" type="number" min="1" max="28" data-ch="plan-f" data-i="${i}" data-f="dom" value="${esc(m.dom || 1)}" aria-label="${esc(t('Day of month'))}"></span>` : '<span></span>'}</div></div>`;
  return `
  ${pl._new ? `<section class="win warn"><p style="margin:0">${esc(t('{name} has no plan yet, so they see no check-ins. Review the basis below and save.', { name: d ? d.p.name : t('This client') }))}</p></section>` : ''}
  ${rangeCard(d, pl)}
  <section class="win"><div class="win-h"><span class="tag">${esc(t('What they track'))}</span></div>
    <p class="dim small" style="margin:0 0 12px">${esc(t('What this client checks in and how often. Only you can change this.'))}</p>
    <div class="stack">${pl.metrics.map(mrow).join('') || `<p class="dim" style="margin:0">${esc(t('Nothing tracked yet. Add a metric below.'))}</p>`}</div>
    <p class="dim small" style="margin:14px 0 8px">${esc(t('Add'))}</p>
    <div class="chips">${PRESETS.filter((p) => !used.has(p[0])).map((p) => `<button class="chip" data-act="plan-add" data-id="${p[0]}">+ ${esc(t(p[1]))}</button>`).join('')}<button class="chip" data-act="plan-custom">+ ${esc(t('Custom…'))}</button></div>
    <label class="f" style="margin-top:14px"><span>${esc(t('Check-in schedule starts on'))}</span><input class="in" type="date" data-ch="plan-top" data-f="anchor" value="${esc(pl.anchor || '')}"></label></section>
  <section class="win"><div class="win-h"><span class="tag">${esc(t('Targets'))}</span></div><div class="stack">
    <label class="f"><span>${esc(t('Fixed daily limit (leave blank to use the calculated {n} kcal)', { n: d ? fmtN(C.energyPlan(d.p, { ...pl, targetOverride: null }, d.weight, S.today).target) : '–' }))}</span><span class="unit" data-u="kcal"><input class="in" type="number" inputmode="numeric" min="800" max="6000" data-ch="plan-top" data-f="targetOverride" value="${esc(pl.targetOverride ?? '')}" placeholder="${esc(t('Auto'))}"></span></label>
    <label class="f"><span>${esc(t('Lowest daily limit allowed (blank = {n} kcal)', { n: d && d.p.sex === 'female' ? '1,200' : '1,500' }))}</span><span class="unit" data-u="kcal"><input class="in" type="number" inputmode="numeric" min="800" max="4000" data-ch="plan-top" data-f="floor" value="${esc(pl.floor ?? '')}" placeholder="${esc(t('Default'))}"></span></label>
    <label class="f"><span>${esc(t('Protein target per kg of body weight (blank = no target)'))}</span><span class="unit" data-u="g/kg"><input class="in" type="number" inputmode="decimal" min="0.8" max="3.5" step="0.1" data-ch="plan-top" data-f="proteinPerKg" value="${esc(pl.proteinPerKg ?? '')}" placeholder="${esc(t('e.g. {n}', { n: '1.8' }))}"></span></label>
    <label class="f"><span>${esc(t('Fat target, % of the daily limit (blank = no target; 25–30% is typical)'))}</span><span class="unit" data-u="%"><input class="in" type="number" inputmode="numeric" min="15" max="45" data-ch="plan-top" data-f="fatPct" data-pct="1" value="${pl.fatPct ? Math.round(pl.fatPct * 100) : ''}" placeholder="${esc(t('e.g. {n}', { n: '25' }))}"></span></label>
    <p class="hint" style="margin:-4px 0 0">${esc(macroHint(d, pl))}</p>
    <label class="f"><span>${esc(d ? t('Fibre target per day (blank = automatic, {n} g; 0 = no fibre target)', { n: C.fibreTarget(C.energyPlan(d.p, { ...pl, fibreG: null }, d.weight, S.today).target, {}) }) : t('Fibre target per day (blank = automatic; 0 = no fibre target)'))}</span><span class="unit" data-u="g"><input class="in" type="number" inputmode="numeric" min="0" max="80" data-ch="plan-top" data-f="fibreG" value="${esc(pl.fibreG ?? '')}" placeholder="${esc(t('Auto'))}"></span></label>
    <p class="hint" style="margin:-4px 0 0">${esc(t('Automatic = 14 g per 1,000 kcal of their daily limit, at least 25 g and at most 38 g (dietary guidelines). Raise fibre slowly with plenty of water; a sudden jump causes bloating.'))}</p>
    <div class="grid2"><label class="f"><span>${esc(t('Sodium limit per day (blank = 2,000 mg)'))}</span><span class="unit" data-u="mg"><input class="in" type="number" inputmode="numeric" min="500" max="5000" step="50" data-ch="plan-top" data-f="naMax" value="${esc(pl.naMax ?? '')}" placeholder="2000"></span></label>
    <label class="f"><span>${esc(t('Sugar limit per day (blank = automatic, {n} g)', { n: d ? C.microTargets(C.energyPlan(d.p, pl, d.weight, S.today).target, {}).sg.max : '–' }))}</span><span class="unit" data-u="g"><input class="in" type="number" inputmode="numeric" min="10" max="200" data-ch="plan-top" data-f="sgMax" value="${esc(pl.sgMax ?? '')}"></span></label></div>
    <p class="hint" style="margin:-4px 0 0">${esc(t('Shown under "More nutrients" in their Food log (no alerts, no XP). Lower sodium for clients with high blood pressure, as their doctor advises.'))}</p>
    <div class="f"><span>${esc(t('Add cardio calories to their daily limit?'))}</span><div class="seg" role="radiogroup" aria-label="${esc(t('Add cardio calories to their daily limit?'))}">${[[0, t('No')], [0.5, t('Half')], [1, t('All')]].map(([v, n]) => `<button type="button" role="radio" aria-checked="${cardioShare(pl) === v}" class="${cardioShare(pl) === v ? 'on' : ''}" data-act="plan-cardio" data-v="${v}">${esc(n)}</button>`).join('')}</div></div>
    <p class="hint" style="margin:-4px 0 0">${esc(t('No suits most people: their activity level already covers normal training. Choose Half for long or extra cardio. The client sees the estimate either way.'))}</p></div></section>
  <section class="win"><div class="win-h"><span class="tag">${esc(t('Status'))}</span></div>
    <label class="toggle"><span>${esc(t('Archive this client'))}<br><span class="hint">${esc(t('Hides them from your roster. Their data is kept.'))}</span></span><input type="checkbox" data-ch="plan-top" data-f="archived" ${pl.archived ? 'checked' : ''}></label>
    <button class="btn danger block" data-act="delete-client" style="margin-top:12px">${I.trash} ${esc(t('Delete all of this client\'s data'))}</button>
    <p class="hint" style="margin:6px 0 0">${esc(t('For when a client asks you to erase their data. This can\'t be undone.'))}</p></section>
  <div class="savebar">
    <button class="btn ghost" data-act="plan-reset" ${dirty ? '' : 'disabled'}>${esc(t('Discard'))}</button><button class="btn primary" data-act="plan-save" ${dirty || pl._new ? '' : 'disabled'}>${esc(t('Save plan'))}</button></div>`;
}
/** 1.17: which unit the coach types the margin in (remembered on this device). */
const clearUnit = () => { try { return localStorage.getItem('pt-clear-unit') === 'pct' ? 'pct' : 'kcal'; } catch (e) { return 'kcal'; } };
ACTIONS['plan-cu'] = (el) => { try { localStorage.setItem('pt-clear-unit', el.dataset.v); } catch (e) { /* private mode */ } S.ui.clearUnit = el.dataset.v; rerender(); };
const planLimit = (d, pl) => C.energyPlan(d.p, pl, d.weight, S.today).target;
/** The calories this client must land between to clear a day, in real numbers, first thing on the Plan tab. */
function rangeCard(d, pl) {
  if (!d) return '';
  const T0 = planLimit(d, pl), r = C.clearRange(T0, pl), u = S.ui.clearUnit || clearUnit(), kc = u === 'kcal', name = d.p.name || t('This client');
  const at = (x) => Math.max(0, Math.min(100, ((x - 0.5) / 0.8) * 100)).toFixed(1); // the bar runs from 50% to 130% of the limit
  const pc = (x) => Math.round(x * 1000) / 10;
  const box = (f, label, share, kcal, min, max) => `<label class="f"><span>${esc(label)}</span><span class="unit" data-u="${kc ? 'kcal' : '%'}"><input class="in" type="number" inputmode="${kc ? 'numeric' : 'decimal'}" data-ch="plan-clear" data-f="${f}" min="${kc ? Math.ceil(T0 * min) : min * 100}" max="${kc ? Math.floor(T0 * max) : max * 100}" value="${kc ? kcal : pc(share)}"></span><small class="hint">${esc(kc ? t('{n}% of the limit', { n: pc(share) }) : t('= {n} kcal', { n: fmtN(kcal) }))}</small></label>`;
  return `<section class="win clr" id="plan-range" aria-label="${esc(t('Allowed calories'))}"><div class="win-h"><span class="tag">${esc(t('Allowed calories'))}</span><span class="grow"></span><div class="seg clr-u" role="radiogroup" aria-label="${esc(t('Set the range in'))}">${[['kcal', 'kcal'], ['pct', '%']].map(([v, n]) => `<button type="button" role="radio" aria-checked="${u === v}" class="${u === v ? 'on' : ''}" data-act="plan-cu" data-v="${v}">${n}</button>`).join('')}</div></div>
    <p class="clr-n"><b class="num">${fmtN(r.lo)} – ${fmtN(r.hi)}</b> kcal</p>
    <p class="dim small" style="margin:0 0 12px">${esc(t('{name} clears a day by eating inside this range. Daily limit: {n} kcal.', { name, n: fmtN(T0) }))}</p>
    <div class="clr-bar" aria-hidden="true"><i style="left:${at(r.low)}%;right:${(100 - at(r.high)).toFixed(1)}%"></i><u style="left:${at(1)}%"></u></div>
    <div class="clr-l small" aria-hidden="true"><span>${esc(t('Too little'))}</span><span class="c-green">${esc(t('Cleared'))}</span><span>${esc(t('Over'))}</span></div>
    <div class="grid2" style="margin-top:12px">${box('clearLow', t('Lowest'), r.low, r.lo, 0.5, 1)}${box('clearHigh', t('Highest'), r.high, r.hi, 1, 1.3)}</div>
    <p class="hint" style="margin:10px 0 0">${esc(t('When the daily limit changes (for example after a weigh-in), the range moves with it.'))}${cardioShare(pl) ? ' ' + esc(t('On cardio days the limit and the range go up.')) : ''}</p></section>`;
}
INPUTS['plan-clear'] = (el) => {
  const ch = S.ch, pl = draftFor(ch), d = derive(ch), f = el.dataset.f, v = Number(el.value); if (!d) return;
  const T0 = planLimit(d, pl);
  if (el.value === '' || !Number.isFinite(v)) pl[f] = null; // empty = back to the default
  else pl[f] = (S.ui.clearUnit || clearUnit()) === 'kcal' ? C.bandShare(v, T0, f === 'clearLow' ? 'low' : 'high') : v / 100;
  rerender();
};
function macroHint(d, pl) {
  if (!d) return '';
  const ep = C.energyPlan(d.p, pl, d.weight, S.today);
  if (ep.protein && ep.fat !== null) return t('Their targets: protein {p} g · fat {f} g · carbs {c} g (carbs = the calories left after protein and fat). Updated as their weight changes.', { p: ep.protein, f: ep.fat, c: ep.carbs });
  if (ep.fat !== null) return t('Fat target: {n} g. Set a protein target too and carbs are worked out from the calories left.', { n: ep.fat });
  if (ep.protein) return t('Protein target: {n} g. Add a fat % and carbs are worked out from the calories left.', { n: ep.protein });
  return t('Clients always see how much protein, carbs, fat and fibre they ate. Targets add progress bars.');
}
const stripMeta = (p) => { const o = { ...p }; delete o._new; delete o.updatedAt; for (const k of Object.keys(o)) if (o[k] === null || o[k] === undefined || o[k] === '') delete o[k]; return o; };
INPUTS['plan-f'] = (el) => {
  const pl = draftFor(S.ch); const m = pl.metrics[Number(el.dataset.i)]; const f = el.dataset.f;
  m[f] = f === 'freq' ? el.value : Number(el.value);
  if (f === 'freq') { if ((m.freq === 'weekly' || m.freq === 'biweekly') && m.weekday === undefined) m.weekday = 1; if (m.freq === 'everyN' && !m.n) m.n = 3; if (m.freq === 'monthly' && !m.dom) m.dom = 1; }
  rerender();
};
INPUTS['plan-top'] = (el) => {
  const pl = draftFor(S.ch); const f = el.dataset.f;
  if (el.type === 'checkbox') pl[f] = el.checked;
  else if (el.type === 'date') pl[f] = el.value;
  else pl[f] = el.value === '' ? null : el.dataset.pct ? Number(el.value) / 100 : Number(el.value);
  rerender();
};
ACTIONS['plan-add'] = (el) => {
  const p = PRESETS.find((x) => x[0] === el.dataset.id);
  draftFor(S.ch).metrics.push({ id: p[0], label: p[1], unit: p[2], kind: p[3], freq: 'weekly', weekday: 1 });
  rerender();
};
ACTIONS['plan-custom'] = () => {
  sheet({
    title: t('Custom metric'), center: true,
    html: `<div class="stack"><label class="f"><span>${esc(t('Name'))}</span><input class="in" id="cm-l" maxlength="30" placeholder="${esc(t('e.g. Water'))}"></label>
      <label class="f"><span>${esc(t('Unit'))}</span><input class="in" id="cm-u" maxlength="10" placeholder="${esc(t('e.g. {n}', { n: 'L' }))}"></label><button class="btn primary block" id="cm-ok">${esc(t('Add'))}</button></div>`,
    onMount(el, api) {
      setTimeout(() => $('#cm-l', el).focus(), 100);
      $('#cm-ok', el).onclick = () => {
        const l = $('#cm-l', el).value.trim(); if (!l) return;
        draftFor(S.ch).metrics.push({ id: 'c' + Date.now().toString(36), label: l, unit: $('#cm-u', el).value.trim(), kind: 'number', freq: 'weekly', weekday: 1 });
        api.close(); rerender();
      };
    },
  });
};
ACTIONS['plan-rm'] = async (el) => {
  const pl = draftFor(S.ch); const m = pl.metrics[Number(el.dataset.i)];
  if (!(await confirmBox(t('Stop tracking {metric}? Past logs are kept.', { metric: mLabel(m) }), { ok: t('Remove'), danger: true }))) return;
  pl.metrics.splice(Number(el.dataset.i), 1); rerender();
};
ACTIONS['plan-cardio'] = (el) => { const v = Number(el.dataset.v); draftFor(S.ch).cardioEat = v === 0.5 || v === 1 ? v : null; rerender(); };
ACTIONS['plan-reset'] = () => { delete S.draft['plan-' + S.ch.uid]; rerender(); };
ACTIONS['plan-save'] = async () => {
  const ch = S.ch, pl = draftFor(ch);
  const out = stripMeta(pl);
  { // 1.17: the range is checked in the calories the coach sees
    const d = derive(ch), b = C.clearBand(out), n = (x) => fmtN(Math.round((d ? planLimit(d, out) : 2000) * x));
    if (b.low < 0.5 || b.low > 1) return toast(t('Lowest must be {a}–{b} kcal (50–100% of the limit).', { a: n(0.5), b: n(1) }), true);
    if (b.high < 1 || b.high > 1.3) return toast(t('Highest must be {a}–{b} kcal (100–130% of the limit).', { a: n(1), b: n(1.3) }), true);
    if (b.low >= b.high) return toast(t('The lowest number must be below the highest.'), true);
  }
  if (out.targetOverride !== undefined && !(out.targetOverride >= 800 && out.targetOverride <= 6000)) return toast(t('Daily limit must be 800–6000 kcal.'), true);
  if (out.floor !== undefined && !(out.floor >= 800 && out.floor <= 4000)) return toast(t('Minimum must be 800–4000 kcal.'), true);
  if (out.proteinPerKg !== undefined && !(out.proteinPerKg >= 0.8 && out.proteinPerKg <= 3.5)) return toast(t('Protein must be 0.8–3.5 g/kg.'), true);
  if (out.fatPct !== undefined && !(out.fatPct >= 0.15 && out.fatPct <= 0.45)) return toast(t('Fat must be 15–45% of the daily limit.'), true);
  if (out.fibreG !== undefined && !(out.fibreG === 0 || (out.fibreG >= 10 && out.fibreG <= 80))) return toast(t('Fibre must be 10–80 g, 0 for no target, or blank for automatic.'), true);
  if (out.naMax !== undefined && !(out.naMax >= 500 && out.naMax <= 5000)) return toast(t('Sodium limit must be 500–5000 mg, or blank.'), true);
  if (out.sgMax !== undefined && !(out.sgMax >= 10 && out.sgMax <= 200)) return toast(t('Sugar limit must be 10–200 g, or blank.'), true);
  for (const m of out.metrics || []) { if (m.freq === 'everyN' && !(m.n >= 1 && m.n <= 60)) return toast(t('{metric}: every 1–60 days.', { metric: mLabel(m) }), true); if (m.freq === 'monthly' && !(m.dom >= 1 && m.dom <= 28)) return toast(t('{metric}: day 1–28.', { metric: mLabel(m) }), true); }
  if (!C.isValidKey(out.anchor)) out.anchor = (ch.profile && ch.profile.startDate) || S.today;
  out.updatedAt = Date.now();
  try { await S.store.set(`plans/${ch.uid}`, out); delete S.draft['plan-' + ch.uid]; toast(t('Plan saved. The client sees it now.')); D.queuePush(ch, 'plan'); rerender(); }
  catch (e) { toast(D.errText(e), true); }
};

ACTIONS['delete-client'] = () => {
  const ch = S.ch, name = (ch.profile && ch.profile.name) || t('this client');
  sheet({
    title: t('Delete client data'), center: true,
    html: `<div class="stack"><p style="margin:0">${t('This permanently deletes <b>{name}</b>\'s food logs, photos, check-ins, messages, notes and plan. It cannot be undone.', { name: esc(name) })}</p>
      <label class="f"><span>${esc(t('Type the client\'s name to confirm'))}</span><input class="in" id="dc-n" autocomplete="off"></label>
      <button class="btn danger block" id="dc-go" disabled>${esc(t('Delete permanently'))}</button></div>`,
    onMount(el, api) {
      const inp = $('#dc-n', el), go = $('#dc-go', el);
      inp.oninput = () => { go.disabled = inp.value.trim().toLowerCase() !== name.trim().toLowerCase(); };
      go.onclick = async () => {
        go.disabled = true; go.textContent = t('Deleting…');
        try { const uid = ch.uid; location.hash = 'clients'; D.closeChannel(); await D.deleteClientData(uid); delete S.draft['plan-' + uid]; api.close(); toast(t('{name}\'s data was deleted', { name })); }
        catch (e) { go.disabled = false; go.textContent = t('Delete permanently'); toast(D.errText(e), true); }
      };
    },
  });
};
