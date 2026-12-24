// 1.16: the big food list, search, barcodes, the question of the day and the coach's client order.
// Run: node --test tests/foods.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { MORE, BASE_UNITS } from '../app/js/foods-more.js';
import { FOODS, FOOD_CATS, UNITS, loadMoreFoods, searchFoods, foodsIn, foodMeta, foodCount, mineItem, STORE_SECS } from '../app/js/foods.js';
import { TH_FOOD } from '../app/js/foods-th.js';
import { cleanCode, sameCode, fromOff, lookupCode } from '../app/js/off.js';
import { DUELS, dailyQuiz, quizRight, quizAnswerOk, cleanQuiz, quizXp, quizById } from '../app/js/quiz.js';
import { inOrder, hasOrder, isPinned } from '../app/js/order.js';
import { daysHere } from '../app/js/calc.js';
import { MYTHS } from '../app/js/myths.js';

const base = FOODS.length;
test('a failed download can be retried; loading twice adds nothing twice', async () => {
  assert.equal(await loadMoreFoods(), true); const n = foodCount();
  assert.equal(await loadMoreFoods(), true); assert.equal(foodCount(), n); assert.ok(n >= 1200 && n === base + MORE.length, String(n));
});
test('every food: unique names, Thai name, known group, plausible numbers', () => {
  const en = new Set(FOODS.map((f) => f[0].toLowerCase())), th = new Set(); const cats = new Set(FOOD_CATS.map((c) => c[0]));
  for (const r of MORE) {
    const [name, thn, cat, k, p, c, f, fb, sg, na, po, sf, cl, sv, units] = r, at = name;
    assert.ok(!en.has(name.toLowerCase()), `twice: ${at}`); en.add(name.toLowerCase());
    assert.ok(/[ก-๙]/.test(thn), `Thai: ${at}`); assert.ok(!th.has(thn), `Thai twice: ${thn}`); th.add(thn);
    assert.ok(cats.has(cat), at);
    for (const v of [k, p, c, f, fb, sg, na, po, sf, cl, sv]) assert.ok(Number.isFinite(v) && v >= 0, `${at}: ${r}`);
    assert.ok(k <= 902 && p + c + f <= 101.5, `${at}: ${k} ${p}+${c}+${f}`);
    assert.ok(sg <= c + 0.6 && fb <= c + 0.6 && sf <= f + 0.3, `${at}: sugar/fibre/sat fat bigger than its parent`);
    assert.ok(sv >= 2 && sv <= 1000, `${at} serving ${sv}`);
    const m = 4 * p + 4 * c + 9 * f; // sugar alcohols, alcohol, coffee and very fibrous foods are the exceptions
    if (k > 40 && !/beer|wine|spirit|whisk|vodka|soju|sake|cocktail|rum|gin|highball|mojito|margarita|liqueur|sato|umeshu|champagne|cider|sugar[- ]free|zero|keto|konjac|shirataki|alcohol|lao|makgeolli|brandy|tequila|spritz|daiquiri|sangria|cocoa|bran|chia|flax|psyllium|allulose|erythritol|chewing gum|tonic/i.test(at)) assert.ok(k >= m * 0.72 - 12 && k <= m * 1.35 + 15, `${at}: ${k} kcal, macros say ${Math.round(m)}`);
    for (const u of units.split(',').filter(Boolean)) { const [c2, g] = u.split(':'); assert.ok(UNITS[c2] && Number(g) > 0 && Number(g) <= 1200, `${at}: ${u}`); }
  }
  for (const n of Object.keys(BASE_UNITS)) assert.ok(FOODS.some((f) => f[0] === n), `units for unknown food: ${n}`);
});
test('what people type is found: English, Thai, romanised, typos', () => {
  const first = (q, o) => (searchFoods(q, [], 8, o)[0] || {}).name || '(nothing)', any = (q, re, o) => assert.ok(searchFoods(q, [], 8, o).some((f) => re.test(f.name)), `${q} → ${searchFoods(q, [], 8, o).map((f) => f.name)}`);
  assert.equal(first('cherry'), 'Cherries'); assert.equal(first('cherries'), 'Cherries'); assert.equal(first('chicken breast'), 'Chicken breast, cooked'); assert.equal(first('chiken brest'), 'Chicken breast, cooked');
  for (const [q, re] of [['strawberry', /^Strawberries/], ['blueberry', /^Blueberries/], ['kiwi', /Kiwi/], ['lychee', /Lychee/i], ['mangosteen', /Mangosteen/i], ['bibimbap', /Bibimbap/i], ['tteokbokki', /Tteokbokki/i], ['okonomiyaki', /Okonomiyaki/i], ['gyoza', /Gyoza/i], ['xiao long bao', /Xiao long bao/i], ['lasagna', /Lasagn/i], ['tiramisu', /Tiramisu/i], ['hummus', /Hummus/i], ['quinoa', /Quinoa/i], ['lamb', /Lamb/i], ['duck', /Duck/i], ['protein bar', /Protein bar/i], ['kao soi', /Khao soi/i], ['boat noodle', /Boat noodle/i], ['kai jiao', /omelette/i], ['yoghurt', /Yogurt/], ['doughnut', /Donut/i], ['brocoli', /Broccoli/i], ['croissant', /Croissant/], ['sausage', /sausage/i], ['onigiri', /Onigiri/i], ['matcha', /Matcha/i], ['americano', /Americano|Black coffee/i], ['pizza', /Pizza/], ['steak', /steak/i], ['honey', /Honey/], ['popcorn', /Popcorn/i], ['durian', /Durian/]]) any(q, re);
  for (const q of ['เชอร์รี่', 'สตรอว์เบอร์รี', 'กะเพรา', 'ก๋วยเตี๋ยวเรือ', 'ส้มตำ', 'ข้าวซอย', 'ปลาแซลมอน', 'หมูปิ้ง', 'ซาลาเปา', 'ขนมจีบ', 'ชาไทย', 'โยเกิร์ต', 'ลาบ', 'ต้มยำ', 'กิมจิ', 'ไข่ต้ม', 'กล้วย', 'ผัดไทย', 'บิงซู', 'มาม่า']) assert.ok(searchFoods(q, [], 5).length > 0, q);
  assert.ok(searchFoods('กะเพรา', [], 8).every((f) => !/กระเพาะ/.test(f.name)), 'basil is not fish maw');
  assert.deepEqual(searchFoods('zzzzqq'), []);
});
test('search stays fast on the big list', () => { searchFoods('a'); const t0 = performance.now(); for (const q of ['chicken', 'chiken brest', 'ข้าว', 'kao pad', 'zzzzzz']) searchFoods(q, [], 25); assert.ok(performance.now() - t0 < 600); });
test('groups and measures', () => {
  assert.equal(FOOD_CATS.reduce((n, [c]) => { const l = foodsIn(c, false).length; assert.ok(l >= 40, `${c} ${l}`); return n + l; }, 0), foodCount());
  assert.ok(foodMeta('Cherries').units.some(([u]) => u === 'cup')); assert.ok(foodMeta('Boiled egg').units.length); assert.equal(foodMeta('My own thing'), null); assert.ok(foodMeta(TH_FOOD.Cherries));
});
test('a scanned pack keeps its own numbers, even with the name of a built-in food', () => {
  assert.equal(mineItem({ name: 'Cola', kcal100: 20, g: 325 }).kcal100, mineItem({ name: 'Cola' }).kcal100);
  assert.equal(mineItem({ name: 'Cola', kcal100: 20, g: 325, bc: '8851959132012' }).kcal100, 20);
});

test('barcodes: check digit, spaces, EAN-8, UPC = EAN with a 0', () => {
  assert.equal(cleanCode('8 851959 132012'), '8851959132012'); assert.ok(!cleanCode('8851959132013')); assert.ok(!cleanCode('123')); assert.ok(!cleanCode('')); assert.ok(!cleanCode(null)); assert.ok(!cleanCode('javascript:1'));
  assert.ok(sameCode('0012000161155', '012000161155')); assert.ok(!sameCode('', '')); assert.ok(!sameCode(undefined, '8851959132012'));
});
test('Open Food Facts: reads numbers, refuses nonsense, says what went wrong', async () => {
  const prod = { product_name: 'Coke', brands: 'Coca-Cola', product_quantity: 325, nutrition_data_per: '100g', nutriments: { 'energy-kcal_100g': 42, proteins_100g: 0, carbohydrates_100g: 10.6, sugars_100g: 10.6, fat_100g: 0, sodium_100g: 0.004 } };
  const x = fromOff(prod, false); assert.equal(x.kcal100, 42); assert.equal(x.sg100, 10.6); assert.equal(x.na100, 4, 'sodium is in grams there, mg here'); assert.ok(/Coke/.test(x.name));
  const sv = (quantity, kcal) => fromOff({ product_name: 'x', quantity, nutriments: { 'energy-kcal_100g': kcal } }).serving;
  assert.equal(sv('400 g', 539), 30, 'a jar of spread is not one serving'); assert.equal(sv('350 g', 160), 350, 'a ready meal is'); assert.equal(sv('45 g', 540), 45); assert.equal(sv('1 l', 42), 100); assert.equal(sv('325 ml', 42), 325);
  const via = (json, ok = true, status = 200) => lookupCode('8851959132012', { fetchFn: async () => ({ ok, status, json: async () => json }), ms: 200 });
  assert.equal((await via({ status: 1, product: prod })).st, 'ok'); assert.equal((await via({ status: 0 }, false, 404)).st, 'none'); assert.equal((await via({ status: 1, product: { product_name: 'X', nutriments: {} } })).st, 'nofacts');
  assert.equal((await lookupCode('8851959132012', { fetchFn: async () => { throw new Error('net'); }, ms: 200 })).st, 'offline');
  assert.equal((await lookupCode('8851959132012', { fetchFn: (u, { signal }) => new Promise((_, no) => { signal.onabort = () => no(new Error('abort')); }), ms: 60 })).st, 'offline', 'a hanging connection gives up');
});

test('question of the day: every number in it is the food list\'s number, and the answer is clear', () => {
  const K = { kcal: 'kcal100', p: 'p100', sg: 'sg100', na: 'na100', fb: 'fb100' };
  assert.equal(new Set(DUELS.map((d) => d.id)).size, DUELS.length); assert.ok(DUELS.length >= 30);
  for (const d of DUELS) {
    for (const [n, th, g, v] of [d.a, d.b]) { const f = mineItem({ name: n }); assert.ok(f.kcal100 !== undefined && f.serving === g, `${d.id} ${n}`); assert.equal(TH_FOOD[n], th, n); const x = (f[K[d.m]] * g) / 100; assert.ok(Math.abs(x - v) <= (d.m === 'kcal' || d.m === 'na' ? 1 : 0.11), `${d.id} ${n}: ${v} vs ${x}`); }
    assert.ok(d.a[3] > d.b[3] * 1.2, `${d.id}: too close to ask`);
  }
});
test('question of the day: changes daily, alternates, no repeat within 7 weeks, fair sides', () => {
  let left = 0, duels = 0; const last = new Map(), day = (i) => new Date(Date.UTC(2026, 11, 20 + i)).toISOString().slice(0, 10);
  for (let i = 0; i < 730; i++) {
    const q = dailyQuiz(day(i)); assert.notEqual(q.kind, dailyQuiz(day(i + 1)).kind);
    if (last.has(q.id)) assert.ok(i - last.get(q.id) >= 49, `${q.id} again after ${i - last.get(q.id)} days`); last.set(q.id, i);
    if (q.kind === 'duel') { duels++; if (q.left === q.x.a) left++; assert.ok(quizRight(q, 'a') && !quizRight(q, 'b')); }
    assert.ok(quizById(q.id)); assert.ok(!quizAnswerOk(q, 'x'));
  }
  assert.equal(last.size, DUELS.length + MYTHS.length, 'every question gets its turn'); assert.ok(left / duels > 0.35 && left / duels < 0.65, `${left}/${duels}`);
  assert.ok(dailyQuiz('rubbish').id);
});
test('quiz XP: 10 a day, never more than the days they have been here, safe on broken data', () => {
  assert.equal(quizXp({ n: 5, r: 2 }, 10), 50); assert.equal(quizXp({ n: 9999 }, 10), 100); for (const bad of [null, undefined, 'x', { n: -4 }, { n: 'NaN' }, { n: Infinity }, []]) assert.equal(quizXp(bad, 10), 0);
  assert.equal(cleanQuiz({ n: 2, r: 9 }).r, 2);
});

test('"Restart my forecast" moves the start date but takes no quiz XP away', () => {
  const at = new Date(2026, 9, 1, 12).getTime();
  assert.equal(daysHere({ startDate: '2026-12-20', createdAt: at }, '2026-12-20'), 81); assert.equal(daysHere({ startDate: '2026-12-20' }, '2026-12-20', { '2026-12-11': {}, '2026-12-15': {} }), 10);
  assert.equal(daysHere({ startDate: '2027-01-05' }, '2026-12-20'), 1); assert.equal(daysHere({ createdAt: 'x', consentAt: 5 }, '2026-12-20'), 1);
});
test('client order: pins first, new clients next, nobody moves by themselves', () => {
  const rows = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id })), ids = (st, auto) => inOrder(rows, st, (r) => r.id, auto).map((r) => r.id).join('');
  const rev = (x, y) => (x.id < y.id ? 1 : -1);
  assert.equal(ids(null, rev), 'edcba'); assert.equal(ids({ order: [], pins: ['a'] }, rev), 'edcba', 'no order saved = automatic');
  assert.equal(ids({ order: ['d', 'c', 'b', 'a', 'e'], pins: ['b', 'c'] }, rev), 'cbdae'); assert.equal(ids({ order: ['c', 'a'], pins: ['a'] }, rev), 'abdec', 'b, d, e are new');
  assert.equal(ids({ order: ['gone', 'e', 'e', 7, null, 'a', 'b', 'c', 'd'], pins: ['gone'] }, rev), 'eabcd'); assert.equal(ids({ order: 'rubbish' }, rev), 'edcba');
  assert.ok(!isPinned({ order: [], pins: ['a'] }, 'a') && isPinned({ order: ['a'], pins: ['a'] }, 'a') && !hasOrder({}));
  assert.deepEqual(rows.map((r) => r.id), ['a', 'b', 'c', 'd', 'e'], 'the input is not changed');
});
test('offline: every app file is in the service worker list', () => {
  const sw = readFileSync('app/sw.js', 'utf8'), walk = (d) => readdirSync(`app/${d}`, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  for (const f of walk('js')) if (f.endsWith('.js')) assert.ok(sw.includes(`'${f}'`), f);
});

// ---------- 1.17: 7-Eleven, packaged and everyday Thai food ----------
test('7-Eleven shelf: big enough, in order under headings, believable packs', () => {
  const st = foodsIn('store', false); assert.ok(st.length >= 160, String(st.length)); assert.ok(st.every((f) => f.sec && f.pack));
  assert.deepEqual([...new Set(st.map((f) => f.sec))], STORE_SECS.map((x) => x[1]), 'every heading used once, in order');
  for (const f of st) { const k = f.kcal100 * f.serving / 100; assert.ok(k <= 700, `${f.name}: ${k} kcal a pack`); assert.ok(foodMeta(f.name).units.length, f.name); }
  for (const q of ['7-11', '7-Eleven', '7 eleven', 'seven', 'เซเว่น']) assert.equal(searchFoods(q, [], 8, {}).length, 8, q);
  for (const q of ['ezygo', 'อีซี่โก', 'toastie', 'ซาลาเปา', 'ขนมจีบ', 'big pao', 'meiji', 'dutch mill', 'mama', 'lays', 'hooray', 'yakult', 'birdy', 'pocky']) assert.ok(searchFoods(q, [], 25, {}).some((f) => f.pack), q);
});
test('everyday Thai dishes are in the list under the name people type', () => {
  const L = 'ข้าวไข่ดาว|ข้าวไก่ทอด|ข้าวราดแกง|คั่วกลิ้ง|ต้มเลือดหมู|ใบเหลียงผัดไข่|หมูฮ้อง|สะตอผัดกุ้ง|ผัดฉ่า|ผัดเผ็ด|พริกแกงหมูกรอบ|หมูผัดกะปิ|ผัดถั่วงอก|มาม่าผัด|ผัดไทยกุ้งสด|หมี่กะทิ|เส้นเล็กน้ำใส|บะหมี่แห้ง|ขนมจีนน้ำยาป่า|ปลากะพงนึ่งมะนาว|ปลานิลเผา|ลาบปลาดุก|ซุปหน่อไม้|ตับหวาน|ตำแตง|ตำถั่ว|กุ้งแช่น้ำปลา|แซลมอนดอง|ข้าวจี่|ลูกชิ้นทอด|เปาะเปี๊ยะทอด|หอยจ๊อ|แกงเทโพ|แกงขี้เหล็ก|แกงเห็ด|หมูจุ่ม|ไข่ยัดไส้|มันปิ้ง|ข้าวเหนียวถั่วดำ|เฉาก๊วยนมสด|น้ำเต้าหู้|ข้าวผัดรถไฟ|ข้าวมันไก่|ข้าวขาหมู|ส้มตำไทย|ข้าวซอยไก่'.split('|');
  for (const q of L) { const r = searchFoods(q, [], 3, { th: true })[0]; assert.ok(r && !r.typo, q); }
});
test('Open Food Facts: whole-box numbers typed as "per 100 g" are spread over the box', () => {
  const p = (name, quantity, n) => ({ product_name: name, quantity, nutriments: n });
  const a = fromOff(p('ข้าวหมูกระเทียม', '260 g', { 'energy-kcal_100g': 430, proteins_100g: 21, carbohydrates_100g: 68, fat_100g: 8, sodium_100g: 0.97 }));
  assert.ok(a.ok && a.whole); assert.equal(a.kcal100, 166); assert.equal(a.p100, 8.1); assert.equal(a.na100, 373); assert.equal(a.serving, 260);
  const same = fromOff(p('ข้าวผัดปู', '210 g', { 'energy-kcal_100g': 219, proteins_100g: 5.7, carbohydrates_100g: 31.4, fat_100g: 8.1, sodium_100g: 0.43 })); assert.ok(!same.whole && same.kcal100 === 219);
  for (const [n, q, k] of [['Spaghetti no. 5', '400 g', { 'energy-kcal_100g': 360, proteins_100g: 12, carbohydrates_100g: 73, fat_100g: 1.5, sodium_100g: 0.01 }], ['มาม่า บะหมี่กึ่งสำเร็จรูป', '180 g', { 'energy-kcal_100g': 466, proteins_100g: 10, carbohydrates_100g: 62, fat_100g: 18, sodium_100g: 2.4 }], ['Rice crackers', '200 g', { 'energy-kcal_100g': 440, proteins_100g: 7, carbohydrates_100g: 80, fat_100g: 10, sodium_100g: 0.6 }]]) assert.ok(!fromOff(p(n, q, k)).whole, n);
});
test('Food Guide: every question sits in one of the four lists', async () => {
  const { ASK, ASK_GROUPS, GUIDE } = await import('../app/js/guide.js');
  assert.deepEqual(ASK_GROUPS.flatMap((g) => g[1]), ASK.map((a) => a[0])); assert.equal(ASK.length, GUIDE.length);
});
