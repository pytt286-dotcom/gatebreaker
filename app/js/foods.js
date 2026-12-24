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
import { isTh, N_ } from './i18n.js';

const BUILTIN = new Map(FOODS.map((f) => [f[0].toLowerCase(), f]));
const BUILTIN_TH = new Map(FOODS.filter((f) => TH_FOOD[f[0]]).map((f) => [TH_FOOD[f[0]], f]));
/** A built-in food's name in the app's language (1.10: Thai names in foods-th.js). */
export const foodName = (en) => (isTh() && TH_FOOD[en]) || en;
/** A logged food's name to show: built-in foods logged in English show their Thai name in Thai (the stored name is unchanged). */
export const localName = (name) => (isTh() && typeof name === 'string' && TH_FOOD[name]) || name;
const HAS_TH = /[\u0E00-\u0E7F]/;
/** Thai search key: no spaces or tone marks, doubled letters once, and the usual misspellings folded (กระเพรา → กะเพรา, เชอรี่ → เชอร์รี่). */
export const thKey = (s) => String(s || '').replace(/[\s\u0E47-\u0E4E]/g, '').replace(/ก[ระ]+เพ?รา|กร?ะเพา(?!ะ)/g, 'กะเพรา').replace(/ผัดไท(?!ย)/g, 'ผัดไทย').replace(/ไอติม/g, 'ไอศกรีม').replace(/โปรตีนเชค/g, 'เวย์โปรตีน').replace(/([\u0E01-\u0E2E])\1+/g, '$1');
const microOf = (name) => { const m = MICRO[name]; return m ? { sg100: m[0], na100: m[1], po100: m[2], sf100: m[3], cl100: m[4] } : {}; };
const fromRow = (r) => {
  if (r.more) return { name: r[0], kcal100: r[3], p100: r[4], c100: r[5], f100: r[6], fb100: r[7], serving: r[13], sg100: r[8], na100: r[9], po100: r[10], sf100: r[11], cl100: r[12] };
  const [name, kcal100, p100, c100, f100, serving, fb100] = r;
  return { name, kcal100, p100, c100, f100, fb100: fb100 ?? null, serving, ...microOf(name) };
};

// ---------------------------------------------------------------------------
// The big list (1.16): ~1,100 more foods in foods-more.js, loaded after the first screen.
// ---------------------------------------------------------------------------
/** Groups for "Browse" in the food sheet, in display order. */
export const FOOD_CATS = [['store', N_('7-Eleven & packaged')], ['thai', N_('Thai dishes')], ['asia', N_('Japanese, Korean, Chinese')], ['west', N_('Western & world')], ['meat', N_('Meat, fish, eggs')], ['carb', N_('Rice, noodles, bread')], ['fruit', N_('Fruit')], ['veg', N_('Vegetables')], ['dairy', N_('Dairy, nuts, beans, oils')], ['snack', N_('Snacks & sweets')], ['drink', N_('Drinks')], ['sauce', N_('Sauces & supplements')]];
/** Measures people think in: [code, name]. Thai has its own word for a piece of fruit, an egg, a fish… */
export const UNITS = { pc: N_('Piece'), fr: N_('Each'), fi: N_('Whole fish'), sl: N_('Slice'), cup: N_('Cup'), tbsp: N_('Tbsp'), tsp: N_('Tsp'), plate: N_('Plate'), bowl: N_('Bowl'), glass: N_('Glass'), can: N_('Can'), bottle: N_('Bottle'), pack: N_('Pack'), box: N_('Box'), bag: N_('Bag'), stick: N_('Stick'), egg: N_('Egg'), scoop: N_('Scoop'), hand: N_('Handful') };
const META = new Map(); // lower-case English name → {cat, units:[[code, grams]], alias, est}
const parseUnits = (s) => String(s || '').split(',').filter(Boolean).map((x) => { const [c, g] = x.split(':'); return [c, Number(g)]; }).filter(([c, g]) => UNITS[c] && g > 0);
// groups of the first list, by the last food of each group (its order never changes)
const BASE_CATS = [['Spring rolls, fried', 'thai'], ['Moo satay', 'thai'], ['Thai sausage (sai krok)', 'thai'], ['Roti with condensed milk', 'thai'], ['Fresh orange juice', 'drink'], ['Egg whites', 'meat'], ['Whole egg, raw', 'meat'], ['Tempeh', 'meat'], ['Whey protein powder', 'sauce'], ['Cottage cheese', 'dairy'], ['Bacon, cooked', 'meat'], ['Edamame, shelled', 'dairy'], ['Croissant', 'carb'], ['Avocado', 'fruit'], ['Chinese kale (kana), stir-fried', 'veg'], ['Olive oil', 'dairy'], ['Peanuts, roasted', 'dairy'], ['Cake, sponge with cream', 'snack'], ['Sugar', 'sauce'], ['Chicken nuggets', 'west'], ['Sandwich, ham & cheese', 'west'], ['Ramen, tonkotsu', 'asia'], ['Fried rice (generic)', 'asia'], ['Caesar salad with chicken', 'west'], ['Sports drink', 'drink']];
{ let k = 0; for (const f of FOODS) { META.set(f[0].toLowerCase(), { cat: BASE_CATS[k][1], units: [], alias: '', est: false }); if (f[0] === BASE_CATS[k][0]) k++; } }
let ROWS = FOODS.slice();   // every food a search looks at
let KEYS = null;            // prepared search keys, made once per list
let morePromise = null;
const STORE = '7-11 7-eleven 7eleven seven sevens เซเว่น 7-11'; // 1.17: every packaged food is found by the shop's name
export const foodCount = () => ROWS.length;
/** Fetch and add the big list once. Resolves to true when it is in. Safe to call often; a failed download is tried again next time. */
export function loadMoreFoods() {
  return morePromise ||= import('./foods-more.js').then(({ MORE, BASE_UNITS }) => {
    for (const r of MORE) {
      const low = r[0].toLowerCase(); if (BUILTIN.has(low)) continue;
      r.more = true; BUILTIN.set(low, r); BUILTIN_TH.set(r[1], r); TH_FOOD[r[0]] = r[1];
      META.set(low, { cat: r[2], units: parseUnits(r[14]), alias: r[2] === 'store' ? `${r[15]} ${STORE}` : r[15], est: !!r[16] });
      ROWS.push(r);
    }
    for (const [n, u] of Object.entries(BASE_UNITS)) { const m = META.get(n.toLowerCase()); if (m) { m.units = parseUnits(u[0]); m.alias = u[1]; } }
    KEYS = null; setTimeout(prepKeys, 300); // ready before the first letter is typed
    return true;
  }).catch(() => { morePromise = null; return false; });
}
/** {cat, units, est} for a built-in food by its English or Thai name; null for own foods. */
export function foodMeta(name) {
  const n = String(name || '').trim(), b = BUILTIN.get(n.toLowerCase()) || BUILTIN_TH.get(n);
  return b ? META.get(b[0].toLowerCase()) : null;
}
/** 1.17: the 7-Eleven group is long, so it keeps the shop's order (tools/foods/spec/0store.txt) under headings. First food of each. */
export const STORE_SECS = [['American fried rice (EZYGO)', N_('Rice boxes')], ['Pad thai (EZYGO)', N_('Noodles, pasta, soups')], ['Steamed egg cup, classic / pork (CP)', N_('Eggs, chicken, sausages')], ['Dim sum: pork shumai (7-Eleven)', N_('Dim sum and buns')], ['Hot toastie, ham and cheese (7-Eleven)', N_('Toasties, sandwiches, burgers')], ['Sausage bread with mayo (EZY Bake)', N_('Bread and cakes')], ['Salad with cream dressing (EZYFRESH)', N_('Salad and fruit')], ['Mama instant noodles, tom yum (dry pack)', N_('Instant noodles, canned fish')], ['Potato chips (Lay\'s)', N_('Snacks')], ['Greek yogurt cup (Dutchie, Meiji)', N_('Milk, yogurt, protein drinks')], ['Green tea, original sweet (Oishi)', N_('Drinks')], ['Choco sticks (Pocky)', N_('Sweets and ice cream')]];
const asItem = (r, th) => { const f = { ...fromRow(r), mine: false }; if (th && TH_FOOD[f.name]) f.name = TH_FOOD[f.name]; if (r[2] === 'store') f.pack = true; return f; };
/** All foods of a group, A–Z (or ก–ฮ), as pickable items. */
export function foodsIn(cat, th = isTh()) {
  if (cat === 'store') { let sec = ''; return ROWS.filter((r) => r.more && r[2] === 'store').map((r) => { const s = STORE_SECS.find((x) => x[0] === r[0]); if (s) sec = s[1]; return { ...asItem(r, th), sec }; }); }
  return ROWS.filter((r) => (META.get(r[0].toLowerCase()) || {}).cat === cat).map((r) => { const f = { ...fromRow(r), mine: false }; if (th && TH_FOOD[f.name]) f.name = TH_FOOD[f.name]; return f; }).sort((a, b) => a.name.localeCompare(b.name, th ? 'th' : 'en'));
}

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
  const b = m.bc ? null : BUILTIN.get(String(m.name || '').toLowerCase()); // a scanned pack keeps its own label's numbers
  if (b) return { ...fromRow(b), serving: m.g || fromRow(b).serving, mine: true };
  const bt = m.bc ? null : BUILTIN_TH.get(String(m.name || '').trim()); // logged with its Thai name
  if (bt) return { ...fromRow(bt), name: String(m.name).trim(), serving: m.g || fromRow(bt).serving, mine: true };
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
const SAME = { prawn: 'shrimp', prawns: 'shrimp', aubergine: 'eggplant', courgette: 'zucchini', mince: 'minced', chips: 'fries', yoghurt: 'yogurt', yoghurts: 'yogurt', yogurts: 'yogurt', jiao: 'jeow', jiew: 'jeow', donuts: 'donut', doughnut: 'donut', doughnuts: 'donut' };

/** Spelling-tolerant skeleton for romanised Thai (and typos in doubled letters). */
export function skel(t) {
  return String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/oo/g, 'u').replace(/ee/g, 'i').replace(/([kpt])h/g, '$1').replace(/g/g, 'k')
    .replace(/ow\b/g, 'ao').replace(/d\b/g, 't').replace(/([aeiou])r(?=[^aeiou]|\b)/g, '$1').replace(/([^aeiou\s])r/g, '$1').replace(/(.)\1+/g, '$1');
}

/** Letters of difference between two words, at most 2 (then it stops counting). */
export function near(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let low = i;
    for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); low = Math.min(low, cur[j]); }
    if (low > 2) return 3;
    prev = cur;
  }
  return prev[b.length];
}
// the plain version people usually mean when they type one word
const STAPLE = new Set(['Chicken breast, cooked', 'Chicken thigh, skinless, cooked', 'Jasmine rice, cooked', 'Brown rice, cooked', 'Sticky rice, cooked', 'Riceberry rice, cooked', 'Boiled egg', 'Fried egg (kai dao)', 'Milk, whole', 'Milk, low-fat', 'White bread, slice', 'Wholemeal bread, slice', 'Oats, dry', 'Pork loin, cooked', 'Minced pork, cooked', 'Beef steak (sirloin), cooked', 'Salmon, cooked', 'White fish (tilapia), cooked', 'Shrimp, cooked', 'Tuna, canned in water', 'Black coffee', 'Iced latte, no sugar', 'Pasta, cooked', 'Potato, boiled', 'Sweet potato, baked', 'Corn, cooked', 'Broccoli, cooked', 'Grapes', 'Strawberries', 'Cherries', 'Greek yogurt, plain 0%', 'Yogurt, plain, whole milk', 'Cheddar cheese', 'Cola', 'Pad kra pao with rice & fried egg', 'Khao man gai (chicken rice)', 'Som tam Thai (papaya salad)', 'Mushrooms, white, cooked', 'Cabbage, cooked', 'Squid, cooked', 'Crab meat, cooked', 'Instant noodles (Mama), prepared', 'French fries', 'Pizza, cheese', 'Burger, beef (regular)', 'Ice cream, vanilla', 'Dark chocolate 70%', 'Peanuts, roasted', 'Tofu, firm', 'Whey protein powder']);
const splitWords = (s) => s.split(/[\s(),/&-]+/).filter(Boolean);
function keyOf(en, th, alias) {
  const e = en.toLowerCase(); let all = alias ? `${e} ${alias.toLowerCase()}` : e;
  const ones = splitWords(all).filter((w) => /[a-z](ies|oes)$/.test(w)).map((w) => w.replace(/ies$/, 'y').replace(/oes$/, 'o')); // strawberries → strawberry
  if (ones.length) all += ' ' + ones.join(' ');
  const sk = ' ' + skel(all);
  return { e, all, words: splitWords(all), sk, sk2: sk.replace(/\s+/g, ''), th: thKey(`${th || ''}${HAS_TH.test(alias) ? ' / ' + alias : ''}`), tl: thKey(th || '').length, top: en === 'Jasmine rice, cooked' ? 1.5 : STAPLE.has(en) ? 1 : 0 };
}

function prepKeys() { KEYS ||= ROWS.map((r) => keyOf(r[0], TH_FOOD[r[0]], (META.get(r[0].toLowerCase()) || {}).alias)); }

/**
 * Search "My foods" + every built-in food. Exact words first, then Thai spelled any way
 * (kao/khao, pad/phat), then small typos ("chery", "brocoli"). Plain foods rank above long dish names.
 */
export function searchFoods(q, mine = [], max = 12, opts = {}) {
  q = String(q || '').trim().toLowerCase();
  const thaiQ = HAS_TH.test(q), showTh = opts.th || thaiQ;
  const mineF = mine.map(mineItem);
  if (!q) return mineF.map((f) => (TH_FOOD[f.name] && opts.th ? { ...f, name: TH_FOOD[f.name] } : f)).slice(0, max);
  prepKeys();
  if (/^(7|7-?11|7[ -]?eleven|seven([ -]?eleven)?|เซเว่น(อีเลฟเว่น)?)$/.test(q)) { const st = foodsIn('store', showTh); if (st.length) return st.slice(0, max); } // the shop's name alone = its shelf
  const words = q.split(/\s+/).map((w) => SAME[w] || w);
  const loose = words.map(skel), thWords = thaiQ ? q.split(/\s+/).map(thKey).filter(Boolean) : [];
  const one = words.join(' ');
  const score = (k) => {
    if (thaiQ) { // Thai has no spaces between words: match the letters anywhere in the Thai name
      const hay = k.th || k.e;
      if (!thWords.length || !thWords.every((w) => hay.includes(w))) return -1;
      return 1 + (hay === thWords[0] ? 4 : 0) + (hay.startsWith(thWords[0]) ? 3 : 0) - Math.min(2, k.tl / 40) + k.top * 1.5;
    }
    if (!words.every((w) => k.all.includes(w))) return loose.every((w) => w && (w.length < 5 ? k.sk.includes(' ' + w) : k.sk.includes(w) || k.sk2.includes(w))) ? 0 - Math.min(0.9, k.e.length / 60) : -1;
    const first = words[0], starts = k.words.some((w) => w.startsWith(first)), whole = words.every((w) => k.words.includes(w) || k.words.includes(w + 's') || k.words.includes(w + 'es'));
    return 1 + (k.e.startsWith(one) ? 3 : 0) + (starts ? 2 : 0) + (whole ? 1.5 : 0) + (whole ? k.top * 3 : 0) - Math.min(2, k.e.length / 30);
  };
  const seen = new Set(), out = [];
  const add = (f, sc) => { const key = f.name.toLowerCase(); if (seen.has(key)) return; seen.add(key); out.push({ ...f, sc }); };
  for (const f of mineF) {
    const en = f.name, th = TH_FOOD[en], isT = HAS_TH.test(en), m = foodMeta(en);
    const sc = score(keyOf(en, th || (isT ? en : ''), m ? m.alias : ''));
    if (sc > -1) add(th && showTh ? { ...f, name: th } : f, sc + 4);
  }
  ROWS.forEach((r, i) => {
    const sc = score(KEYS[i]); if (sc <= -1) return;
    const th = TH_FOOD[r[0]];
    add({ ...fromRow(r), mine: false, ...(r[2] === 'store' ? { pack: true } : {}), ...(th && showTh ? { name: th } : {}) }, sc + (r.more ? 0 : 0.4));
  });
  if (!out.length && !thaiQ && q.length >= 4) { // nothing at all: allow a typo or two per word
    ROWS.forEach((r, i) => {
      let d = 0;
      for (const w of words) { const lim = w.length >= 8 ? 2 : w.length >= 4 ? 1 : 0; const best = Math.min(...KEYS[i].words.map((x) => Math.min(near(w, x), near(w + 's', x)))); if (best > lim) return; d += best; }
      const th = TH_FOOD[r[0]];
      add({ ...fromRow(r), mine: false, typo: true, ...(th && showTh ? { name: th } : {}) }, -d - r[0].length / 100 + KEYS[i].top * 0.5);
    });
  } else if (!out.length && thaiQ && thWords[0] && thWords[0].length >= 4) {
    ROWS.forEach((r, i) => {
      const hay = KEYS[i].th, w = thWords.join(''); let best = 3;
      for (let a = 0; a + w.length - 1 <= hay.length && best > 1; a++) for (const n of [w.length, w.length - 1, w.length + 1]) best = Math.min(best, near(w, hay.slice(a, a + n)));
      if (best <= (w.length >= 8 ? 2 : 1)) add({ ...fromRow(r), name: TH_FOOD[r[0]], mine: false, typo: true }, -best - hay.length / 100);
    });
  }
  const exact = out.filter((f) => f.sc >= 0.5); // enough real matches: leave out the sound-alikes
  return (exact.length >= 4 ? exact : out).sort((a, b) => b.sc - a.sc).slice(0, max);
}
