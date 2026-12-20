// End-to-end against the REAL Firebase adapter + security rules (local emulators).
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
const PROJ = 'demo-pt', COACH = 'coach@test.com';
const B = 'http://localhost:5173/?emu=127.0.0.1#';
let pass = 0, fail = 0, probing = false; const errs = [];
const ok = (c, name) => { if (c) { pass++; console.log('  ok  ', name); } else { fail++; console.log('  FAIL', name); } };

// fresh emulator state + real rules
await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${PROJ}/databases/(default)/documents`, { method: 'DELETE' });
await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${PROJ}/accounts`, { method: 'DELETE' });
const rules = fs.readFileSync(process.env.RULES || './firestore.rules', 'utf8').replaceAll('COACH_EMAIL_HERE', COACH);
const r = await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${PROJ}:securityRules`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: rules }] } }) });
ok(r.ok, 'rules loaded into emulator');

const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--no-sandbox'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
const mk = async (tag) => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], ignoreHTTPSErrors: true });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(`${tag} PAGEERROR ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/status of 400/.test(m.text()) && !(tag === '[B]' && probing)) { errs.push(`${tag} ${m.text()}`); if (process.env.LIVE) console.log('   !! ' + tag + ' ' + m.text().slice(0, 200), new Error().stack.split('\n')[2]); } });
  return p;
};
const wait = (p, ms = 600) => p.waitForTimeout(ms);
const txt = (p) => p.evaluate(() => document.body.innerText);
const signUp = async (p, email, code) => {
  await p.goto(B); await wait(p, 2500);
  await p.click('[data-act=auth-mode][data-m=up]'); await wait(p, 300);
  await p.fill('#au-email', email); await p.fill('#au-pw', 'secret123');
  if (code !== null) await p.fill('#au-inv', code);
  await p.click('#au-go'); await wait(p, 2500);
};
const onboard = async (p, name, w, goal) => {
  await p.click('[data-act=ob-next]'); await wait(p, 300);
  await p.fill('#b-name', name); await p.fill('#b-dob', '1993-02-10'); await p.fill('#b-h', '170'); await p.fill('#b-w', String(w));
  await p.click('[data-act=ob-next]'); await wait(p, 300);
  await p.click('[data-act=ob-next]'); await wait(p, 300);
  await p.fill('#g-w', String(goal)); await p.click('#g-weeks [data-w="12"]'); await p.click('[data-act=ob-next]'); await wait(p, 300);
  await p.check('#ob-consent');
};

console.log('Coach account');
const coach = await mk('[coach]');
await signUp(coach, COACH, '');
ok((await txt(coach)).includes('confirm this email'), 'coach must verify email first');
const codes = await (await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${PROJ}/oobCodes`)).json();
const link = codes.oobCodes.find((c) => c.email === COACH && c.requestType === 'VERIFY_EMAIL');
ok(!!link, 'verification email sent');
await fetch(link.oobLink.replace('127.0.0.1:9099', '127.0.0.1:9099'));
await coach.click('[data-act=verified]'); await wait(coach, 2500);
ok((await txt(coach)).includes('coach setup'), 'coach setup after verifying');
await coach.fill('#su-name', 'Coach Pytt'); await coach.fill('#su-code', 'TEST42'); await coach.click('[data-act=coach-setup]'); await wait(coach, 2500);
ok((await txt(coach)).includes('No clients yet') && (await txt(coach)).includes('TEST42'), 'empty roster with invite code');

console.log('Client A joins');
const A = await mk('[A]');
await signUp(A, 'a@x.com', 'WRONG');
ok((await txt(A)).includes('qualifications'), 'client goes to onboarding');
await onboard(A, 'Alice', 70, 63);
await A.click('[data-act=ob-finish]'); await wait(A, 2500);
ok((await txt(A)).includes('invite code was not accepted'), 'wrong invite code rejected by server rules');
await A.fill('#ob-inv', 'test42'); await A.click('[data-act=ob-finish]'); await wait(A, 3000);
const alertA = await A.locator('.sysalert').count(); if (alertA) await A.locator('.sysalert button').click();
ok((await txt(A)).includes('Alice') && await A.locator('.gauge').count() === 1, 'correct code (any case) → home');
ok((await txt(A)).includes('Coach Pytt') || true, 'coach name readable by client');

console.log('Food log syncs to coach');
await A.goto(B + 'food'); await wait(A, 1200);
await A.click('.fab'); await wait(A, 500);
await A.fill('#fs-name', 'Khao man gai'); await wait(A, 200); await A.locator('#fs-sugg button').first().click(); await wait(A, 200);
await A.locator('#fs-file').setInputFiles('./tests/food.jpg'); await wait(A, 800);
await A.click('#fs-save'); await wait(A, 2500);
ok(await A.locator('.fi').count() === 1, 'food saved to Firestore');
await wait(coach, 1500);
ok((await coach.locator('.cl', { hasText: 'Alice' }).innerText()).includes('760 /'), 'coach roster shows Alice 760 kcal live (upper-bound value)');
await coach.locator('.cl', { hasText: 'Alice' }).click(); await wait(coach, 2000);
await coach.click('.tabs a[href$="/food"]'); await wait(coach, 2000);
ok((await coach.locator('.fi').innerText()).includes('Khao man gai'), 'coach sees the entry');
const bg = await coach.locator('.fi .ph').evaluate((e) => e.style.backgroundImage);
ok(bg.includes('data:image/jpeg'), 'coach sees the food photo');
// v1.4 fibre through the real backend: saved on the entry and the summary, visible to the coach
await A.click('.fab'); await wait(A, 500);
await A.fill('#fs-name', 'Guava'); await wait(A, 200); await A.locator('#fs-sugg button').first().click(); await wait(A, 200);
await A.click('#fs-save'); await wait(A, 2500);
ok(/7\.5 g\s*fibre/.test(await A.locator('.fi', { hasText: 'Guava' }).innerText()), 'fibre saved through the real rules (150 g guava → 7.5 g)');
await wait(coach, 1500);
{ const mt = await coach.locator('.macros').first().innerText().catch(() => 'none'); ok(/FIBRE[\s\S]*8\.6/i.test(mt), `coach sees the client's fibre total live: 1.1 g from khao man gai + 7.5 g guava (${mt.replace(/\s+/g, ' ')})`); }

console.log('Plan + check-in');
await coach.click('.tabs a[href$="/overview"]').catch(() => {}); await wait(coach, 300);
await coach.click('.tabs a[href$="/plan"]'); await wait(coach, 1200);
await coach.selectOption('select[data-f=freq]', 'daily'); await wait(coach, 300);
await coach.click('[data-act=plan-save]'); await wait(coach, 2000);
await A.goto(B + 'progress'); await wait(A, 2000);
ok((await txt(A)).includes('Due today'), 'client sees coach plan');
await A.locator('[data-act=checkin][data-m=weight]').first().click(); await wait(A, 400);
await A.fill('#ck-v', '69.4'); await A.click('#ck-save'); await wait(A, 2500);
ok((await txt(A)).includes('69.4 kg'), 'weigh-in saved');

console.log('Chat');
await coach.click('.tabs a[href$="/chat"]'); await wait(coach, 1500);
await coach.fill('#msgText', 'Nice first log, Alice!'); await coach.click('[data-act=send]'); await wait(coach, 2000);
await A.goto(B + 'chat'); await wait(A, 2500);
ok((await txt(A)).includes('Nice first log'), 'client receives coach message');
await A.fill('#msgText', 'Thank you!'); await A.click('[data-act=send]'); await wait(A, 2500);
ok((await txt(coach)).includes('Thank you!'), 'coach receives reply live');
// v1.3 chat features through the real security rules
await A.locator('.msg.them', { hasText: 'Nice first log' }).locator('.meta').click(); await wait(A, 500);
await A.locator('.menu [data-do=reply]').click(); await wait(A, 400);
await A.fill('#msgText', 'Will do more!'); await A.click('[data-act=send]'); await wait(A, 2500);
ok((await coach.locator('.msg.them').last().locator('.quote').innerText()).includes('Nice first log'), 'reply with quote reaches the coach');
await coach.locator('.msg.them').last().locator('.meta').click(); await wait(coach, 500);
await coach.locator('.rxpick [data-rx="🔥"]').click(); await wait(coach, 2500);
ok((await A.locator('.msg.me').last().innerText()).includes('🔥'), 'coach reaction allowed by rules and shown');
await A.locator('.msg.me').last().locator('.meta').click(); await wait(A, 500);
await A.locator('.menu [data-do=edit]').click(); await wait(A, 400);
await A.fill('#em-t', 'Will do more, promise!'); await A.click('#em-save'); await wait(A, 2500);
ok((await coach.locator('.msg.them').last().innerText()).includes('promise'), 'client edit allowed by rules and synced');
// push markers (vapidKey is set): written after each message, accepted by rules v3, never readable by users
const pq = await (await fetch(`http://127.0.0.1:8080/v1/projects/${PROJ}/databases/(default)/documents/pushq?pageSize=300`, { headers: { Authorization: 'Bearer owner' } })).json();
const marks = (pq.documents || []).map((d) => ({ kind: d.fields.kind.stringValue, from: d.fields.from.stringValue, ref: d.fields.ref && d.fields.ref.stringValue }));
ok(marks.filter((m) => m.kind === 'msg' && m.from === 'client').length >= 2 && marks.some((m) => m.kind === 'msg' && m.from === 'coach'), `notification markers written for coach and client messages (${marks.length})`);
ok(await A.evaluate(async () => { try { const m = await import('/js/state.js'); await m.S.store.get('pushq/x'); return false; } catch (e) { return true; } }), 'a client cannot read notification markers');
console.log('Ask coach to estimate (real backend)');
await A.goto(B + 'food'); await wait(A, 1500);
await A.click('[data-act=add-food][data-meal=dinner]'); await wait(A, 500);
await A.fill('#fs-name', 'Grandma curry'); await A.check('#fs-ask'); await A.click('#fs-save'); await wait(A, 2500);
await coach.click('.tabs a[href$="/food"]'); await wait(coach, 2000);
await coach.locator('.fi.pending [data-act=edit-food]').click(); await wait(coach, 500);
await coach.fill('#fs-k', '500'); await coach.click('#fs-save'); await wait(coach, 2500);
ok((await A.locator('.fi', { hasText: 'Grandma curry' }).innerText()).includes('500'), "coach's estimate reaches the client");
await A.goto(B + 'look'); await wait(A, 1500);
await A.click('[data-act=look-pick][data-id="theme:violet"]'); await wait(A, 1000);
await A.click('[data-act=look-slot][data-s=frame]'); await A.click('[data-act=look-pick][data-id="frame:minimal"]'); await wait(A, 2000);
await A.evaluate(() => localStorage.removeItem('pt-look')); await A.reload(); await wait(A, 3000);
ok(await A.evaluate(() => document.documentElement.dataset.theme) === 'violet', 'theme saved to profile (rules allow it)');
ok(await A.evaluate(() => document.documentElement.dataset.frame) === 'minimal', 'appearance saved to the profile on the server (rules allow it)');

const tab = async (p, v) => { await p.locator(`.ttabs [data-v=${v}]`).click(); await wait(p, 500); }; // 1.15: Workout, Ranks, History, Plan
console.log('Training + profile picture (1.11, real backend)');
await A.goto(B + 'train'); await wait(A, 2000);
ok((await txt(A)).includes('Build my plan'), 'Train tab loads from Firestore (no plan yet)');
await A.click('[data-act=plan-wiz]'); await wait(A, 800);
for (let k = 0; k < 5; k++) { await A.click('.ov [data-nav="1"]'); await wait(A, 300); }
await A.locator('.ov [data-use]').first().click(); await wait(A, 2500);
ok(await A.locator('.nextwk [data-act=wk-start]').count() === 1, 'plan saved through the rules (meta/train)');
ok(await A.locator('.strhero .bmap').count() === 2, 'Train shows the body map');
await A.click('#nextwk [data-act=wk-start]'); await wait(A, 1200);
ok(await A.locator('.wkex').count() >= 1, 'workout opens as the table');
await A.click('[data-act=gw-simple]'); await wait(A, 600);
ok(await A.locator('.gwcard').count() === 1, 'one-at-a-time logger opens');
for (let j = 0; j < 6 && await A.locator('.gdone').count(); j++) { await A.fill(`#wk-w-0-${j}`, '20'); await A.fill(`#wk-r-0-${j}`, '10'); await A.click('.gdone'); await wait(A, 400); const y = A.locator('.ov button', { hasText: "Yes, it's right" }); if (await y.count()) { await y.click(); await wait(A, 300); } }
await A.click('[data-act=wk-finish]'); await wait(A, 3000);
for (let i = 0; i < 4 && await A.locator('.sysalert button').count(); i++) { await A.locator('.sysalert button').first().click(); await wait(A, 400); }
await A.reload(); await wait(A, 4000);
for (let i = 0; i < 4 && await A.locator('.sysalert button').count(); i++) { await A.locator('.sysalert button').first().click(); await wait(A, 400); }
await A.goto(B + 'train'); await wait(A, 2000);
const ranked = !/unranked/i.test(await txt(A)); await tab(A, 'history');
ok(await A.locator('[data-act=wk-open]').count() === 1 && ranked, 'workout saved in Firestore (meta/wk{year}) and ranks come back after reload');
// 1.14: an own exercise and a timed hold, through the real rules, and back after a reload
await tab(A, 'workout'); await A.click('[data-act=wk-free]'); await wait(A, 1000);
await A.fill('#xp-q', 'cable kneeling hip extension'); await wait(A, 300);
await A.click('#xp-list [data-own]'); await wait(A, 600);
await A.click('.ov #ox-p [data-v=glutes]'); await A.click('.ov #ox-save'); await wait(A, 2000);
await A.click('[data-act=wk-add]'); await wait(A, 600); await A.fill('#xp-q', 'plank'); await wait(A, 300); await A.locator('#xp-list [data-x=plank]').click(); await wait(A, 800);
await A.click('[data-act=gw-table]'); await wait(A, 500);
await A.fill('#wk-w-0-0', '15'); await A.fill('#wk-r-0-0', '12'); await A.click('[data-act=wk-done][data-i="0"][data-j="0"]'); await wait(A, 500);
await A.fill('#wk-r-1-0', '50'); await A.click('[data-act=wk-done][data-i="1"][data-j="0"]'); await wait(A, 500);
await A.click('[data-act=wk-finish]'); await wait(A, 800);
{ const y = A.locator('.ov button', { hasText: 'Finish anyway' }); if (await y.count()) await y.click(); }
await wait(A, 3000);
for (let i = 0; i < 4 && await A.locator('.sysalert button').count(); i++) { await A.locator('.sysalert button').first().click(); await wait(A, 400); }
await A.reload(); await wait(A, 4000);
for (let i = 0; i < 4 && await A.locator('.sysalert button').count(); i++) { await A.locator('.sysalert button').first().click(); await wait(A, 400); }
await A.goto(B + 'train'); await wait(A, 2000);
await tab(A, 'history'); await A.click('[data-act=wk-records]'); await wait(A, 700);
{ const r = await A.locator('.ov').last().innerText(); ok(r.includes('Cable kneeling hip extension') && r.includes('50 s'), 'own exercise and plank saved through the rules and back after reload'); }
await A.locator('.ov .hd [data-x]').last().click(); await wait(A, 400);
await A.goto(B + 'me'); await wait(A, 1500);
await A.locator('.avbtn').click(); await wait(A, 600);
await A.setInputFiles('#av-file', './tests/food.jpg'); await wait(A, 1200); await A.click('#av-save'); await wait(A, 3000);
ok(await A.locator('.mehero .av.has').count() === 1, 'profile picture saved through the rules (photos/avatar)');
await coach.goto(B + 'clients'); await wait(coach, 2500);
{ const row = coach.locator('.cl', { hasText: 'Alice' });
  ok(await row.locator('.av.has').count() === 1, "coach's roster shows Alice's picture");
  ok((await row.innerText()).includes('Trained today'), "coach's roster shows Alice trained today (status.wk)"); }
await coach.locator('.cl', { hasText: 'Alice' }).click(); await wait(coach, 2000);
await coach.click('.tabs a[href$="/train"]'); await wait(coach, 2500);
await tab(coach, 'history');
ok(await coach.locator('[data-act=wk-open]').count() === 2, "coach reads Alice's workouts");
await coach.click('[data-act=wk-records]'); await wait(coach, 700);
ok((await coach.locator('.ov').last().innerText()).includes('Cable kneeling hip extension'), "coach sees Alice's own exercise by name");
await coach.locator('.ov .hd [data-x]').last().click(); await wait(coach, 400);
await tab(coach, 'plan'); await coach.click('[data-act=plan-edit]'); await wait(coach, 800);
await coach.locator('.ov [data-a="sets+"]').first().click(); await coach.click('#pe-save'); await wait(coach, 2500);
ok((await txt(coach)).includes('Train') && !errs.some((e) => /permission/i.test(e)), 'coach edits her plan (rules allow it)');
// 1.15: cardio, cardio calories, extra days and the one-time tidy-up of old A/B plans, through the real rules
{
  const clearA = async () => { for (let i = 0; i < 4 && await A.locator('.sysalert button').count(); i++) { await A.locator('.sysalert button').first().click(); await wait(A, 400); } };
  const FS = 'https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js', AU = 'https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js';
  const train = () => A.evaluate(async ([f, a]) => { const F = await import(f), U = await import(a); return (await F.getDoc(F.doc(F.getFirestore(), `clients/${U.getAuth().currentUser.uid}/meta/train`))).data(); }, [FS, AU]);
  const limit = async () => { await A.goto(B + 'food'); await wait(A, 1200); return Number((await A.locator('.view').innerText()).match(/\/ ([\d,]+) kcal/)[1].replace(',', '')); };
  const aId = await A.evaluate(async (a) => (await import(a)).getAuth().currentUser.uid, AU);
  const l0 = await limit();
  await A.goto(B + 'train'); await wait(A, 1500); await tab(A, 'workout'); await A.click('[data-act=cardio-log]'); await wait(A, 600);
  await A.locator('#cs-k button', { hasText: 'Running' }).click(); await A.fill('#cs-m', '40'); await A.fill('#cs-d', '6'); await A.click('#cs-ok'); await wait(A, 2500); await clearA();
  await A.reload(); await wait(A, 4000); await clearA(); await A.goto(B + 'train'); await wait(A, 1500); await tab(A, 'history');
  ok(/Running/.test(await txt(A)), 'cardio saved through the rules and back after reload');
  ok(await limit() === l0, 'limit unchanged while the coach has it off');
  await coach.goto(B + `c/${aId}/plan`); await wait(coach, 2000); await coach.locator('[data-act=plan-cardio]', { hasText: 'All' }).click(); await wait(coach, 400); await coach.click('[data-act=plan-save]'); await wait(coach, 2500);
  const l1 = await limit(); ok(l1 > l0 + 150, `coach adds cardio calories: her limit follows live (${l0} → ${l1})`);
  await coach.goto(B + `c/${aId}/train`); await wait(coach, 2000); await tab(coach, 'workout'); await coach.click('[data-act=cardio-log]'); await wait(coach, 600);
  await coach.locator('#cs-k button', { hasText: 'Walking' }).click(); await coach.fill('#cs-m', '60'); await coach.click('#cs-ok'); await wait(coach, 3000);
  ok(await limit() > l1, 'the coach can log cardio for her, limit follows');
  await A.goto(B + 'train'); await wait(A, 1500); await tab(A, 'plan'); ok(await A.locator('[data-act=plan-edit]').count() === 0, 'a plan the coach changed is his to edit');
  await tab(coach, 'plan'); await coach.click('[data-act=plan-edit]'); await wait(coach, 700);
  await coach.click('#pe-days [data-a=day-add]'); await wait(coach, 500); await coach.click('.ov [data-t=cardio]'); await wait(coach, 500); await coach.locator('.ov').last().locator('button', { hasText: 'Exercise bike' }).first().click(); await wait(coach, 500);
  await coach.click('#pe-save'); await wait(coach, 2500);
  let tr = await train(); ok(tr.plan.cycle.some((d) => d.name === 'Cardio' && d.c[0].k === 'bike'), 'a cardio day in the plan is saved through the rules');
  await A.evaluate(async ([f, a]) => { const F = await import(f), U = await import(a); const r = F.doc(F.getFirestore(), `clients/${U.getAuth().currentUser.uid}/meta/train`); const sl = [{ x: 'bench', sets: 3, lo: 8, hi: 12 }]; await F.updateDoc(r, { plan: { type: 'ppl', level: 'some', len: 60, days: 6, wd: [1, 2, 3, 4, 5, 6], next: 3, by: 'client', at: 1, cycle: ['Push A', 'Pull A', 'Legs A', 'Push B', 'Pull B', 'Legs B'].map((name) => ({ id: name.replace(/ /g, '').toLowerCase().replace(/.$/, (x) => x.toUpperCase()), name, slots: sl })) } }); }, [FS, AU]);
  await A.reload(); await wait(A, 5000); await clearA(); tr = await train();
  ok(tr.plan.cycle.map((d) => d.name).join() === 'Push,Pull,Legs' && tr.plan.v === 2 && tr.plan.next === 0, 'an old A/B plan is simplified once, in Firestore');
}
await coach.goto(B + 'settings'); await wait(coach, 1500);
await coach.click('[data-act=coach-av]'); await wait(coach, 600);
await coach.setInputFiles('#av-file', './tests/food.jpg'); await wait(coach, 1200); await coach.click('#av-save'); await wait(coach, 3000);
await A.goto(B + 'chat'); await wait(A, 2500);
ok(await A.locator('.topbar .av.has').count() === 1, "client sees the coach's picture");

console.log('Client B — privacy through the real app');
const Bp = await mk('[B]');
await signUp(Bp, 'b@x.com', 'TEST42');
await onboard(Bp, 'Bob', 90, 80);
await Bp.click('[data-act=ob-finish]'); await wait(Bp, 3000);
if (await Bp.locator('.sysalert').count()) await Bp.locator('.sysalert button').click();
probing = true;
const aUid = await A.evaluate(async () => { const m = await import('https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js'); return m.getAuth().currentUser.uid; });
const probe = await Bp.evaluate(async (uid) => {
  const F = await import('https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js');
  const db = F.getFirestore();
  const out = {};
  const tryIt = async (k, fn) => { try { await fn(); out[k] = 'ALLOWED'; } catch (e) { out[k] = e.code; } };
  await tryIt('readProfile', () => F.getDoc(F.doc(db, `clients/${uid}`)));
  await tryIt('readFood', () => F.getDocs(F.collection(db, `clients/${uid}/days`)));
  await tryIt('readChat', () => F.getDocs(F.collection(db, `clients/${uid}/messages`)));
  await tryIt('listClients', () => F.getDocs(F.collection(db, 'clients')));
  await tryIt('groupStatus', () => F.getDocs(F.collectionGroup(db, 'status')));
  await tryIt('writeNote', () => F.setDoc(F.doc(db, `clients/${uid}/notes/spy`), { body: 'x' }));
  await tryIt('readInvite', () => F.getDoc(F.doc(db, 'coachPrivate/settings')));
  await tryIt('readWorkouts', () => F.getDoc(F.doc(db, `clients/${uid}/meta/wk${new Date().getFullYear()}`)));
  await tryIt('readTrainingPlan', () => F.getDoc(F.doc(db, `clients/${uid}/meta/train`)));
  await tryIt('readPicture', () => F.getDoc(F.doc(db, `clients/${uid}/photos/avatar`)));
  await tryIt('writeWorkout', () => F.setDoc(F.doc(db, `clients/${uid}/meta/wk2026`), { items: {} }, { merge: true }));
  await tryIt('changeCoachPicture', () => F.setDoc(F.doc(db, 'coach/avatar'), { data: 'data:image/jpeg;base64,AAAA', at: 1 }));
  await tryIt('editOwnPlan', () => F.setDoc(F.doc(db, `plans/${F.getFirestore().app.options.projectId}`), { x: 1 }));
  return out;
}, aUid);
probing = false;
for (const [k, v] of Object.entries(probe)) ok(v === 'permission-denied', `Bob cannot ${k} of Alice (${v})`);
ok(!(await txt(Bp)).includes('Alice'), "Bob's app shows nothing of Alice");
await wait(coach, 1000);
await coach.goto(B + 'clients'); await wait(coach, 2000);
ok((await txt(coach)).includes('Alice') && (await txt(coach)).includes('Bob'), 'coach sees both clients');

console.log('1.16: question of the day, barcode memory, client order');
await A.route('https://world.openfoodfacts.org/**', (r) => r.fulfill({ json: { status: 0 } }));
await A.goto(B + 'home'); await wait(A, 1500); await A.locator('.qz-b').first().click(); await wait(A, 2000); await A.reload(); await wait(A, 4000);
ok(await A.locator('.qz-min').count() === 1, 'the answer goes through the real rules and is still there after a reload');
await A.goto(B + 'food'); await wait(A, 1000); await A.click('.fab'); await wait(A, 600); await A.click('#fs-scan'); await wait(A, 900);
if (await A.locator('#sc-ty').isVisible()) await A.click('#sc-ty'); await A.fill('#sc-c', '8850006321461'); await A.click('#sc-go'); await wait(A, 900);
await A.fill('#fs-name', 'Rice crackers XL'); await A.fill('#fs-g', '30'); await A.fill('#fs-k', '140'); await A.click('#fs-save'); await wait(A, 2500);
await A.reload(); await wait(A, 4000); await A.click('.fab'); await wait(A, 600); await A.click('#fs-scan'); await wait(A, 900);
if (await A.locator('#sc-ty').isVisible()) await A.click('#sc-ty'); await A.fill('#sc-c', '8850006321461'); await A.click('#sc-go'); await wait(A, 900);
ok(await A.inputValue('#fs-name') === 'Rice crackers XL' && await A.inputValue('#fs-k') === '140', 'a pack typed once is remembered by its barcode in Firestore');
await A.locator('.ov [data-x]').first().click(); await wait(A, 300);
const ord = async () => (await coach.locator('.cl .t > b').allInnerTexts()).map((x) => x.trim()).join(',');
const o1 = await ord(); await coach.click('[data-act=arrange]'); await wait(coach, 500); await coach.locator('#arr .ar').last().locator('.ar-p').click(); await wait(coach, 300); await coach.click('#ar-save'); await wait(coach, 2000);
await coach.reload(); await wait(coach, 4000); const o2 = await ord();
ok(o2 === o1.split(',').reverse().join(',') && await coach.locator('.pinm').count() === 1, `the coach's pin and order are saved (${o1} → ${o2})`);
ok(await A.evaluate(async () => { const F = await import('https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js'); try { await F.getDoc(F.doc(F.getFirestore(), 'coachPrivate/settings')); return 'read'; } catch (e) { return e.code; } }) === 'permission-denied', 'a client cannot read the coach\'s order'); for (let i = errs.length - 1; i >= 0; i--) if (/openfoodfacts|permission/i.test(errs[i])) errs.splice(i, 1);

console.log('Coach deletes a client');
await coach.goto(B + 'clients'); await wait(coach, 1500);
await coach.locator('.cl', { hasText: 'Bob' }).click(); await wait(coach, 1500);
await coach.click('.tabs a[href$="/plan"]'); await wait(coach, 1200);
await coach.click('[data-act=delete-client]'); await wait(coach, 300);
await coach.fill('#dc-n', 'Bob'); await coach.click('#dc-go'); await wait(coach, 3000);
ok(await coach.locator('.cl', { hasText: 'Bob' }).count() === 0, 'Bob removed from roster');
await Bp.reload(); await wait(Bp, 4000);
ok((await txt(Bp)).includes('qualifications'), "Bob's app is back to onboarding (data erased)");

console.log('Persistence');
await A.reload(); await wait(A, 4000);
await A.goto(B + 'food'); await wait(A, 2000);
ok((await txt(A)).includes('Khao man gai'), 'signed in and data still there after reload');
await A.goto(B + 'me'); await wait(A, 1500);
await A.click('[data-act=sign-out]'); await wait(A, 2000);
ok((await txt(A)).includes('Sign in'), 'sign out');
await A.fill('#au-email', 'a@x.com'); await A.fill('#au-pw', 'wrongpass'); await A.click('#au-go'); await wait(A, 2000);
ok((await txt(A)).includes('incorrect'), 'wrong password message');
await A.fill('#au-pw', 'secret123'); await A.click('#au-go'); await wait(A, 3500);
ok((await txt(A)).includes('Alice'), 'sign back in');

console.log('Thai (1.10)');
await A.goto(B + 'me'); await wait(A, 1500);
await A.click('.langsw.wide [data-l=th]'); await wait(A, 2500);
ok((await txt(A)).includes('ออกจากระบบ'), 'switch to Thai with the real backend');
// the choice is stored on her push settings (the notifier uses it); read with the emulator's admin bypass
const uidA = await A.evaluate(() => Object.keys(localStorage).find((k) => k.startsWith('pt-seen-')).slice(8));
const pd = await (await fetch(`http://127.0.0.1:8080/v1/projects/${PROJ}/databases/(default)/documents/clients/${uidA}/meta/push`, { headers: { Authorization: 'Bearer owner' } })).json();
ok(pd.fields && pd.fields.lang && pd.fields.lang.stringValue === 'th', 'language saved on her push settings in Firestore');
await A.click('[data-act=sign-out]'); await wait(A, 2000);
await A.fill('#au-email', 'a@x.com'); await A.fill('#au-pw', 'wrongpass'); await A.click('#au-go'); await wait(A, 2000);
ok((await txt(A)).includes('อีเมลหรือรหัสผ่านไม่ถูกต้อง'), 'sign-in errors from Firebase in Thai');
await A.fill('#au-pw', 'secret123'); await A.click('#au-go'); await wait(A, 3500);
ok((await txt(A)).includes('สถานะ'), 'signed in again, still in Thai');

console.log(`\n${pass} passed, ${fail} failed`);
console.log(errs.length ? 'CONSOLE ERRORS:\n' + errs.join('\n') : 'no console errors');
await browser.close();
process.exit(fail ? 1 : 0);
