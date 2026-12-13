// Built-in food list: [name, kcal/100 g, protein g/100 g, carbs g/100 g, fat g/100 g, typical serving g, fibre g/100 g]
// Carbs are total carbs, so fibre is part of the carbs (as on Thai and US labels).
// Values are cooked weight unless noted.
// CALORIES USE THE UPPER END of the usual published range for each food, and
// protein and fibre the lower end (coach's rule: overstate the bad, understate the good).
// Restaurant and street food varies a lot, so the safe side is the high side:
// if a client's log says "on track", reality is on track or better.
// Clients can always edit any number, and the foods they log are remembered as "My foods".
export const FOODS = [
  // --- Thai dishes ---
  ['Jasmine rice, cooked', 145, 2.5, 32, 0.3, 180, 0.3], ['Sticky rice, cooked', 200, 3.5, 44, 0.4, 120, 0.5], ['Brown rice, cooked', 125, 2.5, 26, 1, 180, 1.5],
  ['Riceberry rice, cooked', 150, 3, 31, 1.2, 180, 1.5], ['Rice porridge (jok) with pork', 90, 3.5, 12, 3, 350, 0.2], ['Khao tom (rice soup) with shrimp', 75, 4, 11, 1.5, 400, 0.2],
  ['Pad kra pao chicken (no rice)', 200, 14, 6, 13, 180, 0.8], ['Pad kra pao pork (no rice)', 250, 13, 6, 19, 180, 0.8], ['Pad kra pao with rice & fried egg', 190, 7.5, 22, 8, 450, 0.5],
  ['Khao man gai (chicken rice)', 200, 8.5, 24, 7.5, 380, 0.3], ['Khao mok gai (chicken biryani)', 195, 8, 24, 7.5, 400, 0.5], ['Khao pad (fried rice) chicken', 190, 6, 25, 7, 350, 0.5],
  ['Khao pad (fried rice) shrimp', 185, 6, 25, 6.5, 350, 0.5], ['Pad thai with shrimp', 215, 7, 28, 8, 300, 1], ['Pad see ew pork', 210, 6.5, 26, 9, 320, 0.8],
  ['Rad na', 140, 5, 17, 5.5, 400, 0.6], ['Pad krapow moo krob (crispy pork)', 300, 11, 6, 26, 200, 0.6], ['Khao kha moo (pork leg rice)', 200, 8.5, 21, 9, 400, 0.4],
  ['Moo ping (grilled pork skewer)', 280, 17, 10, 19, 100, 0.2], ['Gai yang (grilled chicken)', 215, 23, 2, 13, 150, 0], ['Kor moo yang (grilled pork neck)', 340, 15, 2, 30, 120, 0],
  ['Larb moo (minced pork salad)', 175, 14, 5, 11, 200, 1], ['Larb gai (minced chicken salad)', 145, 15, 5, 7, 200, 1], ['Nam tok moo', 190, 15, 5, 12, 200, 0.8],
  ['Som tam Thai (papaya salad)', 75, 1.5, 13, 2, 250, 1.8], ['Som tam poo plara', 60, 2, 10, 1.2, 250, 1.6], ['Yum woon sen (glass noodle salad)', 130, 5.5, 15, 5.5, 250, 0.8],
  ['Tom yum goong (clear)', 45, 3.5, 3, 2, 400, 0.5], ['Tom yum goong (creamy)', 85, 3.5, 3.5, 6.5, 400, 0.5], ['Tom kha gai', 120, 4.5, 4, 9.5, 400, 0.6],
  ['Green curry chicken', 160, 7, 5, 12.5, 300, 1], ['Red curry pork', 165, 7, 5, 13, 300, 1], ['Massaman curry chicken', 180, 6.5, 10, 12.5, 300, 1],
  ['Panang curry pork', 200, 8.5, 6, 15.5, 250, 0.8], ['Kaeng som (sour curry) fish', 55, 4.5, 5, 1.5, 350, 1], ['Kaeng jued (clear soup) tofu & pork', 40, 3, 2, 2, 400, 0.4],
  ['Khao soi chicken', 165, 6.5, 15, 8.5, 450, 0.6], ['Kuay teow nam (noodle soup) pork', 85, 4, 10, 3, 500, 0.3], ['Boat noodles (kuay teow ruea)', 95, 4.5, 11, 3.5, 400, 0.3],
  ['Yen ta fo', 90, 3.5, 11, 3.5, 500, 0.4], ['Bami moo daeng (egg noodles red pork)', 175, 7.5, 22, 6, 350, 0.6], ['Pad pak boong (morning glory)', 110, 2.5, 4, 9, 150, 1.5],
  ['Pad pak ruam (mixed stir-fried veg)', 95, 2, 5, 7.5, 200, 1.8], ['Kai jeow (Thai omelette)', 320, 10, 1.5, 30, 120, 0], ['Fried egg (kai dao)', 230, 13, 0.8, 19, 50, 0],
  ['Boiled egg', 155, 12.5, 1.1, 10.6, 50, 0], ['Pla tod (fried fish)', 260, 19, 5, 18, 150, 0], ['Pla nueng manao (steamed fish lime)', 115, 16, 3, 4, 300, 0.3],
  ['Goong ob woon sen (shrimp glass noodles)', 185, 8, 20, 8, 300, 0.6], ['Satay chicken with peanut sauce', 250, 17, 9, 16, 150, 0.8], ['Gai tod (fried chicken)', 310, 19, 9, 22, 150, 0.3],
  ['Spring rolls, fried', 290, 4.5, 28, 17.5, 100, 1.2], ['Moo satay', 260, 16, 8, 18, 120, 0.5], ['Thai sausage (sai krok)', 340, 11, 12, 27, 80, 0.3],
  ['Mango sticky rice', 280, 3, 46, 9.5, 250, 0.9], ['Khanom krok', 260, 2.5, 30, 14.5, 100, 0.5], ['Roti with condensed milk', 380, 5.5, 47, 18.5, 120, 1],
  ['Thai milk tea (cha yen), sweet', 95, 0.8, 15, 3.5, 400, 0], ['Thai iced coffee (oliang), sweet', 75, 0.3, 17, 0.6, 400, 0], ['Iced latte, no sugar', 50, 2.3, 3.5, 2.6, 400, 0],
  ['Bubble milk tea with pearls', 110, 0.8, 19, 3.3, 500, 0], ['Coconut water', 24, 0.5, 5.5, 0.2, 300, 0], ['Fresh orange juice', 50, 0.6, 11.5, 0.2, 250, 0.2],
  // --- Proteins ---
  ['Chicken breast, cooked', 170, 30, 0, 4.5, 150, 0], ['Chicken thigh, skinless, cooked', 215, 25, 0, 12, 150, 0], ['Chicken breast, raw', 125, 22, 0, 3, 200, 0],
  ['Pork loin, cooked', 230, 26, 0, 14, 150, 0], ['Pork belly, cooked', 540, 9, 0, 55, 100, 0], ['Minced pork, cooked', 300, 23, 0, 23, 120, 0],
  ['Beef steak (sirloin), cooked', 250, 27, 0, 15.5, 200, 0], ['Lean minced beef, cooked', 250, 25, 0, 16, 150, 0], ['Salmon, cooked', 230, 21, 0, 15.5, 150, 0],
  ['Tuna, canned in water', 120, 25, 0, 1.5, 100, 0], ['Tuna, canned in oil, drained', 200, 27, 0, 10, 100, 0], ['White fish (tilapia), cooked', 130, 25, 0, 3, 150, 0],
  ['Shrimp, cooked', 105, 22, 0.5, 1.5, 120, 0], ['Squid, cooked', 125, 17, 4, 3.5, 120, 0], ['Egg whites', 52, 10.5, 0.7, 0.2, 100, 0],
  ['Whole egg, raw', 150, 12, 0.7, 10, 50, 0], ['Tofu, firm', 145, 14, 3, 8.5, 150, 0.8], ['Tofu, soft/silken', 62, 5, 2, 3.5, 150, 0.2],
  ['Tempeh', 195, 19, 9, 10.8, 100, 5], ['Whey protein powder', 410, 72, 10, 7, 30, 0], ['Greek yogurt, plain 0%', 62, 9.5, 4, 0.4, 170, 0],
  ['Greek yogurt, plain full-fat', 100, 8.5, 4, 5.5, 170, 0], ['Cottage cheese', 103, 10.5, 3.5, 4.5, 150, 0], ['Chicken sausage', 210, 13, 4, 15.5, 60, 0],
  ['Ham, sliced', 150, 17, 2, 8, 50, 0], ['Bacon, cooked', 545, 35, 1.4, 42, 20, 0], ['Edamame, shelled', 125, 11, 9, 5.2, 100, 4.8],
  // --- Carbs & grains ---
  ['Oats, dry', 389, 13, 66, 7, 50, 10], ['Oatmeal, cooked with water', 75, 2.4, 12, 1.4, 250, 1.5], ['White bread, slice', 270, 8, 49, 3.5, 30, 2],
  ['Wholemeal bread, slice', 260, 10, 43, 4, 35, 5.5], ['Pasta, cooked', 160, 5.5, 31, 1, 200, 1.6], ['Rice noodles, cooked', 110, 1.7, 24.5, 0.2, 200, 0.8],
  ['Egg noodles, cooked', 140, 4.5, 25, 2.1, 200, 1], ['Glass noodles, cooked', 90, 0.1, 21, 0.1, 150, 0.2], ['Instant noodles (Mama), prepared', 100, 2, 13, 4.5, 300, 0.5],
  ['Potato, boiled', 87, 1.8, 20, 0.1, 200, 1.6], ['Sweet potato, baked', 90, 1.8, 20.7, 0.2, 200, 3], ['French fries', 320, 3.2, 41, 15.5, 120, 3.2],
  ['Corn, cooked', 96, 3.2, 19, 1.5, 150, 2.2], ['Granola', 490, 9, 60, 22, 50, 5], ['Cornflakes', 380, 7, 84, 0.9, 30, 2.5],
  ['Bagel', 275, 9.5, 53, 1.7, 100, 2], ['Tortilla wrap', 320, 8, 50, 8, 60, 2.5], ['Croissant', 420, 7.5, 45, 21, 60, 2],
  // --- Fruit & veg ---
  ['Banana', 95, 1, 23, 0.3, 120, 2.4], ['Apple', 60, 0.3, 14, 0.2, 180, 2.2], ['Mango, ripe', 70, 0.7, 17, 0.4, 200, 1.5],
  ['Pineapple', 55, 0.5, 13, 0.1, 150, 1.2], ['Watermelon', 35, 0.5, 8, 0.2, 300, 0.4], ['Papaya', 45, 0.4, 11, 0.3, 200, 1.5],
  ['Guava', 70, 2.2, 14, 1, 150, 5], ['Orange', 50, 0.8, 12, 0.2, 150, 2.2], ['Grapes', 75, 0.6, 18, 0.2, 150, 0.8],
  ['Dragon fruit', 65, 1.1, 13, 0.4, 200, 1.8], ['Durian', 165, 1.4, 27, 5.3, 150, 3.5], ['Longan', 65, 1.2, 15, 0.1, 100, 1],
  ['Strawberries', 35, 0.6, 7.7, 0.3, 150, 2], ['Blueberries', 60, 0.7, 14.5, 0.3, 100, 2.4], ['Avocado', 170, 1.8, 8.5, 15, 100, 6],
  ['Broccoli, cooked', 40, 2.3, 7, 0.4, 150, 3], ['Mixed salad greens', 20, 1.2, 3.3, 0.2, 100, 1.5], ['Cucumber', 16, 0.6, 3.6, 0.1, 100, 0.5],
  ['Tomato', 20, 0.8, 3.9, 0.2, 120, 1.1], ['Carrot', 42, 0.8, 9.6, 0.2, 100, 2.6], ['Chinese kale (kana), stir-fried', 100, 2.3, 5, 8, 150, 2],
  // --- Dairy, fats, snacks ---
  ['Milk, whole', 65, 3.2, 4.8, 3.6, 250, 0], ['Milk, low-fat', 50, 3.3, 5, 1.8, 250, 0], ['Soy milk, unsweetened', 40, 3, 1.5, 2, 250, 0.3],
  ['Soy milk, sweetened', 65, 2.8, 8, 2, 250, 0.2], ['Cheddar cheese', 410, 24, 2, 34, 30, 0], ['Mozzarella', 300, 22, 2.2, 22, 30, 0],
  ['Butter', 717, 0.8, 0.1, 81, 10, 0], ['Olive oil', 884, 0, 0, 100, 10, 0], ['Cooking oil (vegetable)', 884, 0, 0, 100, 10, 0],
  ['Peanut butter', 600, 22, 18, 50, 32, 5], ['Almonds', 600, 20, 21, 51, 30, 11], ['Cashews', 580, 16, 32, 44, 30, 3],
  ['Peanuts, roasted', 600, 23, 21, 50, 30, 8], ['Dark chocolate 70%', 610, 7.5, 44, 43, 25, 10], ['Milk chocolate', 550, 7, 58, 31, 40, 2],
  ['Potato chips', 560, 6, 52, 35, 50, 3], ['Protein bar', 400, 28, 40, 13, 60, 3], ['Rice crackers', 420, 7, 80, 8, 30, 1],
  ['Ice cream, vanilla', 220, 3.5, 24, 12, 100, 0], ['Donut, glazed', 460, 5, 50, 26, 60, 1.2], ['Cookies', 500, 5.5, 64, 24, 30, 1.5],
  ['Cake, sponge with cream', 380, 4.5, 40, 22, 100, 0.5], ['Honey', 310, 0.3, 82, 0, 20, 0], ['Sugar', 400, 0, 100, 0, 10, 0],
  // --- Fast food & convenience ---
  ['Burger, beef (regular)', 270, 12.5, 25, 13, 220, 1.2], ['Cheeseburger', 290, 14, 25, 15, 230, 1.2], ['Pizza, cheese', 290, 11, 32, 12.5, 220, 1.6],
  ['Pizza, pepperoni', 310, 12, 30, 15.5, 220, 1.5], ['Fried chicken (fast food)', 320, 20, 11, 21.5, 200, 0.4], ['Chicken nuggets', 320, 14, 18, 21, 100, 0.8],
  ['Hot dog', 300, 10, 24, 18, 100, 0.8], ['Sandwich, ham & cheese', 280, 12.5, 28, 12.5, 200, 1.2], ['Onigiri (rice ball) tuna mayo', 210, 4.5, 32, 6.5, 110, 0.4],
  ['Sushi, salmon nigiri', 185, 7.5, 30, 3.5, 200, 0.3], ['Gyoza, fried', 260, 8.5, 24, 13.5, 120, 1], ['Dim sum (siu mai)', 230, 10, 16, 13.5, 120, 0.5],
  ['Ramen, tonkotsu', 115, 4, 12, 5.5, 600, 0.4], ['Fried rice (generic)', 195, 4.5, 26, 7.5, 350, 0.5], ['Caesar salad with chicken', 180, 9, 6, 13, 300, 1],
  // --- Drinks ---
  ['Cola', 44, 0, 11, 0, 330, 0], ['Cola zero', 1, 0, 0, 0, 330, 0], ['Beer', 45, 0.4, 3.6, 0, 330, 0],
  ['Red wine', 88, 0.1, 2.7, 0, 150, 0], ['Orange soda', 50, 0, 12.5, 0, 330, 0], ['Energy drink', 50, 0, 12, 0, 250, 0],
  ['Black coffee', 2, 0.1, 0, 0, 250, 0], ['Cappuccino', 50, 2.5, 4, 2.5, 250, 0], ['Mocha', 90, 2.5, 12, 3.5, 350, 0.3],
  ['Protein shake (whey + water)', 42, 7.5, 1, 0.6, 300, 0], ['Protein shake (whey + milk)', 70, 5.5, 4.5, 2.8, 350, 0], ['Smoothie, fruit', 70, 0.8, 16, 0.4, 400, 0.8],
  ['Sports drink', 26, 0, 6.4, 0, 500, 0],
];
import { MICRO } from './foods-micro.js';
import { TH_FOOD } from './foods-th.js';
import { isTh } from './i18n.js';

const BUILTIN = new Map(FOODS.map((f) => [f[0].toLowerCase(), f]));
const BUILTIN_TH = new Map(FOODS.filter((f) => TH_FOOD[f[0]]).map((f) => [TH_FOOD[f[0]], f]));
/** A built-in food's name in the app's language (1.10: Thai names in foods-th.js). */
export const foodName = (en) => (isTh() && TH_FOOD[en]) || en;
/** A logged food's name to show: built-in foods logged in English show their Thai name in Thai (the stored name is unchanged). */
export const localName = (name) => (isTh() && typeof name === 'string' && TH_FOOD[name]) || name;
const HAS_TH = /[\u0E00-\u0E7F]/;
/** Thai search key: no spaces or tone marks, and the usual misspellings folded (กระเพรา → กะเพรา). */
export const thKey = (s) => String(s || '').replace(/[\s\u0E47-\u0E4E]/g, '').replace(/ก[ระ]+เพ?รา|กะเพา|กระเพา/g, 'กะเพรา').replace(/ผัดไท(?!ย)/g, 'ผัดไทย').replace(/ไอติม/g, 'ไอศกรีม').replace(/โปรตีนเชค/g, 'เวย์โปรตีน');
const microOf = (name) => { const m = MICRO[name]; return m ? { sg100: m[0], na100: m[1], po100: m[2], sf100: m[3], cl100: m[4] } : {}; };
const fromRow = ([name, kcal100, p100, c100, f100, serving, fb100]) => ({ name, kcal100, p100, c100, f100, fb100: fb100 ?? null, serving, ...microOf(name) });
/** Smaller nutrients (1.11) a saved food carries, per 100 g or per serving. */
const MK = ['sg', 'na', 'po', 'sf', 'cl'];
const microPass = (m, suffix) => Object.fromEntries(MK.map((k) => [k + suffix, m[k + suffix] ?? null]));

/**
 * One "My foods" record → a pickable item. Three kinds:
 *  - same name as a built-in food: uses the built-in values (so old, lower
 *    values saved before an update are corrected), keeping the client's usual amount
 *  - per-100 g (weighed): kcal100 …
 *  - per serving (amount unknown): kcalServ … (also repairs old records where
 *    "1 g" was typed for an unknown amount, e.g. 300 kcal → 30,000 kcal/100 g)
 */
export function mineItem(m) {
  const b = BUILTIN.get(String(m.name || '').toLowerCase());
  if (b) return { ...fromRow(b), serving: m.g || b[5], mine: true };
  const bt = BUILTIN_TH.get(String(m.name || '').trim()); // logged with its Thai name
  if (bt) return { ...fromRow(bt), name: String(m.name).trim(), serving: m.g || bt[5], mine: true };
  const k100 = Number(m.kcal100);
  if (m.kcalServ !== undefined && m.kcalServ !== null) return { name: m.name, kcalServ: m.kcalServ, pServ: m.pServ ?? null, cServ: m.cServ ?? null, fServ: m.fServ ?? null, fbServ: m.fbServ ?? null, ...microPass(m, 'Serv'), serving: null, mine: true };
  if (!isFinite(k100) || k100 > 900) {
    const g = Number(m.g) || 0;
    const per = (v) => (v === null || v === undefined || !isFinite(Number(v)) ? null : Math.round(Number(v) * g) / 100);
    return { name: m.name, kcalServ: isFinite(k100) ? Math.round((k100 * g) / 100) : null, pServ: per(m.p100), cServ: per(m.c100), fServ: per(m.f100), fbServ: per(m.fb100), ...Object.fromEntries(MK.map((k) => [k + 'Serv', per(m[k + '100'])])), serving: null, mine: true };
  }
  return { name: m.name, kcal100: k100, p100: m.p100 ?? null, c100: m.c100 ?? null, f100: m.f100 ?? null, fb100: m.fb100 ?? null, ...microPass(m, '100'), serving: m.g || 100, mine: true };
}

// Words people type for foods that the list names differently.
const SAME = { prawn: 'shrimp', prawns: 'shrimp', aubergine: 'eggplant', courgette: 'zucchini', mince: 'minced', chips: 'fries' };

/** Spelling-tolerant skeleton for romanised Thai (and typos in doubled letters). */
export function skel(t) {
  return String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/oo/g, 'u').replace(/ee/g, 'i').replace(/([kpt])h/g, '$1').replace(/g/g, 'k')
    .replace(/ow\b/g, 'ao').replace(/d\b/g, 't').replace(/([aeiou])r(?=[^aeiou]|\b)/g, '$1').replace(/([^aeiou\s])r/g, '$1').replace(/(.)\1+/g, '$1');
}

export function searchFoods(q, mine = [], max = 12, opts = {}) {
  q = String(q || '').trim().toLowerCase();
  const thaiQ = HAS_TH.test(q);
  // built-in foods show in Thai when the app is in Thai, or when the search is typed in Thai
  const all = [...mine.map(mineItem).map((f) => (TH_FOOD[f.name] && (opts.th || thaiQ) ? { ...f, en: f.name, name: TH_FOOD[f.name] } : f)), ...FOODS.map((r) => { const f = { ...fromRow(r), mine: false }; const th = TH_FOOD[r[0]]; if (th && (opts.th || thaiQ)) { f.en = f.name; f.name = th; } else if (th) f.th = th; return f; })];
  const seen = new Set();
  const out = [];
  if (!q) return all.filter((f) => f.mine).slice(0, max);
  const words = q.split(/\s+/).map((w) => SAME[w] || w);
  const loose = words.map(skel);
  const thWords = thaiQ ? q.split(/\s+/).map(thKey).filter(Boolean) : [];
  const score = (n, f) => {
    if (thaiQ) { // Thai has no spaces between words: match the letters anywhere in the Thai name
      const k = thKey(HAS_TH.test(n) ? n : (f && f.th) || n);
      if (!thWords.every((w) => k.includes(w))) return -1;
      return 1 + (k.startsWith(thWords[0]) ? 3 : 0);
    }
    const s = (f && f.en ? f.en : n).toLowerCase();
    if (!words.every((w) => s.includes(w))) {
      // Thai dishes are spelled many ways (kao/khao, gai/kai, moo/mu, pad/phat):
      // match on a spelling-tolerant skeleton, ranked below exact matches.
      const k = skel(s), k2 = k.replace(/\s+/g, '');
      return loose.every((w) => w && (k.includes(w) || k2.includes(w))) ? 0 : -1;
    }
    return 1 + (s.startsWith(q) ? 3 : 0) + (s.split(/[\s(,]+/).some((t) => t.startsWith(words[0])) ? 2 : 0);
  };
  for (const f of all) {
    const sc = score(f.name, f); if (sc < 0) continue;
    const key = f.name.toLowerCase(); if (seen.has(key)) continue; seen.add(key);
    const o = { ...f, sc: sc + (f.mine ? 4 : 0) }; delete o.en; delete o.th;
    out.push(o);
  }
  return out.sort((a, b) => b.sc - a.sc).slice(0, max);
}
