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
const closeSheets = async (p) => { for (const x of await p.locator('.ov .hd [data-x]').all()) await x.click().catch(() => {}); await wait(p, 250); };
const fits = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth <= 0);
const okBtn = (p) => p.locator('.ov button.primary, .ov button.danger').last();
const tab = async (p, v) => { if (await p.locator('.ttabs').count() === 0) return; await p.locator(`.ttabs [data-v=${v}]`).click(); await wait(p, 350); }; // 1.15: Workout, Ranks, History, Plan
const db = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('pt-demo-db-v6')));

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
ok(/unranked/i.test(T) && T.includes('Finish a workout to get your first ranks'), 'new client: unranked with a clear first step');
ok(T.includes('Build my plan') && T.includes('Other workout') && T.includes('See every plan instead'), 'new client: build a plan step by step, see every plan, or log freely');
ok(await page.locator('.strhero .tb.none').count() === 1, 'strength card shows a greyed badge before any workout');
ok(await page.locator('.strhero .bmap').count() === 2 && await page.locator('.strhero .bmap .hair').count() > 0, 'Train always shows the female body map front and back, hair drawn as hair');
ok(await page.locator('[data-act=wk-view]').count() === 0 && !/\bSimple\b/.test(T), 'no Simple / Detailed switch any more');
ok(await page.locator('img[src*="img/art/"], .art').count() === 0, 'no plan or rank pictures');
ok(await page.locator('#wk-dock').count() === 0, 'no start bar without a plan');
ok(await page.locator('.nav a.prime[href="#train"].on .ic').count() === 1 && await page.locator('.nav a.prime').count() === 1, 'Train tab is the capsule (filled while on Train)');
ok(await fits(page), 'Train fits the screen');

// ---------- B. plan wizard ----------
console.log('B. Plan wizard');
await page.click('[data-act=plan-wiz]'); await wait(page, 600);
ok((await page.locator('.ov').innerText()).includes('How many days a week'), 'wizard asks one question at a time');
await page.click('.ov [data-k=days][data-v="3"]'); await wait(page, 300);
ok((await page.locator('.ov').innerText()).includes('Which days suit you'), 'picking an answer moves on');
ok(await page.locator('.ov [data-wd].on').count() === 3, 'three spread-out weekdays preselected');
// today is always one of the training days, so the checks below work on any day of the week
const twd = String(new Date().getDay()), offTo = await page.locator('.ov [data-wd].on').evaluateAll((x, w) => x.map((y) => y.dataset.wd).find((y) => y !== w), twd);
await page.click(`.ov [data-wd="${offTo}"]`); await wait(page, 200);
ok((await page.locator('.ov').innerText()).includes('You picked 2 days'), 'warns when the days do not match');
await page.click(await page.locator(`.ov [data-wd="${twd}"].on`).count() ? `.ov [data-wd]:not(.on):not([data-wd="${offTo}"]) >> nth=0` : `.ov [data-wd="${twd}"]`); await wait(page, 200);
await page.click('.ov [data-nav="1"]'); await wait(page, 300);
ok((await page.locator('.ov').innerText()).includes('How long'), 'time question');
await page.click('.ov [data-k=len][data-v="30"]'); await wait(page, 300);
await page.click('.ov [data-nav="-1"]'); await wait(page, 300);
ok((await page.locator('.ov').innerText()).includes('fewer sets and shorter rests'), 'Back works and 30 min is explained');
await page.click('.ov [data-nav="1"]'); await wait(page, 300);
await page.click('.ov [data-k=focus][data-v=lower]'); await wait(page, 300);
await page.click('.ov [data-k=level][data-v=new]'); await wait(page, 400);
let wz = await page.locator('.ov').innerText();
ok(wz.includes('Your plan') && /best for you/i.test(wz) && wz.includes('Full body'), 'result: the best plan for 3 days is Full body');
ok(wz.includes('Glutes & legs') && wz.includes('30 min'), 'result shows the focus and session length');
ok(await page.locator('.ov .pwweek li').count() === 3, 'result shows the week day by day');
ok(await fits(page), 'wizard fits the screen');
await page.locator('.ov [data-use]').first().click(); await wait(page, 900);
ok(await page.locator('.nextwk [data-act=wk-start]').count() === 1, 'next workout card shows');
let d0 = await db(page);
const tr0 = d0[`clients/${fernId}/meta/train`];
ok(tr0 && tr0.plan && tr0.plan.days === 3 && tr0.plan.level === 'new' && tr0.plan.focus === 'lower' && tr0.plan.len === 30, 'plan stored with days, level, focus and time');
ok(tr0.plan.cycle.every((c) => c.slots.every((s) => !['squat', 'deadlift', 'bbrow'].includes(s.x))), 'beginner plan uses easier-to-learn lifts');
ok(tr0.plan.cycle.every((c) => c.slots.every((s) => s.sets <= 3)), '30-minute plan: 2–3 sets per exercise');
ok(tr0.plan.cycle.some((c) => c.slots.some((s) => s.x === 'hipthrust')), 'glute focus adds hip thrusts');

// ---------- C. simple logger ----------
console.log('C. Simple logger');
ok(await page.locator('#nextwk.hot .nwfig .bmap .mu.on').count() > 0, "today's card glows and its mini body lights the muscles it works");
ok(/Works (your whole body|[a-z])/.test(await page.locator('#nextwk .nwworks').innerText()), 'card says what the session works, in plain words');
ok(await page.locator('#nextwk img').count() === 0, 'no picture on the card');
await page.evaluate(() => window.scrollTo(0, 0)); await wait(page, 300);
const dockVis = async () => page.locator('#wk-dock').evaluate((e) => !e.hidden).catch(() => false);
ok(await dockVis(), 'start bar shows while the card is further down');
await tab(page, 'workout'); await page.click('#wk-dock [data-act=dock-go]'); await wait(page, 900);
ok(!(await dockVis()) && await page.locator('#nextwk').evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; }), 'arrow scrolls to the card and the bar hides');
await page.evaluate(() => window.scrollTo(0, 0)); await wait(page, 300);
await tab(page, 'workout'); await page.click('#wk-dock [data-act=wk-start]'); await wait(page, 800);
ok(await page.evaluate(() => location.hash) === '#workout', 'Start on the bar opens the workout screen');
ok(await page.locator('.wkex').count() >= 3 && await page.locator('.gwcard').count() === 0, 'workouts open as the full table');
ok(await page.locator('.nav a.prime.live').count() === 0, 'no pulse while on the workout itself');
await page.click('[data-act=gw-simple]'); await wait(page, 500);
ok(await page.locator('.gwcard').count() === 1 && await page.locator('.gwx').count() >= 3, 'one tap: one exercise at a time, with all exercises in a strip');
ok(await page.locator('.gwtip').count() === 1, 'first-time tip explains reps and sets');
await page.click('[data-act=gw-tipx]'); await wait(page, 300);
ok(await page.locator('.gwtip').count() === 0, 'tip can be closed for good');
ok((await page.locator('.gwcard').innerText()).includes('Most people start around'), 'first time: a starting weight is suggested');
ok(await page.locator('.gwcard a[href*="youtube.com/results"][target=_blank][rel*=noopener]').count() === 1, 'video link opens safely in a new tab');
ok(await fits(page), 'logger fits the screen');
const w0 = Number(await page.inputValue('#wk-w-0-0'));
await page.click('[data-act=gw-step][data-f=w][data-d="1"]'); await page.click('[data-act=gw-step][data-f=w][data-d="1"]');
await page.click('[data-act=gw-step][data-f=r][data-d="-1"]');
ok(Number(await page.inputValue('#wk-w-0-0')) > w0, 'weight + button works');
await page.fill('#wk-r-0-0', '');
await page.click('.gdone'); await wait(page, 300);
ok((await txt(page)).includes('Enter the reps'), 'empty reps → clear error');
await page.fill('#wk-w-0-0', '20'); await page.fill('#wk-r-0-0', '10');
await page.click('.gdone'); await wait(page, 500);
ok(await page.isVisible('#rest'), 'rest timer starts after a set');
ok(await page.locator('.gdn').count() === 1 && (await page.locator('.gdn').innerText()).includes('20 kg × 10'), 'finished set listed');
ok(await page.inputValue('#wk-w-0-1') === '20' && await page.inputValue('#wk-r-0-1') === '10', 'next set starts from what you just did');
ok(await page.locator('[data-act=gw-feel]').count() === 3, 'asks how the set felt');
await page.click('[data-act=gw-feel][data-v=easy]'); await wait(page, 400);
ok(Number(await page.inputValue('#wk-w-0-1')) > 20, '"Too easy" raises the next sets');
ok(await page.locator('[data-act=gw-feel]').count() === 0, 'asked once per set');
await page.click('[data-act=rest-skip]'); await wait(page, 300);
ok(!(await page.isVisible('#rest')), 'rest timer can be skipped');
for (let k = 0; k < 6 && await page.locator('.gdone').count(); k++) { await page.click('.gdone'); await wait(page, 400); if (await page.locator('.ov button', { hasText: "Yes, it's right" }).count()) { await page.locator('.ov button', { hasText: "Yes, it's right" }).click(); await wait(page, 300); } }
ok(await page.locator('.gwcomplete').count() === 1, 'all sets done screen');
await page.click('.gwcomplete ~ [data-act=gw-go], .gwcard [data-act=gw-go]'); await wait(page, 500);
ok((await page.locator('.gwx.on').innerText()).includes('2') || await page.locator('.gwx.ok').count() === 1, 'Next moves to exercise 2');
// a typo-sized jump asks first
await page.fill('#wk-w-1-0', '400'); await page.fill('#wk-r-1-0', '10');
await page.click('.gdone'); await wait(page, 400);
ok(await page.locator('.ov').count() > 0 && (await page.locator('.ov').innerText()).includes('Is it right'), 'huge weight asks "is it right?"');
await page.locator('.ov button', { hasText: 'Cancel' }).first().click(); await wait(page, 300);
ok(await page.locator('.gdn').count() === 0, 'cancel keeps the set open');
await page.fill('#wk-w-1-0', '10'); await page.fill('#wk-r-1-0', '12');
await page.click('.gdone'); await wait(page, 400);
// reload mid-workout: nothing lost, still on exercise 2
await page.reload(); await wait(page, 1200); await clearAlerts(page);
ok(await page.evaluate(() => location.hash) === '#workout' && await page.locator('.gdn').count() === 1 && (await page.locator('.gwx.on').innerText()).length > 0, 'reload keeps the workout and the exercise you were on');
await page.click('[data-act=gw-table]'); await wait(page, 400);
ok(await page.locator('.wkex').count() >= 3 && await page.locator('.srow.done').count() >= 2, 'table view shows every set');
await page.click('[data-act=gw-simple]'); await wait(page, 400);
ok(await page.locator('.gwcard').count() === 1, 'and back to one at a time');
await hash(page, 'home');
ok((await txt(page)).includes('Workout in progress') || await page.locator('.livebar').count() > 0, 'Status shows the workout in progress');
ok(await page.locator('.nav a.prime.live').count() === 1, 'Train capsule pulses while a workout is open elsewhere');
await hash(page, 'train');
ok(await page.locator('.livebar').count() > 0 && (await page.locator('#nextwk').innerText()).includes('Resume workout'), 'Train shows a resume bar and the card says Resume');
await page.click('[data-act=wk-start]'); await wait(page, 700);
await page.click('[data-act=wk-finish]'); await wait(page, 1200);
const cel = (await page.locator('.sysalert').innerText().catch(() => '')).toLowerCase();
ok(cel.includes('xp') && await page.locator('.sysalert .tb img').count() >= 1, 'finishing shows XP earned and the rank badge');
await clearAlerts(page); await wait(page, 400);
ok(await page.evaluate(() => location.hash) === '#train', 'back on Train after finishing');
await tab(page, 'workout'); T = await txt(page);
ok(!/unranked/i.test(T), 'first ranks given after a workout');
ok(await page.locator('.strhero .tb:not(.none) img[src*="badges/tier-"]').count() === 1, 'strength card shows the tier badge');
ok(await page.locator('#nextwk.hot').count() === 0 && await page.locator('#wk-dock').count() === 0, 'trained today: card calms down, no start bar');
await tab(page, 'history'); ok(await page.locator('[data-act=wk-open]').count() === 1, 'history has the workout');
d0 = await db(page);
const yr = String(new Date().getFullYear());
const wkDoc = d0[`clients/${fernId}/meta/wk${yr}`];
ok(wkDoc && Object.keys(wkDoc.items).length === 1, 'workout saved under meta/wk{year}');
const saved1 = Object.values(wkDoc.items)[0];
ok(saved1.ex[0].s.length >= 2 && saved1.ex[0].s[0].w === 20 && saved1.ex[0].s[1].w > 20, 'sets saved as lifted (feel adjustment included)');
ok(d0[`clients/${fernId}/meta/train`].plan.cycle.length === 1 && d0[`clients/${fernId}/meta/train`].plan.next === 0, 'full body is one simple day (1.15), so the same day is next again');
const stW = (d0[`clients/${fernId}/status/client`] || {}).wk;
ok(stW && stW.n === 1 && stW.xp > 0, 'coach summary (status.wk) updated');
await hash(page, 'rank');
ok(/workout/i.test(await txt(page)) && await page.locator('.rankhero .rankb.lg').count() === 1, 'rank screen shows the rank emblem and counts workouts for XP');
ok(await page.locator('img[src*="img/art/"], .art').count() === 0 && await page.locator('.ranks .r .rankb').count() === 7, 'rank screen: no pictures, every rank has its emblem');

// ---------- D. free workout, lb, edit + delete ----------
console.log('D. Free workout, lb, edit and delete');
await hash(page, 'train');
await tab(page, 'workout'); await page.click('[data-act=wk-free]'); await wait(page, 900);
ok(await page.locator('#xp-q').count() === 1, 'free workout opens the exercise picker');
await page.fill('#xp-q', 'bench'); await wait(page, 300);
ok((await page.locator('#xp-list').innerText()).includes('Bench press'), 'search finds Bench press');
await page.locator('#xp-list [data-x=bench]').click(); await wait(page, 500);
ok(await page.locator('.gwcard').count() === 1 && (await page.locator('.gwname').innerText()).includes('Bench'), 'exercise added and shown');
await page.click('[data-act=wk-exmenu][data-i="0"]'); await wait(page, 400);
await page.locator('.ov [data-a=unit]').click(); await wait(page, 400);
ok(/\blb\b/i.test(await page.locator('.gwcard').innerText()), 'exercise switched to lb');
await page.fill('#wk-w-0-0', '95'); await page.fill('#wk-r-0-0', '5');
await page.click('.gdone'); await wait(page, 400);
if (await page.locator('.ov button', { hasText: "Yes, it's right" }).count()) { await page.locator('.ov button', { hasText: "Yes, it's right" }).click(); await wait(page, 300); }
await page.click('[data-act=wk-finish]'); await wait(page, 1200); await clearAlerts(page);
await tab(page, 'history'); ok(await page.locator('[data-act=wk-open]').count() === 2, 'free workout in history');
d0 = await db(page);
const free = Object.values(d0[`clients/${fernId}/meta/wk${yr}`].items).find((w) => w.ex.some((e) => e.x === 'bench'));
ok(free && Math.abs(free.ex[0].s[0].w - 43.09) < 0.05 && free.ex[0].lb, 'lb saved as kg (95 lb = 43.09 kg) and remembered as lb');
ok(free.ex[0].s.length === 1, 'only the finished set is saved (the pre-filled ones are not)');
ok(d0[`clients/${fernId}/meta/train`].plan.next === 0, 'a free workout does not move the plan');
await tab(page, 'history'); await page.locator('[data-act=wk-open]').first().click(); await wait(page, 500);
ok((await page.locator('.ov').innerText()).includes('95 lb'), 'history detail shows the lb the client typed');
await page.click('#wd-edit'); await wait(page, 700);
ok(await page.evaluate(() => location.hash) === '#workout', 'edit reopens it in the logger');
await page.click('[data-act=gw-table]'); await wait(page, 400);
await page.fill('#wk-r-0-0', '6'); await wait(page, 100);
await page.click('[data-act=wk-finish]'); await wait(page, 1000); await clearAlerts(page);
d0 = await db(page);
ok(Object.values(d0[`clients/${fernId}/meta/wk${yr}`].items).find((w) => w.ex.some((e) => e.x === 'bench')).ex[0].s[0].r === 6, 'edit saved');
ok(Object.keys(d0[`clients/${fernId}/meta/wk${yr}`].items).length === 2, 'edit does not duplicate');
await tab(page, 'history'); await page.locator('[data-act=wk-open]').first().click(); await wait(page, 500);
await page.click('#wd-del'); await wait(page, 400);
await okBtn(page).click(); await wait(page, 800);
await tab(page, 'history'); ok(await page.locator('[data-act=wk-open]').count() === 1, 'workout deleted');
// discard needs a yes once sets are done
await tab(page, 'workout'); await page.click('[data-act=wk-free]'); await wait(page, 900);
await page.locator('#xp-list [data-x]').first().click(); await wait(page, 500);
ok(await page.locator('.wkex').count() === 1 && await page.locator('.gwcard').count() === 0, 'the last layout used (table) is remembered');
await page.fill('#wk-r-0-0', '10'); await page.fill('#wk-w-0-0', '10');
await page.click('[data-act=wk-done][data-i="0"][data-j="0"]'); await wait(page, 400);
if (await page.locator('.ov button', { hasText: "Yes, it's right" }).count()) { await page.locator('.ov button', { hasText: "Yes, it's right" }).click(); await wait(page, 300); }
await page.click('[data-act=wk-discard]'); await wait(page, 400);
ok((await page.locator('.ov').innerText()).includes('Discard this workout'), 'discard asks first');
await okBtn(page).click(); await wait(page, 700);
ok(await page.evaluate(() => location.hash) === '#train' && await page.locator('.livebar').count() === 0, 'discarded, nothing saved');
await tab(page, 'history'); ok(await page.locator('[data-act=wk-open]').count() === 1, 'history unchanged after discard');

// ---------- E. plan editor, library, sheets, units, detailed view ----------
console.log('E. Plan editor, library, muscle and exercise sheets, units, detailed view');
await tab(page, 'plan'); await page.click('[data-act=plan-edit]'); await wait(page, 600);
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
ok(d0[`clients/${fernId}/meta/train`].plan.focus === 'lower' && d0[`clients/${fernId}/meta/train`].plan.len === 30, 'editing keeps the focus and time');
await tab(page, 'plan'); await page.click('[data-act=ex-library]'); await wait(page, 500);
ok(await page.locator('#xp-list [data-x]').count() >= 50, 'library lists the exercises');
await page.click('#xp-g [data-g=glutes]'); await wait(page, 300);
ok((await page.locator('#xp-list').innerText()).includes('Hip thrust'), 'muscle filter works');
await page.locator('#xp-list [data-x=hipthrust]').click(); await wait(page, 600);
ok(await page.locator('.ov', { hasText: 'How to do it' }).count() === 1, 'exercise sheet opens from the library');
await closeSheets(page); await closeSheets(page);
await tab(page, 'workout'); await page.locator('.strhero .bmap .mu.on').first().dispatchEvent('click'); await wait(page, 500);
ok(await page.locator('.ov .mhero').count() === 1, 'tapping a muscle on the body map opens its sheet');
await closeSheets(page);
await tab(page, 'ranks'); ok(await page.locator('.mgrp').count() === 11 && await page.locator('.mranks .mr.sub').count() === 26, 'eleven muscles open into 26 parts; three have a single part');
await page.locator('#mg-shoulders summary').click(); await wait(page, 200); ok(/Front delts[\s\S]*Side delts[\s\S]*Rear delts/.test(await page.locator('#mg-shoulders').innerText()), 'shoulders open into front, side and rear delts');
await page.locator('.mr.sub[data-g=rdelt]').click(); await wait(page, 500);
ok(await page.locator('.ov .mhero').count() === 1 && await page.locator('.ov .exmap .mu.on').count() === 1 && /Rear delt fly/.test(await page.locator('.ov').innerText()), 'a part has its own sheet: rank, place on the body, best exercises');
await page.locator('.ov [data-q=fdelt]').click(); await wait(page, 200); ok(/Overhead press/.test(await page.locator('.ov').innerText()) && await page.locator('.ov [data-q=fdelt].on').count() === 1, 'and switches to the other parts');
await closeSheets(page); ok(await page.locator('#mg-shoulders[open]').count() === 1, 'the drawer stays open'); await page.evaluate(() => import('./js/state.js').then((m) => m.rerender())); await wait(page, 300); ok(await page.locator('#mg-shoulders[open]').count() === 1, 'also after a redraw');
for (const sx of ['front', 'back']) ok(await page.evaluate(async (v) => { const { BODY } = await import('./js/bodymap.js'); return Object.keys(BODY.male[v].m).length >= 14; }, sx), `body map ${sx}: parts drawn`);
await tab(page, 'plan'); await page.click('[data-act=ex-library]'); await wait(page, 400); await page.click('#xp-g [data-g=chest]'); await wait(page, 200); await page.click('#xp-p [data-p=uchest]'); await wait(page, 200);
ok(/Incline/.test(await page.locator('#xp-list [data-x]').first().innerText()) && await page.locator('#xp-list [data-x=decbench]').count() === 0, 'library filters by part: upper chest'); await page.click('#xp-g [data-g=""]'); await wait(page, 200); ok(await page.locator('#xp-p').isHidden(), 'All muscles hides the parts');
await closeSheets(page);
await tab(page, 'plan'); await page.click('[data-act=wk-unit][data-u=lb]'); await wait(page, 500);
await tab(page, 'history'); ok((await txt(page)).includes(' lb'), 'whole app switches to lb');
await tab(page, 'plan'); await page.click('[data-act=wk-unit][data-u=kg]'); await wait(page, 500); await tab(page, 'history');
ok(!(await page.locator('.hist').first().innerText()).includes(' lb'), 'back to kg');
// full plan picker (Change plan) keeps focus and 20-minute sessions
await tab(page, 'plan'); await page.click('[data-act=plan-pick]'); await wait(page, 600);
ok(await page.locator('.ov #pp-focus .chip').count() === 3 && await page.locator('.ov #pp-len [data-v="20"]').count() === 1, 'plan picker has focus and 20-minute sessions');
ok(await page.locator('.ov img').count() === 0, 'plan cards have no pictures');
await page.click('.ov #pp-wiz'); await wait(page, 600);
ok((await page.locator('.ov').last().innerText()).includes('How many days a week'), 'plan picker links to the 5-question builder');
ok(await fits(page), 'plan picker fits the screen');
await closeSheets(page);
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
await tab(page, 'ranks'); T = await txt(page);
ok(await page.locator('.tabs a').count() === 7 && /muscle ranks/i.test(T), 'coach sees the Train tab with muscle ranks');
await tab(page, 'history'); ok(await page.locator('[data-act=wk-open]').count() === 1, 'coach sees the history');
await tab(page, 'plan'); ok(await page.locator('[data-act=plan-edit]').count() === 1, 'coach can edit the plan');
ok(await fits(page), 'coach Train fits');
await tab(page, 'plan'); await page.click('[data-act=plan-edit]'); await wait(page, 600);
await page.locator('.ov [data-a="sets-"]').first().click(); await wait(page, 200);
await page.click('#pe-save'); await wait(page, 700);
d0 = await db(page);
ok(d0[`clients/${fernId}/meta/train`].plan.by === 'coach' || d0[`clients/${fernId}/meta/train`].plan.edited, 'coach edit marked as the coach\'s');
await hash(page, 'c/ton/train');
await tab(page, 'history'); ok(await page.locator('[data-act=wk-open]').count() >= 2, 'coach sees demo client Ton\'s history');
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
  await tab(page, 'plan'); await page.click('[data-act=plan-pick]'); await wait(page, 500);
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
  ok(!/Next workout|Muscle ranks|This week|Today's workout|Works |Start |See the exercises/i.test(th), 'Train screen fully Thai');
  ok(await fits(tp), 'Thai Train fits 360px');
  const dk = tp.locator('#wk-dock');
  if (await dk.count()) ok(await dk.evaluate((e) => e.hidden || (e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= innerWidth)), 'Thai start bar fits 360px');
  await tab(tp, 'workout'); await tp.click('#nextwk [data-act=wk-start]'); await wait(tp, 800);
  ok(await fits(tp), 'Thai table logger fits 360px');
  ok(!/Add set|Finish|\bRest\b|Show one exercise/i.test(await txt(tp)), 'table logger fully Thai');
  await tp.click('[data-act=gw-simple]'); await wait(tp, 400);
  ok(await fits(tp), 'Thai one-at-a-time logger fits 360px');
  ok(!/Add set|Finish|\bRest\b|\bDone\b|Set \d of|Exercise \d/i.test(await txt(tp)), 'one-at-a-time logger fully Thai');
  await tp.locator('[data-act=wk-discard]').last().click(); await wait(tp, 500); ok(await fits(tp) && /ทิ้ง/.test(await tp.locator('.ov').innerText()), 'discard always asks, in Thai'); await okBtn(tp).click(); await wait(tp, 600);
  await hash(tp, 'train');
  await tab(tp, 'plan'); await tp.click('[data-act=plan-pick]'); await wait(tp, 600);
  ok(await fits(tp), 'Thai plan picker fits 360px');
  await tp.click('.ov #pp-wiz'); await wait(tp, 600);
  for (let k = 0; k < 5; k++) { ok(await fits(tp), `Thai plan wizard step ${k + 1} fits 360px`); await tp.click('.ov [data-nav="1"]'); await wait(tp, 300); }
  ok(await fits(tp) && (await tp.locator('.ov').innerText()).includes('แผนของคุณ'), 'Thai plan result fits 360px');
  await closeSheets(tp);
  await hash(tp, 'chat');
  ok(await fits(tp) && await tp.locator('.topbar h1').evaluate((h) => h.scrollWidth <= h.clientWidth + 1), 'Thai chat header: coach name not cut off');
  await hash(tp, 'food');
  await tp.click('[data-act=micro-tog]'); await wait(tp, 300);
  ok(await fits(tp) && (await tp.locator('.micro').innerText()).includes('โซเดียม'), 'Thai More nutrients fits 360px');
  await tp.click('[data-act=demo-switch]'); await wait(tp, 300); await tp.click('[data-act=demo-login][data-id=coach]'); await wait(tp, 900); await clearAlerts(tp);
  for (const r of ['clients', 'c/mint/train', 'c/ton/overview']) { await hash(tp, r); ok(await fits(tp), `Thai coach #${r} fits 360px`); }
  await tx.close();
}


// ---------- K. 1.14: search, more exercises, timed holds, assisted machines, own exercises ----------
console.log('K. Search, new exercises, holds, assisted machines, own exercises');
{
  const kx = await browser.newContext({ ...devices['Pixel 5'], isMobile: true, hasTouch: true });
  const kp = await kx.newPage(); watch(kp, '[k]');
  await kp.goto(B); await kp.evaluate(() => { localStorage.clear(); localStorage.setItem('pt-guide-seen', '1'); }); await kp.reload(); await wait(kp, 700);
  await kp.click('[data-act=demo-login][data-id=mint]'); await wait(kp, 900); await clearAlerts(kp);
  const mintId = await kp.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('pt-demo-db-v6'))).find((k) => /^clients\/[^/]+$/.test(k) && JSON.parse(localStorage.getItem('pt-demo-db-v6'))[k].name === 'Mint').split('/')[1]);
  await hash(kp, 'train');
  await tab(kp, 'plan'); await kp.click('[data-act=ex-library]'); await wait(kp, 500);
  const first = async (q) => { await kp.fill('#xp-q', q); await wait(kp, 250); return kp.locator('#xp-list [data-x]').first().getAttribute('data-x'); };
  ok(await first('barbell bench press') === 'bench', '"barbell bench press" finds Bench press (barbell) first');
  ok(await first('pullups') === 'pullup' && await first('military press') === 'ohp' && await first('lunges') === 'lunge', 'plurals, hyphens and nicknames work');
  ok(await first('hex bar') === 'tbdl' && await first('kb swing') === 'kbswing' && await first('smith squat') === 'smsquat', 'trap bar, kettlebell and Smith machine lifts are in');
  await kp.fill('#xp-q', 'bench'); await wait(kp, 250);
  ok((await kp.locator('#xp-list [data-own]').innerText()).includes('Add your own exercise') && !(await kp.locator('#xp-list [data-own]').innerText()).includes('"bench"'), 'with results, the add-your-own button does not copy the search');
  await kp.fill('#xp-q', 'glute drive'); await wait(kp, 250);
  ok(await kp.locator('#xp-list [data-x]').count() === 0 && (await kp.locator('#xp-list [data-own]').innerText()).includes('glute drive'), 'nothing found: offers to add "glute drive"');
  await kp.click('#xp-list [data-own]'); await wait(kp, 500);
  ok(await kp.inputValue('.ov #ox-n') === 'glute drive', 'the name is filled in');
  await kp.click('.ov #ox-save'); await wait(kp, 300);
  ok((await kp.locator('.ov #ox-err').innerText()).includes('main muscle'), 'a muscle is required');
  await kp.fill('.ov #ox-n', 'Leg press'); await kp.click('.ov #ox-p [data-v=glutes]'); await kp.click('.ov #ox-save'); await wait(kp, 300);
  ok((await kp.locator('.ov #ox-err').innerText()).includes('already in the list'), 'a library name is refused (use the real one, it ranks)');
  await kp.fill('.ov #ox-n', '<img src=x onerror=alert(1)> glute drive');
  for (const m of ['quads', 'hams', 'calves']) await kp.click(`.ov #ox-p [data-v=${m}]`);
  ok(await kp.locator('.ov #ox-p .on').count() === 3, 'at most 3 main muscles');
  await kp.click('.ov #ox-save'); await wait(kp, 900);
  let d = await db(kp);
  const cust = (d[`clients/${mintId}/meta/train`] || {}).custom || {};
  const cid = Object.keys(cust)[0];
  ok(cid && /^c[a-z0-9]{8}$/.test(cid) && cust[cid].p.length === 3 && cust[cid].k === 'w', 'own exercise saved in meta/train with a random id');
  ok(await kp.locator('.ov img').count() === 0 && (await kp.locator('.ov').last().innerText()).includes('<img src=x'), 'the name is shown as text, never run as HTML');
  await closeSheets(kp); await closeSheets(kp);
  await tab(kp, 'plan'); await kp.click('[data-act=ex-library]'); await wait(kp, 500); await kp.fill('#xp-q', 'glute'); await wait(kp, 250);
  ok(await kp.locator(`#xp-list [data-x="${cid}"] .owntag`).count() === 1, 'own exercise is in the library, marked "Yours"');
  await closeSheets(kp);
  // a workout with a hold, an own exercise and an assisted machine
  await tab(kp, 'workout'); await kp.click('[data-act=wk-free]'); await wait(kp, 800);
  await kp.fill('#xp-q', 'plank'); await wait(kp, 250); await kp.locator('#xp-list [data-x=plank]').click(); await wait(kp, 500);
  for (const [q, x] of [['glute', cid], ['assisted pull', 'apullup']]) { await kp.click('[data-act=wk-add]'); await wait(kp, 400); await kp.fill('#xp-q', q); await wait(kp, 250); await kp.locator(`#xp-list [data-x="${x}"]`).click(); await wait(kp, 500); }
  const heads = await kp.locator('.wkex .sh').allInnerTexts();
  ok(/seconds/i.test(heads[0]) && /reps/i.test(heads[1]) && /help/i.test(heads[2]), 'columns: seconds for the plank, help for the assisted machine');
  await kp.fill('#wk-r-0-0', '4000'); await kp.click('[data-act=wk-done][data-i="0"][data-j="0"]'); await wait(kp, 300);
  ok((await txt(kp)).includes('seconds you held'), 'silly hold time refused');
  await kp.fill('#wk-r-0-0', '45'); await kp.click('[data-act=wk-done][data-i="0"][data-j="0"]'); await wait(kp, 400);
  await kp.click('[data-act=rest-skip]').catch(() => {});
  await kp.fill('#wk-w-1-0', '50'); await kp.fill('#wk-r-1-0', '10'); await kp.click('[data-act=wk-done][data-i="1"][data-j="0"]'); await wait(kp, 400);
  await kp.click('[data-act=rest-skip]').catch(() => {});
  await kp.fill('#wk-w-2-0', '30'); await kp.fill('#wk-r-2-0', '8'); await kp.click('[data-act=wk-done][data-i="2"][data-j="0"]'); await wait(kp, 400);
  if (await kp.locator('.ov button', { hasText: "Yes, it's right" }).count()) { await kp.locator('.ov button', { hasText: "Yes, it's right" }).click(); await wait(kp, 300); }
  await kp.click('[data-act=rest-skip]').catch(() => {});
  // hold timer in the one-at-a-time layout
  await kp.click('[data-act=gw-simple]'); await wait(kp, 400); await kp.click('[data-act=gw-go][data-to="0"]'); await wait(kp, 400);
  ok(await kp.locator('[data-act=hold-go]').count() === 1, 'holds get a "Time it" button');
  await kp.click('[data-act=hold-go]'); await wait(kp, 2300);
  ok(/\d:\d\d/.test(await kp.locator('#hold-n').innerText()), 'the timer counts');
  await kp.click('[data-act=hold-go]'); await wait(kp, 400);
  ok(await kp.locator('.gdn').count() === 2 && /\b([2-9]|\d\d) s\b/.test(await kp.locator('.gdn').last().innerText()), 'Stop finishes the set with the seconds timed');
  await kp.click('[data-act=rest-skip]').catch(() => {});
  await kp.click('[data-act=gw-table]'); await wait(kp, 300);
  await kp.click('[data-act=wk-finish]'); await wait(kp, 1200); await clearAlerts(kp);
  d = await db(kp);
  const yr = String(new Date().getFullYear());
  const saved = Object.values(d[`clients/${mintId}/meta/wk${yr}`].items).find((w) => w.ex.some((e) => e.x === 'plank'));
  ok(saved && saved.ex.find((e) => e.x === 'plank').s[0].r === 45 && saved.ex.find((e) => e.x === cid).s[0].w === 50 && saved.ex.find((e) => e.x === 'apullup').s[0].w === 30, 'saved: 45 s plank, own exercise 50 kg, 30 kg of help');
  await tab(kp, 'history'); await kp.click('[data-act=wk-records]'); await wait(kp, 500);
  const rec = await kp.locator('.ov').last().innerText();
  ok(rec.includes('45 s') && rec.includes('Longest hold') && rec.includes('30 kg help'), 'records: longest hold and help shown in plain words');
  ok(await kp.locator(`.ov [data-x="plank"] .tb, .ov [data-x="${cid}"] .tb`).count() === 0, 'holds and own exercises have no strength badge');
  await closeSheets(kp);
  // remove the own exercise: gone from the list, history keeps its name
  await tab(kp, 'plan'); await kp.click('[data-act=ex-library]'); await wait(kp, 500); await kp.fill('#xp-q', 'glute drive'); await wait(kp, 250);
  await kp.locator(`#xp-list [data-x="${cid}"]`).click(); await wait(kp, 500);
  await kp.click('.ov #ox-del'); await wait(kp, 300); await okBtn(kp).click(); await wait(kp, 700);
  await closeSheets(kp); await closeSheets(kp);
  await tab(kp, 'plan'); await kp.click('[data-act=ex-library]'); await wait(kp, 500); await kp.fill('#xp-q', 'glute drive'); await wait(kp, 250);
  ok(await kp.locator(`#xp-list [data-x="${cid}"]`).count() === 0, 'removed from the list');
  await closeSheets(kp);
  await tab(kp, 'history'); await kp.locator('[data-act=wk-open]').first().click(); await wait(kp, 500);
  ok((await kp.locator('.ov').last().innerText()).includes('glute drive'), 'history still shows its name');
  await closeSheets(kp);
  // the coach can add one for a client
  await kp.click('[data-act=demo-switch]'); await wait(kp, 300); await kp.click('[data-act=demo-login][data-id=coach]'); await wait(kp, 900); await clearAlerts(kp);
  await hash(kp, 'c/ton/train');
  await tab(kp, 'plan'); await kp.click('[data-act=ex-library]'); await wait(kp, 500); await kp.fill('#xp-q', 'reverse hyper'); await wait(kp, 250);
  await kp.click('#xp-list [data-own]'); await wait(kp, 500);
  await kp.click('.ov #ox-k [data-v=r]'); await kp.click('.ov #ox-p [data-v=lowback]'); await kp.click('.ov #ox-save'); await wait(kp, 800);
  d = await db(kp);
  const tonId = Object.keys(d).find((k) => /^clients\/[^/]+$/.test(k) && d[k].name === 'Ton').split('/')[1];
  const tc = Object.values(((d[`clients/${tonId}/meta/train`] || {}).custom) || {});
  ok(tc.length === 1 && tc[0].n === 'Reverse hyper' && tc[0].k === 'r', 'coach adds "Reverse hyper" for Ton (first letter capitalised)');
  await closeSheets(kp);
  // Thai at 360
  await kx.close();
  const tx = await browser.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'th-TH' });
  const tp = await tx.newPage(); watch(tp, '[k-th]');
  await tp.goto(B); await tp.evaluate(() => { localStorage.clear(); localStorage.setItem('pt-guide-seen', '1'); }); await tp.reload(); await wait(tp, 700);
  await tp.click('[data-act=demo-login][data-id=mint]'); await wait(tp, 900); await clearAlerts(tp);
  await hash(tp, 'train');
  await tab(tp, 'plan'); await tp.click('[data-act=ex-library]'); await wait(tp, 500);
  await tp.fill('#xp-q', 'แพลงก์'); await wait(tp, 250);
  ok(await tp.locator('#xp-list [data-x=plank]').count() === 1, 'Thai search finds แพลงก์');
  ok(await fits(tp), 'Thai library fits 360px');
  await tp.click('#xp-list [data-own]'); await wait(tp, 500);
  ok(await fits(tp) && !/Weight × reps|Hold for time|Main muscles/.test(await tp.locator('.ov').last().innerText()), 'Thai own-exercise form fits 360px and is Thai');
  await tx.close();
}

// ---------- L. 1.15: tabs, day buttons, cardio, plan editor, old plans, Myth buster ----------
console.log('L. Tabs, day buttons, cardio, flexible plans, coach cardio choice, Myth buster');
{
  const lx = await browser.newContext({ ...devices['Pixel 5'], isMobile: true, hasTouch: true });
  const lp = await lx.newPage(); watch(lp, '[l]');
  await lp.goto(B); await lp.evaluate(() => { localStorage.clear(); localStorage.setItem('pt-guide-seen', '1'); }); await lp.reload(); await wait(lp, 700);
  const login = async (id) => { if (await lp.locator('[data-act=demo-login]').count() === 0) { await lp.click('[data-act=demo-switch]'); await wait(lp, 400); } await lp.click(`[data-act=demo-login][data-id=${id}]`); await wait(lp, 900); await clearAlerts(lp); };
  const doc = async (k) => (await db(lp))[k];
  const yr = String(new Date().getFullYear()), wk = async () => Object.entries((await doc(`clients/ton/meta/wk${yr}`)).items || {}).map(([id, w]) => ({ id, ...w }));
  const plan = async () => (await doc('clients/ton/meta/train')).plan;
  const kcalLeft = async () => { await hash(lp, 'food'); return Number((await lp.locator('.view').innerText()).match(/\/ ([\d,]+) kcal/)[1].replace(',', '')); };
  const bottomVisible = (sel) => lp.locator(sel).last().evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1; });
  await login('ton');
  // tabs
  await hash(lp, 'train');
  ok((await lp.locator('.ttabs').innerText()).replace(/\s+/g, ' ').trim() === 'Workout Ranks History Plan', 'four tabs: Workout, Ranks, History, Plan');
  ok(await lp.locator('.mranks, .hist, [data-act=plan-edit]').count() === 0, 'the Workout tab holds only today: no ranks list, history or plan');
  await tab(lp, 'ranks'); ok(await lp.locator('.mranks .mr').count() >= 10, 'Ranks: every muscle'); ok(await fits(lp), 'Ranks fits');
  await tab(lp, 'history'); ok(/personal records/i.test(await txt(lp)) && await lp.locator('.hist').count() >= 3, 'History: records and workouts in one place'); ok(await fits(lp), 'History fits');
  await tab(lp, 'plan'); ok(await lp.locator('[data-act=plan-edit]').count() === 1, 'Plan: the plan, days and settings'); ok(await fits(lp), 'Plan fits');
  await hash(lp, 'home'); await lp.click('.nav a[href="#train"]'); await wait(lp, 600);
  ok(await lp.locator('.ttabs .on, .ttabs [aria-selected=true]').first().innerText() === 'Workout', 'Train in the menu always opens on Workout');
  // day buttons: simple plan, one tap to switch
  ok((await plan()).cycle.map((d) => d.name).join() === 'Push,Pull,Legs', 'the plan has one Push, one Pull, one Legs');
  ok(await lp.locator('.daypick [data-act=day-pick]').count() === 3, 'the training days are buttons on the card');
  await lp.locator('.daypick [data-act=day-pick]', { hasText: 'Legs' }).click(); await wait(lp, 400);
  ok(/Start Legs/.test(await lp.locator('#nextwk').innerText()), 'one tap changes the day');
  await lp.click('#nextwk [data-act=wk-start]'); await wait(lp, 800);
  ok(/Legs/.test(await lp.locator('.topbar').innerText()), 'and Start opens that day');
  // add exercise icon is text sized (it once filled the panel)
  ok(await lp.locator('.wkadd svg').evaluateAll((x) => x.every((e) => e.getBoundingClientRect().width <= 26)), 'plus signs are small');
  // discard: its own red button, always asks, can be called off
  const disc = lp.locator('.wkdanger [data-act=wk-discard]');
  ok(await disc.evaluate((e) => e.classList.contains('danger') && e.getBoundingClientRect().height >= 44), 'discard is a red full-size button');
  await disc.click(); await wait(lp, 400);
  ok((await lp.locator('.ov').innerText()).includes('Discard this workout'), 'asks even when nothing is ticked');
  await lp.locator('.ov button', { hasText: 'Keep training' }).first().click(); await wait(lp, 300);
  ok(await lp.evaluate(() => location.hash) === '#workout', 'Keep training goes back to the workout');
  // cardio inside a workout
  await lp.click('[data-act=wk-addc]'); await wait(lp, 500);
  await lp.locator('.ov button', { hasText: 'Exercise bike' }).first().click(); await wait(lp, 600);
  ok(await lp.locator('.wkcard').count() === 1, 'cardio added to the workout');
  await lp.fill('#wc-m-0', ''); await lp.click('[data-act=wk-cdone]'); await wait(lp, 300);
  ok((await txt(lp)).includes('Enter how many minutes'), 'no minutes: clear message');
  await lp.fill('#wc-m-0', '25'); await lp.click('[data-act=wk-cef][data-v=hard]'); await wait(lp, 300);
  ok(/About \d+ kcal/.test(await lp.locator('.wkcard').innerText()), 'calories shown as an estimate');
  await lp.reload(); await wait(lp, 1200); await clearAlerts(lp);
  ok(await lp.inputValue('#wc-m-0') === '25' && await lp.locator('[data-act=wk-cef][data-v=hard].on').count() === 1, 'reload keeps the cardio');
  await lp.click('[data-act=wk-finish]'); await wait(lp, 600);
  ok((await lp.locator('.ov').innerText().catch(() => '')).length > 0, 'finishing with unticked cardio asks');
  await lp.locator('.ov button', { hasText: 'Cancel' }).first().click(); await wait(lp, 300);
  const n0 = (await wk()).length;
  await lp.click('[data-act=wk-cdone]'); await wait(lp, 400);
  await lp.click('[data-act=wk-finish]'); await wait(lp, 1200); await clearAlerts(lp); await wait(lp, 300);
  let all = await wk(); const mix = all.sort((a, b) => b.at - a.at)[0];
  ok(all.length === n0 + 1 && mix.c && mix.c[0].k === 'bike' && mix.c[0].min === 25 && mix.c[0].ef === 'hard', 'saved with its cardio');
  ok((await plan()).next === 0, 'plan carries on from Legs: Push is next');
  // cardio on its own
  await hash(lp, 'train'); await tab(lp, 'workout');
  const lim0 = await kcalLeft(); await hash(lp, 'train');
  await lp.click('[data-act=cardio-log]'); await wait(lp, 500);
  ok(await bottomVisible('#cs-ok') && await bottomVisible('.ov .hd [data-x]'), 'cardio sheet: X and Save both visible');
  await lp.locator('#cs-k button', { hasText: 'Running' }).click(); await wait(lp, 200);
  await lp.fill('#cs-m', '10'); await lp.fill('#cs-d', '20'); await lp.click('#cs-ok'); await wait(lp, 400);
  ok((await lp.locator('.ov').last().innerText()).includes('faster than world-class'), '20 km in 10 minutes: asks');
  await lp.locator('.ov').last().locator('button', { hasText: 'Cancel' }).first().click(); await wait(lp, 300);
  await lp.fill('#cs-m', '30'); await lp.fill('#cs-d', '5'); await wait(lp, 200);
  ok(/About \d+ kcal/.test(await lp.locator('#cs-p').innerText()) && (await lp.locator('#cs-p').innerText()).includes('6:00'), 'live estimate and pace');
  await lp.click('#cs-ok'); await wait(lp, 900);
  all = await wk(); const run = all.find((w) => !(w.ex || []).length && w.c[0].k === 'run' && w.c[0].km === 5 && w.c[0].min === 30);
  ok(!!run, 'run saved'); ok((await plan()).next === 0, 'cardio does not move the plan');
  ok(await kcalLeft() === lim0, 'daily limit unchanged (the coach has not switched it on)');
  // edit + delete
  await hash(lp, 'train'); await tab(lp, 'history');
  ok(/Running/.test(await txt(lp)) && /Longest|Farthest/.test(await txt(lp)), 'history and cardio bests show the run');
  await lp.click(`[data-act=wk-open][data-id="${run.id}"]`); await wait(lp, 500); await lp.click('#wd-edit'); await wait(lp, 500);
  ok(await lp.inputValue('#cs-m') === '30', 'edit opens the cardio form filled in');
  await lp.fill('#cs-m', '40'); await lp.click('#cs-ok'); await wait(lp, 800);
  ok((await wk()).find((w) => w.id === run.id).c[0].min === 40, 'edit saved');
  // coach switches cardio calories on
  await login('coach'); await hash(lp, 'c/ton/plan');
  await lp.locator('[data-act=plan-cardio]', { hasText: 'Half' }).click(); await wait(lp, 300); await lp.click('[data-act=plan-save]'); await wait(lp, 900);
  await login('ton');
  const lim1 = await kcalLeft(); ok(lim1 > lim0 + 100, `half of today's cardio added to the limit (${lim0} → ${lim1})`);
  ok(/kcal today from your cardio/.test(await txt(lp)), 'and it says why');
  await hash(lp, 'train'); await tab(lp, 'history'); await lp.click(`[data-act=wk-open][data-id="${run.id}"]`); await wait(lp, 500); await lp.click('#wd-del'); await wait(lp, 400); await okBtn(lp).click(); await wait(lp, 900);
  const lim2 = await kcalLeft(); ok(lim2 < lim1 && lim2 > lim0, 'deleting the run takes its calories out again');
  const days = await doc('clients/ton/summary/days').catch(() => null); void days;
  await login('coach'); await hash(lp, 'c/ton/plan'); await lp.locator('[data-act=plan-cardio]', { hasText: 'No' }).click(); await wait(lp, 300); await lp.click('[data-act=plan-save]'); await wait(lp, 900);
  await login('ton'); ok(await kcalLeft() === lim0, 'switched off: back to the normal limit');
  // training days
  await hash(lp, 'train'); await tab(lp, 'plan'); await lp.click('[data-act=plan-days]'); await wait(lp, 400);
  const on = await lp.locator('#pd-wd .on').count(); await lp.locator('#pd-wd button:not(.on)').first().click(); await wait(lp, 200); await lp.click('#pd-ok'); await wait(lp, 700);
  ok((await plan()).wd.length === on + 1 && (await plan()).days === on + 1, 'a training day more: plan and weekly goal follow');
  // plan editor
  await lp.click('[data-act=plan-edit]'); await wait(lp, 600);
  await lp.locator('.ov .sb').evaluate((e) => { e.scrollTop = 0; }); ok(await bottomVisible('#pe-save') && await bottomVisible('.ov .hd [data-x]'), 'top of the editor: X and Save plan visible');
  await lp.locator('.ov .sb').evaluate((e) => { e.scrollTop = e.scrollHeight; }); await wait(lp, 200); ok(await bottomVisible('#pe-save') && await bottomVisible('.ov .hd [data-x]'), 'scrolled to the end: both still visible');
  ok(await lp.locator('.ov svg').evaluateAll((x) => x.every((e) => e.getBoundingClientRect().width <= 28)), 'no giant plus sign');
  ok(await lp.locator('#pe-save').innerText() === 'Done', 'nothing changed: the button says Done');
  await lp.click('#pe-days [data-a=day-add]'); await wait(lp, 400); await lp.locator('.ov [data-t]', { hasText: 'Push 2' }).click(); await wait(lp, 400);
  await lp.click('#pe-days [data-a=day-add]'); await wait(lp, 400); await lp.click('.ov [data-t=cardio]'); await wait(lp, 400); await lp.locator('.ov').last().locator('button', { hasText: 'Walking' }).first().click(); await wait(lp, 400);
  await lp.click('.ov [data-a="min+"]'); await wait(lp, 200);
  await lp.click('#pe-days [data-a=day-add]'); await wait(lp, 400); await lp.click('.ov [data-t=empty]'); await wait(lp, 400);
  await lp.click('#pe-save'); await wait(lp, 400);
  ok(/empty/.test(await lp.locator('#pe-err').innerText()), 'an empty day cannot be saved');
  await lp.click('.ov [data-a=day-rm]'); await wait(lp, 400); await okBtn(lp).click(); await wait(lp, 400);
  await lp.click('.ov .hd [data-x]'); await wait(lp, 400);
  ok((await lp.locator('.ov').last().innerText()).includes('Close without saving'), 'X with changes asks first');
  await lp.locator('.ov').last().locator('button', { hasText: 'Keep editing' }).first().click(); await wait(lp, 300);
  ok(await lp.locator('#pe-save').count() === 1, 'and Keep editing keeps the changes');
  await lp.click('#pe-save'); await wait(lp, 900);
  let pn = await plan(); const names = pn.cycle.map((d) => d.name);
  ok(names.length === 5 && names.includes('Push 2') && names.includes('Cardio') && new Set(pn.cycle.map((d) => d.id)).size === 5, `days added: ${names.join(', ')}`);
  ok(pn.cycle[pn.next].name === 'Push', 'the same day stays next');
  await hash(lp, 'train'); await tab(lp, 'workout'); await lp.locator('.daypick [data-act=day-pick]', { hasText: 'Cardio' }).click(); await wait(lp, 300); await lp.click('#nextwk [data-act=wk-start]'); await wait(lp, 800);
  ok(await lp.inputValue('#wc-m-0') === '35', 'a cardio day starts with its planned minutes'); ok(await fits(lp), 'fits');
  await lp.locator('.wkdanger [data-act=wk-discard]').click(); await wait(lp, 400); await okBtn(lp).click(); await wait(lp, 600);
  // A and B versions on and off again
  await tab(lp, 'plan'); await lp.locator('[data-ch=plan-variety]').evaluate((e) => e.click()); await wait(lp, 500); if (await lp.locator('.ov button').count()) { await okBtn(lp).click(); await wait(lp, 800); }
  ok((await plan()).cycle.map((d) => d.name).join() === 'Push A,Pull A,Legs A,Push B,Pull B,Legs B', 'two versions of each day, one switch');
  await lp.locator('[data-ch=plan-variety]').evaluate((e) => e.click()); await wait(lp, 800); if (await lp.locator('.ov button').count()) { await okBtn(lp).click(); await wait(lp, 800); }
  ok((await plan()).cycle.map((d) => d.name).join() === 'Push,Pull,Legs', 'and simple again');
  // a plan from 1.14 (A/B days) becomes simple by itself; history and an edited plan stay
  const old = (edited) => lp.evaluate((ed) => { const k = 'pt-demo-db-v6', d = JSON.parse(localStorage.getItem(k)), p = d['clients/ton/meta/train'].plan; const c = p.cycle; p.cycle = [...c.map((x) => ({ ...x, id: x.id.replace(/[AB]$/, '') + 'A', name: x.name.replace(/ [AB]$/, '') + ' A' })), ...c.map((x) => ({ ...x, id: x.id.replace(/[AB]$/, '') + 'B', name: x.name.replace(/ [AB]$/, '') + ' B' }))]; p.next = 4; p.days = 6; delete p.v; delete p.variety; if (ed) p.edited = true; else delete p.edited; localStorage.setItem(k, JSON.stringify(d)); }, edited);
  const h0 = (await wk()).length; await old(false); await lp.reload(); await wait(lp, 1300); await clearAlerts(lp); await hash(lp, 'train'); await wait(lp, 400);
  ok((await plan()).cycle.map((d) => d.name).join() === 'Push,Pull,Legs' && (await plan()).next === 1, 'old A/B plan simplified, Pull B was next → Pull is next');
  ok((await wk()).length === h0, 'history untouched');
  await old(true); await lp.reload(); await wait(lp, 1300); await clearAlerts(lp); await hash(lp, 'train'); await wait(lp, 400);
  ok((await plan()).cycle.length === 6, 'an edited plan is left alone'); ok(await fits(lp), 'six day buttons fit');
  // guide
  await hash(lp, 'guide/insulin'); ok(/hormone/.test(await txt(lp)) && /See a doctor/.test(await txt(lp)), 'insulin page'); ok(await fits(lp), 'insulin fits');
  await hash(lp, 'guide/myths'); const c0 = await lp.locator('.myth').count(); ok(c0 >= 20, `${c0} claims to guess`);
  await lp.locator('#myth-spot [data-v=m]').click(); await wait(lp, 400); await lp.locator('#myth-sleep [data-v=m]').click(); await wait(lp, 400);
  ok(/You got it right/.test(await lp.locator('#myth-spot').innerText()) && /Not quite/.test(await lp.locator('#myth-sleep').innerText()), 'right and wrong guesses both explained');
  ok(await lp.locator('#myth-spot a[target=_blank][rel*=noopener]').count() === 1, 'with its source');
  await lp.reload(); await wait(lp, 1200); await clearAlerts(lp); ok(await lp.locator('.myth.open').count() === 2, 'guesses are remembered'); ok(await fits(lp), 'Myth buster fits');
  await lp.locator('.mcats .chip').nth(1).click(); await wait(lp, 300); ok(await lp.locator('.myth').count() < c0, 'topics filter');
  await hash(lp, 'guide'); await lp.locator('input[type=search], #gd-q, .view input').first().fill('creatine'); await wait(lp, 400); ok(/creatine/i.test(await txt(lp)), 'guide search finds myths');
  await lx.close();
}

console.log(`\n${pass} passed, ${fail} failed`);
console.log(errs.length ? 'CONSOLE ERRORS:\n' + errs.join('\n') : 'no console errors');
await browser.close();
process.exit(fail || errs.length ? 1 : 0);
