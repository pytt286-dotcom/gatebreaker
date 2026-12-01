import { chromium, devices } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const c = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 360, height: 740 } }); const p = await c.newPage(); const errs=[];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type()==='error' && errs.push(m.text()));
const B = 'http://localhost:5173/?demo';
await p.goto(B); await p.click('[data-act=demo-login][data-id=ton]'); await p.waitForTimeout(1500);
for (let i=0;i<4;i++){ const x=p.locator('.sysalert button'); if (await x.count()) { await x.first().click(); await p.waitForTimeout(300);} }
await p.goto(B + '#food'); await p.waitForTimeout(800); await p.screenshot({ path: '/tmp/g1.png' });
await p.goto(B + '#guide/carbs'); await p.waitForTimeout(800); await p.screenshot({ path: '/tmp/g2.png' });
await p.evaluate(() => scrollTo(0, 600)); await p.waitForTimeout(200); await p.screenshot({ path: '/tmp/g3.png' });
await p.goto(B + '#guide/salt'); await p.waitForTimeout(800); await p.screenshot({ path: '/tmp/g4.png' });
console.log('errors', errs, 'overflow', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
await b.close();
