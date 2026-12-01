import { chromium, devices } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const c = await b.newContext({ ...devices['iPhone 13'] }); const p = await c.newPage();
const B = 'http://localhost:5173/?demo';
await p.goto(B); await p.click('[data-act=demo-login][data-id=ton]'); await p.waitForTimeout(1500);
for (let i=0;i<4;i++){ const x=p.locator('.sysalert button'); if (await x.count()) { await x.first().click(); await p.waitForTimeout(300);} }
await p.goto(B + '#look'); await p.waitForTimeout(600);
await p.click('[data-act=look-slot][data-s=title]'); await p.waitForTimeout(300);
await p.evaluate(() => window.scrollTo(0, 700)); await p.waitForTimeout(300);
const y0 = await p.evaluate(() => scrollY);
const tiles = p.locator('.ltile:not(.locked)'); console.log('unlocked', await tiles.count());
await tiles.last().click(); await p.waitForTimeout(400);
console.log('page scrollY before', y0, 'after', await p.evaluate(() => scrollY));
await p.goto(B + '#progress'); await p.waitForTimeout(800);
const rg = p.locator('.ranges').nth(1); await rg.scrollIntoViewIfNeeded(); await rg.evaluate(e => e.scrollLeft = 999); await p.waitForTimeout(300);
const y1 = await p.evaluate(() => scrollY);
const last = rg.locator('button').nth(-2); await last.click(); await p.waitForTimeout(500);
console.log('progress scrollY', y1, '->', await p.evaluate(() => scrollY), 'ranges left', await p.locator('.ranges').nth(1).evaluate(e=>e.scrollLeft));
await b.close();
