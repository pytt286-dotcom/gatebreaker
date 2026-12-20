// ============================================================================
// ui.js — small UI helpers: escaping, icons, sheets, dialogs, toasts, charts.
// ============================================================================
import { parseKey, dateKey, addDays, diffDays } from './calc.js';
import { cssVar } from './theme.js';
import { niceStep, timeTicks, valueAt } from './chartmath.js';
import { t, lang, months, weekdaysShort, dow2, yearOf } from './i18n.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const P = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
export const I = {
  lock: P('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  palette: P('<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.7-.8 1.7-1.6 0-1.3-1-1.5-1-2.6 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4-4-7.2-9-7.2z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10.5" cy="7" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>'),
  book: P('<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3"/><path d="M9 7h6M9 10.5h4"/>'),
  home: P('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>'),
  food: P('<path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M8 7c0-2 2-2 2-4M12 7c0-2 2-2 2-4M16 7c0-2 2-2 2-4"/>'),
  chart: P('<path d="M4 20V4"/><path d="M4 20h16"/><path d="M7 15l4-4 3 3 5-6"/>'),
  chat: P('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>'),
  notes: P('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/><path d="M9 13h7M9 17h5"/>'),
  plus: P('<path d="M12 5v14M5 12h14"/>', 'stroke-width="2.4"'),
  back: P('<path d="M15 18l-6-6 6-6"/>', 'stroke-width="2.2"'),
  left: P('<path d="M15 18l-6-6 6-6"/>', 'stroke-width="2.2"'),
  right: P('<path d="M9 6l6 6-6 6"/>', 'stroke-width="2.2"'),
  grip: P('<path d="M5 8h14M5 12h14M5 16h14"/>', 'stroke-width="2.2"'),
  scan: P('<path d="M3 8V5h3M18 5h3v3M21 16v3h-3M6 19H3v-3"/><path d="M7 8.5v7M10 8.5v7M13 8.5v7M17 8.5v7"/>'),
  camera: P('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  check: P('<path d="M5 12l5 5L19 7"/>', 'stroke-width="2.6"'),
  x: P('<path d="M6 6l12 12M18 6L6 18"/>', 'stroke-width="2.2"'),
  trash: P('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  pin: P('<path d="M9 3h6l-1 6 4 4H6l4-4z"/><path d="M12 13v8"/>'),
  user: P('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>'),
  users: P('<circle cx="9" cy="8" r="3.5"/><path d="M2 20c.8-3.5 3.5-5 7-5s6.2 1.5 7 5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 15c2 .6 3.4 2.2 4 5"/>'),
  bell: P('<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>'),
  gear: P('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>'),
  send: P('<path d="M4 12l16-8-6 16-3-6z"/><path d="M11 14l9-10"/>'),
  image: P('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>'),
  edit: P('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
  inbox: P('<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 3h6l1-3h5"/>'),
  bolt: P('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'),
  scale: P('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 9a6 6 0 0 1 8 0l-3 3"/>'),
  copy: P('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>'),
  out: P('<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>'),
  megaphone: P('<path d="M3 10v4h4l8 5V5L7 10z"/><path d="M19 9a4 4 0 0 1 0 6"/>'),
  reply: P('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 6 6v5"/>'),
  smile: P('<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9.5h.01M15 9.5h.01"/>', 'stroke-width="2"'),
  search: P('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
  down: P('<path d="M6 9l6 6 6-6"/>', 'stroke-width="2.4"'),
  expand: P('<path d="M4 10V4h6M20 14v6h-6M4 4l6 6M20 20l-6-6"/>'),
  run: P('<circle cx="14.5" cy="4.5" r="1.9"/><path d="M6 9.5l4-2.5 4 2-2.5 5 3.5 2.5-1 5"/><path d="M11 14.5l-2 3.5H5"/><path d="M14 9l2 2.5h3"/>', 'stroke-width="2"'),
  // 1.11 training
  dumbbell: P('<path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>', 'stroke-width="2.2"'),
  timer: P('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>'),
  trophy: P('<path d="M7 4h10v4a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6v4H9z"/>'),
  swap: P('<path d="M7 7h12l-3-3M17 17H5l3 3"/>'),
  dots: P('<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>', 'fill="currentColor"'),
  flame: P('<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.4 1.2-3.8 2.4-4.9.2 1.6 1 2.6 2 3.1C10.8 8.6 11.5 5.6 12 3z"/>'),
  minus: P('<path d="M5 12h14"/>', 'stroke-width="2.4"'),
  up: P('<path d="M6 15l6-6 6 6"/>', 'stroke-width="2.4"'),
  note: P('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/><path d="M9 14l2 2 4-4"/>'),
};

// ---------- formatting ----------
export const fmtN = (n, dp = 0) => (n === null || n === undefined || !isFinite(n)) ? '–' : Number(n).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
export const fmtKg = (n) => (n === null || n === undefined || !isFinite(n)) ? '–' : `${fmtN(n, 1)} kg`;
export const signed = (n, dp = 1) => (n > 0 ? '+' : n < 0 ? '−' : '') + fmtN(Math.abs(n), dp);
export function fmtDate(k, opts = {}) {
  if (!k) return '–';
  const d = parseKey(k), today = dateKey();
  if (opts.rel) {
    if (k === today) return t('Today');
    if (k === addDays(today, -1)) return t('Yesterday');
    if (k === addDays(today, 1)) return t('Tomorrow');
  }
  const s = `${opts.dow ? weekdaysShort()[d.getDay()] + ' ' : ''}${d.getDate()} ${months()[d.getMonth()]}`;
  return opts.year || d.getFullYear() !== new Date().getFullYear() ? `${s} ${yearOf(d.getFullYear())}` : s;
}
export const dowShort = (k) => dow2(parseKey(k).getDay());
export function fmtTime(ms) { const d = new Date(ms); return lang() === 'th' ? d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', hour12: false }) + ' น.' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }
export function ago(ms) {
  if (!ms) return t('never');
  const s = (Date.now() - ms) / 1000;
  if (s < 60) return t('just now');
  if (s < 3600) return t('{n}m ago', { n: Math.floor(s / 60) });
  if (s < 86400) return t('{n}h ago', { n: Math.floor(s / 3600) });
  if (s < 86400 * 7) return t('{n}d ago', { n: Math.floor(s / 86400) });
  return fmtDate(dateKey(new Date(ms)));
}

// ---------- toasts ----------
export function toast(msg, bad = false) {
  const el = document.createElement('div');
  el.className = 'toast' + (bad ? ' bad' : ''); el.textContent = msg; el.setAttribute('role', 'status');
  $('#toasts').appendChild(el);
  setTimeout(() => { el.style.transition = 'opacity .3s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 300); }, bad ? 4200 : 2600);
}

// ---------- sheets / dialogs ----------
const openSheets = [];
/**
 * 1.15: the title row with × never scrolls away, and whatever is in `<div class="sfoot">` (Save, Add…) stays
 * at the bottom edge while the rest scrolls. Put .sfoot next to the .stack, not inside it (a sticky item can't
 * leave its own grid row). guard = async () => true when it is fine to close (asks about unsaved changes).
 */
export function sheet({ title, html, onMount, center = false, onClose, guard = null }) {
  const ov = document.createElement('div');
  ov.className = 'ov' + (center ? ' center' : '');
  ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title || t('Dialog'))}">
    <div class="hd">${center ? '' : '<i class="grab" aria-hidden="true"></i>'}<h2>${esc(title || '')}</h2><button class="iconbtn" data-x aria-label="${esc(t('Close'))}">${I.x}</button></div>
    <div class="sb">${html}</div></div>`;
  $('#layer').appendChild(ov);
  document.body.style.overflow = 'hidden';
  let closed = false;
  const api = {
    el: ov.querySelector('.sb'), root: ov,
    close() {
      if (closed) return; closed = true; ov.remove();
      const i = openSheets.indexOf(api); if (i >= 0) openSheets.splice(i, 1);
      if (!openSheets.length) document.body.style.overflow = '';
      if (onClose) onClose();
    },
  };
  let asking = false;
  api.ask = async () => { // ×, Esc, a tap outside or a swipe down
    if (closed || asking) return;
    if (guard) { asking = true; const ok = await guard(); asking = false; if (!ok) return; }
    api.close();
  };
  openSheets.push(api);
  ov.addEventListener('click', (e) => { if (e.target === ov || e.target.closest('.hd [data-x]')) api.ask(); });
  if (!center) swipeClose(ov, api);
  if (onMount) onMount(api.el, api);
  return api;
}
/** Pull the title row down to close, like any phone sheet. Only the title row listens, so lists still scroll. */
function swipeClose(ov, api) {
  const hd = ov.querySelector('.hd'), sh = ov.querySelector('.sheet'); let y0 = null, dy = 0;
  const end = () => { if (y0 === null) return; y0 = null; sh.style.transition = 'transform .18s'; sh.style.transform = ''; if (dy > 90) api.ask(); dy = 0; };
  hd.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; y0 = e.clientY; dy = 0; sh.style.transition = 'none'; try { hd.setPointerCapture(e.pointerId); } catch (err) { /* fine without */ } });
  hd.addEventListener('pointermove', (e) => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); sh.style.transform = dy ? `translateY(${dy}px)` : ''; });
  hd.addEventListener('pointerup', end); hd.addEventListener('pointercancel', end);
}
export const closeAllSheets = () => { while (openSheets.length) openSheets[openSheets.length - 1].close(); };
export const anySheetOpen = () => openSheets.length > 0;
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && openSheets.length) openSheets[openSheets.length - 1].ask(); });

export function confirmBox(text, { ok = t('OK'), no = t('Cancel'), danger = false, title = t('Confirm') } = {}) {
  return new Promise((res) => {
    let v = false;
    const s = sheet({
      title, center: true,
      html: `<p style="margin:0 0 16px">${esc(text)}</p><div class="grid2"><button class="btn ghost" data-no>${esc(no)}</button><button class="btn ${danger ? 'danger' : 'primary'}" data-ok>${esc(ok)}</button></div>`,
      onMount: (el, api) => {
        el.querySelector('[data-no]').onclick = () => api.close();
        el.querySelector('[data-ok]').onclick = () => { v = true; api.close(); };
      },
      onClose: () => res(v),
    });
    return s;
  });
}

/**
 * Full-screen photo viewer. Pinch or double-tap to zoom, drag to move when
 * zoomed, swipe down (or ×, or Esc) to close.
 */
export function lightbox(src, { title = '', sub = '' } = {}) {
  const d = document.createElement('div');
  d.className = 'lightbox'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', t('Photo'));
  d.innerHTML = `<div class="lb-top"><span class="lb-cap">${esc(title)}${sub ? `<small>${esc(sub)}</small>` : ''}</span><button class="iconbtn" data-close aria-label="${esc(t('Close photo'))}">${I.x}</button></div>
    <div class="lb-stage"><img alt="${esc(title || t('Photo'))}"></div><div class="lb-hint">${esc(t('Pinch or double-tap to zoom · swipe down to close'))}</div>`;
  const img = d.querySelector('img'); img.src = src;
  document.body.appendChild(d);
  let s = 1, tx = 0, ty = 0;
  const pts = new Map(); let start = null, lastTap = 0, moved = false;
  const apply = () => { img.style.transform = `translate(${tx}px,${ty}px) scale(${s})`; };
  img.style.transformOrigin = 'center center';
  const close = () => { d.remove(); window.removeEventListener('keydown', key, true); };
  const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  window.addEventListener('keydown', key, true); // before the sheet's Esc handler, so only the photo closes
  d.querySelector('[data-close]').onclick = (e) => { e.stopPropagation(); close(); };
  const zoomAt = (ns, cx, cy) => { // keep the point under the finger still
    const r = img.getBoundingClientRect(); const ox = r.left + r.width / 2, oy = r.top + r.height / 2;
    ns = Math.max(1, Math.min(5, ns)); const k = ns / s;
    tx += (cx - ox) * (1 - k); ty += (cy - oy) * (1 - k); s = ns;
    if (s === 1) { tx = 0; ty = 0; }
    apply();
  };
  const stage = d.querySelector('.lb-stage');
  stage.addEventListener('pointerdown', (e) => {
    stage.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = false;
    const a = [...pts.values()];
    start = { s, tx, ty, a: a.map((p) => ({ ...p })), dist: a.length > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0 };
  });
  stage.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId) || !start) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const a = [...pts.values()];
    if (a.length > 1 && start.a.length > 1) {
      const dist = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
      const mx = (a[0].x + a[1].x) / 2, my = (a[0].y + a[1].y) / 2;
      s = start.s; tx = start.tx; ty = start.ty; zoomAt(start.s * dist / (start.dist || 1), mx, my); moved = true;
    } else if (a.length === 1) {
      const dx = a[0].x - start.a[0].x, dy = a[0].y - start.a[0].y;
      if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
      if (s > 1) { tx = start.tx + dx; ty = start.ty + dy; apply(); }
      else { ty = Math.max(0, dy); img.style.opacity = String(Math.max(.3, 1 - ty / 400)); apply(); }
    }
  });
  const end = (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (s === 1 && ty > 110) return close();
    if (s === 1) { ty = 0; tx = 0; img.style.opacity = ''; apply(); }
    if (!moved && pts.size === 0) {
      const now = Date.now();
      if (now - lastTap < 320) { zoomAt(s > 1 ? 1 : 2.5, e.clientX, e.clientY); lastTap = 0; } else lastTap = now;
    }
    const a = [...pts.values()]; start = a.length ? { s, tx, ty, a: a.map((p) => ({ ...p })), dist: 0 } : null;
  };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  stage.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(s * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX, e.clientY); }, { passive: false });
  setTimeout(() => d.querySelector('[data-close]').focus(), 30);
  return { close };
}

/** Big centred "System" window, e.g. calorie warnings and rank-ups. */
export function systemAlert({ tone = 'blue', title = t('Notification'), big = '', text = '', btn = t('Understood'), extraClass = '', bigHtml = '' }) {
  const d = document.createElement('div');
  d.className = 'sysalert ' + extraClass;
  const cls = tone === 'red' ? 'danger' : tone === 'amber' ? 'warn' : '';
  const col = tone === 'red' ? 'c-red' : tone === 'amber' ? 'c-amber' : 'c-blue';
  d.innerHTML = `<div class="win ${cls}" role="alertdialog" aria-label="${esc(title)}">
    <div class="ttl ${col}">[ ${esc(title)} ]</div>
    ${bigHtml || (big ? `<div class="big ${col}">${esc(big)}</div>` : '')}
    <p style="margin:8px 0 16px">${esc(text)}</p>
    <button class="btn primary block">${esc(btn)}</button></div>`;
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('button')) d.remove(); });
  document.body.appendChild(d);
  setTimeout(() => d.querySelector('button')?.focus(), 50);
}

// Rank emblem shapes (1.6 Appearance). The rank's colour and letter never change; only the outline.
const EMBLEMS = {
  hex: ['<polygon points="26,2 48,14 48,38 26,50 4,38 4,14"', '<polygon points="26,7 43.5,17 43.5,35 26,45 8.5,35 8.5,17"'],
  shield: ['<path d="M26 2 L47 9 V25 C47 37 38 45.5 26 50 C14 45.5 5 37 5 25 V9 Z"', '<path d="M26 7 L42.5 12.5 V25 C42.5 34.5 35.5 41 26 44.8 C16.5 41 9.5 34.5 9.5 25 V12.5 Z"'],
  diamond: ['<polygon points="26,1 51,26 26,51 1,26"', '<polygon points="26,7.5 44.5,26 26,44.5 7.5,26"'],
  star: ['<polygon points="26,1 31.5,12.5 44,8 39.5,20.5 51,26 39.5,31.5 44,44 31.5,39.5 26,51 20.5,39.5 8,44 12.5,31.5 1,26 12.5,20.5 8,8 20.5,12.5"', '<circle cx="26" cy="26" r="13.5"'],
  crown: ['<circle cx="26" cy="32" r="15"', '<circle cx="26" cy="32" r="11.5"'],
  seal: ['<circle cx="26" cy="26" r="15.5"', '<circle cx="26" cy="26" r="12" stroke-dasharray="2 3"'],
  // 1.7/1.8 emblems: artist-drawn art (img/looks/em-*.webp) behind a dark medallion that holds the letter
  wings: ['<circle cx="26" cy="27" r="14.5"', '<circle cx="26" cy="27" r="11"'],
  laurel: ['<circle cx="26" cy="25" r="14"', '<circle cx="26" cy="25" r="10.5"'],
  dragon: ['<circle cx="26" cy="27" r="13.5"', '<circle cx="26" cy="27" r="10.5"'],
};
const EMBLEM_ART = new Set(['crown', 'seal', 'wings', 'laurel', 'dragon']);
let emblemShape = 'hex';
/** Set by the app from the equipped appearance before each render. */
export function setEmblem(shape) { emblemShape = EMBLEMS[shape] ? shape : 'hex'; }
export function rankBadge(id, size = '', shape = emblemShape) {
  const [outer, inner] = EMBLEMS[shape] || EMBLEMS.hex;
  const art = EMBLEM_ART.has(shape) ? `<image href="img/looks/em-${shape}.webp" x="0" y="0" width="52" height="52"/>` : '';
  return `<span class="rankb ${size} rk-${esc(id)} em-${shape}" aria-label="${esc(t('Rank {id}', { id }))}"><svg viewBox="0 0 52 52" aria-hidden="true">
    ${art}${outer} fill="rgba(4,10,24,.85)" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
    ${inner} fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="1"/></svg>
    <b>${esc(id === 'N' ? 'N' : id)}</b></span>`;
}

// ---------- images ----------
/** Shrink a photo so it fits comfortably in the database (≈ 50–150 KB). */
export function compressImage(file, max = 900, q = 0.72) {
  return new Promise((res, rej) => {
    if (!file || !/^image\//.test(file.type || 'image/')) return rej(new Error(t('That file is not a photo.')));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      let out = c.toDataURL('image/jpeg', q);
      if (out.length > 700000) out = c.toDataURL('image/jpeg', 0.5);
      res(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error(t('Could not read that photo.'))); };
    img.src = url;
  });
}

// ---------- charts ----------
const col = (c) => (c && c.startsWith('var(') ? cssVar(c.slice(4, -1)) || '#4cc3ff' : c);
const ms = (k) => parseKey(k).getTime();
/** Tooltip + crosshair shared by line and bar charts. */
function attachTip(el, svg, hit) {
  const clear = () => { const tip = el.querySelector('.tip'); if (tip) tip.remove(); const g = svg.querySelector('.hl'); if (g) g.innerHTML = ''; };
  const show = (clientX) => {
    const r = el.getBoundingClientRect(); const x = clientX - r.left;
    const h = hit(x); if (!h) return clear();
    svg.querySelector('.hl').innerHTML = h.svg;
    let tip = el.querySelector('.tip'); if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; tip.setAttribute('role', 'status'); el.appendChild(tip); }
    tip.innerHTML = h.html;
    const w = tip.offsetWidth; tip.style.left = Math.max(w / 2, Math.min(r.width - w / 2, h.x)) + 'px'; tip.style.top = (h.top ?? -6) - tip.offsetHeight + 'px';
  };
  el.onpointerdown = (e) => { el._tipOn = true; show(e.clientX); };
  el.onpointermove = (e) => { if (el._tipOn || e.pointerType === 'mouse') show(e.clientX); };
  el.onpointerleave = (e) => { if (e.pointerType === 'mouse') { el._tipOn = false; clear(); } };
  el._tipClear = () => { el._tipOn = false; clear(); };
}
// tapping anywhere else hides an open chart readout
document.addEventListener('pointerdown', (e) => {
  for (const el of document.querySelectorAll('.chart')) if (el._tipOn && !el.contains(e.target) && el._tipClear) el._tipClear();
});

/**
 * Line chart with a tap/hover readout. series: [{pts:[{x:dateKey,y}], color, dash, dots, line, label}]
 * opts: goal (dashed target line), from/to (date range shown; default = all data), dp (decimals), unit,
 *       empty (message when nothing falls in the range).
 * The goal line only stretches the axis when it is near the visible values (or `goalFit`);
 * otherwise a small "Goal 70 kg ↓" note says where it is, so zoomed-in views stay readable.
 */
export function lineChart(el, series, { goal = null, goalFit = false, from = null, to = null, dp = null, unit = '', empty = t('Nothing to show in this period.'), marks = [] } = {}) {
  const draw = () => {
    const W = el.clientWidth || 320, H = el.clientHeight || 200;
    const S = series.map((s) => ({ ...s, c: col(s.color), pts: [...s.pts].filter((p) => isFinite(p.y) && p.x).sort((a, b) => (a.x > b.x ? 1 : a.x < b.x ? -1 : 0)) }));
    const all = S.flatMap((s) => s.pts);
    if (!all.length) { el.innerHTML = `<div class="empty">${esc(empty)}</div>`; return; }
    let k0 = from || all.reduce((m, p) => (p.x < m ? p.x : m), all[0].x);
    let k1 = to || all.reduce((m, p) => (p.x > m ? p.x : m), all[0].x);
    if (k1 <= k0) { k0 = addDays(k1, -3); k1 = addDays(k1, 3); } // one day of data: give it room
    const x0 = ms(k0), x1 = ms(k1);
    // y range from what is visible (points in range + lines where they cross the edges)
    const ys = [];
    for (const s of S) {
      for (const p of s.pts) if (p.x >= k0 && p.x <= k1) ys.push(p.y);
      if (s.line !== false) for (const k of [k0, k1]) { const v = valueAt(s.pts, k); if (v !== null) ys.push(v); }
    }
    if (!ys.length) { el.innerHTML = `<div class="empty">${esc(empty)}</div>`; return; }
    let lo = Math.min(...ys), hi = Math.max(...ys);
    let goalShown = false;
    if (goal !== null) {
      const span = Math.max(hi - lo, 2);
      if (goalFit || (goal >= lo - span * 0.6 && goal <= hi + span * 0.6)) { lo = Math.min(lo, goal); hi = Math.max(hi, goal); goalShown = true; }
    }
    const pad = Math.max(0.4, (hi - lo) * 0.1); let y0 = lo - pad, y1 = hi + pad;
    const L = 42, R = 12, T = 16, B = 26;
    const step = niceStep(y1 - y0, Math.max(3, Math.min(6, Math.floor((H - T - B) / 30))));
    y0 = Math.floor(y0 / step) * step; y1 = Math.ceil(y1 / step) * step;
    const decimals = dp ?? (step < 1 ? 1 : 0);
    const X = (k) => L + ((ms(k) - x0) / (x1 - x0)) * (W - L - R);
    const Y = (v) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
    const grid = cssVar('--line2') || 'rgba(76,195,255,.22)';
    const cid = 'clip-' + (el.dataset.chart || 'c').replace(/[^\w-]/g, '');
    let g = `<defs><clipPath id="${cid}"><rect x="${L - 7}" y="${T - 7}" width="${W - L - R + 14}" height="${H - T - B + 14}"/></clipPath></defs>`;
    for (let v = y0, i = 0; v <= y1 + step / 1000 && i < 20; v += step, i++) {
      const y = Y(v);
      g += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke="${grid}" stroke-opacity=".5"/><text x="${L - 6}" y="${y + 4}" text-anchor="end">${fmtN(v, step < 1 ? 1 : 0)}</text>`;
    }
    const gc = cssVar('--goal') || '#43e6a8';
    if (goal !== null && goalShown) g += `<line x1="${L}" x2="${W - R}" y1="${Y(goal)}" y2="${Y(goal)}" stroke="${gc}" stroke-dasharray="4 3"/><text x="${L + 4}" y="${Y(goal) - 5}" style="fill:${gc}">${esc(t('goal'))} ${fmtN(goal, 1)}${unit ? ' ' + esc(unit) : ''}</text>`;
    else if (goal !== null) g += `<text x="${W - R}" y="${goal < y0 ? H - B - 6 : T + 10}" text-anchor="end" style="fill:${gc}">${esc(t('goal'))} ${fmtN(goal, 1)}${unit ? ' ' + esc(unit) : ''} ${goal < y0 ? '↓' : '↑'}</text>`;
    const ticks = timeTicks(k0, k1, W - L - R, { mons: months(), yr: yearOf });
    for (const { k, t: lab } of ticks) {
      const x = X(k); const w = lab.length * 6.4;
      const anchor = x - w / 2 < 2 ? 'start' : x + w / 2 > W - 2 ? 'end' : 'middle';
      g += `<line x1="${x}" x2="${x}" y1="${T}" y2="${H - B}" stroke="${grid}" stroke-opacity=".25"/><text x="${x}" y="${H - 7}" text-anchor="${anchor}">${esc(lab)}</text>`;
    }
    const today = dateKey();
    // vertical date markers (today first; others step down a line if their labels would touch)
    const vm = [{ k: today, label: t('today'), color: 'rgba(255,255,255,.35)', text: null }, ...marks.map((m) => ({ ...m, color: col(m.color), text: col(m.color) }))]
      .filter((m) => m.k && m.k >= k0 && m.k <= k1);
    const placed = [];
    for (const m of vm) {
      const x = X(m.k), w = m.label.length * 6.2 + 6;
      const cx = Math.min(W - R - w / 2, Math.max(L + w / 2, x));
      let y = T - 4;
      while (placed.some((q) => q.y === y && Math.abs(q.cx - cx) < (q.w + w) / 2 + 4) && y < T + 40) y += 13;
      placed.push({ cx, w, y });
      g += `<line x1="${x}" x2="${x}" y1="${T}" y2="${H - B}" stroke="${m.color}" stroke-dasharray="${m.text ? '4 3' : '3 3'}"/><text x="${cx}" y="${y}" text-anchor="middle"${m.text ? ` style="fill:${m.text}"` : ''}>${esc(m.label)}</text>`;
    }
    g += `<g clip-path="url(#${cid})">`;
    for (const s of [...S.filter((q) => !q.above), ...S.filter((q) => q.above)]) {
      if (!s.pts.length) continue;
      if (s.line !== false && s.pts.length > 1) g += `<polyline fill="none" stroke="${s.c}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" ${s.dash ? 'stroke-dasharray="7 5"' : ''} points="${s.pts.map((p) => `${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ')}"/>`;
      if (s.dots) for (const p of s.pts) if (p.x >= k0 && p.x <= k1) g += `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="4" fill="${s.c}" stroke="#000" stroke-opacity=".7" stroke-width="1.5"/>`;
    }
    g += '</g><g class="hl"></g>';
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('Chart. Tap to read values.'))}">${g}</svg>`;
    // tap / hover readout: snaps to the nearest real data point (dots) if one is close, else reads the lines at that date
    const dotKeys = [...new Set(S.filter((s) => s.dots).flatMap((s) => s.pts.map((p) => p.x)).filter((k) => k >= k0 && k <= k1))];
    attachTip(el, el.querySelector('svg'), (px) => {
      if (px < L - 10 || px > W - R + 10) return null;
      const tm = x0 + ((Math.max(L, Math.min(W - R, px)) - L) / (W - L - R)) * (x1 - x0);
      let k = dateKey(new Date(tm + 12 * 3600e3)); // round to the nearest day
      if (k < k0) k = k0; if (k > k1) k = k1;
      let best = null; for (const dk of dotKeys) { const dx = Math.abs(X(dk) - px); if (dx < 22 && (!best || dx < best.dx)) best = { k: dk, dx }; }
      if (best) k = best.k;
      const rows = []; let hl = `<line x1="${X(k)}" x2="${X(k)}" y1="${T}" y2="${H - B}" stroke="#fff" stroke-opacity=".55"/>`;
      let top = H;
      for (const s of S) {
        let v = null;
        if (s.dots) { const p = s.pts.filter((q) => q.x === k).pop(); if (p) v = p.y; }
        if (v === null && s.line !== false) v = valueAt(s.pts, k);
        if (v === null) continue;
        rows.push(`<div><i style="background:${s.c}"></i>${esc(s.label || '')}${s.label ? ': ' : ''}<b style="display:inline">${fmtN(v, decimals)}${unit ? ' ' + esc(unit) : ''}</b></div>`);
        hl += `<circle cx="${X(k)}" cy="${Y(v)}" r="5.5" fill="${s.c}" stroke="#fff" stroke-width="2"/>`;
        top = Math.min(top, Y(v));
      }
      if (!rows.length) return null;
      return { x: X(k), top: Math.max(0, top - 10), svg: hl, html: `<b>${esc(fmtDate(k, { dow: true, year: true }))}${k === today ? ' · ' + esc(t('today')) : ''}</b>${rows.join('')}` };
    });
  };
  draw();
  if (el._ro) el._ro.disconnect();
  let lastW = el.clientWidth;
  el._ro = new ResizeObserver(() => { if (el.clientWidth !== lastW) { lastW = el.clientWidth; draw(); } }); el._ro.observe(el);
}

/**
 * Daily calories bar chart. days: [{k, v (kcal), t (limit), st (status)}]. Tap a bar for the numbers.
 */
export function barChart(el, days, { statusText = {} } = {}) {
  const draw = () => {
    const W = el.clientWidth || 320, H = el.clientHeight || 170;
    if (!days.length) { el.innerHTML = `<div class="empty">${esc(t('No data yet'))}</div>`; return; }
    const L = 40, R = 8, T = 12, B = 22;
    const maxV = Math.max(...days.map((d) => Math.max(d.v || 0, (d.t || 0) * 1.15)), 100);
    const step = niceStep(maxV, 4);
    const top = Math.ceil(maxV / step) * step;
    const n = days.length, bw = (W - L - R) / n;
    const Y = (v) => T + (1 - v / top) * (H - T - B);
    const grid = cssVar('--line2') || 'rgba(76,195,255,.22)';
    const colors = { cleared: cssVar('--st-cleared') || '#43e6a8', over: cssVar('--st-over') || '#ff4d6d', under: cssVar('--st-under') || '#ffb547', progress: cssVar('--acc') || '#4cc3ff', none: grid };
    let g = '';
    for (let v = 0; v <= top; v += step) g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="${grid}" stroke-opacity=".45"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${fmtN(v)}</text>`;
    days.forEach((d, i) => {
      const x = L + i * bw, w = Math.max(1, bw * (n > 40 ? 0.8 : 0.66));
      const h = Math.max(d.v ? 2 : 0, (H - T - B) * (d.v || 0) / top);
      if (!d.v && d.st === 'none') g += `<rect x="${(x + (bw - w) / 2).toFixed(1)}" y="${(H - B - 3).toFixed(1)}" width="${w.toFixed(1)}" height="3" rx="1" fill="${cssVar('--mute') || '#7b90b4'}"/>`; // nothing logged
      else g += `<rect x="${(x + (bw - w) / 2).toFixed(1)}" y="${(H - B - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(3, w / 3)}" fill="${colors[d.st] || colors.none}"/>`;
    });
    // limit line (steps if the limit changed)
    let path = ''; days.forEach((d, i) => { if (!d.t) return; const x = L + i * bw, y = Y(d.t).toFixed(1); path += `${path ? 'L' : 'M'}${x.toFixed(1)},${y}L${(x + bw).toFixed(1)},${y}`; });
    if (path) g += `<path d="${path}" fill="none" stroke="${cssVar('--st-limit') || '#ffb547'}" stroke-dasharray="4 3" stroke-width="1.6"/>`;
    const every = Math.max(1, Math.ceil(n / Math.floor((W - L - R) / 44)));
    days.forEach((d, i) => { if ((n - 1 - i) % every === 0) g += `<text x="${(L + i * bw + bw / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle">${n > 14 ? esc(fmtDate(d.k)) : Number(d.k.slice(8))}</text>`; });
    g += '<g class="hl"></g>';
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('Calories per day. Tap a bar to read it.'))}">${g}</svg>`;
    attachTip(el, el.querySelector('svg'), (px) => {
      const i = Math.floor((px - L) / bw); if (i < 0 || i >= n) return null;
      const d = days[i]; const x = L + i * bw + bw / 2;
      return {
        x, top: Math.min(Y(d.v || 0), d.t ? Y(d.t) : H) - 6,
        svg: `<rect x="${(L + i * bw).toFixed(1)}" y="${T}" width="${bw.toFixed(1)}" height="${H - T - B}" fill="#fff" fill-opacity=".08"/>`,
        html: `<b>${esc(fmtDate(d.k, { dow: true }))}</b><div>${esc(t('Eaten:'))} <b style="display:inline">${d.v ? fmtN(d.v) + ' kcal' : esc(t('nothing logged'))}</b></div>${d.t ? `<div>${esc(t('Limit: {n} kcal', { n: fmtN(d.t) }))}</div>` : ''}${statusText[d.st] ? `<div class="dim">${esc(statusText[d.st])}</div>` : ''}`,
      };
    });
  };
  draw();
  if (el._ro) el._ro.disconnect();
  let lastW = el.clientWidth;
  el._ro = new ResizeObserver(() => { if (el.clientWidth !== lastW) { lastW = el.clientWidth; draw(); } }); el._ro.observe(el);
}
