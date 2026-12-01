import { chromium, devices } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const combos = {
  A: { theme: 'celestial', eq: { ring: 'runic', emblem: 'wings', name: 'arcane', bg: 'circle', frame: 'vine', bar: 'smooth', title: 'gatewalker', fx: 'circle' } },
  B: { theme: 'sakura', eq: { ring: 'ornate', emblem: 'laurel', name: 'flourish', bg: 'citadel', frame: 'thorn', bar: 'runic', title: 'runeseeker', fx: 'petals' } },
  C: { theme: 'blue', eq: { ring: 'wyrm', emblem: 'dragon', name: 'runic', bg: 'wyrm', frame: 'dragon', bar: 'gilded', title: 'dragonrider', fx: 'dragon' } },
  D: { theme: 'monarch', eq: { ring: 'ornate', emblem: 'laurel', name: 'gold', bg: 'scales', frame: 'crest', bar: 'scales', title: 'ascendant', fx: 'none' } },
};
const errs = [];
for (const [k, cmb] of Object.entries(combos)) {
  const c = await b.newContext({ ...devices['iPhone 13'] }); const p = await c.newPage();
  p.on('pageerror', e => errs.push(k + e.message)); p.on('console', m => m.type()==='error' && errs.push(k + m.text()));
  const B = 'http://localhost:5173/?demo';
  await p.goto(B); await p.click('[data-act=demo-login][data-id=ton]'); await p.waitForTimeout(1500);
  for (let i=0;i<4;i++){ const x=p.locator('.sysalert button'); if (await x.count()) { await x.first().click(); await p.waitForTimeout(300);} }
  await p.evaluate(async (cmb) => {
    const { ITEMS } = await import('./js/looks.js');
    const db = JSON.parse(localStorage.getItem('pt-demo-db-v4'));
    const pr = db['clients/ton']; pr.theme = cmb.theme; pr.look = { eq: cmb.eq, got: ITEMS.map((i) => i.id) };
    localStorage.setItem('pt-demo-db-v4', JSON.stringify(db));
  }, cmb);
  await p.reload(); await p.waitForTimeout(1500);
  for (let i=0;i<4;i++){ const x=p.locator('.sysalert button'); if (await x.count()) { await x.first().click(); await p.waitForTimeout(300);} }
  await p.goto(B + '#home'); await p.waitForTimeout(900);
  await p.screenshot({ path: `/tmp/cb-${k}-1.png` });
  await p.evaluate(() => scrollTo(0, 650)); await p.waitForTimeout(400);
  await p.screenshot({ path: `/tmp/cb-${k}-2.png` });
  await c.close();
}
console.log('errors', errs);
await b.close();
