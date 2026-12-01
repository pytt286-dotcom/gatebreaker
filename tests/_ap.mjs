import { chromium, devices } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const c = await b.newContext({ ...devices['iPhone 13'] }); const p = await c.newPage(); const errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type()==='error' && errs.push(m.text()));
p.on('requestfailed', r => errs.push('FAILED ' + r.url()));
const B = 'http://localhost:5173/?demo';
await p.goto(B); await p.click('[data-act=demo-switch]').catch(()=>{}); await p.waitForTimeout(300);
await p.click('[data-act=demo-login][data-id=coach]'); await p.waitForTimeout(900);
await p.goto(B + '#look'); await p.waitForTimeout(700);
for (const s of ['bg','frame','ring','bar','emblem','name','title','fx']) {
  await p.click(`[data-act=look-slot][data-s=${s}]`); await p.waitForTimeout(350);
  const g = p.locator('.ltiles'); await g.scrollIntoViewIfNeeded();
  await g.screenshot({ path: `/tmp/ap-${s}.png` });
}
console.log('errors', errs);
await b.close();
