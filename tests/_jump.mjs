import { chromium, devices } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const c = await b.newContext({ ...devices['iPhone 13'] }); const p = await c.newPage();
const B = 'http://localhost:5173/?demo';
await p.goto(B); await p.click('[data-act=demo-login][data-id=ton]'); await p.waitForTimeout(1500);
for (let i=0;i<4;i++){ const x=p.locator('.sysalert button'); if (await x.count()) { await x.first().click(); await p.waitForTimeout(300);} }
await p.goto(B + '#look'); await p.waitForTimeout(500);
for (const slot of ['title','bg','frame','fx']) {
  await p.click(`[data-act=look-slot][data-s=${slot}]`); await p.waitForTimeout(300);
  await p.evaluate(() => scrollTo(0, 500)); await p.waitForTimeout(200);
  const y0 = await p.evaluate(() => scrollY);
  const tp = await p.evaluate(() => { const t = [...document.querySelectorAll('.ltile:not(.on)')].find((e) => { const r = e.getBoundingClientRect(); return r.top > 120 && r.bottom < innerHeight - 120; }); if (!t) return null; const r = t.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, t.dataset.id]; });
  if (!tp) { console.log(slot, 'no tile'); continue; }
  await p.mouse.click(tp[0], tp[1]); await p.waitForTimeout(500);
  console.log(slot, tp[2], 'scrollY', y0, '->', await p.evaluate(() => scrollY));
}
await b.close();
