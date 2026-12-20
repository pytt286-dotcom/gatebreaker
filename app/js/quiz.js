// ============================================================================
// quiz.js — the question of the day (1.16): one day a myth to judge (myths.js), the next
// day two foods to compare. Pure and unit-tested. Everyone gets the same question on the
// same day. The numbers come from the food list (tests/foods.test.mjs compares them).
// The answer is kept on status/client as qz {n: days answered, r: right, d: date, q: id, v: answer}.
// ============================================================================
import { N_ } from './i18n.js';
import { MYTHS, mythById, guessedRight } from './myths.js';

/** m = what is compared; a always has more of it. [English name, Thai name, grams, amount of m in that portion]. */
export const DUELS = [
  { id: "d1", m: "kcal", a: ["Bubble milk tea with pearls","ชานมไข่มุก",500,550], b: ["Donut, glazed","โดนัทเคลือบน้ำตาล",60,276], tip: N_("Sweet drinks don't feel like a meal, but they can hold as many calories as one.") },
  { id: "d2", m: "p", a: ["Greek yogurt, plain 0%","กรีกโยเกิร์ตรสธรรมชาติ ไขมัน 0%",170,16.2], b: ["Peanut butter","เนยถั่ว",32,7], tip: N_("Peanut butter is mostly fat. Plain Greek yogurt is one of the easiest protein snacks.") },
  { id: "d3", m: "na", a: ["Som tam Thai (papaya salad)","ส้มตำไทย",250,1500], b: ["Potato chips","มันฝรั่งทอดกรอบ",50,265], tip: N_("Fish sauce is very salty. Ask for less of it, and leave the liquid on the plate.") },
  { id: "d4", m: "kcal", a: ["Caesar salad with chicken","ซีซาร์สลัดไก่",300,540], b: ["Noodle soup with fish balls","ก๋วยเตี๋ยวลูกชิ้นปลา",450,329], tip: N_("The dressing, cheese and croutons do it. Ask for the dressing on the side.") },
  { id: "d5", m: "sg", a: ["Thai iced coffee (oliang), sweet","โอเลี้ยง (หวาน)",400,60], b: ["Dark chocolate 70%","ดาร์กช็อกโกแลต 70%",25,6], tip: N_("Order iced drinks \"less sweet\" first. It's the easiest sugar to cut.") },
  { id: "d6", m: "fb", a: ["Guava","ฝรั่ง",150,7.5], b: ["Apple","แอปเปิล",180,4], tip: N_("Guava is one of the best fruits for fibre, and it's sold everywhere.") },
  { id: "d7", m: "kcal", a: ["Mango sticky rice","ข้าวเหนียวมะม่วง",250,700], b: ["Ice cream, vanilla","ไอศกรีมวานิลลา",100,220], tip: N_("Coconut cream and sticky rice add up. Share one plate and enjoy it.") },
  { id: "d8", m: "p", a: ["Tuna, canned in water","ทูน่ากระป๋อง (ในน้ำ)",100,25], b: ["Boiled egg","ไข่ต้ม",50,6.3], tip: N_("One can of tuna gives about as much protein as four eggs.") },
  { id: "d9", m: "kcal", a: ["Khao man gai (chicken rice)","ข้าวมันไก่",380,760], b: ["Noodle soup with fish balls","ก๋วยเตี๋ยวลูกชิ้นปลา",450,329], tip: N_("The rice is cooked in chicken fat. Ask for no skin and less rice.") },
  { id: "d10", m: "sg", a: ["Fresh orange juice","น้ำส้มคั้นสด",250,21], b: ["Orange","ส้ม",150,14.1], tip: N_("A glass takes several oranges and leaves the fibre behind. Eat the fruit.") },
  { id: "d11", m: "na", a: ["Instant noodles (Mama), prepared","บะหมี่กึ่งสำเร็จรูป มาม่า (ต้มแล้ว)",300,1560], b: ["French fries","เฟรนช์ฟรายส์",120,432], tip: N_("Most of the salt is in the seasoning. Use half the sachet.") },
  { id: "d12", m: "kcal", a: ["Green curry chicken","แกงเขียวหวานไก่",300,480], b: ["Larb gai (minced chicken salad)","ลาบไก่",200,290], tip: N_("Coconut milk makes the difference. Larb is one of the leanest Thai dishes.") },
  { id: "d13", m: "kcal", a: ["Durian","ทุเรียน",150,248], b: ["Papaya","มะละกอสุก",200,90], tip: N_("Durian has more fat and sugar than other fruit. One or two pieces is a good portion.") },
  { id: "d14", m: "kcal", a: ["Pork belly, cooked","หมูสามชั้น (สุก)",100,540], b: ["Moo ping (grilled pork skewer)","หมูปิ้ง",100,280], tip: N_("Same weight, very different meat. Pork belly is more than half fat.") },
  { id: "d15", m: "sg", a: ["Granola","กราโนล่า",50,11], b: ["Oats, dry","ข้าวโอ๊ต (ยังไม่ต้ม)",50,0.5], tip: N_("Granola is oats baked with sugar and oil. Plain oats with fruit are sweeter than you expect.") },
  { id: "d16", m: "sg", a: ["Yogurt drink, sweetened","โยเกิร์ตพร้อมดื่ม",180,24.3], b: ["Cookies","คุกกี้",30,9.9], tip: N_("\"Yogurt\" on the bottle doesn't mean low in sugar. Check the label.") },
  { id: "d17", m: "kcal", a: ["Almonds","อัลมอนด์",30,180], b: ["Popcorn, air-popped","ป๊อปคอร์นไม่ใส่น้ำมัน",30,122], tip: N_("Nuts are healthy and very dense. Measure one handful instead of eating from the bag.") },
  { id: "d18", m: "sg", a: ["Sports drink","เครื่องดื่มเกลือแร่",500,30], b: ["Coconut water","น้ำมะพร้าว",300,8.1], tip: N_("Sports drinks help in long, hard sessions. For a normal gym hour, water is enough.") },
  { id: "d19", m: "fb", a: ["Broccoli, cooked","บรอกโคลี (สุก)",150,4.5], b: ["White bread, slice","ขนมปังขาว (แผ่น)",30,0.6], tip: N_("Vegetables give you fibre for very few calories.") },
  { id: "d20", m: "kcal", a: ["Suki, dry-fried","สุกี้แห้ง",350,490], b: ["Suki without noodles, chicken","สุกี้น้ำไก่ ไม่ใส่วุ้นเส้น",420,311], tip: N_("Soup instead of frying saves the oil. Leaving out the noodles saves the rest.") },
  { id: "d21", m: "kcal", a: ["Tom kha gai","ต้มข่าไก่",400,480], b: ["Tom yum goong (clear)","ต้มยำกุ้งน้ำใส",400,180], tip: N_("One has coconut milk, the other doesn't. Clear soups are great when you lose fat.") },
  { id: "d22", m: "p", a: ["Chicken breast, cooked","อกไก่ (สุก)",150,45], b: ["Salmon, cooked","แซลมอน (สุก)",150,31.5], tip: N_("Both are great. Chicken breast is leaner; salmon brings healthy fats.") },
  { id: "d23", m: "kcal", a: ["Crispy pork belly (moo krob)","หมูกรอบ",80,456], b: ["Red roast pork (moo daeng)","หมูแดง",80,192], tip: N_("Red pork is the lighter choice on rice. Ask for the sauce on the side.") },
  { id: "d24", m: "kcal", a: ["Thai milk tea (cha yen), sweet","ชาเย็น (หวาน)",400,380], b: ["Iced latte, no sugar","ลาเต้เย็น (ไม่ใส่น้ำตาล)",400,200], tip: N_("Condensed milk and sugar double it. Try \"less sweet\", then \"no sugar\".") },
  { id: "d25", m: "p", a: ["Shrimp, cooked","กุ้ง (สุก)",120,26.4], b: ["Pork belly, cooked","หมูสามชั้น (สุก)",100,9], tip: N_("Shrimp is almost pure protein. Pork belly is mostly fat.") },
  { id: "d26", m: "kcal", a: ["Pad thai with shrimp","ผัดไทยกุ้ง",300,645], b: ["Sushi roll, California","แคลิฟอร์เนียโรล",200,350], tip: N_("Pad thai is fried in plenty of oil. Split a plate or add extra shrimp and sprouts.") },
  { id: "d27", m: "na", a: ["Noodle soup with fish balls","ก๋วยเตี๋ยวลูกชิ้นปลา",450,1665], b: ["Burger, beef (regular)","เบอร์เกอร์เนื้อ (ธรรมดา)",220,748], tip: N_("The broth holds most of the salt. Eat the noodles and leave some soup.") },
  { id: "d28", m: "fb", a: ["Avocado","อะโวคาโด",100,6], b: ["Banana","กล้วย",120,2.9], tip: N_("Avocado surprises many people: lots of fibre, but also lots of calories.") },
  { id: "d29", m: "kcal", a: ["French fries","เฟรนช์ฟรายส์",120,384], b: ["Potato, boiled","มันฝรั่งต้ม",200,174], tip: N_("Same potato, plus oil. Boiled potatoes also fill you up far better.") },
  { id: "d30", m: "p", a: ["Soy milk, unsweetened","นมถั่วเหลือง (ไม่หวาน)",250,7.5], b: ["Almond milk, unsweetened","นมอัลมอนด์ (ไม่หวาน)",250,1], tip: N_("Almond milk is mostly water. Choose soy or cow's milk for protein.") },
  { id: "d31", m: "sg", a: ["Raisins","ลูกเกด",30,20.3], b: ["Strawberries","สตรอว์เบอร์รี",150,7.4], tip: N_("Drying takes out the water, so the sugar packs into a small handful.") },
  { id: "d32", m: "kcal", a: ["Cashews","เม็ดมะม่วงหิมพานต์",30,174], b: ["Cherries","เชอร์รี่",140,94], tip: N_("A small handful of nuts beats a full cup of cherries.") },
];
export const DUEL_Q = { kcal: N_('Which has more calories?'), p: N_('Which has more protein?'), sg: N_('Which has more sugar?'), na: N_('Which has more sodium (salt)?'), fb: N_('Which has more fibre?') };
export const QUIZ_XP = 10;
const dayNo = (key) => Math.floor(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10))) / 864e5);
/** The question for a date: {id, kind:'myth', x} or {id, kind:'duel', x, left, right} (which side the bigger one is on changes). */
export function dailyQuiz(key) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(key))) key = '2026-01-01';
  const n = dayNo(key), k = n >> 1;
  if (n % 2) { const x = DUELS[(k * 7) % DUELS.length], sw = (k * 2654435761) >>> 31; // mixed, so the answer isn't always on one side
    return { id: x.id, kind: 'duel', x, left: sw ? x.b : x.a, right: sw ? x.a : x.b }; }
  const x = MYTHS[(k * 7) % MYTHS.length]; return { id: x.id, kind: 'myth', x };
}
export const quizById = (id) => { const d = DUELS.find((y) => y.id === id); if (d) return { id, kind: 'duel', x: d, left: d.a, right: d.b }; const m = mythById(id); return m ? { id, kind: 'myth', x: m } : null; };
/** v = 't' | 'm' for a myth, 'a' | 'b' for two foods. */
export const quizRight = (q, v) => (q.kind === 'duel' ? v === 'a' : guessedRight(q.x, v));
export const quizAnswerOk = (q, v) => (q.kind === 'duel' ? v === 'a' || v === 'b' : v === 't' || v === 'm');
const n0 = (v, max) => { const x = Math.floor(Number(v)); return Number.isFinite(x) && x > 0 ? Math.min(x, max) : 0; };
/** Saved quiz state, made safe. daysIn = days since the client started: nobody can have answered more often than that. */
export function cleanQuiz(qz, daysIn = 1e5) {
  const o = qz && typeof qz === 'object' ? qz : {}, n = n0(o.n, Math.max(1, daysIn));
  return { n, r: Math.min(n, n0(o.r, 1e5)), d: typeof o.d === 'string' ? o.d : '', q: typeof o.q === 'string' ? o.q : '', v: typeof o.v === 'string' ? o.v : '' };
}
export const quizXp = (qz, daysIn) => cleanQuiz(qz, daysIn).n * QUIZ_XP;
