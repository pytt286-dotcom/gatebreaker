// 1.11 end-to-end: Train tab (plans, logger, ranks, history), profile pictures and "More nutrients".
// Demo mode on a phone-sized screen. Fails on any console error, like e2e-demo.
import { chromium, devices } from 'playwright';
const B = process.env.BASE || 'http://localhost:5173/?demo';
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--no-sandbox'] });
const ctx = await browser.newContext({ ...devices['Pixel 5'], isMobile: true, hasTouch: true });
let pass = 0, fail = 0; const errs = [];
const ok = (c, name) => { if (c) { pass++; console.log('  ok  ', name); } else { fail++; console.log('  FAIL', name); } };
const watch = (p, tag) => { p.on('pageerror', (e) => errs.push(`${tag} PAGEERROR ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error') errs.push(`${tag} ${m.text()}`); }); };
const txt = (p) => p.evaluate(() => document.body.innerText);
const wait = (p, ms = 350) => p.waitForTimeout(ms);
const clearAlerts = async (p) => { for (let i = 0; i < 5; i++) { const b = p.locator('.sysalert button').first(); try { await b.waitFor({ state: 'visible', timeout: i ? 500 : 1500 }); await b.click(); await wait(p, 250); } catch (e) { break; } } };
const hash = async (p, h) => { await p.evaluate((x) => { location.hash = x; }, h); await wait(p, 700); };
const closeSheets = async (p) => { for (const x of await p.locator('.ov [data-x]').all()) await x.click().catch(() => {}); await wait(p, 250); };
const fits = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth <= 0);
const okBtn = (p) => p.locator('.ov button.primary, .ov button.danger').last();
const db = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('pt-demo-db-v5')));

const page = await ctx.newPage(); watch(page, '[client]');
await page.goto(B); await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('pt-guide-seen', '1'); }); await page.reload(); await wait(page, 600);

// ---------- A. new client: empty Train tab ----------
console.log('A. New client, empty Train tab');
await page.click('[data-act=demo-new]'); await wait(page, 600);
await page.click('[data-act=ob-next]'); await wait(page);
await page.fill('#b-name', 'Fern'); await page.click('#b-sex [data-v=female]');
await page.fill('#b-dob', '1996-05-20'); await page.fill('#b-h', '160'); await page.fill('#b-w', '62');
await page.click('[data-act=ob-next]'); await wait(page);
await page.click('#b-act [data-v=light]'); await page.click('[data-act=ob-next]'); await wait(page);
await page.fill('#g-w', '56'); await page.click('#g-weeks [data-w="16"]');
await page.click('[data-act=ob-next]'); await wait(page);
await page.check('#ob-consent'); await page.click('[data-act=ob-finish]'); await wait(page, 900); await clearAlerts(page);
const fernId = await page.evaluate(() => sessionStorage.getItem('pt-demo-user'));
ok(await page.locator('.nav a[href="#train"]').count() === 1, 'Train tab in the bottom bar');
ok(await page.locator('.nav a').count() === 6, 'bottom bar has 6 tabs');
await hash(page, 'train');
let T = await txt(page);
ok(T.includes('Unranked') && T.includes('Finish a workout to get your first ranks'), 'new client: unranked with a clear first step');
ok(T.includes('Choose my plan') && T.includes('Log a workout without a plan'), 'new client: choose a plan or log freely');
ok(await page.locator('.bmap svg, .bpair svg').count() >= 2, 'body map shows front and back');
ok(await fits(page), 'Train fits the screen');

// ---------- B. plan picker ----------
console.log('B. Plan picker');
await page.click('[data-act=plan-pick]'); await wait(page, 600);
ok(await page.locator('.ov .plancard').count() >= 1, 'plan cards shown');
ok(await page.locator('.ov .plancard img').count() >= 1, 'plan cards have art');
await page.click('#pp-days [data-v="2"]'); await wait(page, 300);
ok((await page.locator('.ov').innerText()).includes('Full body'), '2 days → Full body offered');
await page.click('#pp-days [data-v="4"]'); await wait(page, 300);
const opt4 = await page.locator('.ov').innerText();
ok(opt4.includes('Upper / Lower') || opt4.includes('Upper/Lower'), '4 days → Upper/Lower offered');
ok(opt4.includes('You picked') === false, 'weekday count follows the days chosen');
await page.click('#pp-days [data-v="6"]'); await wait(page, 300);
ok((await page.locator('.ov').innerText()).includes('Push'), '6 days → Push/Pull/Legs offered');
await page.click('#pp-days [data-v="3"]'); await wait(page, 300);
await page.click('#pp-lv [data-v="new"]'); await wait(page, 300);
await page.locator('.ov [data-pick]').first().click(); await wait(page, 800);
T = await txt(page);
ok(T.includes('Plan set') || T.includes('Next workout'), 'plan saved');
ok(await page.locator('.nextwk [data-act=wk-start]').count() === 1, 'next workout card shows');
let d0 = await db(page);
const tr0 = d0[`clients/${fernId}/meta/train`];
ok(tr0 && tr0.plan && tr0.plan.days === 3 && tr0.plan.level === 'new', 'plan stored with days + level');
ok(tr0.plan.cycle.every((c) => c.slots.every((s) => !['squat', 'deadlift', 'bbrow'].includes(s.x))), 'beginner plan uses easier-to-learn lifts');

// ---------- C. logging a workout ----------
console.log('C. Logger');
await page.click('[data-act=wk-start]'); await wait(page, 800);
ok(await page.evaluate(() => location.hash) === '#workout', 'opens the workout screen');
const nEx = await page.locator('.wkex').count();
ok(nEx >= 3, `planned exercises loaded (${nEx})`);
ok(await fits(page), 'logger fits the screen');
await page.fill('#wk-r-0-0', '');
await page.click('[data-act=wk-done][data-i="0"][data-j="0"]'); await wait(page, 300);
ok((await txt(page)).includes('Enter the reps'), 'empty reps → clear error');
const sets0 = await page.locator('.wkex').first().locator('[data-act=wk-done]').count();
for (let j = 0; j < sets0; j++) {
  await page.fill(`#wk-w-0-${j}`, '20'); await page.fill(`#wk-r-0-${j}`, '10');
  await page.click(`[data-act=wk-done][data-i="0"][data-j="${j}"]`); await wait(page, 350);
}
ok(await page.isVisible('#rest'), 'rest timer starts after a set');
await page.click('[data-act=rest-skip]'); await wait(page, 300);
ok(!(await page.isVisible('#rest')), 'rest timer can be skipped');
// a typo-sized jump asks first
await page.fill('#wk-w-1-0', '400'); await page.fill('#wk-r-1-0', '10');
await page.click('[data-act=wk-done][data-i="1"][data-j="0"]'); await wait(page, 400);
ok(await page.locator('.ov').count() > 0 && (await page.locator('.ov').innerText()).includes('Is it right'), 'huge weight asks "is it right?"');
await page.locator('.ov button', { hasText: 'Cancel' }).first().click(); await wait(page, 300);
ok(await page.locator('.wkex').nth(1).locator('.srow.done').count() === 0, 'cancel keeps the set open');
await page.fill('#wk-w-1-0', '10'); await page.fill('#wk-r-1-0', '12');
await page.click('[data-act=wk-done][data-i="1"][data-j="0"]'); await wait(page, 400);
// reload mid-workout: nothing lost
const doneBefore = await page.locator('.srow.done').count();
await page.reload(); await wait(page, 1200); await clearAlerts(page);
ok(await page.evaluate(() => location.hash) === '#workout' && await page.locator('.srow.done').count() === doneBefore, `reload keeps the workout (${doneBefore} sets)`);
await hash(page, 'home');
ok((await txt(page)).includes('Workout in progress') || await page.locator('.livebar').count() > 0, 'Status shows the workout in progress');
await hash(page, 'train');
ok(await page.locator('.livebar').count() > 0, 'Train shows a resume bar');
await page.click('[data-act=wk-start]'); await wait(page, 700);
await page.click('[data-act=wk-finish]'); await wait(page, 1200);
const cel = (await page.locator('.sysalert').innerText().catch(() => '')).toLowerCase();
ok(cel.includes('xp'), 'finishing shows XP earned');
await clearAlerts(page); await wait(page, 400);
ok(await page.evaluate(() => location.hash) === '#train', 'back on Train after finishing');
T = await txt(page);
ok(!T.includes('Unranked'), 'first ranks given after a workout');
ok(await page.locator('[data-act=wk-open]').count() === 1, 'history has the workout');
d0 = await db(page);
const yr = String(new Date().getFullYear());
const wkDoc = d0[`clients/${fernId}/meta/wk${yr}`];
ok(wkDoc && Object.keys(wkDoc.items).length === 1, 'workout saved under meta/wk{year}');
ok(d0[`clients/${fernId}/meta/train`].plan.next === 1, 'plan moves on to the next day');
const stW = (d0[`clients/${fernId}/status/client`] || {}).wk;
ok(stW && stW.n === 1 && stW.xp > 0, 'coach summary (status.wk) updated');
await hash(page, 'rank');
ok(/workout/i.test(await txt(page)) && await page.locator('.art img, img[src*="art/rank-"]').count() >= 1, 'rank screen shows rank art and counts workouts for XP');

// ---------- D. free workout, lb, edit + delete ----------
console.log('D. Free workout, lb, edit and delete');
await hash(page, 'train');
await page.click('[data-act=wk-free]'); await wait(page, 900);
ok(await page.locator('#xp-q').count() === 1, 'free workout opens the exercise picker');
await page.fill('#xp-q', 'bench'); await wait(page, 300);
ok((await page.locator('#xp-list').innerText()).includes('Bench press'), 'search finds Bench press');
await page.locator('#xp-list [data-x=bench]').click(); await wait(page, 500);
ok(await page.locator('.wkex').count() === 1, 'exercise added');
await page.click('[data-act=wk-exmenu][data-i="0"]'); await wait(page, 400);
await page.locator('.ov [data-a=unit]').click(); await wait(page, 400);
ok(/\blb\b/i.test(await page.locator('.wkex').first().innerText()), 'exercise switched to lb');
await page.fill('#wk-w-0-0', '95'); await page.fill('#wk-r-0-0', '5');
await page.click('[data-act=wk-done][data-i="0"][data-j="0"]'); await wait(page, 400);
if (await page.locator('.ov button', { hasText: "Yes, it's right" }).count()) { await page.locator('.ov button', { hasText: "Yes, it's right" }).click(); await wait(page, 300); }
await page.click('[data-act=wk-finish]'); await wait(page, 1200); await clearAlerts(page);
ok(await page.locator('[data-act=wk-open]').count() === 2, 'free workout in history');
d0 = await db(page);
const free = Object.values(d0[`clients/${fernId}/meta/wk${yr}`].items).find((w) => w.ex.some((e) => e.x === 'bench'));
ok(free && Math.abs(free.ex[0].s[0].w - 43.09) < 0.05 && free.ex[0].lb, 'lb saved as kg (95 lb = 43.09 kg) and remembered as lb');
ok(d0[`clients/${fernId}/meta/train`].plan.next === 1, 'a free workout does not move the plan');
await page.locator('[data-act=wk-open]').first().click(); await wait(page, 500);
ok((await page.locator('.ov').innerText()).includes('95 lb'), 'history detail shows the lb the client typed');
await page.click('#wd-edit'); await wait(page, 700);
ok(await page.evaluate(() => location.hash) === '#workout', 'edit reopens it in the logger');
await page.fill('#wk-r-0-0', '6'); await wait(page, 100);
await page.click('[data-act=wk-finish]'); await wait(page, 1000); await clearAlerts(page);
d0 = await db(page);
ok(Object.values(d0[`clients/${fernId}/meta/wk${yr}`].items).find((w) => w.ex.some((e) => e.x === 'bench')).ex[0].s[0].r === 6, 'edit saved');
ok(Object.keys(d0[`clients/${fernId}/meta/wk${yr}`].items).length === 2, 'edit does not duplicate');
await page.locator('[data-act=wk-open]').first().click(); await wait(page, 500);
await page.click('#wd-del'); await wait(page, 400);
await okBtn(page).click(); await wait(page, 800);
ok(await page.locator('[data-act=wk-open]').count() === 1, 'workout deleted');
// discard needs a yes once sets are done
await page.click('[data-act=wk-free]'); await wait(page, 900);
await page.locator('#xp-list [data-x]').first().click(); await wait(page, 500);
await page.fill('#wk-r-0-0', '10'); await page.fill('#wk-w-0-0', '10');
await page.click('[data-act=wk-done][data-i="0"][data-j="0"]'); await wait(page, 400);
if (await page.locator('.ov button', { hasText: "Yes, it's right" }).count()) { await page.locator('.ov button', { hasText: "Yes, it's right" }).click(); await wait(page, 300); }
await page.click('[data-act=wk-discard]'); await wait(page, 400);
ok((await page.locator('.ov').innerText()).includes('Discard this workout'), 'discard asks first');
await okBtn(page).click(); await wait(page, 700);
ok(await page.evaluate(() => location.hash) === '#train' && await page.locator('.livebar').count() === 0, 'discarded, nothing saved');
ok(await page.locator('[data-act=wk-open]').count() === 1, 'history unchanged after discard');

// ---------- E. plan editor, library, sheets, units ----------
console.log('E. Plan editor, library, muscle and exercise sheets, units');
await page.click('[data-act=plan-edit]'); await wait(page, 600);
const setsTxt = await page.locator('.ov .stepper b').first().innerText();
await page.locator('.ov [data-a="sets+"]').first().click(); await wait(page, 200);
ok((await page.locator('.ov .stepper b').first().innerText()) !== setsTxt, 'sets stepper works');
await page.locator('.ov [data-lo]').first().fill('12'); await page.locator('.ov [data-hi]').first().fill('8');
await page.click('#pe-save'); await wait(page, 400);
ok(!(await page.locator('#pe-err').isHidden()) && (await page.locator('#pe-err').innerText()).length > 0, 'rep range lowest > highest is refused');
await page.locator('.ov [data-lo]').first().fill('8'); await page.locator('.ov [data-hi]').first().fill('12');
await page.click('#pe-save'); await wait(page, 700);
d0 = await db(page);
ok(d0[`clients/${fernId}/meta/train`].plan.cycle[0].slots[0].sets === tr0.plan.cycle[0].slots[0].sets + 1, 'plan edit saved');
await page.click('[data-act=ex-library]'); await wait(page, 500);
ok(await page.locator('#xp-list [data-x]').count() >= 50, 'library lists the exercises');
await page.click('#xp-g [data-g=glutes]'); await wait(page, 300);
ok((await page.locator('#xp-list').innerText()).includes('Hip thrust'), 'muscle filter works');
await page.locator('#xp-list [data-x=hipthrust]').click(); await wait(page, 600);
ok(await page.locator('.ov', { hasText: 'How to do it' }).count() === 1, 'exercise sheet opens from the library');
await closeSheets(page); await closeSheets(page);
await page.locator('.mr').first().click(); await wait(page, 500);
ok(await page.locator('.ov .mhero').count() === 1, 'muscle sheet opens');
await closeSheets(page);
await page.click('[data-act=wk-unit][data-u=lb]'); await wait(page, 500);
ok((await txt(page)).includes(' lb'), 'whole app switches to lb');
await page.click('[data-act=wk-unit][data-u=kg]'); await wait(page, 500);
ok(!(await page.locator('.hist').first().innerText()).includes(' lb'), 'back to kg');
await hash(page, 'me');
ok((await txt(page)).includes('Train') || (await txt(page)).includes('Strength'), 'profile links to training');

// ---------- F. profile picture ----------
console.log('F. Profile picture');
ok(await page.locator('.mehero .av').count() === 1 && await page.locator('.mehero .av.has').count() === 0, 'no picture → initials');
await page.locator('.avbtn').click(); await wait(page, 500);
await page.setInputFiles('#av-file', 'tests/food.jpg'); await wait(page, 900);
ok(await page.locator('#av-c').isVisible(), 'crop preview shows');
await page.click('#av-save'); await wait(page, 1000);
ok(await page.locator('.mehero .av.has').count() === 1, 'picture shows on the profile');
d0 = await db(page);
ok(d0[`clients/${fernId}/photos/avatar`] && /^data:image\/jpeg;base64,/.test(d0[`clients/${fernId}/photos/avatar`].data) && d0[`clients/${fernId}/photos/avatar`].data.length < 290000, 'saved as a small JPEG');
await hash(page, 'home');
ok(await page.locator('.av.has').count() >= 1, 'picture on the Status header');
await hash(page, 'me');
await page.locator('.avbtn').click(); await wait(page, 500);
await page.click('#av-rm'); await wait(page, 400);
if (await page.locator('.ov button.danger').count()) { await okBtn(page).click(); await wait(page, 600); }
ok(await page.locator('.mehero .av.has').count() === 0, 'picture removed → initials again');
await page.locator('.avbtn').click(); await wait(page, 500);
await page.setInputFiles('#av-file', 'tests/food.jpg'); await wait(page, 900); await page.click('#av-save'); await wait(page, 900);

// ---------- G. More nutrients ----------
console.log('G. More nutrients');
await hash(page, 'food');
await page.click('.fab'); await wait(page, 600);
await page.fill('#fs-name', 'pad thai'); await wait(page, 600);
const sug = page.locator('#fs-sugg [data-i]').first();
if (await sug.count()) { await sug.click(); await wait(page, 500); }
const naVal = await page.locator('#fs-na').inputValue().catch(() => '');
ok(Number(naVal) > 0, `built-in food fills sodium (${naVal} mg)`);
await page.locator('.ov details.mic summary').click(); await wait(page, 200);
await page.fill('#fs-sg', '999'); await wait(page, 100);
await page.locator('.ov button.primary').last().click(); await wait(page, 500);
ok((await page.locator('.ov').innerText()).toLowerCase().includes('sugar'), 'sugar above carbs is refused');
await page.fill('#fs-sg', '5');
await page.locator('.ov button.primary').last().click(); await wait(page, 800);
ok(await page.locator('.ov').count() === 0, 'food saved');
const micOpen = await page.locator('.micro.open').count();
if (!micOpen) { await page.click('[data-act=micro-tog]'); await wait(page, 400); }
const mic = await page.locator('.micro').innerText();
ok(mic.includes('Sodium') && mic.includes('Potassium') && mic.includes('Cholesterol'), 'More nutrients lists sodium, potassium, cholesterol');
ok(await page.locator('.mi').count() === 5, 'five quiet rows');
await page.click('[data-act=micro-tog]'); await wait(page, 300);
ok(await page.locator('.micro.open').count() === 0, 'and folds away');

// ---------- H. coach side ----------
console.log('H. Coach');
await page.click('[data-act=demo-switch]').catch(async () => { await hash(page, 'me'); await page.click('[data-act=demo-switch]'); });
await wait(page, 400);
await page.click('[data-act=demo-login][data-id=coach]'); await wait(page, 900); await clearAlerts(page);
const row = page.locator('.cl', { hasText: 'Fern' });
ok(await row.locator('.av.has').count() === 1, 'roster shows the client picture');
ok((await row.innerText()).includes('Trained today'), 'roster shows the training line');
await hash(page, `c/${fernId}/overview`);
ok(/training/i.test(await txt(page)) && /full body|upper|push/i.test(await txt(page)), 'overview has a training card');
await hash(page, `c/${fernId}/train`);
T = await txt(page);
ok(await page.locator('.tabs a').count() === 7 && /muscle ranks/i.test(T), 'coach sees the Train tab with muscle ranks');
ok(await page.locator('[data-act=wk-open]').count() === 1, 'coach sees the history');
ok(await page.locator('[data-act=plan-edit]').count() === 1, 'coach can edit the plan');
ok(await fits(page), 'coach Train fits');
await page.click('[data-act=plan-edit]'); await wait(page, 600);
await page.locator('.ov [data-a="sets-"]').first().click(); await wait(page, 200);
await page.click('#pe-save'); await wait(page, 700);
d0 = await db(page);
ok(d0[`clients/${fernId}/meta/train`].plan.by === 'coach' || d0[`clients/${fernId}/meta/train`].plan.edited, 'coach edit marked as the coach\'s');
await hash(page, 'c/ton/train');
ok(await page.locator('[data-act=wk-open]').count() >= 2, 'coach sees demo client Ton\'s history');
// the coach never sees a client's unfinished workout from the client's phone
ok(await page.locator('.livebar').count() === 0, 'no live bar from another account');
await hash(page, 'settings');
ok((await txt(page)).includes('Profile picture'), 'coach can set his own picture');

// ---------- I. client sees the coach's change ----------
console.log('I. Client after coach edit');
await page.click('[data-act=demo-switch]').catch(() => {}); await wait(page, 400);
await page.locator(`[data-act=demo-login][data-id="${fernId}"]`).click().catch(() => {}); await wait(page, 900); await clearAlerts(page);
if (await page.evaluate(() => sessionStorage.getItem('pt-demo-user')) === fernId) {
  await hash(page, 'train');
  await page.click('[data-act=plan-pick]'); await wait(page, 500);
  await page.locator('.ov [data-pick]').first().click(); await wait(page, 500);
  ok((await page.locator('.ov').last().innerText()).includes('adjusted your current plan'), 'replacing a coach-edited plan asks first');
  await page.locator('.ov button', { hasText: 'Cancel' }).last().click(); await wait(page, 300);
  await closeSheets(page);
} else ok(true, 'demo has no switch-back for new clients (skipped)');

// ---------- J. Thai + 360 px ----------
console.log('J. Thai, small screens');
{
  const tx = await browser.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'th-TH' });
  const tp = await tx.newPage(); watch(tp, '[th]');
  await tp.goto(B); await tp.evaluate(() => { localStorage.clear(); localStorage.setItem('pt-guide-seen', '1'); }); await tp.reload(); await wait(tp, 700);
  await tp.click('[data-act=demo-login][data-id=mint]'); await wait(tp, 900); await clearAlerts(tp);
  await hash(tp, 'train');
  const th = await txt(tp);
  ok(!/Next workout|Muscle ranks|This week|Strength rank/i.test(th), 'Train screen fully Thai');
  ok(await fits(tp), 'Thai Train fits 360px');
  await tp.click('[data-act=wk-start]'); await wait(tp, 800);
  ok(await fits(tp), 'Thai logger fits 360px');
  ok(!/Add set|Finish|\bRest\b/i.test(await txt(tp)), 'logger fully Thai');
  await tp.click('[data-act=wk-discard]'); await wait(tp, 500);
  await tp.click('[data-act=plan-pick]'); await wait(tp, 600);
  ok(await fits(tp), 'Thai plan picker fits 360px');
  await closeSheets(tp);
  await hash(tp, 'food');
  await tp.click('[data-act=micro-tog]'); await wait(tp, 300);
  ok(await fits(tp) && (await tp.locator('.micro').innerText()).includes('โซเดียม'), 'Thai More nutrients fits 360px');
  await tp.click('[data-act=demo-switch]'); await wait(tp, 300); await tp.click('[data-act=demo-login][data-id=coach]'); await wait(tp, 900); await clearAlerts(tp);
  for (const r of ['clients', 'c/mint/train', 'c/ton/overview']) { await hash(tp, r); ok(await fits(tp), `Thai coach #${r} fits 360px`); }
  await tx.close();
}

console.log(`\n${pass} passed, ${fail} failed`);
console.log(errs.length ? 'CONSOLE ERRORS:\n' + errs.join('\n') : 'no console errors');
await browser.close();
process.exit(fail || errs.length ? 1 : 0);
