import test from 'node:test';
import assert from 'node:assert/strict';
import { fromQueue, slotFor, reminders } from '../notifier/plan.mjs';
import { FOODS, searchFoods, mineItem } from '../app/js/foods.js';

test('chat markers become one notification per person, sender must match', () => {
  const q = (from, ref) => ({ uid: 'u1', kind: 'msg', from, ref, at: 1 });
  const n = fromQueue([
    { q: q('coach', 'a'), doc: { from: 'coach', text: 'Session at 5 PM' }, clientName: 'Mint' },
    { q: q('coach', 'b'), doc: { from: 'coach', text: 'Bring water' }, clientName: 'Mint' },
    { q: q('client', 'c'), doc: { from: 'client', text: 'OK coach!' }, clientName: 'Mint' },
    { q: q('client', 'd'), doc: { from: 'coach', text: 'forged' }, clientName: 'Mint' }, // marker lies about the sender → ignored
    { q: q('client', 'e'), doc: null, clientName: 'Mint' }, // deleted message → ignored
  ], 'Coach Pytt');
  assert.equal(n.length, 2);
  const toClient = n.find((x) => x.to === 'u1');
  assert.equal(toClient.title, 'Coach Pytt (2 messages)'); assert.equal(toClient.body, 'Bring water'); assert.equal(toClient.url, '#chat');
  const toCoach = n.find((x) => x.to === 'coach');
  assert.equal(toCoach.title, 'Mint'); assert.equal(toCoach.url, '#c/u1/chat');
});

test('notes, estimates and plan changes', () => {
  const n = fromQueue([
    { q: { uid: 'u1', kind: 'note', from: 'coach', ref: 'n1' }, doc: { title: 'Lunch plan', by: 'coach', createdAt: 1, updatedAt: 1 } },
    { q: { uid: 'u1', kind: 'note', from: 'client', ref: 'n2' }, doc: { title: 'My triggers', by: 'client', createdAt: 1, updatedAt: 1 }, clientName: 'Mint' },
    { q: { uid: 'u1', kind: 'note', from: 'client', ref: 'n3' }, doc: { title: 'x', by: 'client', editedBy: 'client', createdAt: 1, updatedAt: 2 }, clientName: 'Mint' }, // client edit: coach not pinged
    { q: { uid: 'u1', kind: 'est-req', from: 'client', date: '2026-11-25' }, doc: { entries: { a: { name: 'Pad thai', est: true, kcal: 0 } } }, clientName: 'Mint' },
    { q: { uid: 'u2', kind: 'est-done', from: 'coach', date: '2026-11-25' }, doc: { entries: { a: { name: 'Pad thai', estBy: 'coach', kcal: 650 } } } },
    { q: { uid: 'u2', kind: 'est-req', from: 'client', date: '2026-11-25' }, doc: { entries: { a: { name: 'Pad thai', estBy: 'coach', kcal: 650 } } } }, // already estimated → nothing
    { q: { uid: 'u3', kind: 'plan', from: 'coach' }, doc: { metrics: [] } },
    { q: { uid: 'u3', kind: 'plan', from: 'client' }, doc: { metrics: [] } }, // only the coach changes plans
  ], 'Coach Pytt');
  const t = n.map((x) => `${x.to}:${x.kind}:${x.title}`);
  assert.deepEqual(t.sort(), [
    'coach:food:Mint needs a calorie estimate', 'coach:notes:Mint added a note',
    'u1:notes:New note from Coach Pytt', 'u2:food:Coach Pytt estimated your food', 'u3:plan:Coach Pytt updated your plan',
  ].sort());
  assert.match(n.find((x) => x.kind === 'food' && x.to === 'u2').body, /Pad thai 650 kcal/);
});

test('reminder slots and check-in reminders', () => {
  assert.equal(slotFor(new Date(2026, 10, 25, 7, 3)), 'morning');
  assert.equal(slotFor(new Date(2026, 10, 25, 14, 0)), null);
  assert.equal(slotFor(new Date(2026, 10, 25, 19, 10)), 'evening');
  // 2026-11-23 is a Monday; weekly weigh-in on Monday, waist every Tuesday
  const c = { uid: 'u1', profile: { startDate: '2026-11-01' }, plan: { anchor: '2026-11-01', metrics: [{ id: 'weight', label: 'Weight', freq: 'weekly', weekday: 1 }, { id: 'waist', label: 'Waist', freq: 'weekly', weekday: 2 }] }, items: [{ m: 'waist', d: '2026-11-17', v: 80 }], days: { '2026-11-22': { n: 3 } } };
  const m = reminders(c, '2026-11-23', 'morning');
  assert.equal(m.length, 1); assert.match(m[0].body, /Due today: Weight/); assert.match(m[0].body, /Weigh in/);
  const e = reminders(c, '2026-11-23', 'evening');
  assert.match(e.find((x) => x.kind === 'checkins').body, /Still to do: Weight · Tomorrow: Waist/);
  assert.ok(e.find((x) => x.kind === 'logRemind'), 'nothing logged today → reminder');
  const done = reminders({ ...c, items: [...c.items, { m: 'weight', d: '2026-11-23', v: 80 }], days: { '2026-11-23': { n: 2 } } }, '2026-11-23', 'evening');
  assert.equal(done.length, 1); assert.match(done[0].body, /^Tomorrow: Waist$/);
  assert.equal(reminders({ ...c, days: {} }, '2026-11-23', 'evening').filter((x) => x.kind === 'logRemind').length, 0, 'inactive for 2 weeks → no nagging');
  assert.equal(reminders({ ...c, plan: { ...c.plan, archived: true } }, '2026-11-23', 'morning').length, 0);
  const late = reminders(c, '2026-11-25', 'morning');
  assert.match(late[0].body, /Overdue: Weight \(2 days\)/);
  // 1.10: every reminder also comes in Thai (sent when the client picked Thai in the app)
  assert.equal(m[0].th.title, 'ถึงเวลาเช็กอิน'); assert.match(m[0].th.body, /ถึงกำหนดวันนี้: น้ำหนัก/); assert.match(m[0].th.body, /ชั่งหลังเข้าห้องน้ำ/);
  assert.match(e.find((x) => x.kind === 'checkins').th.body, /ยังไม่ได้ทำ: น้ำหนัก · พรุ่งนี้: รอบเอว/);
  assert.equal(e.find((x) => x.kind === 'logRemind').th.title, 'วันนี้ยังไม่ได้บันทึกอาหาร');
  assert.match(late[0].th.body, /เลยกำหนด: น้ำหนัก \(2 วัน\)/);
  const custom = reminders({ ...c, plan: { anchor: '2026-11-01', metrics: [{ id: 'cx', label: 'น้ำ', freq: 'daily' }] } }, '2026-11-23', 'morning');
  assert.match(custom[0].th.body, /น้ำ/, 'a custom check-in keeps the name the coach typed');
  for (const n of [...m, ...e, ...late]) assert.ok(n.th && n.th.title && n.th.body && !/[A-Za-z]{4}/.test(n.th.title), 'Thai title for ' + n.title);
});

test('food list: upper-bound calories, macros consistent, "My foods" repairs', () => {
  for (const [name, k, p, c, f, g, fb] of FOODS) {
    assert.ok(k >= 0 && p >= 0 && c >= 0 && f >= 0 && g > 0, name);
    assert.ok(typeof fb === 'number' && fb >= 0 && fb <= c, `${name}: fibre ${fb} g must be 0…carbs (${c} g)`);
    const est = 4 * p + 4 * c + 9 * f;
    if (k > 20 && !/beer|wine/i.test(name)) assert.ok(Math.abs(est - k) / k < 0.15, `${name}: ${k} kcal vs macros ${Math.round(est)}`);
  }
  // an old record saved with "1 g" for an unknown amount is treated as one serving
  const it = mineItem({ name: 'Protein shake', kcal100: 30000, p100: 2200, g: 1 });
  assert.equal(it.kcalServ, 300); assert.equal(it.pServ, 22); assert.equal(it.kcal100, undefined);
  // a remembered built-in food uses today's (higher) built-in values, keeping the usual amount
  const ap = mineItem({ name: 'Apple', kcal100: 52, p100: 0.3, g: 50 });
  assert.equal(ap.kcal100, 60); assert.equal(ap.serving, 50);
  assert.equal(ap.fb100, 2.2); // built-in fibre is added to foods remembered before fibre existed
  const own = mineItem({ name: 'Chia pudding', kcalServ: 210, fbServ: 10, g: null });
  assert.equal(own.fbServ, 10);
  assert.equal(mineItem({ name: 'Old custom', kcal100: 100, p100: 5, g: 100 }).fb100, null); // no fibre known: stays empty, not 0
  assert.equal(searchFoods('protein shake', [{ name: 'Protein shake', kcalServ: 300, pServ: 22, g: null }])[0].kcalServ, 300);
});

test('food guide: every topic has content, search works, tags follow label rules', async () => {
  const { GUIDE, searchGuide, foodTags, SOURCES } = await import('../app/js/guide.js');
  const ids = GUIDE.map((s) => s.id);
  assert.deepEqual(ids, ['basics', 'protein', 'carbs', 'fat', 'fibre', 'groups', 'insulin', 'out', 'satiety', 'drinks', 'labels', 'fodmap', 'gi', 'salt']);
  for (const s of GUIDE) {
    assert.ok(s.intro.length > 60 && s.blocks.length >= 3, s.id);
    for (const b of s.blocks) assert.ok(['good', 'limit', 'swap', 'tip', 'info', 'rank'].includes(b.kind) && b.items.length >= 2, `${s.id}: ${b.h}`);
  }
  assert.ok(searchGuide('mango').length >= 2);
  assert.ok(searchGuide('garlic onion').some((h) => h.s.id === 'fodmap'));
  assert.equal(searchGuide('').length, 0);
  assert.deepEqual(foodTags({ kcal100: 170, p100: 30, fb100: 0 }), ['high in protein']);
  assert.deepEqual(foodTags({ kcal100: 389, p100: 13, fb100: 10 }), ['high in fibre']); // oats: 13 g protein is only 13% of kcal
  assert.deepEqual(foodTags({ kcal100: 40, p100: 2.3, fb100: 3 }), ['source of fibre']);
  assert.ok(SOURCES.every(([t, u]) => t && /^https:\/\//.test(u)));
});

test('food guide 1.7: essentials vs good to know, goal picks for every essential, daily tip, search finds new topics', async () => {
  const { GUIDE, ASK, GOALS, goalBlocks, dailyTip, searchGuide, guideView, goalOf } = await import('../app/js/guide.js');
  const MAIN = GUIDE.filter((s) => s.tier === 'main');
  assert.deepEqual(MAIN.map((s) => s.id), ['basics', 'protein', 'carbs', 'fat', 'fibre', 'groups']);
  assert.deepEqual(ASK.map((a) => a[0]).sort(), GUIDE.map((s) => s.id).sort(), '1.16: every topic has its question');
  for (const s of [...MAIN, ...GUIDE.filter((x) => ['out', 'drinks'].includes(x.id))]) {
    for (const g of GOALS) {
      const p = s.goals[g.id];
      assert.ok(p && p.why.length > 30 && p.good.length >= 3, `${s.id} ${g.id}`);
      assert.ok(goalBlocks(s, g.id)[0].h.includes(g.short), `${s.id} ${g.id} heading`);
    }
  }
  const t1 = dailyTip('gain', '2026-12-01'), t2 = dailyTip('gain', '2026-12-01');
  assert.equal(t1.text, t2.text, 'same tip all day');
  assert.ok(GUIDE.find((s) => s.id === t1.s.id).goals.gain.good.includes(t1.text), 'the tip fits the goal');
  assert.ok(searchGuide('beer').some((h) => h.s.id === 'drinks'));
  assert.ok(searchGuide('7-eleven').some((h) => h.s.id === 'out'));
  assert.ok(searchGuide('potatoes').some((h) => /Best picks for losing fat/.test(h.b.h)), 'goal picks are searchable');
  assert.equal(goalOf({ mode: 'gain' }), 'gain'); assert.equal(goalOf({}), 'lose'); assert.equal(goalOf({ mode: '<x>' }), 'lose');
  const html = guideView('carbs', '', { mine: 'gain' });
  assert.ok(/aria-selected="true" data-act="guide-goal" data-g="gain"/.test(html), "opens on the reader's own goal");
  assert.ok(!/<script/i.test(guideView('<script>', '<img src=x onerror=alert(1)>')), 'search text is escaped');
});

test('food search forgives Thai spellings, and exact spellings still rank first', () => {
  const top = (q) => searchFoods(q, [], 5).map((f) => f.name);
  assert.ok(top('kao man kai').includes('Khao man gai (chicken rice)'));
  assert.ok(top('pad kaprao').some((n) => /kra pao/.test(n)));
  assert.ok(top('tom yum kung').some((n) => /Tom yum goong/.test(n)));
  assert.ok(top('prawn').some((n) => /shrimp/.test(n)));
  assert.equal(top('chicken breast')[0], 'Chicken breast, cooked');
  assert.deepEqual(top('zzqx'), []);
});

test('Food Guide (1.18): two rows on every topic, each topic opens with its question and a short answer', async () => {
  const { ASK, GUIDE, MAIN, EXTRA, HOOK, readMins, guideView: gv } = await import('../app/js/guide.js');
  assert.equal(MAIN.length, 6); assert.deepEqual(EXTRA.map((s) => s.id), Object.keys(HOOK), 'every Good-to-know topic has its card text, in the same order');
  for (const [id, q, quick] of ASK) {
    assert.ok(/\?$/.test(q) && q.length < 50, id); assert.ok(quick.length > 40 && quick.length < 190, `${id}: ${quick.length}`);
    const m = readMins(GUIDE.find((s) => s.id === id)); assert.ok(m >= 1 && m <= 5, id);
    const page = gv(id, '', {}); assert.ok(page.includes('class="gq"') && page.includes('class="gquick"'), id);
    assert.equal((page.match(/class="gtile[ "]/g) || []).length, 6, id); assert.equal((page.match(/class="gx[ "]/g) || []).length, 8, id);
    const cur = page.match(/<a class="(?:gtile|gx) on" aria-current="page" href="#guide\/(\w+)"/g); assert.equal(cur.length, 1, id); assert.ok(cur[0].endsWith(`#guide/${id}"`), id);
    const nx = GUIDE[GUIDE.findIndex((s) => s.id === id) + 1]; assert.equal(page.includes('data-act="guide-next"'), !!nx, id); if (nx) assert.ok(page.includes(`data-act="guide-next" href="#guide/${nx.id}"`), id);
  }
  const html = gv(undefined, '', { read: ['basics', 'out', 'protein'], today: '2026-12-24' });
  assert.ok(/gtile on"[^>]*#guide\/basics/.test(html), 'opens on Start here'); assert.ok(html.includes('2 of 6 read')); assert.equal((html.match(/✓ Read/g) || []).length, 1); assert.ok(html.includes('#guide/myths'));
  assert.equal((gv('nope', '', {}).match(/gtile on/g) || []).length, 1, 'an unknown topic opens Start here');
  assert.ok(!/ on"/.test(gv('fat', 'mango', {}).split('</nav>')[0]), 'no topic is marked while searching');
  assert.ok(gv('myths', '', { back: 'fat' }).includes('href="#guide/fat"'), 'the Myth buster goes back to the topic it was opened from');
});

test('the notification job checks out every app file the notifier imports (1.11: was broken since 1.10)', async () => {
  const fs = await import('node:fs'); const path = await import('node:path');
  const yml = fs.readFileSync('.github/workflows/notify.yml', 'utf8');
  const list = yml.split('sparse-checkout: |')[1].split('\n').slice(1).map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).filter((l, i, a) => a.slice(0, i + 1).every((x) => !/:/.test(x)));
  const covered = (f) => list.some((p) => f === p || f.startsWith(p + '/'));
  const seen = new Set(); const todo = ['notifier/notify.mjs', 'notifier/plan.mjs'];
  while (todo.length) {
    const f = todo.pop(); if (seen.has(f)) continue; seen.add(f);
    assert.ok(covered(f), `${f} is imported by the notifier but not in notify.yml sparse-checkout`);
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/^import[^'"]*['"](\.[^'"]+)['"]/gm)) todo.push(path.posix.normalize(path.posix.join(path.posix.dirname(f), m[1])));
  }
  assert.ok(seen.size >= 4);
});
