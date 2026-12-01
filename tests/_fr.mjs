import { chromium, devices } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const c = await b.newContext({ ...devices['iPhone 13'] }); const p = await c.newPage(); const errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type()==='error' && errs.push(m.text()));
const B = 'http://localhost:5173/?demo';
await p.goto(B); await p.click('[data-act=demo-login][data-id=ton]'); await p.waitForTimeout(1500);
for (let i=0;i<4;i++){ const x=p.locator('.sysalert button'); if (await x.count()) { await x.first().click(); await p.waitForTimeout(300);} }
const frames = (process.argv[2] || 'dragon,blade,vine,thorn,knot,crest').split(',');
const route = process.argv[3] || 'home';
await p.goto(B + '#' + route); await p.waitForTimeout(800);
for (const f of frames) {
  await p.evaluate((f) => { document.documentElement.dataset.frame = f; scrollTo(0, Number(window.__y || 0)); }, f);
  await p.evaluate(() => scrollTo(0, 380)); await p.waitForTimeout(400);
  await p.screenshot({ path: `/tmp/fr-${f}.png` });
}
console.log('errors', errs, 'overflowX', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
await b.close();
