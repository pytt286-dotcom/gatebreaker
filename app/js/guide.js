// ============================================================================
// guide.js — the Food guide: what to eat for each nutrient and food group,
// bloating (FODMAP), blood sugar (GI) and salt. Plain data + one renderer.
// Written for beginners and for eating in Thailand. Every number here is from
// the sources listed at the bottom (or from the app's own food list).
// ============================================================================
// no imports: this file is also loaded by the unit tests (Node), which have no screen
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// kinds: good = choose more · limit = easy to overdo · swap = easy swaps · tip = how to · info = facts
export const GUIDE = [
  {
    id: 'basics', title: 'Start here', color: 'var(--acc)',
    intro: 'Calories decide whether your weight goes down or up. What the calories are made of decides how full you feel, how well you train and how much of the weight you lose is fat instead of muscle.',
    blocks: [
      { kind: 'tip', h: 'Build each plate like this', items: [
        'Half the plate: vegetables.',
        'A palm of protein (two palms for bigger men): meat, fish, eggs, tofu.',
        'A cupped hand of carbs: rice, noodles, potato, fruit. More on training days.',
        'A thumb of fat: oil, nuts, avocado. Cooking oil counts.',
      ] },
      { kind: 'info', h: 'Hand portions, roughly', items: [
        'Palm of protein ≈ 20–30 g protein.',
        'Cupped hand of carbs ≈ 20–30 g carbs.',
        'Thumb of fat ≈ 7–12 g fat.',
        'Fist of vegetables ≈ 1 serving.',
        'Use them when you can\'t weigh food; weigh now and then to stay honest.',
      ] },
      { kind: 'good', h: 'Foods that fill you up for fewer calories', items: [
        'Protein: chicken breast, fish, shrimp, eggs, Greek yogurt.',
        'Fibre: vegetables, guava, oats, beans, riceberry rice.',
        'Water-rich food: clear soups, fruit, salads, potatoes.',
        'These are the "secret" of diets that feel easy.',
      ] },
      { kind: 'tip', h: 'Eating out in Thailand', items: [
        'Less rice: "khao noi" (ข้าวน้อย). Less sweet: "wan noi" (หวานน้อย).',
        'Less oil: "nam man noi" (น้ำมันน้อย). Sauce on the side when you can.',
        'Grilled (yang), steamed (nueng), boiled (tom) beat deep-fried (tod).',
        'Clear soups beat coconut-milk curries and creamy tom yum.',
        'Drinks count: one sweet milk tea can be 300+ kcal.',
      ] },
    ],
  },
  {
    id: 'protein', title: 'Protein', color: 'var(--m-p)',
    intro: 'Protein builds and protects muscle, keeps you full the longest, and your body uses more energy digesting it than any other nutrient. When you diet, enough protein is what makes the weight you lose fat instead of muscle.',
    blocks: [
      { kind: 'info', h: 'How much', items: [
        'Most people who train: 1.4–2.0 g per kg of body weight a day (70 kg → 100–140 g).',
        'While losing fat, the higher end helps keep muscle.',
        'Spread it out: 20–40 g per meal, 3–5 times a day.',
        'If your coach set a protein target, it\'s on your Status screen.',
      ] },
      { kind: 'good', h: 'Best choices (lots of protein, few calories)', items: [
        'Chicken breast, white fish, tuna in water, shrimp, squid.',
        'Egg whites and whole eggs, lean pork loin, lean beef.',
        'Greek yogurt (plain), cottage cheese, milk.',
        'Firm tofu, tempeh, edamame.',
        'Whey protein: handy, not required.',
      ] },
      { kind: 'good', h: 'Thai dishes high in protein', items: [
        'Gai yang (grilled chicken), skin off.',
        'Larb gai, nam tok, yum talay (seafood salad).',
        'Pla nueng manao (steamed fish with lime).',
        'Tom yum goong, clear (nam sai).',
        'Khao man gai: ask for no skin and less rice.',
      ] },
      { kind: 'limit', h: 'Protein that comes with a lot of fat', items: [
        'Pork belly (moo sam chan), crispy pork (moo krob).',
        'Sausages (sai krok, hot dogs), bacon.',
        'Fried chicken and chicken skin.',
        'Not banned: just count them, and keep portions small.',
      ] },
      { kind: 'tip', h: 'Tips', items: [
        'Start every meal with the protein.',
        'Plant protein: mix beans or tofu with rice over the day for a complete mix.',
        'Kidney disease? Ask your doctor before eating high protein.',
      ] },
    ],
  },
  {
    id: 'carbs', title: 'Carbs', color: 'var(--m-c)',
    intro: 'Carbs are your main fuel for hard training and for your brain. Carbs don\'t make you fat by themselves; eating more calories than you burn does. The trick is choosing carbs that keep you full and saving the sweet stuff for small portions.',
    blocks: [
      { kind: 'good', h: 'Better choices', items: [
        'Riceberry or brown rice (or half white, half riceberry).',
        'Oats, sweet potato, potato, corn.',
        'Whole fruit: guava, orange, papaya, banana, berries.',
        'Beans, lentils, edamame, wholegrain bread.',
      ] },
      { kind: 'limit', h: 'Easy to overdo', items: [
        'Sweet drinks: cha yen, bubble tea, soda, juice, sweet coffee.',
        'Desserts: mango sticky rice, khanom, cake, donuts, ice cream.',
        'Big plates of rice or sticky rice.',
        'Fried rice and fried noodles (the oil adds up fast).',
        'Pastries, white bread, crackers, chips.',
      ] },
      { kind: 'swap', h: 'Easy swaps', items: [
        'Cha yen → less sweet, or unsweetened tea / black coffee.',
        'Juice → the whole fruit (more fibre, more filling).',
        'Two scoops of rice → one, plus more vegetables.',
        'Sticky rice → half the portion, or riceberry.',
      ] },
      { kind: 'tip', h: 'Tips', items: [
        'Put more of your carbs in the meals before and after training.',
        'Eat the vegetables and protein first, then the rice: you\'ll want less.',
        'Fibre is part of the carbs on Thai and US labels.',
      ] },
    ],
  },
  {
    id: 'fat', title: 'Fat', color: 'var(--m-f)',
    intro: 'Fat is needed for hormones and to absorb vitamins A, D, E and K. It\'s also the most calorie-dense nutrient: 9 kcal per gram, against 4 for protein and carbs. That\'s why oily food blows the daily limit so easily.',
    blocks: [
      { kind: 'info', h: 'How much', items: [
        'Usually 20–35% of your calories. Don\'t stay very low for long.',
        '1 tablespoon of oil ≈ 120 kcal. A stir-fry can hide 2–3.',
        'If your coach set a fat target, it\'s on your Status screen.',
      ] },
      { kind: 'good', h: 'Better choices (in measured amounts)', items: [
        'Olive oil, rice bran oil.',
        'Avocado, nuts, peanuts, seeds.',
        'Salmon, mackerel, sardines (omega-3 fats).',
        'Eggs.',
      ] },
      { kind: 'limit', h: 'Easy to overdo', items: [
        'Deep-fried food: gai tod, pla tod, spring rolls, fries.',
        'Coconut-milk curries: green, red, massaman, panang; creamy tom yum, tom kha.',
        'Pork belly, crispy pork, sausages, chicken skin.',
        'Roti, pastries, chips, cookies, butter, mayonnaise.',
        'Peanut butter and nuts eaten from the jar (300 kcal disappears fast).',
      ] },
      { kind: 'tip', h: 'Tips', items: [
        'Ask for "nam man noi" (less oil) on stir-fries.',
        'Weigh nuts and peanut butter: a "handful" is often 2–3 servings.',
        'Avoid "partially hydrogenated" oils (trans fat) on labels.',
      ] },
    ],
  },
  {
    id: 'fibre', title: 'Fibre', color: 'var(--m-fb)',
    intro: 'Fibre is the part of plants you can\'t digest. It keeps you full on fewer calories, feeds the good bacteria in your gut, keeps blood sugar steadier, helps lower cholesterol and keeps you regular. Most people eat far too little.',
    blocks: [
      { kind: 'info', h: 'How much', items: [
        'At least 25 g a day (Thai and WHO advice). Many Thai adults eat about 10 g.',
        'The app sets about 14 g per 1,000 kcal of your daily limit: 25–38 g. Your coach can change it.',
        'Only foods with fibre filled in count, so add it when you log.',
      ] },
      { kind: 'good', h: 'Best sources', items: [
        'Guava, orange, apple with skin, berries, dragon fruit.',
        'Vegetables: kana (Chinese kale), broccoli, long beans, morning glory, carrot.',
        'Riceberry and brown rice, oats, wholegrain bread.',
        'Beans, lentils, edamame, tempeh.',
        'Nuts, seeds, avocado, sweet potato.',
      ] },
      { kind: 'good', h: 'Easy wins (from the app\'s food list)', items: [
        '1 guava (150 g): about 7 g.',
        'A bowl of oats (50 g dry): about 5 g.',
        'A plate of broccoli or kana (150 g): 3–4.5 g.',
        'Edamame (100 g): about 5 g.',
        'Riceberry instead of white rice: about +2 g per plate.',
      ] },
      { kind: 'tip', h: 'Go slow', items: [
        'Add about 5 g a week, not 20 g overnight: a sudden jump causes gas and bloating.',
        'Drink more water as you add fibre.',
        'Bloated by beans, onion or wheat? See "Bloating (FODMAP)".',
      ] },
    ],
  },
  {
    id: 'groups', title: 'Food groups', color: 'var(--acc)',
    intro: 'What to eat more of, and what to keep small, in each food group. Nothing is banned: anything fits if it fits your daily limit.',
    blocks: [
      { kind: 'good', h: 'Vegetables: half your plate', items: [
        'Very few calories, lots of fibre, vitamins and minerals. Eat many colours.',
        'Keep small: vegetables swimming in oil or coconut milk.',
      ] },
      { kind: 'good', h: 'Fruit: 2–3 servings a day', items: [
        'Whole fruit beats juice. Lighter picks: guava, papaya, orange, watermelon, berries.',
        'Keep small: durian (about 165 kcal per 100 g), dried fruit, fruit with sticky rice or syrup.',
      ] },
      { kind: 'good', h: 'Protein foods: some at every meal', items: [
        'Lean meat, fish, seafood, eggs, tofu, beans. See "Protein".',
        'Keep small: fatty, fried and processed meats.',
      ] },
      { kind: 'good', h: 'Grains and starches', items: [
        'Riceberry, brown rice, oats, potato, wholegrain bread. See "Carbs".',
        'Keep small: big rice portions, fried rice and noodles, pastries.',
      ] },
      { kind: 'good', h: 'Dairy and alternatives', items: [
        'Plain Greek yogurt, milk or low-fat milk, unsweetened soy milk: protein and calcium.',
        'Keep small: sweetened milk drinks, condensed milk, lots of cheese.',
      ] },
      { kind: 'good', h: 'Fats and oils', items: [
        'Measured oil, nuts, avocado, oily fish. See "Fat".',
        'Keep small: deep-fried food, coconut cream, butter, pastries.',
      ] },
      { kind: 'limit', h: 'Drinks', items: [
        'Best: water, black coffee, unsweetened tea, zero-sugar drinks.',
        'Keep small: sweet tea and coffee, bubble tea, juice, soda.',
        'Alcohol: 7 kcal per gram, plus the mixers. It also slows recovery and makes you hungrier.',
      ] },
      { kind: 'tip', h: 'Treats', items: [
        'Plan them into your limit instead of banning them; banning often ends in a binge.',
        'One portion, on a plate, eaten slowly. Then log it, honestly.',
      ] },
    ],
  },
  {
    id: 'fodmap', title: 'Bloating (FODMAP)', color: 'var(--amber)',
    intro: 'FODMAPs are a group of carbs that some people\'s guts don\'t absorb well. Gut bacteria ferment them, which can cause gas, bloating, cramps and loose stools or constipation, especially for people with IBS (irritable bowel syndrome). FODMAPs are not unhealthy: most feed good gut bacteria. Only cut them if they really bother you.',
    blocks: [
      { kind: 'limit', h: 'Common high-FODMAP foods (may bloat)', items: [
        'Garlic and onion, including fried shallots and many sauces and stocks.',
        'Wheat: bread, pasta, roti, cookies, wheat noodles, instant noodles.',
        'Beans and lentils: chickpeas, red beans, black beans.',
        'Apples, pears, mango, watermelon, cherries, dried fruit.',
        'Milk, ice cream and soft yogurt (lactose).',
        'Honey, cashews, pistachios, mushrooms, cauliflower.',
        'Sugar-free sweets, gum and some protein bars (sweeteners ending in "-itol": sorbitol, xylitol, mannitol).',
      ] },
      { kind: 'good', h: 'Gentler (low-FODMAP) choices', items: [
        'Rice, oats, potato, rice noodles, glass noodles, quinoa.',
        'Eggs, plain meat, fish and seafood, firm tofu, tempeh.',
        'Carrot, cucumber, lettuce, bok choy, eggplant, zucchini.',
        'Firm (not over-ripe) banana, orange, mandarin, kiwi, pineapple, papaya, blueberries, strawberries.',
        'Lactose-free milk, hard cheese, peanuts.',
        'For flavour: garlic-infused oil, the green part of spring onions.',
      ] },
      { kind: 'info', h: 'Other common causes of bloating', items: [
        'Eating fast or very big meals; fizzy drinks; chewing gum (swallowed air).',
        'A sudden jump in fibre: add it slowly.',
        'Whey concentrate if milk upsets you: try whey isolate.',
        'Salty food: makes you puffy with water (not gas), and the scale goes up for a day or two.',
        'Hormones: many women bloat in the days before their period.',
      ] },
      { kind: 'tip', h: 'How to find your trigger', items: [
        'When you feel bloated, write down what you ate in Notes and tell your coach.',
        'The real low-FODMAP diet has 3 steps: cut them for 2–6 weeks, bring them back one by one, then keep only what bothers you out. It\'s best done with a dietitian, and it is not meant to be forever.',
      ] },
      { kind: 'limit', h: 'See a doctor, don\'t just change your diet, if you have', items: [
        'Blood in your stool, or weight loss you can\'t explain.',
        'Pain that wakes you up, or diarrhoea that doesn\'t stop.',
        'New bowel symptoms after age 50, or coeliac disease or bowel cancer in the family.',
      ] },
    ],
  },
  {
    id: 'gi', title: 'Blood sugar (GI)', color: 'var(--m-c)',
    intro: 'The glycemic index (GI) ranks carb foods by how fast they raise blood sugar compared with pure glucose (100). Low GI is 55 or less, medium 56–69, high 70 or more.',
    blocks: [
      { kind: 'info', h: 'Rice in Thailand', items: [
        'White jasmine rice (hom mali) is high GI: around 90 or more in studies.',
        'Riceberry and brown rice are medium: around 58–62 in Thai studies.',
        'Sticky rice is high GI too.',
      ] },
      { kind: 'good', h: 'Lower GI carbs', items: [
        'Beans, lentils, most whole fruit (apple, orange, guava), milk and yogurt.',
        'Glass noodles, pasta cooked firm, rolled oats, riceberry, brown rice.',
      ] },
      { kind: 'limit', h: 'High GI carbs', items: [
        'Jasmine and sticky rice, white bread, cornflakes, rice crackers, potato.',
        'Sweet drinks and sports drinks.',
      ] },
      { kind: 'tip', h: 'Does it matter?', items: [
        'For fat loss, total calories matter far more than GI.',
        'Lower-GI meals can keep you fuller and your energy steadier.',
        'Eating protein, vegetables or a little fat with rice slows the rise in blood sugar. Portion size matters as much as GI.',
        'Diabetes or pre-diabetes: GI matters more. Follow your doctor.',
      ] },
    ],
  },
  {
    id: 'salt', title: 'Salt & water weight', color: 'var(--st-limit)',
    intro: 'Sodium (from salt and salty sauces) doesn\'t add fat, but it makes your body hold water. That\'s why the scale can jump 0.5–1 kg after a salty dinner, then drop again. Too much sodium over years raises blood pressure.',
    blocks: [
      { kind: 'info', h: 'How much', items: [
        'Under 2,000 mg sodium a day (WHO and Thai advice): about 5 g of salt, one teaspoon.',
        'Thai adults eat about 3,600 mg a day on average.',
      ] },
      { kind: 'limit', h: 'Salty foods', items: [
        'Fish sauce, soy sauce, oyster sauce, seasoning powder, MSG-heavy broths.',
        'Instant noodles (most of the salt is in the soup), noodle soups.',
        'Pla ra, som tam poo plara, sausages, ham, pickles, chips.',
      ] },
      { kind: 'tip', h: 'Tips', items: [
        'Leave some of the soup in noodle soups.',
        'Taste before adding prik nam pla.',
        'After a salty day, don\'t panic at the scale: watch the weekly trend.',
      ] },
    ],
  },
];

export const SOURCES = [
  ['WHO: healthy diet, salt and fibre advice', 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet'],
  ['ISSN position stand: protein and exercise (2017)', 'https://pubmed.ncbi.nlm.nih.gov/28642676/'],
  ['Monash University FODMAP: high and low FODMAP foods', 'https://www.monashfodmap.com/about-fodmap-and-ibs/high-and-low-fodmap-foods'],
  ['Thai FDA: Thai RDI (fibre 25 g, sodium 2,000 mg)', 'https://www.fda.moph.go.th'],
  ['Glycemic index of jasmine rice (Int J Food Sci Nutr, 2014)', 'https://pubmed.ncbi.nlm.nih.gov/24438213/'],
  ['Sodium intake in Thailand (Preventing Chronic Disease, 2026)', 'https://www.cdc.gov/pcd/issues/2026/25_0382.htm'],
];

const KIND = {
  good: { cls: 'g-good', mark: '✓', label: 'Choose more' },
  limit: { cls: 'g-limit', mark: '!', label: 'Keep small' },
  swap: { cls: 'g-swap', mark: '⇄', label: 'Swap' },
  tip: { cls: 'g-tip', mark: '→', label: 'How to' },
  info: { cls: 'g-info', mark: 'i', label: 'Facts' },
};

const norm = (t) => String(t || '').toLowerCase();
/** Blocks (and their matching lines) that contain every word of the search. */
export function searchGuide(q) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const out = [];
  for (const s of GUIDE) for (const b of s.blocks) {
    const items = b.items.filter((it) => words.every((w) => norm(`${s.title} ${b.h} ${it}`).includes(w)));
    if (items.length) out.push({ s, b: { ...b, items } });
  }
  return out;
}

function block(b, s) {
  const k = KIND[b.kind] || KIND.info;
  return `<div class="gblock ${k.cls}"><h3><span class="gmark" aria-hidden="true">${k.mark}</span><span class="gt">${esc(b.h)}</span>${s ? `<span class="gfrom">${esc(s.title)}</span>` : ''}</h3>
    <ul>${b.items.map((it) => `<li>${esc(it)}</li>`).join('')}</ul></div>`;
}

/** The whole guide screen. section = a GUIDE id; q = search text. */
export function guideView(section, q) {
  const cur = GUIDE.find((s) => s.id === section) || GUIDE[0];
  const chips = `<div class="chips gchips" role="tablist" aria-label="Guide topics">${GUIDE.map((s) => `<a class="chip ${!q && s.id === cur.id ? 'on' : ''}" role="tab" aria-selected="${!q && s.id === cur.id}" href="#guide/${s.id}"><i class="gdot" style="background:${s.color}"></i>${esc(s.title)}</a>`).join('')}</div>`;
  const search = `<label class="f gsearch"><input class="in" id="guideQ" aria-label="Search the food guide" data-keep type="search" autocomplete="off" placeholder="Search, e.g. mango, oats, bloating" value="${esc(q || '')}" maxlength="40"></label>`;
  let body;
  if (q) {
    const hits = searchGuide(q);
    body = hits.length ? `<section class="win"><div class="win-h"><span class="tag">Search</span><span class="grow"></span><span class="dim small">${hits.length} match${hits.length === 1 ? '' : 'es'}</span></div>${hits.map((h) => block(h.b, h.s)).join('')}</section>`
      : `<section class="win"><p style="margin:0">Nothing about "${esc(q)}" in the guide yet. Ask your coach in Chat.</p></section>`;
  } else {
    body = `<section class="win gsec" aria-label="${esc(cur.title)}" style="--gc:${cur.color}"><div class="win-h"><span class="tag">${esc(cur.title)}</span></div>
      <p class="gintro">${esc(cur.intro)}</p>${cur.blocks.map((b) => block(b)).join('')}</section>`;
  }
  const i = GUIDE.indexOf(cur);
  const next = !q && GUIDE[i + 1] ? `<a class="btn block" href="#guide/${GUIDE[i + 1].id}">Next: ${esc(GUIDE[i + 1].title)}</a>` : '';
  return `${search}${chips}${body}${next}
    <details class="win gsrc"><summary class="dim small">Sources, and when to ask a professional</summary>
      <p class="dim small">General guidance for healthy adults, not medical advice. If you are pregnant, have diabetes, kidney disease, an eating disorder or a gut condition, follow your doctor or dietitian first.</p>
      <ul class="small">${SOURCES.map(([t, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a></li>`).join('')}</ul></details>`;
}

/** Short tags for a food from its per-100 g numbers (shown when logging). Thai/Codex claim rules for fibre. */
export function foodTags(f) {
  const t = [];
  const k = Number(f.kcal100), p = Number(f.p100), fb = Number(f.fb100);
  if (k > 0 && p >= 8 && (p * 4) / k >= 0.3) t.push('high in protein');
  if (fb >= 6) t.push('high in fibre'); else if (fb >= 3) t.push('source of fibre');
  return t;
}
