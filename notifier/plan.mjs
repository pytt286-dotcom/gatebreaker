// ============================================================================
// plan.mjs — WHAT to notify (pure functions, unit-tested in tests/notifier.test.mjs).
// notify.mjs does the reading/sending. All dates are Bangkok calendar days.
// ============================================================================
import * as C from '../app/js/calc.js';
import { TH } from '../app/js/lang/th.js';

// 1.10: every notification is written in English (title, body) and Thai (th.title, th.body);
// notify.mjs sends the one matching the language the person picked in the app (push doc "lang").
const PRESET_METRICS = ['Weight', 'Body fat', 'Waist', 'Hips', 'Chest', 'Arm', 'Thigh', 'Progress photo', 'Steps', 'Sleep', 'Resting heart rate'];
const thMetric = (label) => (PRESET_METRICS.includes(label) && TH[label]) || label;
const both = (n, th) => ({ ...n, th });
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/**
 * Turn queued markers into notifications.
 * items: [{ q: marker, doc: the message/note/day doc it points to (or null), clientName }]
 * Returns [{ to: 'coach' | uid, kind (preference key), title, body, tag, url }]
 * Several markers for the same person + channel become one notification.
 */
export function fromQueue(items, coachName = 'Your coach') {
  const groups = new Map();
  const add = (key, n) => { const g = groups.get(key); if (g) { g.count++; g.last = n; } else groups.set(key, { count: 1, first: n, last: n }); };
  for (const { q, doc, clientName } of items) {
    const name = clientName || 'Client';
    if (!q || !q.uid || !doc) continue;
    if (q.kind === 'msg') {
      if (doc.from !== q.from) continue; // a marker must match who really sent it
      const text = doc.text ? clip(doc.text, 140) : 'Sent a photo';
      const thText = doc.text ? text : 'ส่งรูปภาพ';
      if (doc.from === 'coach') add(`${q.uid}|chat`, both({ to: q.uid, kind: 'chat', title: coachName, body: text, tag: 'chat', url: '#chat' }, { title: coachName, body: thText }));
      else add(`coach|chat|${q.uid}`, both({ to: 'coach', kind: 'chat', title: name, body: text, tag: `chat-${q.uid}`, url: `#c/${q.uid}/chat` }, { title: name, body: thText }));
    } else if (q.kind === 'note') {
      const byCoach = (doc.editedBy || doc.by) === 'coach';
      const edited = !!doc.editedBy && doc.updatedAt !== doc.createdAt;
      const title = clip(doc.title || doc.body || 'Note', 80);
      if (q.from === 'coach' && byCoach) add(`${q.uid}|notes|${q.ref}`, both({ to: q.uid, kind: 'notes', title: edited ? `${coachName} updated a note` : `New note from ${coachName}`, body: title, tag: 'notes', url: '#notes' }, { title: edited ? `${coachName} แก้ไขโน้ต` : `โน้ตใหม่จาก ${coachName}`, body: title }));
      else if (q.from === 'client' && !byCoach && !edited) add(`coach|notes|${q.uid}|${q.ref}`, both({ to: 'coach', kind: 'notes', title: `${name} added a note`, body: title, tag: `notes-${q.uid}`, url: `#c/${q.uid}/notes` }, { title: `${name} เพิ่มโน้ต`, body: title }));
    } else if (q.kind === 'est-req' && q.from === 'client') {
      const waiting = Object.values(doc.entries || {}).filter((e) => e && e.est);
      if (!waiting.length) continue;
      const list = `${waiting.map((e) => clip(e.name, 40)).slice(0, 3).join(', ')}${waiting.length > 3 ? '…' : ''}`;
      add(`coach|food|${q.uid}`, both({ to: 'coach', kind: 'food', title: `${name} needs a calorie estimate`, body: `${list}. Tap to estimate.`, tag: `food-${q.uid}`, url: `#c/${q.uid}/food` }, { title: `${name} ขอให้ช่วยประเมินแคลอรี่`, body: `${list} แตะเพื่อประเมิน` }));
    } else if (q.kind === 'est-done' && q.from === 'coach') {
      const done = Object.values(doc.entries || {}).filter((e) => e && e.estBy === 'coach' && !e.est);
      if (!done.length) continue;
      const body = `${done.map((e) => `${clip(e.name, 30)} ${Math.round(Number(e.kcal) || 0)} kcal`).slice(0, 3).join(' · ')}`;
      add(`${q.uid}|food`, both({ to: q.uid, kind: 'food', title: `${coachName} estimated your food`, body, tag: 'food', url: '#food' }, { title: `${coachName} ประเมินอาหารให้แล้ว`, body }));
    } else if (q.kind === 'plan' && q.from === 'coach') {
      add(`${q.uid}|plan`, both({ to: q.uid, kind: 'plan', title: `${coachName} updated your plan`, body: 'Open the app to see your daily limit, targets and check-ins.', tag: 'plan', url: '#home' }, { title: `${coachName} อัปเดตแผนของคุณ`, body: 'เปิดแอปเพื่อดูลิมิตต่อวัน เป้าหมาย และเช็กอิน' }));
    }
  }
  return [...groups.values()].map((g) => {
    const n = { ...g.last };
    if (g.count > 1 && n.kind === 'chat') { n.title = `${n.title} (${g.count} messages)`; if (n.th) n.th = { ...n.th, title: `${n.th.title} (${g.count} ข้อความ)` }; }
    return n;
  });
}

/** Which reminder slot this run belongs to (Bangkok time), or null. */
export function slotFor(date) {
  const h = date.getHours();
  if (h >= 7 && h < 12) return 'morning';
  if (h >= 19 && h < 24) return 'evening';
  return null;
}

/**
 * Daily reminders for one client.
 * c: { uid, profile, plan, items (progress items), days (summary map) }
 * slot: 'morning' → check-ins due today or overdue.
 *       'evening' → check-ins still not done today + check-ins due tomorrow (not daily ones)
 *                   + "nothing logged today" if they have logged in the last 14 days.
 */
export function reminders(c, today, slot) {
  const out = [];
  const p = c.profile || {}, plan = c.plan || {};
  if (plan.archived) return out;
  const anchor = C.isValidKey(plan.anchor) ? plan.anchor : (p.startDate || today);
  const metrics = (plan.metrics || []).filter((m) => m.freq && m.freq !== 'off');
  const st = metrics.map((m) => ({ m, ...C.checkinStatus(m, anchor, today, c.items || []) }));
  const due = st.filter((x) => x.status === 'due'), over = st.filter((x) => x.status === 'overdue');
  const names = (xs) => xs.map((x) => x.m.label).join(', ');
  const namesTh = (xs) => xs.map((x) => thMetric(x.m.label)).join(', ');
  if (slot === 'morning') {
    const parts = [], th = [];
    if (due.length) { parts.push(`Due today: ${names(due)}`); th.push(`ถึงกำหนดวันนี้: ${namesTh(due)}`); }
    if (over.length) { parts.push(`Overdue: ${over.map((x) => `${x.m.label} (${plural(x.lateDays, 'day')})`).join(', ')}`); th.push(`เลยกำหนด: ${over.map((x) => `${thMetric(x.m.label)} (${x.lateDays} วัน)`).join(', ')}`); }
    const weigh = due.some((x) => x.m.id === 'weight');
    if (parts.length) out.push(both({ to: c.uid, kind: 'checkins', title: 'Check-in time', body: parts.join(' · ') + (weigh ? '. Weigh in after the toilet, before eating.' : ''), tag: 'checkins', url: '#progress' },
      { title: 'ถึงเวลาเช็กอิน', body: th.join(' · ') + (weigh ? ' ชั่งหลังเข้าห้องน้ำ ก่อนกินอะไร' : '') }));
  }
  if (slot === 'evening') {
    const tomorrow = C.addDays(today, 1);
    const tmr = metrics.filter((m) => m.freq !== 'daily' && C.periodStart(m, anchor, tomorrow) === tomorrow);
    const parts = [], th = [];
    if (due.length || over.length) { parts.push(`Still to do: ${names([...due, ...over])}`); th.push(`ยังไม่ได้ทำ: ${namesTh([...due, ...over])}`); }
    if (tmr.length) { parts.push(`Tomorrow: ${tmr.map((m) => m.label).join(', ')}`); th.push(`พรุ่งนี้: ${tmr.map((m) => thMetric(m.label)).join(', ')}`); }
    const late = due.length || over.length;
    if (parts.length) out.push(both({ to: c.uid, kind: 'checkins', title: late ? 'Check-in reminder' : 'Check-in tomorrow', body: parts.join(' · '), tag: 'checkins', url: '#progress' },
      { title: late ? 'เตือนเช็กอิน' : 'พรุ่งนี้มีเช็กอิน', body: th.join(' · ') }));
    const days = c.days || {};
    const todayRec = days[today];
    const recent = Object.keys(days).some((k) => k < today && k >= C.addDays(today, -14) && days[k] && days[k].n > 0);
    if ((!todayRec || !todayRec.n) && recent) out.push(both({ to: c.uid, kind: 'logRemind', title: 'Nothing logged today', body: 'Log what you ate today, even a rough guess. Honest logs still earn XP.', tag: 'log', url: '#food' },
      { title: 'วันนี้ยังไม่ได้บันทึกอาหาร', body: 'บันทึกสิ่งที่กินวันนี้ แม้จะเป็นตัวเลขคร่าว ๆ บันทึกตามจริงยังได้ XP' }));
  }
  return out;
}
