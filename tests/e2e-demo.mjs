// End-to-end scenarios in demo mode on a phone-sized screen.
import { chromium, devices } from 'playwright';
const B = process.env.BASE || 'http://localhost:5173/?demo';
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--no-sandbox'] });
const ctx = await browser.newContext({ ...devices['Pixel 5'], isMobile: true, hasTouch: true });
let pass = 0, fail = 0; const errs = [];
const ok = (c, name) => { if (c) { pass++; console.log('  ok  ', name); } else { fail++; console.log('  FAIL', name); } };
const watch = (p, tag) => { p.on('pageerror', (e) => errs.push(`${tag} PAGEERROR ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error') errs.push(`${tag} ${m.text()}`); }); };
const shot = (p, n) => p.screenshot({ path: `./tests/shots/${n}.png`, fullPage: true });
const txt = (p) => p.evaluate(() => document.body.innerText);
const wait = (p, ms = 350) => p.waitForTimeout(ms);
// close any welcome / rank / "Reward" pop-ups that appear after signing in (they can queue up)
const clearAlerts = async (p) => { for (let i = 0; i < 4; i++) { const b = p.locator('.sysalert button').first(); try { await b.waitFor({ state: 'visible', timeout: i ? 500 : 1500 }); await b.click(); await p.waitForTimeout(250); } catch (e) { return; } } };
const alertText = async (p) => { const a = p.locator('.sysalert'); if (!(await a.count())) return null; const t = (await a.innerText()).toLowerCase(); await a.locator('button').click(); return t; };

const page = await ctx.newPage(); watch(page, '[client]');
await page.goto(B); await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await page.reload(); await wait(page, 600);

// ---------- A. onboarding ----------
console.log('A. New client onboarding');
await page.click('[data-act=demo-new]'); await wait(page, 600);
ok((await txt(page)).includes('qualifications'), 'system intro shows');
await page.click('[data-act=ob-next]'); await wait(page);
await page.click('[data-act=ob-next]'); await wait(page);
ok((await txt(page)).includes('Enter your name'), 'validation: name required');
await page.fill('#b-name', 'Fern');
await page.click('#b-sex [data-v=female]');
await page.fill('#b-dob', '1996-05-20'); await page.fill('#b-h', '160'); await page.fill('#b-w', '500');
await page.click('[data-act=ob-next]'); await wait(page);
ok((await txt(page)).includes('Weight must be 30–300'), 'validation: weight range');
await page.fill('#b-w', '72.5');
await page.click('[data-act=ob-next]'); await wait(page);
ok(await page.locator('#b-act').count() === 1, 'activity step');
await page.click('#b-act [data-v=light]'); await page.click('[data-act=ob-next]'); await wait(page);
await page.fill('#g-w', '80');
await page.click('[data-act=ob-next]'); await wait(page);
ok((await txt(page)).includes('goal must be below'), 'validation: goal below current for fat loss');
await page.fill('#g-w', '62');
await page.click('#g-weeks [data-w="16"]');
await page.click('[data-act=ob-next]'); await wait(page);
const prev = await page.locator('#g-prev').innerText();
ok(/Daily burn \(TDEE\)/.test(prev) && /daily limit/i.test(prev), 'energy preview shows daily burn + limit');
await page.click('#g-pre [data-v="750"]'); await wait(page, 150);
ok((await page.locator('#g-dv').innerText()) === '750', 'preset sets deficit');
await page.locator('#g-def').fill('1000'); await wait(page, 150);
const prev2 = await page.locator('#g-prev').innerText();
ok(/safe minimum|more than 1%/.test(prev2), 'aggressive deficit warns');
await page.click('#g-pre [data-v="500"]');
await shot(page, 'A-onboarding-energy');
await page.click('[data-act=ob-finish]'); await wait(page, 500);
ok((await txt(page)).includes('tick the box'), 'privacy consent required');
await page.check('#ob-consent');
await page.click('[data-act=ob-finish]'); await wait(page, 900);
const a1 = await alertText(page);
ok(a1 && a1.includes('quest accepted'), 'quest accepted alert');
ok((await txt(page)).includes('Fern') && (await page.locator('.gauge').count()) === 1, 'home renders for new client');
ok(await page.locator('.rankb.rk-E').count() > 0, 'starts at E-rank');
ok(await page.evaluate(() => document.documentElement.dataset.theme) === 'rose', 'female client gets the Rose theme by default');
ok(await page.evaluate(() => getComputedStyle(document.querySelector('.topbar')).backgroundImage) === 'none', 'top bar is solid (no dark fade over the screen)');
const target = Number((await page.locator('.kpis div:nth-child(2) b').innerText()).replace(/,/g, ''));
// female 72.5kg 160cm age 30 light: BMR=725+1000-150-161=1414 → TDEE 1944 → limit 1444
ok(target === 1444, `daily limit = TDEE − 500 (got ${target})`);

// ---------- B. food logging ----------
console.log('B. Food logging');
await page.goto(B + '#food'); await wait(page, 500);
ok((await txt(page)).includes('Nothing') || (await page.locator('.fi').count()) === 0, 'empty day');
await page.click('.fab'); await wait(page, 400);
await page.fill('#fs-name', 'pad kra'); await wait(page, 150);
ok(await page.locator('#fs-sugg button').count() > 0, 'search suggests Thai dishes');
await page.locator('#fs-sugg button', { hasText: 'with rice & fried egg' }).click(); await wait(page, 150);
ok(await page.inputValue('#fs-g') === '450' && await page.inputValue('#fs-k') === '855', 'serving + kcal auto-filled at the upper-bound value (450 g → 855 kcal)');
ok(await page.inputValue('#fs-p') === '33.8' && await page.inputValue('#fs-c') === '99' && await page.inputValue('#fs-f') === '36', 'protein, carbs and fat auto-filled');
await page.fill('#fs-g', '300'); await wait(page, 100);
ok(await page.inputValue('#fs-k') === '570' && await page.inputValue('#fs-c') === '66', 'kcal and macros follow grams (300 g → 570 kcal, 66 g carbs)');
ok((await page.locator('#fs-prev').innerText()).includes('874 kcal left'), 'preview: kcal left after logging');
await page.locator('#fs-file').setInputFiles('./tests/food.jpg'); await wait(page, 600);
ok((await page.locator('#fs-phl').innerText()).includes('Photo added'), 'photo attached');
await page.click('.seg [data-meal=lunch]');
await page.click('#fs-save'); await wait(page, 600);
ok((await page.locator('.fi').count()) === 1, 'entry listed');
const thumbBg = await page.locator('.fi .ph').evaluate((e) => e.style.backgroundImage);
ok(thumbBg.startsWith('url("data:image/jpeg'), 'photo thumbnail shows');
// custom food, manual calories
await page.click('[data-act=add-food][data-meal=breakfast]'); await wait(page, 400);
await page.fill('#fs-name', 'Grandma special soup');
await page.click('#fs-save'); await wait(page, 200);
ok((await page.locator('#fs-err').innerText()).includes('best guess'), 'no weight and no calories: asks for a best guess (or Ask coach)');
await page.fill('#fs-g', '250'); await page.fill('#fs-k', '');
await page.click('#fs-save'); await wait(page, 200);
ok((await page.locator('#fs-err').innerText()).includes('calories'), 'validation: calories required');
await page.fill('#fs-k', '180'); await page.fill('#fs-p', '12');
await page.click('#fs-save'); await wait(page, 600);
ok((await page.locator('.meal').first().innerText()).includes('Grandma special soup'), 'custom food in breakfast');
// edit
await page.locator('.fi', { hasText: 'Grandma' }).click(); await wait(page, 400);
await page.fill('#fs-k', '220'); await page.click('#fs-save'); await wait(page, 500);
ok((await page.locator('.fi', { hasText: 'Grandma' }).innerText()).includes('220'), 'edit saves new kcal');
ok((await txt(page)).includes('790 /'), 'day total updated (570+220=790)');
// my foods remembered
await page.click('.fab'); await wait(page, 400);
ok((await page.locator('#fs-sugg').innerText()).includes('Grandma special soup'), 'recent foods remembered');
await page.click('[data-x]'); await wait(page, 200);
// previous day
await page.click('[data-act=food-day][data-d="-1"]'); await wait(page, 400);
ok((await page.locator('.datenav').innerText()).includes('Yesterday'), 'navigate to yesterday');
await page.click('[data-act=add-food][data-meal=dinner]'); await wait(page, 400);
ok((await page.locator('.sheet h2').innerText()).includes('Yesterday'), 'sheet logs for yesterday');
await page.fill('#fs-name', 'Banana'); await wait(page, 100); await page.locator('#fs-sugg button', { hasText: 'Banana' }).first().click();
await page.click('#fs-save'); await wait(page, 500);
ok(await page.locator('.fi').count() === 1, 'yesterday has its own entry');
await page.click('[data-act=food-day][data-d="1"]'); await wait(page, 400);
ok(await page.locator('[data-act=food-day][data-d="1"]').isDisabled(), 'cannot go into the future');
// delete
await page.locator('.fi', { hasText: 'Grandma' }).click(); await wait(page, 400);
await page.click('#fs-del'); await wait(page, 300); await page.click('[data-ok]'); await wait(page, 500);
ok(!(await txt(page)).includes('Grandma special soup'), 'delete removes entry');
await shot(page, 'B-food');

// ---------- C. calorie alerts ----------
console.log('C. Threshold alerts (limit 1444, eaten 570)');
const logK = async (name, k) => {
  await page.click('.fab'); await wait(page, 350);
  await page.fill('#fs-name', name); await page.fill('#fs-g', '100'); await page.fill('#fs-k', String(k)); await page.click('.sheet .seg [data-meal=snack]');
  await page.click('#fs-save'); await wait(page, 700);
  return alertText(page);
};
ok((await logK('Snack A', 400)) === null, 'no alert while above 30% (970 eaten, 33% left)');
let t = await logK('Snack B', 100); ok(t && t.includes('30% left'), 'alert at 30% left');
t = await logK('Snack C', 150); ok(t && t.includes('20% left'), 'alert at 20% left');
t = await logK('Snack D', 200); ok(t && t.includes('5% left'), 'jumping past 10% straight to 5% shows the most severe (5%)');
await shot(page, 'C-near-limit');
t = await logK('Snack E', 100); ok(t && t.includes('limit exceeded'), 'alert when over the limit');
const rep = page.locator('[data-act=copy-meal][data-meal=dinner]');
ok(await rep.count() === 1 && (await rep.innerText()).includes('Same as yesterday · 1 food'), 'repeat-yesterday offered for empty dinner');
await rep.click(); await wait(page, 600);
ok((await page.locator('.meal', { hasText: 'Dinner' }).innerText()).includes('Banana'), 'yesterday dinner copied to today');
ok(await page.locator('[data-act=copy-meal][data-meal=dinner]').count() === 0, 'repeat button disappears once dinner has food');
await page.goto(B + '#home'); await wait(page, 400);
ok(await page.locator('.gauge.lv-over').count() === 1 && (await txt(page)).toLowerCase().includes('over by'), 'home gauge shows over');
await shot(page, 'C-over-home');

// ---------- D. coach sets plan → client check-in ----------
console.log('D. Coach plan + client check-in (two tabs, live sync)');
const coach = await ctx.newPage(); watch(coach, '[coach]');
await coach.goto(B); await coach.evaluate(() => sessionStorage.clear()); await coach.reload(); await wait(coach, 500);
await coach.click('[data-act=demo-login][data-id=coach]'); await wait(coach, 800);
ok((await txt(coach)).includes('Fern'), 'coach roster lists new client');
ok((await coach.locator('.cl', { hasText: 'Fern' }).innerText()).includes('set their plan'), 'new client flagged "set plan"');
ok((await coach.locator('.cl', { hasText: 'Fern' }).innerText()).includes('Over today'), 'roster shows client over today (live)');
await shot(coach, 'D-roster');
await coach.locator('.cl', { hasText: 'Fern' }).click(); await wait(coach, 700);
ok(await coach.locator('.gauge').count() === 1 && await coach.locator('[data-chart=kcal] svg rect').count() >= 1, 'client overview with calorie chart');
ok((await coach.locator('section[aria-label=Calories] .range-note').innerText()).includes('the first day of the plan'), 'a new client\'s 14-day chart starts on their first day (no empty days before they joined), and says so');
await shot(coach, 'D-overview');
await coach.click('.tabs a[href$="/plan"]'); await wait(coach, 500);
await coach.selectOption('select[data-f=freq]', 'daily'); await wait(coach, 300);
await coach.click('[data-act=plan-add][data-id=waist]'); await wait(coach, 300);
await coach.fill('input[data-f=proteinPerKg]', '1.8'); await coach.locator('input[data-f=proteinPerKg]').dispatchEvent('change'); await wait(coach, 300);
await shot(coach, 'D-plan');
await coach.click('[data-act=plan-save]'); await wait(coach, 700);
ok((await txt(coach)).includes('Plan saved'), 'plan saved');
await page.goto(B + '#progress'); await wait(page, 600);
const prog = await txt(page);
ok(prog.includes('Weight') && prog.includes('Due today'), 'client sees daily weigh-in due (live from coach)');
ok(prog.includes('Waist'), 'client sees waist check-in');
await page.locator('[data-act=checkin][data-m=weight]').first().click(); await wait(page, 400);
await page.fill('#ck-v', '9'); await page.click('#ck-save'); await wait(page, 200);
ok((await page.locator('#ck-err').innerText()).includes('between'), 'check-in validation');
await page.fill('#ck-v', '71.2'); await page.click('#ck-save'); await wait(page, 800);
ok((await txt(page)).includes('71.2 kg'), 'weigh-in recorded');
ok(await page.locator('.flag.green').count() >= 1, 'weight check-in marked done');
await page.goto(B + '#home'); await wait(page, 500);
const newTarget = Number((await page.locator('.kpis div:nth-child(2) b').innerText()).replace(/,/g, ''));
ok(newTarget < target, `limit recalculated after new weight (${target} → ${newTarget})`);
ok((await txt(page)).includes('Hit 128 g protein'), 'protein quest from coach plan (1.8 g/kg × 71.2)');
const homeTxt = await txt(page);
ok(/Eat [\d,]+–[\d,]+ kcal today/.test(homeTxt), 'quest shows the real clearing range (80–105%)');
ok(/if 100% on track/i.test(homeTxt) && /at your current pace/i.test(homeTxt), 'forecast labels are explicit');
ok(!/TDEE<|Under-fuelled|Destination/.test(homeTxt), 'no jargon on home (TDEE / under-fuelled / destination)');
await shot(page, 'D-client-home-after-plan');

// ---------- E. chat ----------
console.log('E. Chat both ways');
await coach.click('.tabs a[href$="/chat"]'); await wait(coach, 500);
await coach.fill('#msgText', 'Hi Fern! Session is at 5 PM today.'); await coach.click('[data-act=send]'); await wait(coach, 600);
ok((await coach.locator('.msg.me').last().innerText()).includes('5 PM'), 'coach message shows');
await wait(page, 600);
ok(await page.locator('.nav a[href="#chat"] .badge').count() === 1, 'client gets unread badge live');
await page.goto(B + '#chat'); await wait(page, 600);
ok((await page.locator('.msg.them').last().innerText()).includes('5 PM'), 'client sees coach message');
await page.fill('#msgText', 'Thanks coach, what should I eat after training?'); await page.click('[data-act=send]'); await wait(page, 700);
ok((await coach.locator('.msg.them').last().innerText()).includes('after training'), 'coach receives reply live');
await wait(coach, 400);
ok((await coach.locator('.msg.me').last().innerText()).includes('Seen'), 'coach sees "Seen" receipt');
await coach.locator('[data-act=qr]').first().click();
ok((await coach.inputValue('#msgText')).length > 0, 'quick reply fills composer');
await coach.fill('#msgText', '');
await page.locator('#msgFile').setInputFiles('./tests/food.jpg'); await wait(page, 900);
ok(await coach.locator('.msg.them img').count() >= 1, 'photo message delivered');
await shot(page, 'E-chat-client');
// broadcast
await coach.goto(B + '#inbox'); await wait(coach, 500);
await coach.click('[data-act=broadcast]'); await wait(coach, 400);
await coach.fill('#bc-t', 'Gym closed tomorrow for maintenance.');
await coach.click('#bc-send'); await wait(coach, 900);
await wait(page, 500);
ok((await page.locator('.msg.them').last().innerText()).includes('Gym closed'), 'broadcast lands in client chat');
await shot(coach, 'E-inbox');

// ---------- F. notes ----------
console.log('F. Notes');
await page.goto(B + '#notes'); await wait(page, 500);
await page.click('[data-act=note-new]'); await wait(page, 400);
await page.click('#nt-save'); await wait(page, 150);
ok((await page.locator('#nt-err').innerText()).includes('Write'), 'empty note blocked');
await page.fill('#nt-t', 'My cravings'); await page.fill('#nt-b', 'Sweet tea after lunch'); await page.check('#nt-p');
await page.click('#nt-save'); await wait(page, 600);
ok(await page.locator('.note.pin', { hasText: 'My cravings' }).count() === 1, 'pinned note created');
await coach.goto(B + '#c/' + await page.evaluate(() => sessionStorage.getItem('pt-demo-user')) + '/notes'); await wait(coach, 700);
ok((await txt(coach)).includes('My cravings'), 'coach sees shared note');
await coach.fill('#coachNote', 'Prefers morning sessions. Knee pain on deep squats.'); await wait(coach, 1300);
ok((await coach.locator('#coachNoteSt').innerText()).includes('Saved'), 'coach private note autosaves');
await wait(page, 500);
ok(!(await txt(page)).includes('Knee pain'), 'client cannot see coach private note');
await coach.locator('.note', { hasText: 'My cravings' }).click(); await wait(coach, 400);
await coach.fill('#nt-b', 'Sweet tea after lunch. Try unsweetened iced tea instead.'); await coach.click('#nt-save'); await wait(coach, 700);
ok((await txt(page)).includes('unsweetened'), 'coach edit shows for client live');
await page.locator('.note', { hasText: 'My cravings' }).click(); await wait(page, 400);
await page.click('#nt-del'); await wait(page, 300); await page.click('[data-ok]'); await wait(page, 500);
ok(!(await txt(page)).includes('My cravings'), 'note deleted');

// ---------- G. profile / goal / rank ----------
console.log('G. Profile, goal, rank');
await page.goto(B + '#me'); await wait(page, 500);
ok((await txt(page)).includes('TDEE') && (await txt(page)).includes('Mifflin'), 'energy breakdown');
await page.click('[data-act=edit-body]'); await wait(page, 400);
await page.fill('#b-bf', '28'); await page.click('#b-save'); await wait(page, 600);
ok((await txt(page)).includes('Katch-McArdle'), 'body fat switches to Katch-McArdle');
await page.click('[data-act=edit-goal]'); await wait(page, 400);
await page.click('#g-mode [data-v=maintain]'); await wait(page, 300);
ok(await page.locator('#g-w').count() === 0, 'maintain hides goal weight');
await page.click('#g-mode [data-v=lose]'); await wait(page, 300);
await page.fill('#g-w', '60'); await page.click('#g-save'); await wait(page, 600);
ok((await txt(page)).includes('60.0 kg'), 'goal weight updated');
ok((await txt(page)).includes('Only you and'), 'privacy section explains who sees data');
const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }).catch(() => null), page.click('[data-act=export-data]')]);
let exported = null; if (dl) { const fs = await import('node:fs'); exported = JSON.parse(fs.readFileSync(await dl.path(), 'utf8')); }
ok(exported && exported.profile && exported.profile.name === 'Fern' && exported.days.length >= 1 && exported.profile.consentAt, 'download my data (JSON with profile, food, consent)');
await page.goto(B + '#rank'); await wait(page, 500);
ok((await txt(page)).includes('E-Rank') && (await txt(page)).includes('Requirements for'), 'rank screen with promotion requirements');
ok((await page.locator('.titles .on').count()) >= 1, 'Awakened title unlocked');

// ---------- H. coach archive & search ----------
console.log('H. Coach roster tools');
await coach.goto(B + '#clients'); await wait(coach, 500);
await coach.fill('#rosterQ', 'mi'); await wait(coach, 300);
ok(await coach.locator('.cl').count() === 1, 'search filters roster');
await coach.fill('#rosterQ', ''); await wait(coach, 300);
await coach.locator('.cl', { hasText: 'Ton' }).click(); await wait(coach, 600);
await coach.click('.tabs a[href$="/plan"]'); await wait(coach, 500);
await coach.check('input[data-f=archived]'); await wait(coach, 300);
await coach.click('[data-act=plan-save]'); await wait(coach, 600);
await coach.goto(B + '#clients'); await wait(coach, 500);
ok(!(await coach.locator('.stack').first().innerText()).includes('Ton'), 'archived client hidden');
ok((await txt(coach)).includes('Show archived (1)'), 'archived toggle');

await coach.goto(B + '#c/ton/plan'); await wait(coach, 600);
await coach.click('[data-act=delete-client]'); await wait(coach, 300);
ok(await coach.locator('#dc-go').isDisabled(), 'delete needs the name typed');
await coach.fill('#dc-n', 'ton'); await wait(coach, 100);
await coach.click('#dc-go'); await wait(coach, 1200);
ok(!(await txt(coach)).includes('Show archived'), 'deleted client is gone from roster');
const left = await coach.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('pt-demo-db-v6'))).filter((k) => k.includes('/ton') || k.endsWith('/ton')).length);
ok(left === 0, `no data left for deleted client (${left} docs)`);


// ---------- J. v1.3 features ----------
console.log('J. Macros, unknown amounts, coach estimates, photo viewer, chat, themes, charts');
const fernId = await page.evaluate(() => sessionStorage.getItem('pt-demo-user'));
await page.goto(B + '#food'); await wait(page, 500);
ok((await page.locator('.macros').first().innerText()).toUpperCase().includes('CARBS'), 'food page shows protein, carbs and fat');
const rowBg = await page.locator('.fi').first().evaluate((e) => getComputedStyle(e).backgroundColor);
const headBg = await page.locator('.meal h3').first().evaluate((e) => getComputedStyle(e).backgroundColor);
ok(rowBg !== headBg, `food rows are lighter than the meal heading (${rowBg} vs ${headBg})`);
ok(await page.locator('.addbtn').count() >= 4 && (await page.locator('.addbtn').first().evaluate((e) => getComputedStyle(e).borderTopStyle)) === 'dashed', 'framed "+ Add to …" buttons');
// unknown weight
await page.click('[data-act=add-food][data-meal=snack]'); await wait(page, 400);
await page.fill('#fs-name', 'Street pad thai'); await page.fill('#fs-k', '650'); await page.fill('#fs-p', '20');
await page.click('#fs-save'); await wait(page, 600);
ok((await page.locator('.fi', { hasText: 'Street pad thai' }).innerText()).includes('amount unknown'), 'food logged without a weight ("amount unknown")');
await page.click('.fab'); await wait(page, 400); await page.fill('#fs-name', 'street pad'); await wait(page, 200);
ok((await page.locator('#fs-sugg').innerText()).includes('650 kcal/serving'), 'remembered as a per-serving food');
await page.locator('#fs-sugg button', { hasText: 'Street pad thai' }).click(); await wait(page, 150);
ok(await page.inputValue('#fs-k') === '650' && await page.inputValue('#fs-g') === '', 'picking it fills calories, leaves the amount empty');
await page.click('[data-x]'); await wait(page, 200);
// ask the coach to estimate
await page.click('[data-act=add-food][data-meal=snack]'); await wait(page, 400);
await page.fill('#fs-name', 'Auntie mystery curry'); await page.check('#fs-ask'); await wait(page, 100);
ok(await page.locator('#fs-k').isDisabled(), '"Ask coach" leaves calories to the coach');
await page.locator('#fs-file').setInputFiles('./tests/food.jpg'); await wait(page, 600);
await page.click('#fs-save'); await wait(page, 600);
ok(await page.locator('.fi.pending', { hasText: 'Auntie mystery curry' }).count() === 1, 'pending entry shows "waiting"');
const kBefore = Number((await page.locator('[aria-label="Day total"] b.num').first().innerText()).replace(/,/g, ''));
await page.goto(B + '#home'); await wait(page, 400);
ok((await txt(page)).includes("waiting for Coach Pytt's calorie estimate"), 'home explains the food waiting for an estimate');
await coach.goto(B + '#clients'); await wait(coach, 600);
ok((await coach.locator('.cl', { hasText: 'Fern' }).innerText()).includes('1 food to estimate'), 'coach roster flags the food to estimate');
await coach.goto(B + `#c/${fernId}/overview`); await wait(coach, 600);
await coach.locator('[data-act=coach-food-day]').first().click(); await wait(coach, 700);
await coach.locator('.fi.pending [data-act=edit-food]').click(); await wait(coach, 400);
ok((await coach.locator('.sheet h2').innerText()).includes('Estimate'), 'coach opens the estimate sheet');
await coach.fill('#fs-k', '480'); await coach.fill('#fs-c', '30'); await coach.click('#fs-save'); await wait(coach, 900);
await page.goto(B + '#food'); await wait(page, 600);
const kAfter = Number((await page.locator('[aria-label="Day total"] b.num').first().innerText()).replace(/,/g, ''));
ok(kAfter === kBefore + 480, `client total includes the coach's estimate (${kBefore} → ${kAfter})`);
ok((await page.locator('.fi', { hasText: 'Auntie mystery curry' }).innerText()).includes('estimated by coach'), 'entry marked "estimated by coach"');
// photo viewer
await page.locator('.fi', { hasText: 'Auntie mystery curry' }).locator('button.ph').click(); await wait(page, 400);
ok(await page.locator('.lightbox img').count() === 1 && (await page.locator('.lightbox').innerText()).includes('Auntie mystery curry'), 'tapping a food photo opens it full-screen');
const lbBox = await page.locator('.lightbox').boundingBox(); const vp = page.viewportSize();
ok(lbBox.width >= vp.width - 1 && lbBox.height >= vp.height - 1, 'viewer fills the screen');
await page.click('.lightbox [data-close]'); await wait(page, 200);
ok(await page.locator('.lightbox').count() === 0, 'close button closes the viewer');
await page.locator('.fi', { hasText: 'Auntie mystery curry' }).locator('[data-act=edit-food]').click(); await wait(page, 400);
await page.click('#fs-thumb'); await wait(page, 400);
ok(await page.locator('.lightbox').count() === 1, 'in the edit sheet the photo opens full-screen (not the file picker)');
await page.keyboard.press('Escape'); await wait(page, 200);
ok(await page.locator('.lightbox').count() === 0 && await page.locator('.sheet').count() === 1, 'Esc closes the viewer, sheet stays');
await page.click('[data-x]'); await wait(page, 200);
// macro targets from coach
await coach.goto(B + `#c/${fernId}/plan`); await wait(coach, 600);
await coach.fill('input[data-f=fatPct]', '25'); await coach.locator('input[data-f=fatPct]').dispatchEvent('change'); await wait(coach, 300);
ok((await txt(coach)).includes('carbs = the calories left'), 'plan shows protein/fat/carb targets');
await coach.click('[data-act=plan-save]'); await wait(coach, 700);
await page.goto(B + '#home'); await wait(page, 500);
const mac = await page.locator('.macros').innerText();
ok(/Carbs[\s\S]*\/\s*[\d,]+ g/i.test(mac) && /Fat[\s\S]*\/\s*[\d,]+ g/i.test(mac), 'client sees carb and fat targets');
// chat: reply, react, edit, copy-to-note, search, links
await coach.goto(B + `#c/${fernId}/chat`); await wait(coach, 600);
await coach.fill('#msgText', 'Try this guide https://example.com/protein?x=1&y=2'); await coach.click('[data-act=send]'); await wait(coach, 700);
await page.goto(B + '#chat'); await wait(page, 600);
ok(await page.locator('.msg.them a[href="https://example.com/protein?x=1&y=2"]').count() === 1, 'links in messages are clickable');
await page.locator('.msg.them', { hasText: 'Try this guide' }).locator('.meta').click(); await wait(page, 400);
await page.locator('.menu [data-do=reply]').click(); await wait(page, 300);
ok((await page.locator('.replybar').innerText()).includes('Replying to Coach Pytt'), 'reply bar shows the quoted message');
await page.fill('#msgText', 'Thanks, reading it now'); await page.click('[data-act=send]'); await wait(page, 700);
ok((await page.locator('.msg.me').last().locator('.quote').innerText()).includes('Try this guide'), 'reply carries the quote');
ok(await page.locator('.replybar').count() === 0, 'reply bar clears after sending');
await wait(coach, 400);
ok((await coach.locator('.msg.them').last().locator('.quote').innerText()).includes('Try this guide'), 'coach sees the reply with its quote');
await coach.locator('.msg.them').last().locator('.meta').click(); await wait(coach, 400);
await coach.locator('.rxpick [data-rx="💪"]').click(); await wait(coach, 700);
ok((await page.locator('.msg.me').last().locator('.rx').innerText()).includes('💪'), 'coach reaction shows for the client');
await page.locator('.msg.me').last().locator('.meta').click(); await wait(page, 400);
await page.locator('.menu [data-do=edit]').click(); await wait(page, 400);
await page.fill('#em-t', 'Thanks coach, reading it now'); await page.click('#em-save'); await wait(page, 700);
ok((await page.locator('.msg.me').last().innerText()).includes('edited'), 'edited message is marked "edited"');
ok((await coach.locator('.msg.them').last().innerText()).includes('Thanks coach'), 'coach sees the edit');
await page.locator('.msg.them', { hasText: 'Try this guide' }).locator('.meta').click(); await wait(page, 400);
await page.locator('.menu [data-do=note]').click(); await wait(page, 700);
await page.goto(B + '#notes'); await wait(page, 500);
ok((await txt(page)).includes('From chat'), 'message saved as a shared note');
await page.goto(B + '#chat'); await wait(page, 500);
await page.click('[data-act=chat-search]'); await wait(page, 200); await page.fill('#chatQ', 'guide'); await wait(page, 300);
const found = await page.locator('.msg').count(), pm = await page.locator('.msg', { hasText: '5 PM' }).count();
ok(found >= 1 && pm === 0, `chat search filters messages (${found} found, ${pm} unrelated)`);
if (!(found >= 1 && pm === 0)) console.log('DEBUG', await page.inputValue('#chatQ').catch((e) => 'noinput ' + e.message.slice(0, 80)), await page.evaluate(() => [document.activeElement && document.activeElement.id, location.hash, document.querySelectorAll('#chatQ').length]));
await page.click('[data-act=chat-search]'); await wait(page, 200);
// charts: tap readout + ranges
await page.goto(B + '#progress'); await wait(page, 600);
const kc = page.locator('[data-chart=kcal]'); await kc.evaluate((e) => e.scrollIntoView({ block: 'center' })); await wait(page, 200);
const kb = await kc.boundingBox(); await page.touchscreen.tap(kb.x + kb.width - 12, kb.y + kb.height * 0.5); await wait(page, 200);
ok((await page.locator('[data-chart=kcal] .tip').innerText()).includes('Eaten'), 'tapping a calorie bar shows the exact numbers');
await page.click('[data-act=chart-range][data-c=kcal][data-r="7"]'); await wait(page, 400);
const r7 = await page.locator('[data-chart=kcal] svg rect').count(); ok(r7 <= 8, `range chip changes the period (7 days) (${r7} bars)`);
if (r7 > 8) console.log('DEBUG2', await page.evaluate(() => [location.hash, document.querySelector('[data-r="7"]').className, document.querySelectorAll('[data-chart=kcal]').length]));
await page.click('[data-act=chart-range][data-c=kcal][data-r=custom]'); await wait(page, 300);
ok(await page.locator('input[data-ch=chart-date][data-c=kcal]').count() === 2, 'custom date range inputs');
const fc = page.locator('[data-chart=forecast]'); await fc.evaluate((e) => e.scrollIntoView({ block: 'center' })); await wait(page, 200);
const fb = await fc.boundingBox(); await page.touchscreen.tap(fb.x + fb.width * 0.8, fb.y + fb.height * 0.5); await wait(page, 200);
ok(/kg/.test(await page.locator('[data-chart=forecast] .tip').innerText()), 'forecast chart reads the expected weight on a date');
// themes
await page.goto(B + '#look'); await wait(page, 500);
await page.click('[data-act=look-pick][data-id="theme:violet"]'); await wait(page, 500);
await page.reload(); await wait(page, 900);
ok(await page.evaluate(() => document.documentElement.dataset.theme) === 'violet', 'client theme choice is saved');
await coach.goto(B + '#look'); await wait(coach, 500);
await coach.click('[data-act=look-pick][data-id="theme:silver"]'); await wait(coach, 300);
ok(await coach.evaluate(() => document.documentElement.dataset.theme) === 'silver', 'coach can change theme');
await coach.click('[data-act=look-pick][data-id="theme:blue"]'); await wait(coach, 300);
await shot(page, 'J-profile-theme');


// ---------- K. v1.3.1: colours that match, honest chart periods, iPhone top bar ----------
console.log('K. Legends match charts, chart periods, macro colours, top bar');
const sb = await page.evaluate(() => { const e = document.querySelector('.statusbar'); const cs = getComputedStyle(e); return { pos: cs.position, bg: cs.backgroundColor, top: getComputedStyle(document.querySelector('.topbar') || document.body).backgroundColor, html: getComputedStyle(document.documentElement).backgroundColor }; });
ok(sb.pos === 'fixed' && sb.bg === sb.top && sb.html === sb.top, `solid strip under the iPhone clock matches the top bar and page tint (${sb.bg})`);
await coach.goto(B + '#c/mint/overview'); await wait(coach, 900);
const pairs = await coach.evaluate(() => {
  const fills = new Set([...document.querySelectorAll('[data-chart=kcal] svg rect')].map((r) => r.getAttribute('fill')).filter(Boolean).map((c) => { const d = document.createElement('i'); d.style.color = c; document.body.appendChild(d); const v = getComputedStyle(d).color; d.remove(); return v; }));
  const sw = ['cleared', 'over'].map((k) => getComputedStyle(document.querySelector('.sw-' + k)).backgroundColor);
  return { fills: [...fills], sw };
});
ok(pairs.sw.every((c) => pairs.fills.includes(c)), `legend colours are the exact bar colours (${pairs.sw.join(' / ')})`);
await coach.click('[data-act=chart-range][data-c=kcal][data-r="90"]'); await wait(coach, 500);
const n90 = await coach.locator('section[aria-label=Calories] .range-note').innerText();
ok(/–\s*today/.test(n90), `calorie chart says which dates it shows (${n90.replace(/\s+/g, ' ')})`);
await coach.goto(B + '#c/mint/progress'); await wait(coach, 900);
const fc2 = coach.locator('[data-chart=forecast]'); await fc2.evaluate((e) => e.scrollIntoView({ block: 'center' }));
const overlaps = await coach.evaluate(() => {
  const ts = [...document.querySelectorAll('[data-chart] svg text')].filter((t) => t.getAttribute('y') && Number(t.getAttribute('y')) > t.ownerSVGElement.viewBox.baseVal.height - 12).map((t) => t.getBoundingClientRect());
  let n = 0; for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) { const a = ts[i], b = ts[j]; if (Math.abs(a.top - b.top) < 4 && a.left < b.right - 1 && b.left < a.right - 1) n++; }
  return n;
});
ok(overlaps === 0, 'date labels under the charts never overlap');
await coach.click('[data-act=chart-range][data-c=forecast][data-r=custom]'); await wait(coach, 400);
await coach.fill('input[data-ch=chart-date][data-c=forecast][data-end=to]', '2045-01-01'); await wait(coach, 500);
const toVal = await coach.inputValue('input[data-ch=chart-date][data-c=forecast][data-end=to]');
const fnote = await coach.locator('section[aria-label=Forecast] .range-note').innerText();
ok(toVal < '2045-01-01' && fnote.includes('Moved to') && !fnote.includes('2045'), `a date past the forecast is moved to its end and explained (${toVal})`);
await coach.fill('input[data-ch=chart-date][data-c=forecast][data-end=from]', '2000-01-01'); await wait(coach, 500);
const fromVal = await coach.inputValue('input[data-ch=chart-date][data-c=forecast][data-end=from]');
ok(fromVal > '2000-01-01' && (await coach.locator('section[aria-label=Forecast] .range-note').innerText()).includes('(start)'), 'a date before the start is moved to the start');
ok(fnote.startsWith(await coach.evaluate(() => '')) && (await coach.locator('[data-chart=forecast] polyline').count()) >= 2, 'forecast lines drawn for the picked dates');
await coach.click('[data-act=chart-range][data-c=forecast][data-r=journey]'); await wait(coach, 300);
await page.goto(B + '#food'); await wait(page, 500);
const pill = await page.locator('.mp-p').first().evaluate((e) => getComputedStyle(e).backgroundColor).catch(() => null);
const pillC = await page.locator('.mp-c').first().evaluate((e) => getComputedStyle(e).backgroundColor).catch(() => null);
ok(pill && pillC && pill !== pillC, 'protein and carbs have their own colours on food rows');
const bar = await page.locator('.macros .m-p .mk i').first().evaluate((e) => getComputedStyle(e).backgroundColor);
ok(/255, 122, 61/.test(bar), 'protein colour is the same orange in the totals');

// ---------- I. layout at 360px ----------
console.log('I. No horizontal overflow');
const small = await browser.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const sp = await small.newPage(); watch(sp, '[360]');
await sp.goto(B); await sp.click('[data-act=demo-login][data-id=mint]'); await wait(sp, 800); await clearAlerts(sp);
for (const r of ['home', 'food', 'progress', 'chat', 'notes', 'rank', 'me']) {
  await sp.goto(B + '#' + r); await wait(sp, 400);
  const over = await sp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(over <= 0, `client #${r} fits 360px`);
}
await sp.click('[data-act=demo-switch]'); await wait(sp, 300); await sp.click('[data-act=demo-login][data-id=coach]'); await wait(sp, 800);
for (const r of ['clients', 'inbox', 'settings', 'c/mint/overview', 'c/mint/food', 'c/mint/progress', 'c/mint/chat', 'c/mint/notes', 'c/mint/plan']) {
  await sp.goto(B + '#' + r); await wait(sp, 500);
  const over = await sp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(over <= 0, `coach #${r} fits 360px`);
}
await shot(sp, 'I-coach-plan-360');

// ---------- L. v1.3.3: iPhone Home Screen app — nothing readable inside the iOS top blur ----------
console.log('L. iPhone app: text stays clear of the iOS status-bar blur');
const ip = await browser.newContext({ ...devices['iPhone 13'] });
await ip.addInitScript(() => { Object.defineProperty(window.navigator, 'standalone', { get: () => true }); });
const ipp = await ip.newPage();
ipp.on('pageerror', (e) => errs.push('iphone: ' + e.message));
const SAFE = 47, BLUR = 33; // iPhone 12–14 status bar; blur fades out ~31–33pt below it (Pytt's iPhone 13, iOS 27.0.1)
const inBlur = () => ipp.evaluate(([safe, blur]) => {
  document.documentElement.style.setProperty('--safe-t', safe + 'px');
  const d = document.querySelector('.demo-bar'); if (d) d.style.display = 'none';
  const lim = safe + blur, bad = [];
  for (const el of document.querySelectorAll('body *')) {
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || ['svg', 'img'].includes(el.tagName.toLowerCase());
    if (!own) continue;
    const b = el.getBoundingClientRect();
    if (!(b.width && b.height && b.top < lim && b.bottom > 0 && getComputedStyle(el).visibility !== 'hidden')) continue;
    let seen = false;
    for (const y of [Math.max(b.top + 1, 0), Math.min(b.bottom - 1, lim - 1)]) for (const x of [b.left + b.width / 2, b.left + 2, b.right - 2]) {
      const t = document.elementFromPoint(x, y); if (t && (t === el || el.contains(t))) seen = true;
    }
    if (seen) bad.push(el.tagName.toLowerCase() + ':' + (el.textContent || '').trim().slice(0, 20));
  }
  return bad;
}, [SAFE, BLUR]);
const checkBlur = async (label) => { await wait(ipp, 250); const bad = await inBlur(); ok(!bad.length, `iPhone app ${label}: nothing readable under the clock blur${bad.length ? ' — ' + bad.slice(0, 3).join(', ') : ''}`); };
await ipp.goto(B); await ipp.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await ipp.reload(); await wait(ipp, 600);
ok(await ipp.evaluate(() => document.documentElement.classList.contains('ios-app')), 'iPhone Home Screen app is detected before first paint');
await checkBlur('sign-in');
await ipp.click('[data-act=demo-login][data-id=mint]'); await wait(ipp, 900); await clearAlerts(ipp);
await checkBlur('status');
await ipp.mouse.wheel(0, 600); await checkBlur('status scrolled');
for (const r of ['food', 'progress', 'chat', 'me', 'guide/fodmap']) { await ipp.goto(B + '#' + r); await wait(ipp, 600); await checkBlur(r); }
await ipp.goto(B + '#food'); await wait(ipp, 600); await ipp.click('.fab'); await checkBlur('add-food sheet'); await ipp.keyboard.press('Escape');
await ipp.evaluate(async () => (await import('/js/ui.js')).toast('Saved')); await checkBlur('toast');
await ipp.evaluate(async () => (await import('/js/ui.js')).lightbox('data:image/gif;base64,R0lGODlhAQABAAAAACw=', { title: 'Lunch' })); await checkBlur('photo viewer'); await ipp.keyboard.press('Escape');
await ipp.evaluate(() => sessionStorage.clear()); await ipp.goto(B); await wait(ipp, 400);
await ipp.click('[data-act=demo-login][data-id=coach]'); await wait(ipp, 900);
await checkBlur('coach roster');
await ipp.goto(B + '#c/mint/overview'); await wait(ipp, 800); await checkBlur('coach client');
await ipp.mouse.wheel(0, 700); await checkBlur('coach client scrolled (tabs pinned)');
const tabsTop = await ipp.evaluate(() => { const t = document.querySelector('.tabs').getBoundingClientRect(), h = document.querySelector('.topbar').getBoundingClientRect(); return Math.round(t.top - h.bottom); });
ok(Math.abs(tabsTop) <= 2, `coach tabs stay pinned right under the header (gap ${tabsTop}px)`);
await shot(ipp, 'L-iphone-coach');
const plain = await browser.newContext({ ...devices['iPhone 13'] }); const pp = await plain.newPage();
await pp.goto(B); await wait(pp, 400);
ok(!(await pp.evaluate(() => document.documentElement.classList.contains('ios-app'))), 'ordinary Safari tab keeps the normal compact header');
const hdrTop = async (c) => { const pg = await c.newPage(); await pg.goto(B); await wait(pg, 400); await pg.evaluate(() => sessionStorage.clear()); await pg.reload(); await wait(pg, 400);
  await pg.click('[data-act=demo-login][data-id=mint]'); await wait(pg, 700);
  return pg.evaluate(() => ({ app: document.documentElement.classList.contains('ios-app'), pad: parseFloat(getComputedStyle(document.querySelector('.topbar')).paddingTop) })); };
// an iPhone on iOS 18 or older (no Safari 26 features) has no blur: keep the compact header
const old18 = await browser.newContext({ ...devices['iPhone 13'] });
await old18.addInitScript(() => {
  Object.defineProperty(window.navigator, 'standalone', { get: () => true });
  const real = CSS.supports.bind(CSS); const NEW = /anchor-name|animation-timeline|contrast-color/;
  CSS.supports = (...a) => (NEW.test(a.join(' ')) ? false : real(...a));
});
const o = await hdrTop(old18);
ok(!o.app && o.pad === 12, `iPhone app on iOS 18 or older keeps the compact header (gap ${o.pad}px)`);
await old18.close();
const n = await hdrTop(ip);
ok(n.app && n.pad === 34, `iPhone app on iOS 26+ gets the trimmed blur gap (${n.pad}px)`);
await plain.close(); await ip.close();


// ---------- M. v1.4: fibre tracked like the other macros ----------
console.log('M. Fibre');
const fx = await browser.newContext({ ...devices['Pixel 5'], isMobile: true, hasTouch: true });
const fp = await fx.newPage(); watch(fp, '[fibre]');
await fp.goto(B); await fp.evaluate(() => localStorage.clear()); await fp.reload(); await wait(fp, 600);
await fp.click('[data-act=demo-login][data-id=ton]'); await wait(fp, 800);
await clearAlerts(fp);
const limitT = Number((await fp.locator('.kpis div:nth-child(2) b').innerText()).replace(/,/g, ''));
const wantFb = Math.max(25, Math.min(38, Math.round(14 * limitT / 1000)));
const fbTxt = await fp.locator('.macros .m-fb').innerText();
ok(new RegExp(`/\\s*${wantFb} g`).test(fbTxt), `automatic fibre target = 14 g per 1,000 kcal, 25–38 g (${limitT} kcal → ${wantFb} g; shows "${fbTxt.replace(/\s+/g, ' ')}")`);
const fbCol = await fp.locator('.macros .m-fb .mk i').evaluate((e) => getComputedStyle(e).backgroundColor);
const cCol = await fp.locator('.macros .m-c .mk i').evaluate((e) => getComputedStyle(e).backgroundColor);
ok(fbCol === 'rgb(92, 203, 95)' && cCol === 'rgb(255, 216, 74)', `fibre is green (${fbCol}), carbs yellow (${cCol}): different colour names`);
const clearedCol = await fp.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--st-cleared').trim());
ok(clearedCol.toLowerCase() !== '#5ccb5f', 'fibre green is not the "cleared" green');
await fp.goto(B + '#food'); await wait(fp, 500);
const fibreOf = async () => Number((await fp.locator('.macros .m-fb .mv').innerText()).split('/')[0].replace(/[^\d.]/g, ''));
const fb0 = await fibreOf();
await fp.click('[data-act=add-food][data-meal=dinner]'); await wait(fp, 400);
await fp.fill('#fs-name', 'broccoli'); await wait(fp, 200); await fp.click('#fs-sugg button[data-i="0"]'); await wait(fp, 200);
await fp.fill('#fs-g', '150'); await fp.locator('#fs-g').dispatchEvent('input'); await wait(fp, 150);
ok((await fp.inputValue('#fs-fb')) === '4.5', 'picking a food fills fibre from the amount (150 g broccoli → 4.5 g)');
ok(/3\.0 g fibre per 100 g/.test(await fp.locator('#fs-per').innerText()) && /source of fibre/.test(await fp.locator('#fs-per').innerText()), 'per-100 g line shows fibre and a "source of fibre" tag');
await fp.click('#fs-save'); await wait(fp, 600);
ok(Math.abs((await fibreOf()) - fb0 - 4.5) < 0.51, 'day fibre total goes up by 4.5 g (shown rounded)');
ok(await fp.locator('.fi', { hasText: 'Broccoli' }).locator('.mp-fb').count() === 1, 'food row shows a fibre pill');
const fbPill = await fp.locator('.mp-fb').first().evaluate((e) => getComputedStyle(e).backgroundColor);
ok(/92, 203, 95/.test(fbPill), 'fibre pill uses the fibre colour');
// typed by hand, then validation
await fp.click('[data-act=add-food][data-meal=snack]'); await wait(fp, 400);
await fp.fill('#fs-name', 'Chia pudding homemade'); await fp.fill('#fs-k', '210'); await fp.fill('#fs-fb', '300');
await fp.click('#fs-save'); await wait(fp, 200);
ok((await fp.locator('#fs-err').innerText()).includes('Fibre must be 0–200 g'), 'fibre over 200 g is refused with a clear message');
await fp.fill('#fs-fb', '10'); await fp.click('#fs-save'); await wait(fp, 600); await clearAlerts(fp); // today's sample numbers can cross the 30% alert here
ok(Math.abs((await fibreOf()) - fb0 - 14.5) < 0.51, `fibre typed by hand counts (${fb0} → ${await fibreOf()})`);
await fp.click('[data-act=add-food][data-meal=snack]'); await wait(fp, 400);
await fp.fill('#fs-name', 'chia'); await wait(fp, 250);
await fp.click('#fs-sugg button[data-i="0"]'); await wait(fp, 200);
ok((await fp.inputValue('#fs-fb')) === '10', '"My foods" remembers fibre');
await fp.click('#fs-ask').catch(() => {}); await wait(fp, 100);
ok(await fp.locator('#fs-fb').isDisabled(), '"Ask coach" also locks the fibre box');
await fp.click('[data-x]'); await wait(fp, 200);
await fp.click('[data-act=add-food][data-meal=snack]'); await wait(fp, 400);
await fp.fill('#fs-name', 'Mystery shake'); await fp.fill('#fs-k', '150'); await fp.fill('#fs-p', '20'); await fp.click('#fs-save'); await wait(fp, 600);
ok(/Fibre is missing on \d+ food/.test(await txt(fp)), 'day warns when foods have macros but no fibre');
const sumFb = await fp.evaluate(() => { const db = JSON.parse(localStorage.getItem('pt-demo-db-v6')); const t = new Date(); const k = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; return (db[`clients/ton/summary/${k.slice(0, 4)}`].days[k] || {}).fb; });
ok(Math.abs(sumFb - (fb0 + 14.5)) < 0.11, `fibre saved in the daily summary (${sumFb} g)`);
await fp.goto(B + '#me'); await wait(fp, 400);
ok(new RegExp(`Fibre target\\s*at least ${wantFb} g`).test(await txt(fp)), 'Profile shows the fibre target');
// coach sets / turns off the fibre target
const fco = await fx.newPage(); watch(fco, '[fibre-coach]');
await fco.goto(B); await fco.click('[data-act=demo-switch]').catch(() => {}); await wait(fco, 300);
await fco.click('[data-act=demo-login][data-id=coach]'); await wait(fco, 800);
await fco.goto(B + '#c/ton/overview'); await wait(fco, 700);
ok(new RegExp(`Fibre\\s*at least ${wantFb} g`).test(await txt(fco)), 'coach overview shows the fibre target');
await fco.goto(B + '#c/ton/plan'); await wait(fco, 600);
const setFb = async (v) => { await fco.fill('input[data-f=fibreG]', v); await fco.locator('input[data-f=fibreG]').dispatchEvent('change'); await wait(fco, 200); await fco.click('[data-act=plan-save]'); await wait(fco, 600); };
await setFb('5');
ok((await fco.locator('#toasts').innerText()).includes('Fibre must be 10–80 g'), 'coach: fibre target 5 g is refused');
await setFb('30');
await fp.goto(B + '#home'); await wait(fp, 600);
ok(/\/\s*30 g/.test(await fp.locator('.macros .m-fb').innerText()), 'client sees the coach\'s fibre target (30 g)');
await fco.goto(B + '#c/ton/plan'); await wait(fco, 500); await setFb('0');
await fp.reload(); await wait(fp, 700);
ok(!(await fp.locator('.macros .m-fb .meter').count()) && /Fibre/i.test(await fp.locator('.macros').innerText()), `fibre target 0 = no target bar, fibre still counted (${(await fp.locator('.macros .m-fb').innerText()).replace(/\s+/g, ' ')})`);
await fco.goto(B + '#c/ton/plan'); await wait(fco, 500); await setFb('');
await fp.reload(); await wait(fp, 700);
ok(new RegExp(`/\\s*${wantFb} g`).test(await fp.locator('.macros .m-fb').innerText()), 'blank = automatic again');

// ---------- N. v1.4: Food guide ----------
console.log('N. Food guide');
await fp.goto(B + '#home'); await wait(fp, 500);
ok(await fp.locator('.qz').count() === 1, 'Status shows the question of the day (1.16)');
await fp.click('.macros .m-fb a.mk'); await wait(fp, 400);
ok((await fp.evaluate(() => location.hash)) === '#guide/fibre' && /FIBRE/i.test(await fp.locator('.gsec .tag').innerText()), 'tapping Fibre opens the guide on fibre');
ok(/full and regular\?/.test(await fp.locator('.gq').innerText()) && (await fp.locator('.gquick').innerText()).length > 30, 'the topic opens with its question and a short answer');
await fp.click('header a[aria-label=Back]'); await wait(fp, 400);
ok((await fp.evaluate(() => location.hash)) === '#home', 'Back returns to where the guide was opened');
await fp.goto(B + '#food'); await wait(fp, 400);
await fp.click('header a[aria-label^="Food Guide"]'); await wait(fp, 400);
ok((await fp.evaluate(() => location.hash)) === '#guide' && await fp.locator('.gmain .gtile').count() === 6 && await fp.locator('.gextra .gx').count() === 8 && await fp.locator('.mythban').count() === 1 && /START HERE/i.test(await fp.locator('.gsec .tag').innerText()), 'Food log has a guide button; it opens on Start here with the two rows and the Myth buster');
ok(await fp.locator('nav a.on', { hasText: 'Food' }).count() === 1, 'guide sits under the Food tab');
for (const id of ['basics', 'protein', 'carbs', 'fat', 'fibre', 'groups', 'insulin', 'out', 'drinks', 'labels', 'fodmap', 'gi', 'salt']) {
  await fp.goto(B + '#guide/' + id); await wait(fp, 250);
  const n = await fp.locator('.gsec .gblock').count();
  if (n < 3) ok(false, `guide topic ${id} has content (${n} blocks)`);
}
ok(true, 'all 13 guide topics have content');
await fp.goto(B + '#guide/fodmap'); await wait(fp, 300);
const fod = await fp.evaluate(() => document.querySelector('.gsec').textContent); // folded lists count too
ok(/Garlic and onion/.test(fod) && /low-FODMAP/i.test(fod) && /See a doctor/i.test(fod), 'FODMAP page lists triggers, gentler swaps and warning signs');
const fd = fp.locator('.gfold:not([open])').first(); await fd.locator('summary').click(); await wait(fp, 200); const fid = await fp.evaluate(() => [...document.querySelectorAll('.gfold[open]')].pop().id);
await fp.evaluate(async () => { const m = await import('./js/state.js'); m.rerender(); }); await wait(fp, 200);
ok(await fp.evaluate((id) => document.getElementById(id).open, fid), 'a folded list opens, and stays open when the screen redraws');
await fp.click('header a[aria-label=Back]'); await wait(fp, 300); ok((await fp.evaluate(() => location.hash)) === '#food', 'Back leaves the guide in one tap'); await fp.goto(B + '#guide'); await wait(fp, 300);
await fp.fill('#guideQ', 'mango'); await wait(fp, 300);
ok(/match/.test(await fp.locator('.win-h').first().innerText()) && /mango/i.test(await fp.locator('.gblock').first().innerText()), 'search finds "mango"');
ok((await fp.evaluate(() => document.activeElement && document.activeElement.id)) === 'guideQ', 'search box keeps focus while typing');
await fp.fill('#guideQ', 'zzzq'); await wait(fp, 300);
ok(/Nothing about "zzzq"/.test(await txt(fp)), 'search with no match says so');
await fp.fill('#guideQ', ''); await wait(fp, 200);
await fp.goto(B + '#food'); await wait(fp, 300);
await fp.click('[data-act=add-food][data-meal=lunch]'); await wait(fp, 300);
await fp.fill('#fs-name', 'chicken breast, cooked'); await wait(fp, 200); await fp.click('#fs-sugg button[data-i="0"]'); await wait(fp, 200);
ok(/high in protein/.test(await fp.locator('#fs-per').innerText()), 'chicken breast is tagged "high in protein"');
await fp.click('[data-x]'); await wait(fp, 200);
await fco.goto(B + '#settings'); await wait(fco, 400);
await fco.click('section[aria-label="Food Guide"] a'); await wait(fco, 400);
ok((await fco.evaluate(() => location.hash)) === '#guide' && /What your clients see/.test(await txt(fco)), 'coach can open the same guide from Settings');
await fco.click('header a[aria-label=Back]'); await wait(fco, 300);
ok((await fco.evaluate(() => location.hash)) === '#settings', 'coach Back returns to Settings');
await fco.goto(B + '#c/ton/food'); await wait(fco, 500);
await fco.click('.macros .m-p a.mk'); await wait(fco, 400);
ok((await fco.evaluate(() => location.hash)) === '#guide/protein', 'coach tapping Protein on a client opens the guide');
await fco.click('header a[aria-label=Back]'); await wait(fco, 500);
ok((await fco.evaluate(() => location.hash)) === '#c/ton/food' && /Food/.test(await txt(fco)), '…and Back returns to that client');
await sp.goto(B + '#guide/fodmap'); await wait(sp, 300);
ok((await sp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0, 'guide fits 360px');
await sp.goto(B + '#guide'); await wait(sp, 300);
ok((await sp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0, 'guide (topics row) fits 360px');

// ---------- O. v1.4: "Whole journey" really is the whole journey ----------
console.log('O. Forecast periods');
const dbEdit = (pg, fn, arg) => pg.evaluate(fn, arg);
const todayK = await fp.evaluate(() => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; });
const addD = (k, n) => { const d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
await fp.click('[data-act=demo-switch]').catch(() => {}); await fp.goto(B); await wait(fp, 300);
const openForecast = async (who) => {
  await fp.goto(B); await wait(fp, 300);
  if (await fp.locator('[data-act=demo-switch]').count()) { await fp.click('[data-act=demo-switch]'); await wait(fp, 300); }
  await fp.click(`[data-act=demo-login][data-id=${who}]`); await wait(fp, 700);
  await clearAlerts(fp);
  await fp.goto(B + '#progress'); await wait(fp, 700);
  await fp.locator('[data-chart=forecast]').evaluate((e) => e.scrollIntoView({ block: 'center' })); await wait(fp, 200);
  return { note: await fp.locator('section[aria-label=Forecast] .range-note').innerText(), svg: await fp.locator('[data-chart=forecast] svg').innerHTML(), chips: await fp.locator('section[aria-label=Forecast] .ranges').innerText() };
};
let FC = await openForecast('mint');
ok(/From your start to/.test(FC.note), `Whole journey says what it covers (${FC.note.replace(/\s+/g, ' ')})`);
ok(/goal date/.test(FC.svg), 'goal date is marked on the chart');
ok(/Goal weight and goal date/.test(await fp.locator('section[aria-label=Forecast] .legend').innerText()), 'legend explains the green goal lines');
const lnDash = await fp.locator('section[aria-label=Forecast] .legend i.ln.dash').evaluate((e) => getComputedStyle(e).borderTopStyle);
ok(lnDash === 'dashed', 'legend draws "If 100% on track" dashed, like the chart');
ok(!/Until/.test(FC.chips), 'no separate "Until goal weight" chip any more');
// goal date already passed: weigh-ins after it must still show
await dbEdit(fp, ([gd]) => { const db = JSON.parse(localStorage.getItem('pt-demo-db-v6')); db['clients/mint'].goalDate = gd; localStorage.setItem('pt-demo-db-v6', JSON.stringify(db)); }, [addD(todayK, -12)]);
FC = await openForecast('mint');
const wDots = await fp.evaluate(() => { const db = JSON.parse(localStorage.getItem('pt-demo-db-v6')); let n = new Set(); for (const [k, v] of Object.entries(db)) if (k.startsWith('clients/mint/progress/')) for (const it of Object.values(v.items)) if (it.m === 'weight') n.add(it.d); return n.size; });
const drawnDots = await fp.locator('[data-chart=forecast] svg circle[r="4"]').count();
ok(drawnDots >= wDots, `after the goal date, every weigh-in is still drawn (${drawnDots} dots, ${wDots} weigh-in days)`);
ok(/today|reach/.test(FC.note), `whole journey runs at least to today (${FC.note.replace(/\s+/g, ' ')})`);
// forecast restarted: earlier weigh-ins stay in the whole journey, with a "new start" mark
await dbEdit(fp, ([sd, gd]) => { const db = JSON.parse(localStorage.getItem('pt-demo-db-v6')); const p = db['clients/mint']; p.startDate = sd; p.startWeight = 64; p.goalDate = gd; localStorage.setItem('pt-demo-db-v6', JSON.stringify(db)); }, [addD(todayK, -5), addD(todayK, 60)]);
FC = await openForecast('mint');
ok(/From your first weigh-in/.test(FC.note) && /new start/.test(FC.svg), 'after "Restart my forecast", the whole journey still starts at the first weigh-in and marks the new start');
ok(/Start to goal date/.test(FC.chips), '"Start to goal date" chip appears when it differs from the whole journey');
await fp.click('[data-act=chart-range][data-c=forecast][data-r=plan]'); await wait(fp, 300);
const planNote = await fp.locator('section[aria-label=Forecast] .range-note').innerText();
ok(planNote.startsWith(new Date(addD(todayK, -5) + 'T12:00:00').getDate() + ' '), `"Start to goal date" starts on the (new) start date (${planNote.replace(/\s+/g, ' ')})`);
FC = await openForecast('ton');
ok(!/Start to goal date/.test(FC.chips) || /reach/.test(FC.note), 'chip hidden when it would show the same dates');

// ---------- P. v1.4: opens instantly from the phone, works offline, updates itself ----------
console.log('P. Speed, offline and updates');
const { spawn } = await import('node:child_process');
const fs = await import('node:fs'); const os = await import('node:os'); const path = await import('node:path');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gb-sw-'));
fs.cpSync(new URL('../app', import.meta.url).pathname, tmp, { recursive: true });
const stamp = (b) => {
  const swp = path.join(tmp, 'sw.js'), cfp = path.join(tmp, 'js/config.js');
  fs.writeFileSync(swp, fs.readFileSync(swp, 'utf8').replace(/pt-system-[\w]+'/, `pt-system-${b}'`));
  fs.writeFileSync(cfp, fs.readFileSync(cfp, 'utf8').replace(/build: '[\w]*'/, `build: '${b}'`));
};
stamp('aaa');
const srv = spawn('python3', ['-m', 'http.server', '5199'], { cwd: tmp, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 700));
const SWB = 'http://localhost:5199/?demo';
const sx = await browser.newContext({ ...devices['Pixel 5'] });
const reqs = []; sx.on('request', (r) => reqs.push(r.url()));
let sw1 = await sx.newPage(); watch(sw1, '[sw]');
await sw1.goto(SWB); await sw1.evaluate(() => navigator.serviceWorker.ready); await wait(sw1, 500);
await sw1.reload(); await wait(sw1, 600);
ok(await sw1.evaluate(() => !!navigator.serviceWorker.controller), 'service worker controls the app after the first open');
ok(!reqs.some((u) => /fonts\.googleapis|fonts\.gstatic|apis\.google\.com/.test(u)), 'no Google Fonts or Google sign-in iframe requests (fonts are on our site)');
const font = await sw1.evaluate(async () => { await document.fonts.ready; return document.fonts.check('600 16px "Chakra Petch"') && document.fonts.check('16px Barlow'); });
ok(font, 'self-hosted fonts load');
const shellSW = fs.readFileSync(path.join(tmp, 'sw.js'), 'utf8').match(/const SHELL = \[([\s\S]*?)\];/)[1].match(/'[^']+'/g).map((x) => x.slice(1, -1));
const missing = shellSW.filter((f) => !fs.existsSync(path.join(tmp, f)));
ok(!missing.length, `every file the service worker stores exists (${missing.join(', ') || 'all ' + shellSW.length})`);
const appFiles = [...fs.readdirSync(path.join(tmp, 'img/looks')).filter((f) => f.endsWith('.webp')).map((f) => 'img/looks/' + f), ...fs.readdirSync(path.join(tmp, 'js')).filter((f) => f.endsWith('.js')).map((f) => 'js/' + f), ...fs.readdirSync(path.join(tmp, 'js/store')).map((f) => 'js/store/' + f), ...fs.readdirSync(path.join(tmp, 'fonts')).filter((f) => f.endsWith('.woff2')).map((f) => 'fonts/' + f)];
const notStored = appFiles.filter((f) => !shellSW.includes(f));
ok(!notStored.length, `every app file is stored for offline use (${notStored.join(', ') || 'none missing'})`);
const versionOk = await sw1.evaluate(async () => (await import('./js/config.js')).CONFIG.build);
ok(versionOk === 'aaa', 'running build aaa');
await sx.setOffline(true);
const off = await sx.newPage(); watch(off, '[offline]');
await off.goto(SWB).catch(() => {}); await wait(off, 900);
ok(await off.locator('.demo-users, .gauge').count() > 0, 'app opens with no internet (from the copy on the phone)');
await off.close(); await sx.setOffline(false);
// a new version is deployed: the next open picks it up and reloads once by itself
stamp('bbb');
await sw1.close();
const sw2 = await sx.newPage(); watch(sw2, '[sw2]');
let reloads = 0; sw2.on('framenavigated', (f) => { if (f === sw2.mainFrame()) reloads++; });
await sw2.goto(SWB); await wait(sw2, 400);
let got = null;
for (let i = 0; i < 30 && got !== 'bbb'; i++) { await wait(sw2, 300); got = await sw2.evaluate(async () => (await import('./js/config.js')).CONFIG.build).catch(() => null); }
ok(got === 'bbb', `a new version is picked up on the next open (build ${got})`);
await wait(sw2, 1500);
ok(reloads <= 2, `it reloads once, not in a loop (${reloads} loads)`);
// typing when the update lands: no reload until the app is put away
stamp('ccc');
await sw2.click('[data-act=demo-login][data-id=mint]').catch(() => {}); await wait(sw2, 600); await clearAlerts(sw2);
await sw2.evaluate(() => { const i = document.createElement('input'); i.id = 'busyTest'; document.body.appendChild(i); i.focus(); });
await sw2.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()));
await wait(sw2, 2500);
ok(await sw2.evaluate(() => !!document.getElementById('busyTest')), 'no reload while someone is typing');
await sx.close(); srv.kill(); fs.rmSync(tmp, { recursive: true, force: true });
await fx.close();


// ---------- Q. v1.5: navigation and polish ----------
console.log('Q. Navigation and polish');
const qx = await browser.newContext({ ...devices['iPhone 13'] });
const qp = await qx.newPage(); watch(qp, '[nav]');
await qp.goto(B); await qp.evaluate(() => localStorage.clear()); await qp.reload(); await wait(qp, 500);
await qp.click('[data-act=demo-login][data-id=ton]'); await wait(qp, 800);
await clearAlerts(qp);
const tabsTxt = (await qp.locator('nav.nav a').allInnerTexts()).map((t) => t.replace(/\d+/g, '').trim());
ok(tabsTxt.join('|') === 'Status|Food|Train|Progress|Coach|Profile', `client has 6 clear tabs (${tabsTxt.join(', ')})`);
ok(await qp.locator('.topbar a[aria-label="Profile and settings"]').count() === 0, 'no hidden profile icon in headers any more');
await qp.click('nav.nav a[href="#chat"]'); await wait(qp, 500);
ok(await qp.locator('.topbar .subnav a.on', { hasText: 'Chat' }).count() === 1, 'Coach tab opens Chat, with a Chat | Notes switch in the header');
await qp.click('.topbar .subnav a[href="#notes"]'); await wait(qp, 400);
ok((await qp.evaluate(() => location.hash)) === '#notes' && await qp.locator('nav.nav a.on', { hasText: 'Coach' }).count() === 1, 'Notes is under the Coach tab');
await qp.click('nav.nav a[href="#me"]'); await wait(qp, 400);
ok(/Hunter rank, titles and XP/.test(await txt(qp)) && /Guide/.test(await txt(qp)), 'Profile links to rank, food guide and notes');
await qp.click('a.linkrow[href="#rank"]'); await wait(qp, 400);
ok(await qp.locator('nav.nav a.on', { hasText: 'Profile' }).count() === 1, 'rank sits under Profile');
await qp.click('header a[aria-label=Back]'); await wait(qp, 300);
ok((await qp.evaluate(() => location.hash)) === '#me', 'Back from rank returns to Profile');
await qp.goto(B + '#home'); await wait(qp, 500);
await qp.click('[data-act=go-rank]'); await wait(qp, 400);
await qp.click('header a[aria-label=Back]'); await wait(qp, 300);
ok((await qp.evaluate(() => location.hash)) === '#home', 'Back from rank returns to Status when opened from there');
ok(await qp.locator('.quest .ck').first().evaluate((e) => getComputedStyle(e).borderRadius === '50%'), 'quest marks are rings, not checkboxes');
ok(await qp.locator('.quest[data-act=checkin] .go').count() > 0, 'due check-ins show a clear "Log now ›" action');
// + button never hides the last card
await qp.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await wait(qp, 300);
const fabClear = await qp.evaluate(() => { const f = document.querySelector('.fab').getBoundingClientRect(); const w = [...document.querySelectorAll('main .win')].pop().getBoundingClientRect(); return w.bottom <= f.top + 1; });
ok(fabClear, 'the + button never covers the last card at the bottom');
// Progress: jump chips, one-row periods, short history
await qp.goto(B + '#progress'); await wait(qp, 700);
ok(await qp.locator('.jumps .chip').count() >= 4, 'Progress has jump buttons to each section');
await qp.click('.jumps .chip:has-text("Forecast")'); await wait(qp, 900);
const fcTop = await qp.evaluate(() => document.getElementById('sec-forecast').getBoundingClientRect().top - document.querySelector('.topbar').getBoundingClientRect().bottom);
ok(fcTop >= 0 && fcTop < 40, `jump lands the section right under the header (${Math.round(fcTop)}px)`);
const oneRow = await qp.evaluate(() => [...document.querySelectorAll('.ranges')].every((r) => new Set([...r.querySelectorAll('.chip')].map((c) => c.offsetTop)).size === 1));
ok(oneRow, 'chart periods sit on one row');
const wRows = await qp.locator('#sec-weight .quest').count();
ok(wRows === 3, `history shows the latest 3 (${wRows})`);
await qp.click('#sec-weight [data-act=hist-toggle]'); await wait(qp, 300);
ok(await qp.locator('#sec-weight .quest').count() > 3 && /Show fewer/.test(await qp.locator('#sec-weight .more').innerText()), '"Show all" opens the full history');
// coach: all six client tabs visible, solid save bar, switches
const qc = await qx.newPage(); watch(qc, '[nav-coach]');
await qc.goto(B); await qc.click('[data-act=demo-switch]').catch(() => {}); await wait(qc, 300);
await qc.click('[data-act=demo-login][data-id=coach]'); await wait(qc, 700);
await qc.goto(B + '#c/ton/plan'); await wait(qc, 700);
const tabsFit = await qc.evaluate(() => [...document.querySelectorAll('.tabs a')].every((a) => { const r = a.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }));
ok(tabsFit && await qc.locator('.tabs a').count() === 7, 'coach sees all 7 client tabs (Train added in 1.11), none cut off');
ok(await qc.locator('.tabs a.on', { hasText: 'Plan' }).count() === 1, 'current client tab is marked');
const sbBg = await qc.locator('.savebar').evaluate((e) => getComputedStyle(e).backgroundColor);
ok(!/rgba\(.*, 0(\.\d+)?\)$/.test(sbBg), `Save plan bar is solid (${sbBg})`);
ok(await qc.locator('.toggle input[type=checkbox]').first().evaluate((e) => getComputedStyle(e).appearance === 'none'), 'on/off settings are drawn as switches');
for (const r of ['c/ton/overview', 'c/ton/plan']) { await qc.goto(B + '#' + r); await wait(qc, 500); ok((await qc.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0, `coach #${r} fits the screen`); }
await qx.close();


// ---------- R. v1.6: Appearance rewards ----------
console.log('R. Appearance rewards');
const rx = await browser.newContext({ ...devices['iPhone 13'] });
const rp = await rx.newPage(); watch(rp, '[look]');
await rp.goto(B); await rp.evaluate(() => localStorage.clear()); await rp.reload(); await wait(rp, 500);
await rp.click('[data-act=demo-login][data-id=ton]'); await wait(rp, 1500);
const alertTxt = await rp.locator('.sysalert').allInnerTexts();
ok(alertTxt.some((t) => /looks?/.test(t) && /Appearance/.test(t)), 'existing client gets one "Reward" message about the looks already earned');
await clearAlerts(rp);
const gotN = await rp.evaluate(() => (JSON.parse(localStorage.getItem('pt-demo-db-v6'))['clients/ton'].look || {}).got.length);
ok(gotN >= 10, `looks earned so far are saved on the profile (${gotN})`);
ok(await rp.locator('nav.nav a[href="#me"] .badge.dot').count() === 1 && !/\d/.test(await rp.locator('nav.nav a[href="#me"]').innerText()), 'new looks: a quiet dot on Profile, no red number');
await rp.goto(B + '#me'); await wait(rp, 400);
await rp.click('a.linkrow[href="#look"]'); await wait(rp, 500);
ok(await rp.locator('nav.nav .badge.dot').count() === 0, 'opening Appearance clears the badge');
ok(await rp.locator('.ltile .lstate:has-text("New")').count() > 0, 'tiles still say "New" during this visit');
ok(await rp.locator('nav.nav a.on', { hasText: 'Profile' }).count() === 1, 'Appearance sits under Profile');
ok((await rp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0, 'Appearance fits 360–390px');
const slot = async (s) => { await rp.click(`[data-act=look-slot][data-s=${s}]`); await wait(rp, 200); };
const pick = async (id) => { await rp.click(`[data-act=look-pick][data-id="${id}"]`); await wait(rp, 350); };
const html = (a) => rp.evaluate((x) => document.documentElement.getAttribute(x), a);
// every part, one by one
await pick('theme:frost');
ok((await html('data-theme')) === 'frost' && (await rp.evaluate(() => document.querySelector('meta[name=theme-color]').content)) === '#050a10', 'earned colour (Frost, Lv 8) equips, phone top bar follows');
await slot('bg'); await pick('bg:stars'); ok((await html('data-bg')) === 'stars', 'background equips');
await slot('frame'); await pick('frame:double'); ok((await html('data-frame')) === 'double', 'window frame equips');
await slot('bar'); await pick('bar:striped'); ok((await html('data-bar')) === 'striped', 'bar style equips');
await slot('ring'); await pick('ring:segments');
await slot('emblem'); await pick('emblem:shield');
await slot('name'); await pick('name:glow');
await slot('title'); await pick('title:iron');
await slot('fx'); await pick('fx:sparks'); ok((await html('data-fx')) === 'sparks', 'effect equips');
await rp.goto(B + '#home'); await wait(rp, 600);
ok(await rp.locator('.gauge.rg-segments .seg').count() === 1, 'calorie ring uses the equipped shape');
ok(await rp.locator('.topbar .rankb.em-shield').count() === 1, 'rank emblem uses the equipped shape');
ok(await rp.locator('.topbar .nm.nm-glow').count() === 1 && /IRON WILL/i.test(await rp.locator('.topbar .ttl').innerText()), 'name style and title show at the top of Status');
const stripes = await rp.evaluate(() => getComputedStyle(document.querySelector('.macros .meter i'), '::after').backgroundImage);
ok(/repeating-linear-gradient/.test(stripes), 'bars get the stripes');
const pBar = await rp.locator('.macros .m-p .meter i').evaluate((e) => getComputedStyle(e).backgroundColor);
ok(/255, 122, 61/.test(pBar), 'macro colours never change with a look (protein still orange)');
const warnStroke = await rp.evaluate(() => {
  const d = document.createElement('div'); d.innerHTML = '<div class="gauge rg-gradient lv-p20"><svg><circle class="bar" stroke="currentColor"/></svg></div><div class="gauge rg-pulse lv-over"><svg><circle class="bar" stroke="currentColor"/></svg></div>';
  document.body.appendChild(d); const a = getComputedStyle(d.querySelector('.lv-p20 .bar')).stroke, b = getComputedStyle(d.querySelector('.lv-over .bar')).animationName; d.remove(); return [a, b];
});
ok(/255, 181, 71/.test(warnStroke[0]) && warnStroke[1] === 'none', 'warning colours win over ring looks (amber stays amber, no pulse when over)');
// everything survives a restart (before the network answers too)
await rp.reload(); await wait(rp, 900);
ok((await html('data-theme')) === 'frost' && (await html('data-bg')) === 'stars' && (await html('data-frame')) === 'double', 'looks are kept after closing the app');
// effect when logging food
await rp.goto(B + '#food'); await wait(rp, 400);
await rp.click('[data-act=add-food][data-meal=snack]'); await wait(rp, 300);
await rp.fill('#fs-name', 'Apple'); await wait(rp, 150); await rp.click('#fs-sugg button[data-i="0"]'); await wait(rp, 150);
await rp.click('#fs-save'); await wait(rp, 150);
ok(await rp.locator('.fxburst.fx-sparks').count() === 1, 'equipped effect plays when food is logged');
await wait(rp, 1500);
ok(await rp.locator('.fxburst').count() === 0, '…and cleans itself up');
// try on a locked look
await rp.goto(B + '#look'); await wait(rp, 400);
await slot('ring'); await pick('ring:gradient');
ok(/Trying on/.test(await rp.locator('.trybar').innerText()) && await rp.locator('.lookprev .gauge.rg-gradient').count() === 1, 'locked look can be tried on (preview + banner)');
await slot('bg'); await pick('bg:void'); ok((await html('data-bg')) === 'void', 'trying on a locked background shows it everywhere for now');
await rp.goto(B + '#home'); await wait(rp, 400);
ok((await html('data-bg')) === 'stars' && await rp.locator('.gauge.rg-segments').count() === 1, 'leaving Appearance takes the try-on off');
const savedLook = await rp.evaluate(() => JSON.parse(localStorage.getItem('pt-demo-db-v6'))['clients/ton'].look.eq);
ok(savedLook.bg === 'stars' && savedLook.ring === 'segments', 'a try-on is never saved');
// rank screen points to the rewards
await rp.goto(B + '#rank'); await wait(rp, 400);
{ const rw = await rp.locator('section', { hasText: 'Open Appearance' }).last().innerText();
  ok(/REWARDS/i.test(rw) && /Reach Lv \d+/.test(rw) && !/\b100%/.test(rw), 'Rank screen shows the next rewards (never "100%" while still locked)'); }
// a new unlock later: toast
await rp.evaluate(() => { const db = JSON.parse(localStorage.getItem('pt-demo-db-v6')); db['clients/ton'].look.got = db['clients/ton'].look.got.filter((id) => id !== 'emblem:shield' && id !== 'ring:thick'); localStorage.setItem('pt-demo-db-v6', JSON.stringify(db)); });
await rp.goto(B + '#home'); await rp.reload(); await wait(rp, 1500);
ok(/New look unlocked/.test(await rp.locator('#toasts').innerText()), 'a newly earned look is announced');
ok(await rp.locator('.topbar .rankb.em-shield').count() === 1, 'equipped look stays on while it is re-earned');
// reset
await rp.goto(B + '#look'); await wait(rp, 400);
await rp.click('[data-act=look-reset]'); await wait(rp, 300); await rp.click('[data-ok]'); await wait(rp, 500);
ok((await html('data-theme')) === 'blue' && !(await html('data-bg')) && !(await html('data-frame')) && !(await html('data-fx')), 'Back to the default look: exactly the original app');
const afterReset = await rp.evaluate(() => JSON.parse(localStorage.getItem('pt-demo-db-v6'))['clients/ton'].look.got.length);
ok(afterReset >= gotN, 'reset keeps everything unlocked');
// reduced motion: no effect
const rm = await browser.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' });
const rq = await rm.newPage(); watch(rq, '[look-rm]');
await rq.goto(B); await rq.evaluate(() => localStorage.clear()); await rq.reload(); await wait(rq, 400);
await rq.click('[data-act=demo-login][data-id=ton]'); await wait(rq, 1200);
await clearAlerts(rq);
await rq.goto(B + '#look'); await wait(rq, 300); await rq.click('[data-act=look-slot][data-s=fx]'); await rq.click('[data-act=look-pick][data-id="fx:sparks"]'); await wait(rq, 300);
ok(await rq.locator('.fxburst').count() === 0, '"Reduce motion" on the phone: no effects');
await rm.close();
// Mint (female) resets to Rose; coach has everything
const rc = await rx.newPage(); watch(rc, '[look-coach]');
await rc.goto(B); await rc.click('[data-act=demo-switch]').catch(() => {}); await wait(rc, 300);
await rc.click('[data-act=demo-login][data-id=coach]'); await wait(rc, 800);
await rc.goto(B + '#settings'); await wait(rc, 300);
await rc.click('section[aria-label=Appearance] a'); await wait(rc, 400);
ok((await rc.evaluate(() => location.hash)) === '#look' && await rc.locator('.ltile.locked').count() === 0, 'coach can use every look');
await rc.click('[data-act=look-slot][data-s=bg]'); await rc.click('[data-act=look-pick][data-id="bg:void"]'); await wait(rc, 300);
await rc.reload(); await wait(rc, 800);
ok((await rc.evaluate(() => document.documentElement.dataset.bg)) === 'void', "coach's look is saved on the coach's device");
await rc.click('header a[aria-label=Back]'); await wait(rc, 300);
ok((await rc.evaluate(() => location.hash)) === '#settings', 'Back returns to Settings');
await rx.close();


// ---------- S. v1.7: lists keep their place, Food guide rows + goals, inviting guide entry, fantasy looks ----------
console.log('S. 1.7');
const sx2 = await browser.newContext({ ...devices['iPhone 13'] });
const sp2 = await sx2.newPage(); watch(sp2, '[1.7]');
const failed = []; sp2.on('requestfailed', (r) => failed.push(r.url()));
await sp2.goto(B); await sp2.evaluate(() => localStorage.clear()); await sp2.reload(); await wait(sp2, 400);
await sp2.click('[data-act=demo-login][data-id=ton]'); await wait(sp2, 1200); await clearAlerts(sp2);
// rows of options keep their place after a tap
await sp2.goto(B + '#look'); await wait(sp2, 500);
await sp2.evaluate(() => { document.querySelector('.lslots').scrollLeft = 9999; }); await wait(sp2, 200);
const sl0 = await sp2.evaluate(() => document.querySelector('.lslots').scrollLeft);
await sp2.click('[data-act=look-slot][data-s=fx]'); await wait(sp2, 300);
const sl1 = await sp2.evaluate(() => document.querySelector('.lslots').scrollLeft);
ok(sl0 > 50 && Math.abs(sl1 - sl0) < 2, `Appearance parts row stays where it was after picking a far option (${sl0} → ${sl1})`);
await sp2.click('[data-act=look-slot][data-s=title]'); await wait(sp2, 300);
await sp2.evaluate(() => scrollTo(0, 500)); await wait(sp2, 200);
const py0 = await sp2.evaluate(() => scrollY);
// tap a tile that is on screen, without letting the test scroll the page first
const tp = await sp2.evaluate(() => { const t = [...document.querySelectorAll('.ltile:not(.locked):not(.on)')].find((e) => { const r = e.getBoundingClientRect(); return r.top > 120 && r.bottom < innerHeight - 120; }); const r = t.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
await sp2.mouse.click(tp[0], tp[1]); await wait(sp2, 400);
ok(Math.abs((await sp2.evaluate(() => scrollY)) - py0) < 2, 'the page doesn\'t jump when you equip a look');
await sp2.goto(B + '#progress'); await wait(sp2, 700);
const rg2 = sp2.locator('.ranges').nth(1); await rg2.scrollIntoViewIfNeeded(); await rg2.evaluate((e) => { e.scrollLeft = 999; }); await wait(sp2, 200);
const ry0 = await sp2.evaluate(() => scrollY), rl0 = await rg2.evaluate((e) => e.scrollLeft);
await rg2.locator('button').nth(-2).click(); await wait(sp2, 500);
ok(Math.abs((await sp2.locator('.ranges').nth(1).evaluate((e) => e.scrollLeft)) - rl0) < 2 && Math.abs((await sp2.evaluate(() => scrollY)) - ry0) < 2, 'chart period row and the page stay put after choosing a period');
// guide: two rows, all essentials visible, goal picks open on the client's goal
await sp2.goto(B + '#guide/salt'); await wait(sp2, 500);
ok(/1 kg overnight/.test(await sp2.locator('.gq').innerText()) && await sp2.locator('.gtile').count() === 6 && await sp2.locator('.gx').count() === 8, 'a topic shows both rows, its question and a short answer');
const onVis = await sp2.evaluate(() => { const c = document.querySelector('.gextra .gx.on'), r = c.getBoundingClientRect(), p = c.parentElement.getBoundingClientRect(); return r.left >= p.left - 1 && r.right <= p.right + 1; });
ok(onVis, 'the open Good-to-know card is scrolled into view (Salt is the last one)');
await sp2.click('.gtile[href="#guide/fibre"]'); await wait(sp2, 300); await sp2.click('.gtile[href="#guide/protein"]'); await wait(sp2, 300);
ok(await sp2.locator('.gtile.on').count() === 1 && await sp2.locator('.gtile.on', { hasText: 'Protein' }).count() === 1 && await sp2.locator('.gtile', { hasText: 'Fibre' }).locator('.gnum.rd').count() === 1 && await sp2.locator('.gx', { hasText: 'Salt' }).locator('.gx-m.rd').count() === 1, 'topics already read get a tick, the open one is highlighted');
ok(await sp2.evaluate(() => [...document.querySelectorAll('.gmain .gtile')].every((c) => { const r = c.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && c.scrollWidth <= c.clientWidth + 1 && r.height >= 44; })), 'all six Essentials fit and are easy to tap');
await sp2.locator('[data-act=guide-next]').scrollIntoViewIfNeeded(); await sp2.click('[data-act=guide-next]'); await wait(sp2, 500);
ok(await sp2.evaluate(() => { const g = document.querySelector('.gsec').getBoundingClientRect(), b = document.querySelector('.topbar').getBoundingClientRect(); return location.hash === '#guide/carbs' && g.top >= b.bottom - 2 && g.top < b.bottom + 60; }), '"Next: Carbs" lands on the text, not back at the topic buttons');
await sp2.evaluate(() => scrollTo(0, 0)); await sp2.click('.mythban'); await wait(sp2, 400); ok((await sp2.evaluate(() => location.hash)) === '#guide/myths' && await sp2.locator('.qz').count() === 1, 'the Myth buster opens, with the question of the day on top');
await sp2.click('header a[aria-label=Back]'); await wait(sp2, 400); ok((await sp2.evaluate(() => location.hash)) === '#guide/carbs', 'Back from the Myth buster returns to the topic you were reading');
await sp2.goto(B + '#guide/insulin'); await wait(sp2, 300); await sp2.goto(B + '#guide/groups'); await wait(sp2, 300); ok(/Essentials done/.test(await sp2.locator('[data-act=guide-next]').innerText()), 'the last essential leads on to Good to know');
await sp2.goto(B + '#guide/salt'); await wait(sp2, 300); ok(await sp2.locator('[data-act=guide-next]').count() === 0, 'the last topic has no Next button');
await sp2.goto(B + '#guide/carbs'); await wait(sp2, 400);
const mode = await sp2.evaluate(() => JSON.parse(localStorage.getItem('pt-demo-db-v6'))['clients/ton'].mode || 'lose');
ok(await sp2.locator(`.gseg button.on[data-g="${mode}"]`).count() === 1 && await sp2.locator('.gseg .gmine').count() === 1, 'goal picks open on the client\'s own goal, marked with a star');
await sp2.click('.gseg [data-g=gain]'); await wait(sp2, 300);
ok(/Best picks for building muscle/.test(await txt(sp2)) && /White jasmine rice/.test(await txt(sp2)), 'switching goal shows the bulking picks');
await sp2.goto(B + '#guide/satiety'); await wait(sp2, 400);
ok(await sp2.locator('.grank').first().locator('li').count() === 38 && /Boiled potatoes/.test(await sp2.locator('.grank li').first().innerText()), 'satiety index lists all 38 measured foods, potatoes first');
const fillN = await sp2.evaluate(() => document.querySelectorAll('.g-rank')[1].querySelectorAll('li').length);
ok(fillN > 120, `every solid food in the app is ranked by grams per 100 kcal (${fillN})`);
ok(await sp2.locator('.grank-more').count() >= 1, 'long ranking folds behind "Show all"');
ok((await sp2.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0, 'satiety rankings fit the screen');
await sp2.goto(B + '#guide'); await wait(sp2, 300); await sp2.fill('#guideQ', 'beer'); await wait(sp2, 300);
ok(/Drinks & alcohol/.test(await txt(sp2)), 'search finds the new drinks topic');
// inviting entry on the Food log
await sp2.goto(B + '#food'); await wait(sp2, 500);
ok(await sp2.locator('.gnudge').count() === 1 && /Guide/i.test(await sp2.locator('.gnudge').innerText()), 'Food log shows a Food guide card with something useful for today');
const nh = await sp2.locator('.gnudge').getAttribute('href');
await sp2.click('.gnudge'); await wait(sp2, 400);
ok((await sp2.evaluate(() => location.hash)) === nh, 'the card opens the matching guide topic');
await sp2.goto(B + '#food'); await wait(sp2, 300); await sp2.click('[data-act=food-day][data-d="-1"]'); await wait(sp2, 400);
ok(await sp2.locator('.gnudge').count() === 0, 'no guide card on past days');
ok(await sp2.locator('header .gpill').count() === 1, 'the Guide button in the header stands out');
// fantasy looks: give Ton everything, equip a full set
await sp2.evaluate(async () => {
  const { ITEMS } = await import('./js/looks.js');
  const db = JSON.parse(localStorage.getItem('pt-demo-db-v6')); const pr = db['clients/ton'];
  pr.theme = 'celestial'; pr.look = { eq: { ring: 'wyrm', emblem: 'dragon', name: 'flourish', bg: 'circle', frame: 'dragon', bar: 'gilded', title: 'dragonrider', fx: 'dragon' }, got: ITEMS.map((i) => i.id) };
  localStorage.setItem('pt-demo-db-v6', JSON.stringify(db));
});
await sp2.goto(B + '#home'); await sp2.reload(); await wait(sp2, 1200); await clearAlerts(sp2);
const H = (a) => sp2.evaluate((x) => document.documentElement.getAttribute(x), a);
ok((await H('data-theme')) === 'celestial' && (await H('data-frame')) === 'dragon' && (await H('data-bg')) === 'circle', 'fantasy colour, frame and background equip');
ok(/f-dragon-tl\.webp/.test(await sp2.evaluate(() => getComputedStyle(document.querySelector('.view .win:not(.warn):not(.danger)'), '::before').backgroundImage)), 'cards wear the twin-dragon ornaments');
ok(await sp2.locator('.gauge.rg-wyrm .rdeco').count() === 1 && await sp2.locator('.topbar .rankb.em-dragon').count() === 1 && await sp2.locator('.topbar .nm-flourish').count() === 1, 'ring, emblem and name show their fantasy style');
ok((await sp2.evaluate(() => getComputedStyle(document.body, '::before').maskImage || getComputedStyle(document.body, '::before').webkitMaskImage)).includes('bg-circle'), 'summoning circle is behind every screen');
const warnOrn = await sp2.evaluate(() => { const d = document.createElement('section'); d.className = 'win warn'; document.querySelector('.view').appendChild(d); const v = getComputedStyle(d, '::before').backgroundImage; d.remove(); return v; });
ok(!/f-dragon/.test(warnOrn), 'warning cards keep their plain amber frame (no ornaments)');
const cards = await sp2.evaluate(() => { const w = [...document.querySelectorAll('.view > .win')]; return w.length > 1 ? w[1].getBoundingClientRect().top - w[0].getBoundingClientRect().bottom : 99; });
ok(cards >= 46, `cards get room so the dragons never cover anything (${Math.round(cards)} px between cards)`);
for (const f of ['dragon', 'crest', 'blade']) {
  await sp2.evaluate((x) => { document.documentElement.dataset.frame = x; }, f); await wait(sp2, 100);
  ok((await sp2.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0, `${f} frame fits the screen (no sideways scroll)`);
}
await sp2.goto(B + '#food'); await wait(sp2, 400);
await sp2.click('[data-act=add-food][data-meal=snack]'); await wait(sp2, 300);
await sp2.fill('#fs-name', 'Apple'); await wait(sp2, 150); await sp2.click('#fs-sugg button[data-i="0"]'); await wait(sp2, 150);
await sp2.click('#fs-save'); await wait(sp2, 150);
ok(await sp2.locator('.fxburst.fx-dragon').count() === 1, 'Dragon flight plays when food is logged');
await wait(sp2, 1500);
await sp2.goto(B + '#look'); await wait(sp2, 500);
for (const s2 of ['bg', 'frame', 'ring', 'bar', 'emblem', 'name', 'fx']) { await sp2.click(`[data-act=look-slot][data-s=${s2}]`); await wait(sp2, 250); }
ok(/openclipart\.org/.test(await txt(sp2)), 'Appearance credits the artists');
ok(!failed.filter((u) => /img\/looks/.test(u)).length, `every art file loads (${failed.filter((u) => /img\/looks/.test(u)).join(', ') || 'all good'})`);
await sx2.close();
// coach sees all new looks too, and the guide without a "yours" star
const cx3 = await browser.newContext({ ...devices['iPhone 13'] }); const cp3 = await cx3.newPage(); watch(cp3, '[1.7-coach]');
await cp3.goto(B); await cp3.click('[data-act=demo-switch]').catch(() => {}); await wait(cp3, 300);
await cp3.click('[data-act=demo-login][data-id=coach]'); await wait(cp3, 800);
await cp3.goto(B + '#look'); await wait(cp3, 400); await cp3.click('[data-act=look-slot][data-s=frame]'); await wait(cp3, 300);
ok(await cp3.locator('.ltile[data-id="frame:crest"]:not(.locked)').count() === 1, 'coach can wear the Gilded crest');
await cp3.goto(B + '#guide/fat'); await wait(cp3, 400);
ok(await cp3.locator('.gseg .gmine').count() === 0 && await cp3.locator('.gseg button.on[data-g=lose]').count() === 1, 'coach guide shows goal picks (starting on losing fat), no "yours" star');
await cx3.close();
// reduce motion: background circle does not spin
const rm2 = await browser.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' }); const rq2 = await rm2.newPage();
await rq2.goto(B); await wait(rq2, 400); await rq2.evaluate(() => { document.documentElement.dataset.bg = 'circle'; }); await wait(rq2, 100);
const rmc = await rq2.evaluate(() => [getComputedStyle(document.body, '::before').animationName, getComputedStyle(document.body, '::before').content]);
ok(rmc[0] === 'none' && rmc[1] !== 'none', '"Reduce motion": the magic circle shows but stays still');
await rm2.close();

// ---------- T. v1.10: English / Thai ----------
console.log('T. English and Thai');
{
  const EN_UI = ['Daily limit', 'Sign out', 'Food guide', 'Log food', 'Settings', 'Check-ins', 'Save', 'Delete', 'Breakfast', 'Daily quest', 'Forecast', 'Loading'];
  const leftovers = (s) => EN_UI.filter((w) => new RegExp(`\\b${w}\\b`).test(s));
  const tx = await browser.newContext({ ...devices['iPhone 13'] }); const tp = await tx.newPage(); watch(tp, '[th]');
  await tp.goto(B); await tp.evaluate(() => localStorage.clear()); await tp.reload(); await wait(tp, 600);
  ok(await tp.evaluate(() => document.documentElement.lang) === 'en' && await tp.locator('.langsw [data-l=th]').count() === 1, 'sign-in screen offers English | ไทย (English phone → English)');
  await tp.click('.langsw [data-l=th]'); await wait(tp, 500);
  ok(await tp.evaluate(() => document.documentElement.lang) === 'th' && (await txt(tp)).includes('โหมดทดลอง'), 'one tap switches the whole screen to Thai');
  ok(await tp.evaluate(() => localStorage.getItem('pt-lang')) === 'th', 'the choice is remembered on this device');
  await tp.reload(); await wait(tp, 700);
  ok((await txt(tp)).includes('ลองเป็นลูกเทรนใหม่'), 'Thai stays after reopening the app');
  await tp.click('[data-act=demo-login][data-id=mint]'); await wait(tp, 900); await clearAlerts(tp);
  let s = await txt(tp);
  ok(s.includes('สถานะ') && s.includes('ลิมิตต่อวัน') && s.includes('เควสต์ประจำวัน'), 'Status in Thai');
  ok(/[จอพศส]\.? ?\d{1,2} [ก-ฮ]+\.[ก-ฮ]+\./.test(s) || /\d{1,2} (ม\.ค|ก\.พ|มี\.ค|เม\.ย|พ\.ค|มิ\.ย|ก\.ค|ส\.ค|ก\.ย|ต\.ค|พ\.ย|ธ\.ค)\./.test(s), 'dates use Thai month names');
  ok(!leftovers(s).length, `no English left on Status (${leftovers(s).join(', ') || 'none'})`);
  const navT = await tp.locator('.nav a > span:not(.badge):not(.ic)').allInnerTexts();
  ok(JSON.stringify(navT) === JSON.stringify(['สถานะ', 'อาหาร', 'เทรน', 'พัฒนาการ', 'โค้ช', 'โปรไฟล์']), 'bottom tabs in Thai: ' + navT.join(' · '));
  ok(await tp.evaluate(() => [...document.querySelectorAll('.nav a > span:not(.badge):not(.ic)')].every((e) => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().height < 22)), 'tab names fit on one line');
  ok(await tp.evaluate(() => { const e = document.querySelector('.statgrid .kpis span'); return getComputedStyle(e).fontFamily.includes('IBM Plex Sans Thai Looped'); }), 'Thai body text uses the Thai font');
  ok(await tp.evaluate(() => document.fonts.check('16px "IBM Plex Sans Thai Looped"', 'กิน')), 'Thai font is loaded (self-hosted)');
  // food: search in Thai, log, toast in Thai
  await tp.goto(B + '#food'); await wait(tp, 600);
  s = await txt(tp); ok(s.includes('มื้อเช้า') && !leftovers(s).length, `Food log in Thai (${leftovers(s).join(', ') || 'no English left'})`);
  ok((await tp.locator('.meal .fi b').allInnerTexts()).some((n) => /[ก-ฮ]/.test(n)), 'built-in foods logged earlier show their Thai names');
  await tp.click('[data-act=add-food][data-meal=snack]'); await wait(tp, 400);
  await tp.fill('#fs-name', 'กระเพรา'); await wait(tp, 300);
  const sug = await tp.locator('#fs-sugg button span').allInnerTexts();
  ok(sug.length >= 3 && sug.every((x) => x.includes('กะเพรา')), 'typing กระเพรา (common misspelling) finds every กะเพรา dish');
  await tp.fill('#fs-name', 'egg'); await wait(tp, 300);
  ok((await tp.locator('#fs-sugg button span').first().innerText()).includes('ไข่'), 'English search still works and shows Thai names');
  await tp.fill('#fs-name', 'อกไก่'); await wait(tp, 300); await tp.click('#fs-sugg button[data-i="0"]'); await wait(tp, 250);
  ok((await tp.locator('#fs-per').innerText()).includes('ต่อ 100 g'), 'per-100 g line in Thai');
  await tp.click('#fs-save'); await wait(tp, 300);
  ok((await tp.locator('.toast').last().innerText()).includes('บันทึก'), 'logged toast in Thai');
  await clearAlerts(tp);
  // progress, chat, guide, profile, rank, look
  for (const [r, word] of [['progress', 'เช็กอิน'], ['chat', 'ข้อความ'], ['notes', 'โน้ต'], ['rank', 'แรงก์'], ['look', 'รูปลักษณ์'], ['guide/protein', 'โปรตีน'], ['guide/satiety', 'ดัชนีความอิ่ม']]) {
    await tp.goto(B + '#' + r); await wait(tp, 500); s = await txt(tp);
    ok(s.includes(word) && !leftovers(s).length, `#${r} in Thai (${leftovers(s).join(', ') || 'no English left'})`);
  }
  await tp.goto(B + '#look'); await wait(tp, 400);
  ok((await tp.locator('.lslots .chip').allInnerTexts()).every((x) => /[ก-ฮ]/.test(x)), 'Appearance part names in Thai');
  await tp.goto(B + '#guide'); await wait(tp, 300); await tp.fill('#guideQ', 'ไข่'); await wait(tp, 400);
  ok(await tp.locator('.gblock').count() > 3, 'guide search works in Thai (ไข่)');
  await tp.fill('#guideQ', 'oats'); await wait(tp, 400);
  ok(await tp.locator('.gblock').count() > 1 && /ข้าวโอ๊ต/.test(await txt(tp)), 'guide search with an English word finds the Thai text');
  // switch back and forth from Profile, no reload
  await tp.goto(B + '#me'); await wait(tp, 500);
  ok(await tp.locator('.langsw.wide').count() === 1 && /ภาษา · language/i.test(await txt(tp)), 'Profile has the language card (title in both languages)');
  await tp.click('.langsw.wide [data-l=en]'); await wait(tp, 500);
  s = await txt(tp); ok(/language · ภาษา/i.test(s) && s.includes('Daily burn (TDEE)') && await tp.evaluate(() => document.documentElement.lang) === 'en', 'back to English in one tap');
  await tp.click('.langsw.wide [data-l=th]'); await wait(tp, 500);
  ok((await txt(tp)).includes('เผาผลาญต่อวัน (TDEE)'), 'and to Thai again');
  ok(await tp.evaluate(() => { const db = JSON.parse(localStorage.getItem('pt-demo-db-v6')); return db['clients/mint/meta/push'] && db['clients/mint/meta/push'].lang; }) === 'th', 'language saved for closed-app notifications');
  // calorie alert in Thai
  await tp.goto(B + '#food'); await wait(tp, 400);
  await tp.click('[data-act=add-food][data-meal=dinner]'); await wait(tp, 300);
  await tp.fill('#fs-name', 'Big test meal'); await tp.fill('#fs-k', '3000'); await tp.click('#fs-save'); await wait(tp, 700);
  ok(/เกินลิมิต/.test(await tp.locator('.sysalert').innerText().catch(() => '')), 'over-limit warning in Thai'); await clearAlerts(tp);
  // coach in Thai
  await tp.click('[data-act=demo-switch]'); await wait(tp, 300); await tp.click('[data-act=demo-login][data-id=coach]'); await wait(tp, 800); await clearAlerts(tp);
  for (const [r, word] of [['clients', 'ลูกเทรน'], ['inbox', 'ส่งข้อความถึงลูกเทรนทุกคน'], ['settings', 'รหัสเชิญ'], ['c/mint/overview', 'ภาพรวม'], ['c/mint/plan', 'สิ่งที่ติดตาม'], ['c/mint/progress', 'เช็กอิน']]) {
    await tp.goto(B + '#' + r); await wait(tp, 600); s = await txt(tp);
    ok(s.includes(word) && !leftovers(s).length, `coach #${r} in Thai (${leftovers(s).join(', ') || 'no English left'})`);
  }
  await tp.goto(B + '#c/mint/progress'); await wait(tp, 500);
  ok((await txt(tp)).includes('น้ำหนัก'), 'preset check-ins (Weight) show in Thai');
  const tabsT = await tp.evaluate(() => [...document.querySelectorAll('.tabs a')].map((a) => a.getBoundingClientRect().height));
  ok(Math.max(...tabsT) - Math.min(...tabsT) < 2, 'coach client tabs all the same height in Thai');
  await tx.close();
  // a phone set to Thai opens in Thai; 360 px wide screens fit
  const tx2 = await browser.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'th-TH' }); const tq = await tx2.newPage(); watch(tq, '[th-360]');
  await tq.goto(B); await tq.evaluate(() => localStorage.clear()); await tq.reload(); await wait(tq, 700);
  ok(await tq.evaluate(() => document.documentElement.lang) === 'th' && (await txt(tq)).includes('โหมดทดลอง'), 'a phone set to Thai opens in Thai');
  await tq.click('[data-act=demo-login][data-id=mint]'); await wait(tq, 800); await clearAlerts(tq);
  for (const r of ['home', 'food', 'progress', 'chat', 'notes', 'rank', 'me', 'look', 'guide']) {
    await tq.goto(B + '#' + r); await wait(tq, 400);
    ok(await tq.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) <= 0, `Thai #${r} fits 360px`);
  }
  await tq.click('[data-act=demo-switch]'); await wait(tq, 300); await tq.click('[data-act=demo-login][data-id=coach]'); await wait(tq, 800);
  for (const r of ['clients', 'settings', 'c/mint/overview', 'c/mint/plan']) {
    await tq.goto(B + '#' + r); await wait(tq, 500);
    ok(await tq.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) <= 0, `Thai coach #${r} fits 360px`);
  }
  // onboarding in Thai with the switch on the first screen
  await tq.click('[data-act=demo-switch]'); await wait(tq, 300); await tq.click('[data-act=demo-new]'); await wait(tq, 600);
  ok(await tq.locator('.langsw').count() === 1 && (await txt(tq)).includes('ผู้เล่น'), 'new client sees the language switch on the first screen');
  await tq.click('[data-act=ob-next]'); await wait(tq, 300); await tq.click('[data-act=ob-next]'); await wait(tq, 300);
  ok((await txt(tq)).includes('กรอกชื่อของคุณ'), 'onboarding errors in Thai');
  await tx2.close();
}

// ---------- 1.16 ----------
console.log('1.16 Big food list, measures, barcode, question of the day, client order');
{
  const codes = { '8851959132012': { product_name: 'Coke', brands: 'Coca-Cola', quantity: '325 ml', serving_quantity: 325, nutriments: { 'energy-kcal_100g': 42, proteins_100g: 0, carbohydrates_100g: 10.6, sugars_100g: 10.6, fat_100g: 0, sodium_100g: 0.004 } }, '4006381333931': { product_name: 'Mystery bar', nutriments: {} } };
  const asked = []; let net = true;
  const cx = await browser.newContext({ ...devices['Pixel 5'], isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await cx.route('https://world.openfoodfacts.org/**', (r) => { const c = r.request().url().match(/product\/(\d+)/)[1]; asked.push(r.request().url()); if (!net) return r.abort(); return r.fulfill({ json: codes[c] ? { status: 1, product: codes[c] } : { status: 0 } }); });
  // a pretend camera: a picture of a pack, slightly tilted and noisy, like a hand-held phone
  await cx.addInitScript(() => {
    const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'], P = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
    window.bars = (code) => { const R = (d) => [...L[d]].map((b) => (b === '1' ? '0' : '1')).join(''), G = (d) => [...R(d)].reverse().join(''); let s = '101'; for (let i = 1; i < 7; i++) s += P[code[0]][i - 1] === 'L' ? L[code[i]] : G(code[i]); s += '01010'; for (let i = 7; i < 13; i++) s += R(code[i]); return s + '101'; };
    window.pack = (code, tilt = 0.05) => { const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const x = c.getContext('2d'); window.drawPack = () => { x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#b33'; x.fillRect(0, 0, 1280, 720); if (window.cam) { x.translate(640, 360); x.rotate(tilt); x.fillStyle = '#f4f4f0'; x.fillRect(-330, -170, 660, 340); x.fillStyle = '#151515'; [...window.bars(window.cam)].forEach((b, i) => { if (b === '1') x.fillRect(-285 + i * 6, -130, 6, 240); }); } x.fillStyle = `rgba(0,0,0,${Math.random() * 0.02})`; x.fillRect(0, 0, 3, 3); }; window.cam = code; window.drawPack(); setInterval(window.drawPack, 60); return c; };
    const md = navigator.mediaDevices || {}; if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: md });
    md.getUserMedia = async () => { if (window.camMode === 'deny') throw Object.assign(new Error('no'), { name: 'NotAllowedError' }); if (window.camMode === 'none') throw Object.assign(new Error('no'), { name: 'NotFoundError' }); const c = window.pack(window.cam || ''); const st = c.captureStream(15); window.lastStream = st; return st; };
    delete window.BarcodeDetector;
  });
  const p = await cx.newPage(); watch(p, '[1.16]');
  const db = (f, a) => p.evaluate(f, a), DB = () => db(() => JSON.parse(localStorage.getItem('pt-demo-db-v6')));
  const login = async (id) => { if (await p.locator('[data-act=demo-switch]').count()) { await p.click('[data-act=demo-switch]'); await wait(p, 300); } await p.click(`[data-act=demo-login][data-id=${id}]`); await wait(p, 900); await clearAlerts(p); };
  await p.goto(B); await db(() => { localStorage.clear(); sessionStorage.clear(); }); await p.reload(); await wait(p, 600); await login('ton');
  // question of the day
  const xp = async () => { await p.goto(B + '#rank'); await wait(p, 400); return Number((await txt(p)).match(/Total ([\d,]+) XP/)[1].replace(/,/g, '')); };
  const x0 = await xp(); await p.goto(B + '#home'); await wait(p, 500);
  ok(await p.locator('.qz .qz-b').count() === 2 && /\+10 XP/.test(await p.locator('.qz').innerText()), 'Status asks the question of the day with two answers');
  await p.locator('.qz-b').first().click(); await wait(p, 400); await clearAlerts(p);
  ok(await p.locator('.qz.done').count() === 1 && await p.locator('.qz-why').count() === 1 && await p.locator('.qz-b').count() === 0, 'answering shows right or wrong and why, and can\'t be repeated');
  ok(await xp() === x0 + 10, 'it pays 10 XP'); await p.goto(B + '#home'); await wait(p, 400);
  ok(await p.locator('.qz-min').count() === 1, 'afterwards it shrinks to one line'); await p.reload(); await wait(p, 900); await clearAlerts(p);
  ok(await p.locator('.qz-min').count() === 1 && await xp() === x0 + 10, 'the answer is saved: no second 10 XP after a reload');
  await p.goto(B + '#home'); await wait(p, 300); await p.click('.qz-min'); await wait(p, 250); ok(await p.locator('.qz.done').count() === 1, 'tapping it shows the answer again');
  { const z = (await DB())['clients/ton/status/client'].qz; ok(z && z.n === 1 && z.d && z.q && 'lastActive' in (await DB())['clients/ton/status/client'], 'saved on status/client next to what was there'); }
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('pt-demo-db-v6')); Object.assign(d['clients/ton/status/client'].qz, { n: 99999, d: '2020-01-01' }); localStorage.setItem('pt-demo-db-v6', JSON.stringify(d)); }); await p.reload(); await wait(p, 900); await clearAlerts(p);
  ok(await xp() < x0 + 10 * 400, 'a made-up number of answers can\'t buy levels'); await p.goto(B + '#home'); await wait(p, 300); ok(await p.locator('.qz-b').count() === 2, 'a new day brings a new question');
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('pt-demo-db-v6')); d['clients/ton/status/client'].qz = { n: 3, r: 2, d: '2020-01-01' }; localStorage.setItem('pt-demo-db-v6', JSON.stringify(d)); }); await p.reload(); await wait(p, 900); await clearAlerts(p);
  // big list, measures
  const add = async () => { await p.goto(B + '#food'); await wait(p, 400); await p.click('.fab'); await wait(p, 500); };
  const val = (id) => p.inputValue('#fs-' + id);
  await add(); await p.fill('#fs-name', 'cherry'); await wait(p, 250); await p.locator('#fs-sugg [data-i]').first().click(); await wait(p, 200);
  ok(await val('name') === 'Cherries' && Number(await val('k')) > 50 && Number(await val('sg')) > 5, 'cherry is in the list, with sugar and the rest filled in');
  await p.locator('#fs-units .chip', { hasText: 'Each' }).click(); const g0 = Number(await val('g')); await p.click('.ustep [data-n="+"]'); await wait(p, 100);
  ok(Number(await val('g')) - g0 === 8 && /Each/.test(await p.locator('.ustep').innerText()), 'measured in cherries: + adds one'); await p.locator('#fs-units .chip', { hasText: 'Cup' }).click(); ok(Number(await val('g')) % 70 === 0, 'or in cups');
  await p.fill('#fs-g', '50'); await wait(p, 100); ok(await p.locator('#fs-units .chip.on', { hasText: 'Grams' }).count() === 1 && Number(await val('k')) < 50, 'typing grams goes back to grams');
  await p.fill('#fs-name', 'my own cake'); await wait(p, 150); ok(await val('k') === '' && await val('sg') === '' && await p.locator('#fs-units').isHidden(), 'typing another name clears the numbers of the last food');
  await p.fill('#fs-k', '321'); await p.fill('#fs-name', 'my own pie'); ok(await val('k') === '321', 'numbers typed by hand stay');
  await p.fill('#fs-k', ''); await p.fill('#fs-name', ''); await wait(p, 200); ok(await p.locator('.browse [data-cat]').count() === 12 && /7-Eleven/.test(await p.locator('.browse [data-cat]').first().innerText()), 'an empty search offers 12 groups to browse, 7-Eleven first');
  for (let i = 0; i < 12; i++) { await p.locator('.browse [data-cat]').nth(i).click(); await wait(p, 60); const n = await p.locator('#fs-sugg [data-i]').count(); if (n < 40) ok(false, `group ${i} has only ${n}`); await p.click('.bh button'); await wait(p, 60); } ok(true, 'every group opens and goes back');
  await p.fill('#fs-name', 'chiken brest'); await wait(p, 200); ok(/Did you mean/.test(await p.locator('#fs-sugg').innerText()) && /Chicken breast, cooked/.test(await p.locator('#fs-sugg [data-i]').first().innerText()), 'a typo still finds it');
  // edit an old entry: measures appear, numbers stay
  await p.fill('#fs-name', 'boiled egg'); await wait(p, 200); await p.locator('#fs-sugg [data-i]').first().click(); await p.click('#fs-save'); await wait(p, 600); await clearAlerts(p);
  await p.locator('.fi', { hasText: 'Boiled egg' }).last().click(); await wait(p, 500); const ek = await val('k'); ok(/Egg/.test(await p.locator('#fs-units').innerText()), 'editing offers the same measures'); await p.click('.ustep [data-n="+"]'); ok(Number(await val('k')) > Number(ek), 'one more egg'); await p.click('#fs-save'); await wait(p, 400); await clearAlerts(p);
  // barcode: camera, photo, typing, problems
  const scan = async (code, mode = '') => { await p.evaluate(([c, m]) => { window.cam = c; window.camMode = m; }, [code, mode]); await p.click('#fs-scan'); };
  await add(); await scan('8851959132012'); await p.waitForFunction(() => /Coke/.test(document.querySelector('#fs-name').value), null, { timeout: 8000 }).catch(() => {});
  ok(/Coke/.test(await val('name')) && await val('g') === '325' && await val('k') === '137', `the camera reads the pack (${await val('name')}, ${await val('k')} kcal)`);
  ok(await p.evaluate(() => window.lastStream.getTracks().every((x) => x.readyState === 'ended')) && await p.locator('#sc-v').count() === 0, 'the camera is switched off afterwards');
  ok(/Check the numbers/.test(await p.locator('#fs-src').innerText()) && await p.locator('#fs-src a[href*="openfoodfacts.org"][rel*=noopener]').count() === 1, 'it names its source and asks to check the label');
  ok(asked.every((u) => !/ton|gmail|token/i.test(u)), 'only the barcode number is sent'); await p.click('#fs-save'); await wait(p, 600); await clearAlerts(p);
  ok(Object.values((await DB())['clients/ton/meta/foods'].items || (await DB())['clients/ton/meta/foods']).some((m) => m && m.bc === '8851959132012'), 'the pack is remembered with its barcode');
  const n0 = asked.length; await add(); await scan('8851959132012'); await p.waitForFunction(() => /Coke/.test(document.querySelector('#fs-name').value), null, { timeout: 8000 }).catch(() => {}); ok(/before/.test(await p.locator('#fs-src').innerText()) && asked.length === n0, 'scanning it again works without asking the internet');
  // not in the database: type once, then it is known
  await scan('8850006321461', 'deny'); await wait(p, 500); ok(/blocked/.test(await p.locator('#sc-m').innerText()) && await p.locator('#sc-c').isVisible(), 'camera blocked: says what to do and offers typing');
  await p.fill('#sc-c', '8850006321462'); await p.click('#sc-go'); await wait(p, 200); ok(await p.locator('#sc-c').count() === 1 && /doesn't look right/.test(await p.locator('#toasts').innerText()), 'a mistyped number is refused');
  await p.fill('#sc-c', '885 0006 321461'); await p.click('#sc-go'); await wait(p, 600); ok(/isn't in the database yet/.test(await p.locator('#fs-src').innerText()) && await val('name') === '' && await val('k') === '', 'unknown pack: empty form, nothing left from the last food');
  await p.fill('#fs-name', 'Uncle\'s <b>crackers</b>'); await p.fill('#fs-g', '30'); await p.fill('#fs-k', '150'); await p.click('#fs-save'); await wait(p, 600); await clearAlerts(p);
  await add(); await scan('8850006321461'); await p.waitForFunction(() => /crackers/.test(document.querySelector('#fs-name').value), null, { timeout: 8000 }).catch(() => {}); ok(/crackers/.test(await val('name')) && await val('k') === '150', 'typed once, the barcode knows it next time');
  await scan('4006381333931'); await wait(p, 1500); ok(await val('name') === 'Mystery bar' && await val('k') === '', 'a product without numbers gives its name only');
  net = false; await scan('5449000000996'); await wait(p, 1500); ok(/No connection/.test(await p.locator('#fs-src').innerText()), 'offline: says so and lets you type'); net = true; for (let i = errs.length - 1; i >= 0; i--) if (/ERR_FAILED/.test(errs[i])) errs.splice(i, 1);
  await scan('', 'none'); await wait(p, 400); const png = await p.evaluate(() => { window.cam = ''; const c = window.pack('8851959132012', 0.08); return c.toDataURL('image/jpeg', 0.8).split(',')[1]; });
  await p.setInputFiles('#sc-p', { name: 'pack.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(png, 'base64') }); await wait(p, 1500); ok(/Coke/.test(await val('name')), 'a photo of the pack works too');
  await scan('', 'none'); await wait(p, 400); await p.setInputFiles('#sc-p', new URL('./food.jpg', import.meta.url).pathname); await wait(p, 5000); ok(/No barcode found/.test(await p.locator('#sc-m').innerText()), 'a photo without a barcode says so'); await p.locator('.ov [data-x]').last().click(); await wait(p, 200);
  ok(await p.locator('#fs-name').count() === 1, 'closing the scanner keeps the food form open'); await p.locator('.ov [data-x]').last().click(); await wait(p, 200);
  await scan('', '').catch(() => {}); await p.goto(B + '#home'); await wait(p, 300);
  // ---------- 1.17 ----------
  await login('ton'); await add(); await p.click('.browse [data-cat=store]'); await wait(p, 300);
  ok(await p.locator('#fs-sugg .bsec').count() === 12 && /Rice boxes/i.test(await p.locator('#fs-sugg .bsec').first().innerText()), 'the 7-Eleven shelf opens under 12 headings');
  ok(/kcal · \d+ g/.test(await p.locator('#fs-sugg [data-i]').first().innerText()), 'packs show the calories of the whole pack');
  await p.locator('#fs-sugg [data-i]', { hasText: 'Basil chicken rice + fried egg' }).click(); await wait(p, 200); ok(await val('g') === '270' && Number(await val('k')) > 440 && Number(await val('k')) < 520 && /Box/.test(await p.locator('#fs-units').innerText()) && /scan yours/.test(await p.locator('#fs-per').innerText()), `a 7-Eleven box fills itself in (${await val('k')} kcal)`);
  await scan('8851351388888', 'deny'); await wait(p, 400); await p.fill('#sc-c', '8850124003850'); await p.click('#sc-go'); await wait(p, 600); ok(await p.locator('#fs-like').count() === 1, 'unknown pack: offers a similar 7-Eleven food');
  await p.click('#fs-like'); await wait(p, 300); await p.locator('#fs-sugg [data-i]', { hasText: 'Onigiri, salmon' }).click(); await wait(p, 200); await p.click('#fs-save'); await wait(p, 600); await clearAlerts(p);
  await add(); await scan('8850124003850', 'deny'); await wait(p, 400); await p.fill('#sc-c', '8850124003850'); await p.click('#sc-go'); await wait(p, 600); ok(/Onigiri, salmon/.test(await val('name')) && /before/.test(await p.locator('#fs-src').innerText()), 'and that barcode is remembered as the food you picked'); await p.locator('.ov .hd [data-x]').first().click(); await wait(p, 200);
  await login('coach'); ok(/Allowed 1,541–2,022 kcal/.test(await p.locator('.cl', { hasText: 'Ton' }).innerText()), 'the client list shows the calories each client may eat');
  await p.goto(B + '#c/ton/overview'); await wait(p, 500); ok(/1,541 – 2,022 kcal/.test(await p.locator('.alwrow').innerText()), 'so does the overview');
  await p.click('.alwrow'); await wait(p, 500); ok(await p.inputValue('[data-f=clearLow]') === '1541' && await p.inputValue('[data-f=clearHigh]') === '2022', 'Plan opens on the range, in calories');
  const setR = async (f, v) => { await p.fill(`[data-f=${f}]`, v); await p.locator(`[data-f=${f}]`).blur(); await wait(p, 350); };
  await setR('clearLow', '1700'); await setR('clearHigh', '2100'); ok(/1,700 – 2,100/.test(await p.locator('.clr-n').innerText()), 'typing calories sets exactly those calories');
  await p.click('[data-act=plan-cu][data-v=pct]'); await wait(p, 300); ok(await p.inputValue('[data-f=clearLow]') === '88.3' && /= 1,700 kcal/.test(await p.locator('#plan-range').innerText()), 'the same range in %, with the calories next to it');
  await setR('clearHigh', '110'); ok(/1,700 – 2,118/.test(await p.locator('.clr-n').innerText()), '% works as before'); await p.click('[data-act=plan-cu][data-v=kcal]'); await wait(p, 300);
  await setR('clearLow', '500'); await p.click('[data-act=plan-save]'); await wait(p, 300); ok(/Lowest must be 963–1,926 kcal/.test(await p.locator('#toasts').innerText()), 'a range that makes no sense is refused, in calories'); await setR('clearLow', '1700');
  await p.fill('[data-f=targetOverride]', '2200'); await p.locator('[data-f=targetOverride]').blur(); await wait(p, 350); ok(/1,942 – 2,420/.test(await p.locator('.clr-n').innerText()), `another limit moves the range before saving (${await p.locator('.clr-n').innerText()})`); await p.fill('[data-f=targetOverride]', ''); await p.locator('[data-f=targetOverride]').blur(); await wait(p, 350);
  await p.click('[data-act=plan-save]'); await wait(p, 600); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Plan fits');
  await login('ton'); await p.goto(B + '#home'); await wait(p, 400); ok(/Eat 1,700–2,118 kcal today/.test(await txt(p)), 'the client sees the same numbers in the quest'); await login('coach'); await p.goto(B + '#clients'); await wait(p, 300);
  // the coach's order
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('pt-demo-db-v6')); for (const n of ['Anong', 'Bank', 'Chai', 'Dao']) { d['clients/x' + n] = { ...d['clients/ton'], name: n, uid: 'x' + n, id: undefined }; d['plans/x' + n] = { ...d['plans/ton'] }; } localStorage.setItem('pt-demo-db-v6', JSON.stringify(d)); }); await p.goto(B); await p.reload(); await wait(p, 900); await clearAlerts(p); await login('coach');
  const names = async () => (await p.locator('#app .cl .t > b').allInnerTexts()).map((x) => x.trim()), arr = async () => (await p.locator('#arr .ar b').allInnerTexts()).join(' ');
  const auto = await names(); ok(auto.length === 6 && /who needs you/.test(await txt(p)), `before arranging: automatic order (${auto.join(', ')})`);
  await p.click('[data-act=arrange]'); await wait(p, 400);
  const cd = await cx.newCDPSession(p); const drag = async (i, to) => { const h = await p.locator('.ar-h').nth(i).boundingBox(), e = await p.locator('#arr .ar').nth(to).boundingBox(); const x = h.x + 20, y = h.y + 28, y2 = e.y + e.height / 2 + (to > i ? 8 : -8); const ev = (type, yy) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: yy }] }); await ev('touchStart', y); for (let k = 1; k <= 10; k++) { await ev('touchMove', y + ((y2 - y) * k) / 10); await wait(p, 16); } await wait(p, 120); await ev('touchEnd'); await wait(p, 250); };
  await drag(3, 1); const want1 = [...auto]; want1.splice(1, 0, want1.splice(3, 1)[0]); ok(await arr() === want1.join(' '), `dragging with a finger moves the client (${await arr()})`);
  await p.locator('#arr .ar', { hasText: auto[5] }).locator('.ar-p').click(); await wait(p, 250); ok((await arr()).startsWith(auto[5]) && await p.locator('#arr .ar.pin').count() === 1, 'the pin puts a client on top');
  await p.locator('.ar-h').nth(1).focus(); await p.keyboard.press('ArrowUp'); await wait(p, 200); ok(await p.locator('#arr .ar.pin').count() === 2 && /Pinned/.test(await p.locator('#ar-s').textContent()), 'arrow keys work too; over the line = pinned');
  await p.locator('.ov [data-x]').first().click(); await wait(p, 250); ok(/isn't saved yet/.test(await txt(p)), 'closing without saving asks first'); await p.locator('.ov.center button', { hasText: 'Keep arranging' }).click(); await wait(p, 200);
  const final = await arr(); await p.click('#ar-save'); await wait(p, 500); ok((await names()).join(' ') === final && await p.locator('.cl .pinm').count() === 2, `saved: ${final}`);
  { const st = (await DB())['coachPrivate/settings']; ok(st.order.length === 6 && st.pins.length === 2 && st.inviteCode, 'kept in the coach\'s private settings, next to the invite code'); }
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('pt-demo-db-v6')); const last = d['coachPrivate/settings'].order[5]; const k = `clients/${last}/status/chat`; d[k] = { ...(d[k] || {}), lastFrom: 'client', lastAt: Date.now(), lastText: 'hi', uid: last, id: 'chat' }; localStorage.setItem('pt-demo-db-v6', JSON.stringify(d)); }); await p.reload(); await wait(p, 900);
  ok((await names()).join(' ') === final && await p.locator('.cl.need', { hasText: 'New message' }).count() >= 1, 'a new message marks the client but never moves them');
  await p.click('.needb'); await wait(p, 300); const nd = await names(); ok(nd.length < 6 && nd.length > 0 && /Only clients who need you/.test(await txt(p)), `"Need attention" shows only those (${nd.join(', ')})`); await p.click('.ordrow .link'); await wait(p, 200); ok((await names()).length === 6, 'and "Show everyone" brings the rest back');
  await p.goto(B + '#inbox'); await wait(p, 300); await p.click('[data-act=broadcast]'); await wait(p, 300); ok((await p.locator('#bc-who .chip').allInnerTexts()).join(' ') === final, 'message-all lists clients in the same order'); await p.locator('.ov [data-x]').first().click();
  await p.goto(B + '#guide/myths'); await wait(p, 400); await p.locator('.qz-b').first().click(); await wait(p, 300); ok(await p.locator('.qz.done').count() === 1 && !/XP/.test(await p.locator('.qz').innerText()), 'the coach can try the question too (no XP)');
  await login('ton'); ok(!JSON.stringify(await p.evaluate(() => document.body.innerText)).includes('Pin & arrange'), 'clients see nothing of the order');
  await login('coach'); await p.click('[data-act=arrange]'); await wait(p, 300); await p.click('#ar-auto'); await wait(p, 250); await p.locator('.ov.center button', { hasText: 'automatic' }).click(); await wait(p, 400); ok(/who needs you/.test(await txt(p)) && await p.locator('.cl .pinm').count() === 0, 'back to automatic order in one tap');
  await cx.close();
}

console.log(`\n${pass} passed, ${fail} failed`);
console.log(errs.length ? 'CONSOLE ERRORS:\n' + errs.join('\n') : 'no console errors');
await browser.close();
process.exit(fail ? 1 : 0);
