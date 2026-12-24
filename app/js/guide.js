// ============================================================================
// guide.js — the Guide (1.15: food, insulin and the Myth buster): what to eat for each nutrient and food group,
// what fits each goal (lose fat / maintain / build muscle), eating out, drinks,
// labels, bloating (FODMAP), blood sugar (GI) and salt. Plain data + one renderer.
// Written for beginners and for eating in Thailand. Every number here is from
// the sources listed at the bottom (or from the app's own food list).
// ============================================================================
// only pure imports: this file is also loaded by the unit tests (Node), which have no screen
import { FOODS, foodName } from './foods.js';
import { t, tn, N_, isTh } from './i18n.js';
import { MYTHS, MYTH_CATS, dailyMyth, guessedRight } from './myths.js';
import { dailyQuiz, quizRight, quizAnswerOk, DUEL_Q } from './quiz.js';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The three goals (same keys as profile.mode). */
export const GOALS = [
  { id: 'lose', name: 'Lose fat', short: 'losing fat' },
  { id: 'maintain', name: 'Maintain', short: 'maintaining' },
  { id: 'gain', name: 'Build muscle', short: 'building muscle' },
];
export const goalOf = (profile) => (profile && GOALS.some((g) => g.id === profile.mode) ? profile.mode : 'lose');

// Satiety index (Holt et al. 1995): 240 kcal portions of 38 foods, fullness over 2 hours compared with white bread (= 100).
export const SATIETY = [
  ['Boiled potatoes', 323], ['Ling fish (white fish)', 225], ['Porridge (oatmeal)', 209], ['Oranges', 202], ['Apples', 197], ['Brown (wholemeal) pasta', 188],
  ['Beef', 176], ['Baked beans', 168], ['Grapes', 162], ['Wholemeal bread', 157], ['Grain bread', 154], ['Popcorn', 154], ['All-Bran cereal', 151],
  ['Eggs', 150], ['Cheese', 146], ['White rice', 138], ['Lentils', 133], ['Brown rice', 132], ['Honey Smacks cereal', 132], ['Crackers', 127],
  ['Cookies', 120], ['White pasta', 119], ['Bananas', 118], ['Jellybeans', 118], ['Cornflakes', 118], ['Special K cereal', 116], ['French fries', 116],
  ['Sustain cereal', 112], ['White bread', 100], ['Muesli', 100], ['Ice cream', 96], ['Potato crisps (chips)', 91], ['Yogurt', 88], ['Peanuts', 84],
  ['Mars bar', 70], ['Doughnuts', 68], ['Cake', 65], ['Croissant', 47],
];
const DRINK = /\b(cola|soda|beer|wine|coffee|cappuccino|mocha|latte|tea|oliang|shake|smoothie|drink|juice|kombucha|whisky)\b|coconut water|^water\b|^milk,|soy milk/i;
/** Every solid food in the app's list, ranked by how much food you get for 100 kcal (heavier = usually more filling). */
export const FILL = FOODS.filter((f) => !DRINK.test(f[0]) && f[1] > 0)
  .map((f) => ({ name: f[0], g: Math.round(10000 / f[1]), p: f[2], fb: f[6] || 0, kcal: f[1] }))
  .sort((a, b) => b.g - a.g || a.name.localeCompare(b.name));
const fillTag = (x) => [x.p * 4 / x.kcal >= 0.3 ? N_('high protein') : '', x.fb >= 3 ? N_('fibre') : ''].filter(Boolean).join(', ');
const tagText = (tag) => String(tag).split(', ').map((x) => t(x)).join(', ');

// kinds: good = choose more · limit = easy to overdo · swap = easy swaps · tip = how to · info = facts
// tier: main = the essentials everyone should read · extra = good to know
// goals: for each goal, the best picks (good), what to go easy on (easy) and why (why)
export const GUIDE = [
  {
    id: 'basics', tier: 'main', title: 'Start here', color: 'var(--acc)',
    intro: 'Calories decide whether your weight goes down or up. What the calories are made of decides how full you feel, how well you train and how much of the weight you lose is fat instead of muscle.',
    goals: {
      lose: { why: 'Eat a little less than you burn, keep protein high, and fill up on foods with few calories per bite. Aim to lose about 0.5–1% of your body weight a week.', good: [
        'Half the plate vegetables, a palm or two of lean protein, one cupped hand of carbs, a thumb of fat.',
        'Foods with lots of volume for few calories: clear soups, vegetables, fruit, potatoes, lean meat and fish.',
        'Same meal times most days, so hunger is easier to manage.',
        'Plan a treat into your limit, instead of banning it.',
      ], easy: [
        'Drinks with sugar or milk: they don\'t fill you up.',
        'Fried food, coconut-milk curries and creamy sauces: lots of calories in a small plate.',
        'Eating straight from the bag or the pot.',
        'Very low calorie "crash" days: they cost muscle and usually end in a binge.',
      ] },
      maintain: { why: 'Eat about what you burn. Your weight should stay within about 1–1.5 kg; watch the weekly trend, not single days.', good: [
        'The same plate as "Build each plate like this" below, every day.',
        'Mostly whole foods, with room for treats you enjoy.',
        'Protein at every meal, so you keep the muscle you built.',
        'More carbs on training days, a bit less on rest days.',
      ], easy: [
        'Slowly growing portions: weigh your rice and oil now and then.',
        '"Weekend creep": a few big meals can undo a careful week.',
      ] },
      gain: { why: 'Eat a little more than you burn and train hard, so the extra goes into muscle. Aim to gain about 0.25–0.5% of your body weight a week; faster mostly adds fat.', good: [
        'A palm or two of protein, two cupped hands of carbs, one or two thumbs of fat at every meal.',
        'One extra meal or a big snack a day: a shake, a sandwich, yogurt with granola.',
        'Calorie-dense foods that are easy to eat: rice, noodles, bread, nuts, milk, eggs, salmon.',
        'Carbs before and after training for energy and recovery.',
      ], easy: [
        'Filling up on huge salads and soups before the main meal.',
        'Lots of junk food just to "hit calories": you gain fat, not muscle.',
        'Skipping meals on busy days: set a reminder or carry a snack.',
      ] },
    },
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
        'Protein: chicken breast, fish, shrimp, squid, eggs, Greek yogurt, cottage cheese.',
        'Fibre: vegetables, guava, oats, beans, riceberry rice, chia seeds.',
        'Water-rich food: clear soups (gaeng jued), fruit, salads, boiled potatoes, watermelon.',
        'Konjac (shirataki) noodles and rice: almost no calories, good to bulk up a bowl.',
        'Vegetable soups: gaeng jued, tom jued, suki nam, kaeng som with fish.',
        'Fruit: papaya, watermelon, dragon fruit, guava, orange, apple, pomelo, berries.',
        'See "Satiety index" for every food ranked by fullness.',
        'These are the "secret" of diets that feel easy.',
      ] },
      { kind: 'tip', h: 'Habits that make it easier', items: [
        'Log food as you eat it, not at night from memory.',
        'Plan tomorrow\'s meals when you know your day will be busy.',
        'Sleep 7–9 hours: short sleep makes you hungrier the next day.',
        'Drink water through the day; thirst can feel like hunger.',
        'Eat slowly and put the spoon down between bites: fullness takes about 20 minutes to arrive.',
        'Keep easy snacks ready: boiled eggs, fruit, yogurt, edamame.',
        'Use a smaller plate and bowl for rice.',
      ] },
    ],
  },
  {
    id: 'protein', tier: 'main', title: 'Protein', color: 'var(--m-p)',
    intro: 'Protein builds and protects muscle, keeps you full the longest, and your body uses more energy digesting it than any other nutrient. When you diet, enough protein is what makes the weight you lose fat instead of muscle.',
    goals: {
      lose: { why: 'Pick protein with the fewest calories per gram of protein. It keeps you full and protects your muscle while you eat less.', good: [
        'Chicken breast, white fish (pla nil, pla kapong / sea bass), tuna in water.',
        'Shrimp, squid, mussels, crab.',
        'Egg whites mixed with whole eggs (e.g. 1 whole egg + 3 whites).',
        'Plain Greek yogurt or skyr, cottage cheese, high-protein milk.',
        'Firm tofu, unsweetened soy milk, whey protein isolate.',
        'Thai orders: gai yang without skin, larb gai, pla nueng manao, yum talay, suki nam with seafood.',
      ], easy: [
        'Fatty cuts: pork belly, pork neck (kor moo yang), chicken skin.',
        'Fish balls, pork balls, sausages and ham: often more flour and fat than protein.',
        'Fried chicken and crispy pork.',
        'Protein bars and "protein" snacks with 200–300 kcal: read the label.',
      ] },
      maintain: { why: 'Keep protein in every meal and enjoy more variety, including fattier fish and meat.', good: [
        'Salmon, mackerel (pla saba, pla too) or sardines twice a week.',
        'Whole eggs, lean beef, pork loin, chicken thigh without skin.',
        'Tofu, tempeh, edamame, beans and lentils.',
        'Milk, yogurt, cheese in normal portions.',
      ], easy: [
        'Processed meat most days (sausages, ham, bacon).',
        'Protein only at dinner: spread it over the day.',
      ] },
      gain: { why: 'You need plenty of protein and plenty of calories. Protein that also brings calories makes that easier.', good: [
        'Whole eggs (3–4 at breakfast), salmon, beef, chicken thigh, pork loin.',
        'Whole milk or soy milk, Greek yogurt with granola and fruit.',
        'Shake: milk + whey + banana + oats + peanut butter (about 600–700 kcal).',
        'Thai orders: khao man gai, pad kra pao with an egg, beef noodle soup, khao kha moo.',
        'Cheese, peanut butter on toast, edamame and nuts as snacks.',
      ], easy: [
        'Only very lean, very filling protein if you struggle to eat enough.',
        'Skipping protein at breakfast: it\'s the easiest meal to add 30 g.',
      ] },
    },
    blocks: [
      { kind: 'info', h: 'How much', items: [
        'Most people who train: 1.4–2.0 g per kg of body weight a day (70 kg → 100–140 g).',
        'While losing fat, the higher end helps keep muscle.',
        'Spread it out: 20–40 g per meal, 3–5 times a day.',
        'If your coach set a protein target, it\'s on your Status screen.',
      ] },
      { kind: 'good', h: 'Best choices (lots of protein, few calories)', items: [
        'Chicken breast, white fish, tuna in water, shrimp, squid, mussels.',
        'Egg whites and whole eggs, lean pork loin, lean beef, lean minced pork.',
        'Greek yogurt or skyr (plain), cottage cheese, milk, high-protein milk.',
        'Firm tofu, tempeh, edamame, unsweetened soy milk.',
        'Salmon, mackerel, sardines: more fat, but healthy omega-3 fats.',
        'Fish: tilapia (pla nil), sea bass (pla kapong), snapper, tuna steak, dory.',
        'Seafood: scallops, crab, squid, octopus, mussels, clams.',
        'Lean meat: chicken thigh without skin, turkey, pork tenderloin, beef sirloin or round.',
        'Beans and grains: lentils, chickpeas, mung beans, red beans, quinoa.',
        'Dairy: kefir, low-fat milk, mozzarella or cottage cheese, casein protein.',
        'Whey protein: handy, not required.',
      ] },
      { kind: 'good', h: 'Thai dishes high in protein', items: [
        'Gai yang (grilled chicken), skin off.',
        'Larb gai, nam tok, yum talay (seafood salad), yum woon sen with shrimp.',
        'Pla nueng manao (steamed fish with lime), pla pao (salt-grilled fish).',
        'Tom yum goong, clear (nam sai); suki nam (soup sukiyaki) with extra egg.',
        'Khao man gai: ask for no skin and less rice.',
        'Kai toon (steamed egg) and kai jiew (omelette) made with less oil.',
        'Gai tom nam jim (boiled chicken with dipping sauce), moo manao (lime pork).',
        'Pla muek yang (grilled squid), goong pao (grilled prawns), hoy tod made with less oil.',
        'Tom saep (spicy clear pork soup), kuay teow gai with extra chicken.',
        'Pla tub tim nueng see ew (steamed fish in soy sauce), yum pla salmon.',
      ] },
      { kind: 'good', h: 'Quick protein snacks (about 20 g protein)', items: [
        '3 boiled eggs, or 2 eggs + a glass of milk.',
        'A cup of Greek yogurt or skyr.',
        'A ready-to-eat chicken breast pack from the convenience store.',
        'A can of tuna in water.',
        'A scoop of whey in water or milk.',
        '200 g firm tofu, or 150 g edamame.',
        'A tub of cottage cheese (200 g).',
        'A 100 g chicken breast, grilled or boiled.',
        '2 slices of wholemeal bread with 2 eggs.',
      ] },
      { kind: 'limit', h: 'Protein that comes with a lot of fat', items: [
        'Pork belly (moo sam chan), crispy pork (moo krob).',
        'Sausages (sai krok, hot dogs), bacon, fish and pork balls.',
        'Fried chicken and chicken skin.',
        'Roast duck with skin (ped yang), Chinese sausage (kun chiang).',
        'Moo yor, fish balls and meatballs with flour; salami and pepperoni.',
        'Fatty minced pork in stir-fries and dumplings.',
        'Not banned: just count them, and keep portions small.',
      ] },
      { kind: 'tip', h: 'Tips', items: [
        'Start every meal with the protein.',
        'Plant protein: mix beans or tofu with rice over the day for a complete mix.',
        'Kidney disease? Ask your doctor before eating high protein.',
        'Cheap, easy staples: eggs, canned tuna, chicken breast, tofu, Greek yogurt.',
        'Cook protein in batches twice a week so it is ready when you are hungry.',
      ] },
    ],
  },
  {
    id: 'carbs', tier: 'main', title: 'Carbs', color: 'var(--m-c)',
    intro: 'Carbs are your main fuel for hard training and for your brain. Carbs don\'t make you fat by themselves; eating more calories than you burn does. The trick is choosing carbs that keep you full and saving the sweet stuff for small portions.',
    goals: {
      lose: { why: 'Pick carbs that are bulky, high in fibre or water, and filling for their calories. Keep most of them around training.', good: [
        'Boiled potatoes: one of the most filling foods per calorie.',
        'Oats, riceberry or brown rice in measured portions.',
        'Fruit: guava, papaya, watermelon, orange, berries, dragon fruit, apple.',
        'Corn on the cob, pumpkin, sweet potato, beans and lentils.',
        'Glass noodles (woon sen) in soups and salads; konjac noodles to stretch a bowl.',
      ], easy: [
        'Sweet drinks: cha yen, bubble tea, soda, juice.',
        'Sticky rice and big plates of rice (more than one scoop).',
        'Fried rice, pad thai, pad see ew, instant noodles.',
        'Granola, cereal bars, dried fruit: healthy, but many calories in a small handful.',
        'Bakery: bread rolls, pastries, cakes, donuts.',
      ] },
      maintain: { why: 'Match your carbs to your training: more on hard days, less on rest days. Mostly whole grains and fruit.', good: [
        'Rice (any kind) in the portion your plan allows.',
        'Wholegrain bread, oats, pasta, noodles, potatoes.',
        'Fruit every day; beans a few times a week.',
      ], easy: [
        'Sweet drinks every day.',
        'Desserts as a daily habit rather than a planned treat.',
      ] },
      gain: { why: 'Carbs are the easiest way to eat more and to fuel hard training. Pick ones that are easy to eat in bigger amounts.', good: [
        'White jasmine rice: easy to eat a lot of. Two scoops is fine.',
        'Rice noodles, egg noodles, pasta, bread, bagels, wraps.',
        'Sticky rice, bananas, mango, dried fruit (dates, dried mango, raisins).',
        'Granola or cereal with milk; oats cooked in milk with honey.',
        'Juice, milk or a smoothie around training.',
      ], easy: [
        'Only bulky, high-fibre carbs (big salads, konjac): they fill you before you hit your calories.',
        'Getting all the extra calories from sweets and soda: little protein or nutrition.',
      ] },
    },
    blocks: [
      { kind: 'good', h: 'Better choices', items: [
        'Riceberry or brown rice (or half white, half riceberry).',
        'Oats, sweet potato, potato, pumpkin, corn, taro.',
        'Whole fruit: guava, orange, papaya, banana, berries, dragon fruit, apple, pineapple.',
        'Beans, lentils, edamame, wholegrain bread, quinoa.',
        'Glass noodles (woon sen), rice vermicelli (khanom jeen) in soup.',
        'Wholewheat pasta, soba or buckwheat noodles, barley, wholegrain bread with seeds.',
        'Rolled or overnight oats, wholegrain crackers.',
        'More fruit: pomelo, rose apple (chomphu), mango (a few slices), kiwi, pear, grapes.',
        'Mung beans, red beans and chickpeas without syrup.',
      ] },
      { kind: 'limit', h: 'Easy to overdo', items: [
        'Sweet drinks: cha yen, bubble tea, soda, juice, sweet coffee.',
        'Desserts: mango sticky rice, khanom, cake, donuts, ice cream, bingsu.',
        'Big plates of rice or sticky rice.',
        'Fried rice and fried noodles (the oil adds up fast).',
        'Pastries, white bread, crackers, chips.',
        'Thai desserts: khanom chan, thong yip, foi thong, sankaya, bua loy.',
        'Thick toast with sweet toppings, Japanese and Korean bakery buns.',
        'Instant noodles, fruit in syrup, dried mango, sweetened cereal and granola.',
      ] },
      { kind: 'swap', h: 'Easy swaps', items: [
        'Cha yen → less sweet, or unsweetened tea / black coffee.',
        'Juice → the whole fruit (more fibre, more filling).',
        'Two scoops of rice → one, plus more vegetables.',
        'Sticky rice → half the portion, or riceberry.',
        'Pad thai → yum woon sen or noodle soup.',
        'White bread → wholemeal or grain bread.',
        'Cornflakes or sweet cereal → oats with fruit.',
        'Fried rice → plain rice with a stir-fried vegetable dish.',
      ] },
      { kind: 'tip', h: 'Tips', items: [
        'Put more of your carbs in the meals before and after training.',
        'Eat the vegetables and protein first, then the rice: you\'ll want less.',
        'Fibre is part of the carbs on Thai and US labels.',
      ] },
    ],
  },
  {
    id: 'fat', tier: 'main', title: 'Fat', color: 'var(--m-f)',
    intro: 'Fat is needed for hormones and to absorb vitamins A, D, E and K. It\'s also the most calorie-dense nutrient: 9 kcal per gram, against 4 for protein and carbs. That\'s why oily food blows the daily limit so easily.',
    goals: {
      lose: { why: 'Fat is where hidden calories live. Keep the healthy fats, but measure them, and cook with less oil.', good: [
        'Fat that comes with protein: eggs, salmon, mackerel, sardines.',
        'Measured oil: 1 teaspoon per portion, olive or rice bran oil.',
        'Small portions of nuts or seeds (15–20 g, weighed).',
        'Grilled, steamed, boiled and soup dishes instead of fried.',
      ], easy: [
        'Deep-fried food: gai tod, moo tod, pla tod, spring rolls, fries.',
        'Coconut-milk curries, creamy tom yum, tom kha.',
        'Mayonnaise, salad cream, butter, cheese sauce.',
        'Nuts and peanut butter eaten without weighing.',
      ] },
      maintain: { why: 'About 20–35% of your calories from fat, mostly from plants and fish.', good: [
        'Olive oil, rice bran oil, avocado, nuts, seeds.',
        'Oily fish twice a week.',
        'A small handful of nuts most days.',
      ], easy: [
        'Lots of saturated fat: fatty pork, butter, coconut cream, pastries.',
        'Trans fat: "partially hydrogenated" oils on labels.',
      ] },
      gain: { why: 'Fat is the easiest way to add calories without feeling stuffed. A tablespoon of oil or nut butter is about 100–120 kcal.', good: [
        'Nuts and trail mix, peanut or almond butter on toast or in shakes.',
        'A spoon of olive oil over rice, salads and vegetables.',
        'Avocado, cheese, whole milk, whole eggs, salmon.',
        'Massaman, panang or green curry with rice now and then.',
      ], easy: [
        'Getting the extra calories from deep-fried food and snacks every day.',
        'So much fat that carbs for training get crowded out.',
      ] },
    },
    blocks: [
      { kind: 'info', h: 'How much', items: [
        'Usually 20–35% of your calories. Don\'t stay very low for long.',
        '1 tablespoon of oil ≈ 120 kcal. A stir-fry can hide 2–3.',
        'If your coach set a fat target, it\'s on your Status screen.',
      ] },
      { kind: 'good', h: 'Better choices (in measured amounts)', items: [
        'Olive oil, rice bran oil, canola oil.',
        'Avocado, nuts, peanuts, almonds, cashews.',
        'Seeds: chia, flax, sesame, pumpkin seeds.',
        'Salmon, mackerel, sardines (omega-3 fats).',
        'Eggs; a few squares of dark chocolate (70%+) as a treat.',
        'More nuts: walnuts, pistachios, macadamias, sunflower seeds.',
        'Olives, tahini, a little sesame oil for flavour.',
        'Avocado oil, peanut oil (measured).',
      ] },
      { kind: 'limit', h: 'Easy to overdo', items: [
        'Deep-fried food: gai tod, pla tod, spring rolls, fries.',
        'Coconut-milk curries: green, red, massaman, panang; creamy tom yum, tom kha.',
        'Pork belly, crispy pork, sausages, chicken skin.',
        'Roti, pastries, chips, cookies, butter, mayonnaise.',
        'Peanut butter and nuts eaten from the jar (300 kcal disappears fast).',
        'Croissants, Danish pastries, puff pastry, creamy cakes.',
        'Creamy dressings and dips, cheese sauce, carbonara.',
        'Coconut desserts: khanom tuay, khanom krok, coconut ice cream.',
      ] },
      { kind: 'tip', h: 'Tips', items: [
        'Ask for "nam man noi" (less oil) on stir-fries.',
        'Weigh nuts and peanut butter: a "handful" is often 2–3 servings.',
        'Avoid "partially hydrogenated" oils (trans fat) on labels.',
      ] },
    ],
  },
  {
    id: 'fibre', tier: 'main', title: 'Fibre', color: 'var(--m-fb)',
    intro: 'Fibre is the part of plants you can\'t digest. It keeps you full on fewer calories, feeds the good bacteria in your gut, keeps blood sugar steadier, helps lower cholesterol and keeps you regular. Most people eat far too little.',
    goals: {
      lose: { why: 'Fibre is your best friend when eating less: big portions, few calories, and you stay full longer.', good: [
        'Vegetables at every meal: kana, broccoli, long beans, morning glory, cabbage, mushrooms.',
        'Guava, berries, dragon fruit, orange, apple with skin.',
        'Oats for breakfast; riceberry instead of white rice.',
        'Beans or lentils in soups and salads; chia seeds in yogurt.',
        'Konjac noodles to make a bowl bigger.',
      ], easy: [
        '"High-fibre" cookies, bars and cereals with lots of sugar.',
        'Adding a lot at once: go up about 5 g a week.',
      ] },
      maintain: { why: 'Aim for 25–38 g a day from a mix of plants.', good: [
        'Vegetables twice a day, fruit twice a day.',
        'Whole grains most days, beans a few times a week.',
        'Nuts and seeds as snacks.',
      ], easy: [
        'Days with only white rice, noodles and meat.',
      ] },
      gain: { why: 'Still eat about 25 g, but pick fibre that doesn\'t fill you up too much, so you can eat enough.', good: [
        'Oats cooked in milk, wholegrain bread, granola.',
        'Fruit in smoothies; bananas, mango, dried fruit.',
        'Beans in curries, nuts and seeds, avocado.',
        'Cooked vegetables (they take less space than raw salads).',
      ], easy: [
        'Huge raw salads before meals: they fill you before the calories.',
        'Konjac and bran: almost no calories.',
      ] },
    },
    blocks: [
      { kind: 'info', h: 'How much', items: [
        'At least 25 g a day (Thai and WHO advice). Many Thai adults eat about 10 g.',
        'The app sets about 14 g per 1,000 kcal of your daily limit: 25–38 g. Your coach can change it.',
        'Only foods with fibre filled in count, so add it when you log.',
      ] },
      { kind: 'good', h: 'Best sources', items: [
        'Guava, orange, apple with skin, berries, dragon fruit, pear, kiwi.',
        'Vegetables: kana (Chinese kale), broccoli, long beans, morning glory, carrot, okra, mushrooms, bamboo shoots.',
        'Riceberry and brown rice, oats, wholegrain bread, quinoa.',
        'Beans, lentils, edamame, tempeh, chickpeas.',
        'Nuts, chia and flax seeds, avocado, sweet potato, pumpkin.',
        'Banana blossom, seaweed, cabbage, Brussels sprouts, bean sprouts, eggplant.',
        'Passion fruit, raspberries, pomegranate, prunes.',
        'Plain popcorn, wholewheat roti and pasta, barley.',
        'Psyllium husk (a supplement) if you struggle to reach your target.',
      ] },
      { kind: 'good', h: 'Easy wins (from the app\'s food list)', items: [
        '1 guava (150 g): about 7 g.',
        'A bowl of oats (50 g dry): about 5 g.',
        'A plate of broccoli or kana (150 g): 3–4.5 g.',
        'Edamame (100 g): about 5 g.',
        'Riceberry instead of white rice: about +2 g per plate.',
        '1 tablespoon of chia seeds (10 g): about 3 g.',
        'Half an avocado (100 g): about 6.5 g.',
        'A pear (180 g): about 5.5 g.',
        'A plate of cooked lentils (200 g): about 15 g.',
        'A bowl of plain popcorn (25 g): about 3.5 g.',
      ] },
      { kind: 'tip', h: 'Go slow', items: [
        'Add about 5 g a week, not 20 g overnight: a sudden jump causes gas and bloating.',
        'Drink more water as you add fibre.',
        'Bloated by beans, onion or wheat? See "Bloating (FODMAP)".',
      ] },
    ],
  },
  {
    id: 'groups', tier: 'main', title: 'Food groups', color: 'var(--acc)',
    intro: 'What to eat more of, and what to keep small, in each food group. Nothing is banned: anything fits if it fits your daily limit.',
    goals: {
      lose: { why: 'How the plate changes when you\'re losing fat: more vegetables and protein, fewer of the dense foods.', good: [
        'Vegetables: as much as you like, cooked with little oil.',
        'Protein: lean meat, fish, seafood, eggs, tofu at every meal.',
        'Fruit: 2–3 pieces, especially the watery ones (watermelon, papaya, guava).',
        'Grains: one measured portion per meal, more around training.',
        'Dairy: plain yogurt, low-fat or high-protein milk.',
      ], easy: [
        'Fats and oils: measure them.',
        'Drinks with calories, alcohol and desserts: plan them, don\'t graze.',
      ] },
      maintain: { why: 'A balanced plate from every group, most of the time.', good: [
        'Half vegetables and fruit, a quarter protein, a quarter grains.',
        'Dairy or a calcium alternative once or twice a day.',
        'A little healthy fat at most meals.',
      ], easy: [
        'Any single group crowding out the others (e.g. only rice and meat).',
      ] },
      gain: { why: 'How the plate changes when you\'re building muscle: more grains, more protein and a bit more fat.', good: [
        'Grains and starches: two portions per meal.',
        'Protein: a big portion at every meal plus a protein snack.',
        'Dairy: whole milk, yogurt, cheese.',
        'Fats: nuts, oils, avocado to add easy calories.',
        'Fruit: bananas, mango, dried fruit.',
      ], easy: [
        'Vegetables taking up so much room that you can\'t finish the rest (still eat some).',
      ] },
    },
    blocks: [
      { kind: 'good', h: 'Vegetables: half your plate', items: [
        'Very few calories, lots of fibre, vitamins and minerals. Eat many colours.',
        'Good picks: kana, broccoli, morning glory, long beans, cabbage, cucumber, tomato, carrot, mushrooms, eggplant, pumpkin.',
        'More: bok choy, cauliflower, bell peppers, spinach, bean sprouts, baby corn, okra, bamboo shoots, zucchini, lettuce.',
        'Keep small: vegetables swimming in oil or coconut milk.',
      ] },
      { kind: 'good', h: 'Fruit: 2–3 servings a day', items: [
        'Whole fruit beats juice. Lighter picks: guava, papaya, orange, watermelon, berries, dragon fruit, pineapple, rose apple (chomphu).',
        'Also good: pomelo, apple, pear, kiwi, mandarin, grapes, mangosteen, strawberries.',
        'Keep small: durian (about 165 kcal per 100 g), jackfruit, longan, dried fruit, fruit with sticky rice or syrup.',
      ] },
      { kind: 'good', h: 'Protein foods: some at every meal', items: [
        'Lean meat, fish, seafood, eggs, tofu, beans. See "Protein".',
        'Keep small: fatty, fried and processed meats.',
      ] },
      { kind: 'good', h: 'Grains and starches', items: [
        'Riceberry, brown rice, oats, potato, wholegrain bread, glass noodles. See "Carbs".',
        'Keep small: big rice portions, fried rice and noodles, pastries.',
      ] },
      { kind: 'good', h: 'Dairy and alternatives', items: [
        'Plain Greek yogurt, skyr, milk or low-fat milk, unsweetened soy milk: protein and calcium.',
        'Also: kefir, cottage cheese, mozzarella, calcium-set tofu (a dairy-free calcium source).',
        'Keep small: sweetened milk drinks, condensed milk, lots of cheese.',
      ] },
      { kind: 'good', h: 'Fats and oils', items: [
        'Measured oil, nuts, avocado, oily fish. See "Fat".',
        'Keep small: deep-fried food, coconut cream, butter, pastries.',
      ] },
      { kind: 'limit', h: 'Drinks', items: [
        'Best: water, black coffee, unsweetened tea, zero-sugar drinks.',
        'Keep small: sweet tea and coffee, bubble tea, juice, soda.',
        'Alcohol: 7 kcal per gram, plus the mixers. See "Drinks & alcohol".',
      ] },
      { kind: 'tip', h: 'Treats', items: [
        'Plan them into your limit instead of banning them; banning often ends in a binge.',
        'One portion, on a plate, eaten slowly. Then log it, honestly.',
      ] },
    ],
  },
  // ---------------- good to know ----------------
  {
    id: 'insulin', tier: 'extra', title: 'Insulin', color: 'var(--green)',
    intro: 'Insulin is a hormone made by your pancreas. After you eat, it moves sugar out of your blood and into your muscles, liver and fat cells, to be used or stored. It is not good or bad: nobody can live without it. What matters is how well your body responds to it.',
    blocks: [
      { kind: 'info', h: 'What happens after a meal', items: [
        'Blood sugar rises, insulin rises to bring it back down, and after a few hours both are low again.',
        'Most of that sugar goes into your muscles. The more muscle you have and use, the more room there is for carbs.',
        'While insulin is up, your body burns less fat. Between meals and overnight it falls, and you burn more fat again.',
        'Protein raises insulin too, not only carbs. That is normal and helps you recover.',
      ] },
      { kind: 'info', h: 'Insulin and body fat', items: [
        'Insulin on its own doesn\'t make you fat. Eating more calories than you burn does.',
        'With the same calories and protein, low-carb and low-fat diets lead to almost the same fat loss in studies.',
        'Some scientists still argue that carbs and insulin matter more than that. So far, total calories and protein explain most of the results.',
        'Low-carb can still be a good choice if it keeps you full and helps you eat less.',
      ] },
      { kind: 'info', h: 'Insulin and muscle', items: [
        'Insulin slows down muscle breakdown. A normal meal with protein is enough for that.',
        'You don\'t need sugar or an "insulin spike" after training.',
        'Never inject insulin to build muscle. Without a medical reason it can drop your blood sugar so low that it kills within hours.',
      ] },
      { kind: 'limit', h: 'Insulin resistance: when cells stop listening', items: [
        'Your muscles, liver and fat respond less, so the pancreas has to make more insulin. Over years, blood sugar can rise to prediabetes and type 2 diabetes.',
        'It usually has no symptoms. Dark, velvety skin on the neck or in the armpits can be a sign.',
        'More likely with extra fat around the waist, little movement, poor sleep, age over 35, PCOS, or diabetes in the family.',
        'Only a blood test can tell. Ask your doctor for one if several of these fit you.',
      ] },
      { kind: 'good', h: 'What helps your body respond better', items: [
        'Train: a single session makes your muscles respond better to insulin for about a day.',
        'Do both weights and cardio. Together they may work better than either one alone.',
        'Walk for 10–15 minutes after a meal: working muscles take up sugar straight away.',
        'If you are overweight, losing 5–7% of your weight already lowers the risk of type 2 diabetes.',
        'Sleep 7–9 hours, and eat carbs with protein, vegetables or beans.',
        'Swap sweet drinks for water or unsweetened ones: that is the easiest big win.',
      ] },
      { kind: 'limit', h: 'See a doctor if you', items: [
        'Are very thirsty, need to pee a lot, feel tired all the time, see blurry, or lose weight without trying.',
        'Use insulin or diabetes medicine and want to change how you eat, fast or train. Your dose may need to change, or your blood sugar can drop too low.',
      ] },
    ],
  },
  {
    id: 'out', tier: 'extra', title: 'Eating out & 7-Eleven', color: 'var(--m-p)',
    intro: 'Most meals in Thailand are bought, not cooked. Here is what to order at street stalls, food courts and the convenience store, so eating out still fits your goal.',
    goals: {
      lose: { why: 'Grilled, steamed, boiled and soup dishes with lean protein; less rice; sauce and sugar on the side.', good: [
        'Gai yang (skin off) + som tam (less sugar) + a small bag of sticky rice.',
        'Kuay teow nam sai (clear noodle soup) with lean pork, chicken or fish balls kept few; ask for more vegetables.',
        'Suki nam, tom yum nam sai, gaeng jued (clear soup with tofu and minced pork).',
        'Yum woon sen, yum talay, larb, nam tok, pla pao (salt-grilled fish).',
        '7-Eleven: boiled eggs, ready-to-eat chicken breast, Greek yogurt, high-protein milk, sweet corn cup, fruit cup, salad, unsweetened soy milk.',
      ], easy: [
        'Kao kha moo, moo krob, khao mok with fried shallots, fried chicken.',
        'Pad thai, pad see ew, khao pad (fried rice) as a daily habit.',
        'Toasties, buns and pastries from the bakery shelf.',
        'Sweet drinks with the meal.',
      ] },
      maintain: { why: 'Almost everything fits; choose a mix and watch the sweet drinks.', good: [
        'Rice and one or two dishes (gap khao), with a vegetable dish.',
        'Khao man gai, pad kra pao, noodle soups, curries now and then.',
        '7-Eleven: onigiri or a sandwich + eggs or yogurt.',
      ], easy: [
        'Eating out three times a day with fried dishes every time.',
      ] },
      gain: { why: 'Bigger plates and extra protein. Easy calories are everywhere; just keep protein in each meal.', good: [
        'Khao man gai (with skin), khao kha moo, pad kra pao with a fried egg and extra rice.',
        'Beef or pork noodle soup with extra noodles and meat; massaman or panang with rice.',
        'Pad thai with shrimp, khao pad with an egg, rad na.',
        '7-Eleven: sandwiches, onigiri, milk, bananas, nuts, toasties, yogurt drinks.',
      ], easy: [
        'Filling up on snacks and sweets instead of a real meal.',
      ] },
    },
    blocks: [
      { kind: 'tip', h: 'Words that help', items: [
        'Less rice: "khao noi" (ข้าวน้อย). Extra rice: "khao pheim" (ข้าวเพิ่ม).',
        'Less sweet: "wan noi" (หวานน้อย). Not sweet: "mai wan" (ไม่หวาน).',
        'Less oil: "nam man noi" (น้ำมันน้อย). Sauce on the side when you can.',
        'Grilled (yang), steamed (nueng), boiled (tom) beat deep-fried (tod).',
        'Clear soups (nam sai) beat coconut-milk curries and creamy tom yum.',
      ] },
      { kind: 'info', h: 'Rough calories of common orders', items: [
        'Khao man gai: about 600 kcal (less without skin and with less rice).',
        'Pad kra pao with rice and a fried egg: about 650–750 kcal.',
        'Pad thai with shrimp: about 500–650 kcal.',
        'Clear noodle soup: about 300–400 kcal.',
        'Som tam thai: about 100–150 kcal (plus sticky rice: about 150–200 kcal per small bag).',
        'Restaurants differ a lot: log your best estimate, or ask your coach.',
      ] },
      { kind: 'tip', h: 'Logging a meal you didn\'t cook', items: [
        'Search the dish in the food list; if it\'s not there, ask your coach to estimate it with a photo.',
        'Extra oil or a sweet drink? Log them as separate foods.',
      ] },
      { kind: 'good', h: 'Food courts, fast food and other cuisines', items: [
        'Food court: khao man gai without skin, noodle soups, rice with one or two steamed or grilled dishes.',
        'Japanese: sashimi, salmon or chicken teriyaki don (less rice), miso soup, edamame, onigiri.',
        'Korean: bibimbap, kimchi soup, grilled meat with lots of vegetables (watch the fatty pork belly).',
        'Vietnamese: pho, fresh spring rolls (not fried), bun cha with extra vegetables.',
        'Burgers: grilled chicken over fried, skip the mayo and the large fries.',
        'Sandwich shops: lean meat or tuna, wholegrain bread, lots of vegetables, light sauce.',
      ] },
    ],
  },
  {
    id: 'satiety', tier: 'extra', title: 'Satiety index (fullness)', color: 'var(--green)',
    intro: 'The satiety index ranks foods by how full they keep you. In the original study, people ate the same 240 kcal of 38 different foods and rated their hunger for 2 hours; white bread scored 100. Boiled potatoes kept people about 3 times fuller than white bread, a croissant only half as full. Below that are all the solid foods in this app, ranked by how much food you get for 100 kcal.',
    goals: {
      lose: { why: 'Pick foods near the top of both lists: you eat more food, feel fuller and still eat fewer calories.', good: [
        'Boiled potatoes, white fish, oats, oranges, apples, beef, eggs, beans, wholemeal bread and pasta.',
        'Clear soups, salads, vegetables and fruit: lots of grams for few calories.',
        'Lean protein at every meal: protein is the most filling nutrient.',
        'Solid food over drinks: liquids fill you up for a much shorter time.',
      ], easy: [
        'Croissants, cake, doughnuts, chocolate bars, crisps: least filling per calorie.',
        'Nuts, peanut butter and oils: healthy, but small amounts are many calories.',
        'Sweet drinks and juice: calories without fullness.',
      ] },
      maintain: { why: 'Use the filling foods as the base of your meals, and fit the less filling favourites around them.', good: [
        'Most meals built from the top half of the lists.',
        'A treat from the bottom half after a filling meal, not instead of it.',
        'Fruit as a snack instead of crackers or cookies.',
      ], easy: [
        'Grazing on low-satiety snacks between meals.',
      ] },
      gain: { why: 'When you struggle to eat enough, the less filling foods help you reach your calories.', good: [
        'Foods lower in the ranking: rice, noodles, bread, granola, nuts, peanut butter, cheese, dried fruit.',
        'Milk, smoothies and shakes: calories that don\'t fill you up for long.',
        'Add oil, peanut butter or avocado to meals for easy extra calories.',
      ], easy: [
        'Filling up on potatoes, big salads and clear soups before the main course.',
        'Huge portions of very lean fish and chicken breast if they stop you eating the rest.',
      ] },
    },
    blocks: [
      { kind: 'rank', h: 'Satiety index: 38 foods, measured (white bread = 100)', unit: '', rows: SATIETY, items: SATIETY.map(([n, v]) => `${n}: ${v}`),
        itemOf: ([n, v]) => `${t(n)}: ${v}`, nameOf: (n) => t(n) },
      { kind: 'rank', h: 'Grams of food per 100 kcal: every solid food in the app', unit: ' g', show: 15,
        rows: FILL.map((x) => [x.name, x.g, fillTag(x)]), items: FILL.map((x) => `${x.name}: ${x.g} g per 100 kcal${fillTag(x) ? ` (${fillTag(x)})` : ''}`),
        itemOf: ([n, g, tag]) => t('{food}: {g} g per 100 kcal', { food: foodName(n), g }) + (tag ? ` (${tagText(tag)})` : ''), nameOf: (n) => foodName(n) },
      { kind: 'info', h: 'What makes a food filling', items: [
        'Weight and water: in the study, the heavier the 240 kcal portion, the fuller people felt.',
        'Protein: the most filling nutrient (fish, beef and eggs all scored high).',
        'Fibre: oats, fruit, beans and wholegrains stay in the stomach longer.',
        'Less fat and sugar: foods that are very tasty and rich (pastries, crisps, chocolate) scored lowest.',
        'Solid beats liquid: the same calories as a drink fill you up for a much shorter time.',
      ] },
      { kind: 'tip', h: 'How to use it', items: [
        'Start a meal with a clear soup, a salad or the protein.',
        'Swap one low-satiety snack a day for fruit, eggs or yogurt.',
        'The grams ranking is a guide, not a score: watery foods top it, but you still need protein and carbs for training.',
        'Fullness is personal: notice which meals keep you full until the next one, and repeat them.',
      ] },
    ],
  },
  {
    id: 'drinks', tier: 'extra', title: 'Drinks & alcohol', color: 'var(--alt)',
    intro: 'Drinks are the easiest place to lose track of calories: they don\'t fill you up, and in Thailand many come very sweet. Alcohol also slows recovery and makes you hungrier.',
    goals: {
      lose: { why: 'Drink your water, eat your calories.', good: [
        'Water, soda water with lime, black coffee (americano), unsweetened tea, green tea.',
        'Zero-sugar soft drinks and tea.',
        'If you want a milk drink: ask for "mai wan" or "wan noi", and fresh milk instead of condensed.',
      ], easy: [
        'Cha yen, cha manao, bubble tea, frappé, sweet coffee, juice, soda.',
        'Alcohol, especially beer and sweet mixers.',
      ] },
      maintain: { why: 'Mostly water and unsweetened drinks, with sweet drinks or alcohol planned in.', good: [
        'Water, coffee, tea; milk or soy milk as part of a meal.',
        'One sweet drink sometimes, counted in your limit.',
        'Sparkling water or zero drinks when you want something fizzy.',
      ], easy: [
        'A sweet drink with every meal.',
        'More than a couple of alcoholic drinks at once.',
      ] },
      gain: { why: 'Drinks are an easy way to add calories and protein without feeling full.', good: [
        'Milk, soy milk, high-protein milk.',
        'Shakes and smoothies (milk, banana, oats, peanut butter, whey).',
        'Juice or a sweet drink around training.',
      ], easy: [
        'Alcohol: it hurts recovery and muscle building.',
        'Soda and bubble tea as your main "extra" calories: little protein.',
      ] },
    },
    blocks: [
      { kind: 'info', h: 'Calories, roughly', items: [
        'Thai milk tea or coffee (cha yen, oliang with milk): often 250–400 kcal.',
        'Bubble tea with pearls: often 300–500 kcal.',
        'A can of regular soft drink: about 120–150 kcal.',
        'A big bottle of beer (620 ml): about 260–280 kcal.',
        'A glass of wine (150 ml): about 120–130 kcal.',
        'A shot of 40% spirits (30 ml): about 65 kcal, before the mixer.',
        'Fresh orange juice (250 ml): about 110 kcal.',
        'Coconut water (330 ml): about 60–70 kcal.',
        'Sweetened soy milk (250 ml): about 160 kcal.',
        'Iced latte with milk, no sugar (400 ml): about 150–200 kcal.',
        'Energy drink (250 ml): about 110–130 kcal.',
      ] },
      { kind: 'tip', h: 'If you drink alcohol', items: [
        'Eat a protein-rich meal first; alternate with water.',
        'Pick spirits with soda water or zero mixers, or light beer.',
        'Log the drinks: it\'s the only way to see their real effect.',
        'Expect the scale to be up the next day (water and salt), then back down.',
      ] },
      { kind: 'swap', h: 'Easy swaps', items: [
        'Cha yen → cha dam yen mai wan (iced black tea, not sweet) or "wan noi".',
        'Frappé → iced americano with a splash of milk.',
        'Juice → whole fruit + water.',
        'Beer → light beer or a spirit with soda water.',
      ] },
    ],
  },
  {
    id: 'labels', tier: 'extra', title: 'Reading labels', color: 'var(--st-limit)',
    intro: 'Packaged food tells you exactly what\'s inside, if you know where to look. Two minutes with a label makes your logging much more accurate.',
    blocks: [
      { kind: 'tip', h: 'The Thai nutrition panel (ข้อมูลโภชนาการ)', items: [
        'Find the serving size (หนึ่งหน่วยบริโภค) and the number of servings in the pack (จำนวนหน่วยบริโภค).',
        'The numbers are per serving: if you eat the whole pack, multiply.',
        'Energy is in kilocalories (กิโลแคลอรี่). Protein, fat and carbs are in grams.',
      ] },
      { kind: 'tip', h: 'The front label (GDA)', items: [
        'It shows energy, sugar, fat and sodium for the whole pack.',
        '"Should be divided into N portions" (ควรแบ่งกิน N ครั้ง) is a hint that the pack is more than one serving.',
        'The green "Healthier Choice" logo (ทางเลือกสุขภาพ) marks lower sugar, fat or sodium than similar products.',
      ] },
      { kind: 'info', h: 'Handy numbers', items: [
        '4 g of sugar ≈ 1 teaspoon.',
        'Sodium under 2,000 mg a day (salt under 5 g).',
        'Protein per 100 kcal: 10 g or more is a protein-rich food.',
      ] },
      { kind: 'limit', h: 'Watch out for', items: [
        '"Low fat" foods with lots of added sugar.',
        '"No added sugar" drinks made from juice: still high in sugar.',
        '"Partially hydrogenated" oils (trans fat).',
        'Sweeteners ending in "-itol" if they bloat you.',
        'Ingredients are listed from most to least: sugar near the top means a sweet product.',
        'Sugar has many names: glucose syrup, fructose, maltodextrin, cane sugar, honey, palm sugar.',
      ] },
    ],
  },
  {
    id: 'fodmap', tier: 'extra', title: 'Bloating (FODMAP)', color: 'var(--amber)',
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
    id: 'gi', tier: 'extra', title: 'Blood sugar (GI)', color: 'var(--m-c)',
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
        'Barley, quinoa, sweet potato (boiled), corn, grain bread with seeds, chickpeas.',
      ] },
      { kind: 'limit', h: 'High GI carbs', items: [
        'Jasmine and sticky rice, white bread, cornflakes, rice crackers, potato.',
        'Sweet drinks and sports drinks.',
        'Instant oats, puffed rice, rice noodles, pretzels, baked potato.',
      ] },
      { kind: 'tip', h: 'Does it matter?', items: [
        'For fat loss, total calories matter far more than GI.',
        'Lower-GI meals can keep you fuller and your energy steadier.',
        'Eating protein, vegetables or a little fat with rice slows the rise in blood sugar. Portion size matters as much as GI.',
        'Around hard training, fast (high-GI) carbs are fine and can help.',
        'Diabetes or pre-diabetes: GI matters more. Follow your doctor.',
      ] },
    ],
  },
  {
    id: 'salt', tier: 'extra', title: 'Salt & water weight', color: 'var(--acc)',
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
        'Naem (fermented pork), dried shrimp, salted egg, salted fish, kimchi, miso soup.',
        'Cheese, olives, soy sauce snacks, cup noodles, stock cubes.',
      ] },
      { kind: 'tip', h: 'Tips', items: [
        'Leave some of the soup in noodle soups.',
        'Taste before adding prik nam pla.',
        'After a salty day, don\'t panic at the scale: watch the weekly trend.',
        'Flavour with lime, chilli, herbs, garlic and pepper instead of more sauce.',
      ] },
    ],
  },
];

export const SOURCES = [
  ['WHO: healthy diet, salt and fibre advice', 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet'],
  ['ISSN position stand: protein and exercise (2017)', 'https://pubmed.ncbi.nlm.nih.gov/28642676/'],
  ['Monash University FODMAP: high and low FODMAP foods', 'https://www.monashfodmap.com/about-fodmap-and-ibs/high-and-low-fodmap-foods'],
  ['Thai FDA: Thai RDI (fibre 25 g, sodium 2,000 mg) and nutrition labels', 'https://www.fda.moph.go.th'],
  ['Glycemic index of jasmine rice (Int J Food Sci Nutr, 2014)', 'https://pubmed.ncbi.nlm.nih.gov/24438213/'],
  ['Sodium intake in Thailand (Preventing Chronic Disease, 2026)', 'https://www.cdc.gov/pcd/issues/2026/25_0382.htm'],
  ['A satiety index of common foods (Eur J Clin Nutr, 1995): the 38 measured scores', 'https://pubmed.ncbi.nlm.nih.gov/7498104/'],
  ['Insulin resistance and prediabetes (NIDDK)', 'https://www.niddk.nih.gov/health-information/diabetes/overview/what-is-diabetes/prediabetes-insulin-resistance'],
  ['Diet types, insulin and body weight (Gastroenterology, 2017)', 'https://pubmed.ncbi.nlm.nih.gov/28193517/'],
  ['Exercise and type 2 diabetes: joint position of ACSM and ADA', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2992214'],
  ['Exercise and insulin sensitivity: how muscle takes up sugar (2021)', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8352615'],
  ['Building muscle: aim to gain 0.25–0.5% of body weight a week (Sports, 2019)', 'https://pubmed.ncbi.nlm.nih.gov/31247944/'],
];

const KIND = {
  good: { cls: 'g-good', mark: '✓', label: 'Choose more' },
  limit: { cls: 'g-limit', mark: '!', label: 'Keep small' },
  swap: { cls: 'g-swap', mark: '⇄', label: 'Swap' },
  tip: { cls: 'g-tip', mark: '→', label: 'How to' },
  info: { cls: 'g-info', mark: 'i', label: 'Facts' },
};

const goalName = (g) => (GOALS.find((x) => x.id === g) || GOALS[0]);
/** A topic's goal picks as two normal blocks (used by search and by the goal card). */
export function goalBlocks(s, g) {
  const p = s.goals && s.goals[g]; if (!p) return [];
  const n = goalName(g).short;
  return [{ kind: 'good', h: t('Best picks for {goal}', { goal: t(n) }), items: p.good }, ...(p.easy && p.easy.length ? [{ kind: 'limit', h: t('Go easy on while {goal}', { goal: t(n) }), items: p.easy }] : [])];
}

const norm = (t) => String(t || '').toLowerCase();
/** Blocks (and their matching lines) that contain every word of the search. Goal picks are searched too. */
export function searchGuide(q) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const out = [];
  for (const s of GUIDE) {
    const all = [...s.blocks, ...GOALS.flatMap((g) => goalBlocks(s, g.id))];
    for (const b of all) {
      // English and the reader's language both match (a Thai reader may type "egg" or "ไข่")
      const loc = b.kind === 'rank' && b.itemOf ? b.rows.map(b.itemOf) : b.items.map((x) => t(x));
      const items = loc.filter((it, i) => words.every((w) => norm(`${s.title} ${b.h} ${b.items[i]} ${t(s.title)} ${t(b.h)} ${it}`).includes(w)));
      if (items.length) out.push({ s, b: { ...b, items, kind: b.kind === 'rank' ? 'info' : b.kind } });
    }
  }
  for (const m of MYTHS) { // 1.15: the Myth buster is searchable too
    const hay = norm([m.claim, m.short, m.why, m.tip].flatMap((x) => [x, t(x)]).join(' '));
    if (words.every((w) => hay.includes(w))) out.push({ s: { id: 'myths', title: N_('Myth buster') }, b: { kind: m.v === 'true' ? 'good' : 'info', h: m.claim, items: [`${t(VERDICT[m.v][0])}: ${t(m.short)}`, t(m.why), t(m.tip)] } });
  }
  return out;
}

/** A tip for the day (same all day, changes daily), from the picks for this goal. */
export function dailyTip(goal, dayKey) {
  const pool = [];
  for (const s of GUIDE) for (const it of ((s.goals && s.goals[goal]) || { good: [] }).good) pool.push({ s, text: it });
  let h = 0; for (const c of String(dayKey)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return pool[h % pool.length];
}

function rankRows(rows, start, max, unit, nameOf = (n) => t(n)) {
  return rows.map(([n, v, tag], i) => `<li><span class="rk-n">${start + i}</span><span class="rk-t">${esc(nameOf(n))}${tag ? `<small>${esc(tagText(tag))}</small>` : ''}</span><span class="rk-bar"><i style="width:${Math.max(3, Math.round((v / max) * 100))}%"></i></span><b class="num">${esc(String(v))}${esc(unit)}</b></li>`).join('');
}
function block(b, s) {
  if (b.kind === 'rank' && b.rows && b.items.length === b.rows.length) {
    const max = b.rows[0][1], n = b.show || b.rows.length;
    const top = rankRows(b.rows.slice(0, n), 1, max, b.unit, b.nameOf), rest = b.rows.slice(n);
    return `<div class="gblock g-rank"><h3><span class="gmark" aria-hidden="true">#</span><span class="gt">${esc(t(b.h))}</span></h3>
      <ol class="grank">${top}</ol>${rest.length ? `<details class="grank-more" id="gr-${esc(String(b.h).replace(/\W+/g, '').slice(0, 24))}"><summary>${esc(t('Show all {n} foods', { n: b.rows.length }))}</summary><ol class="grank" start="${n + 1}">${rankRows(rest, n + 1, max, b.unit, b.nameOf)}</ol></details>` : ''}</div>`;
  }
  const k = KIND[b.kind] || KIND.info;
  return `<div class="gblock ${k.cls}"><h3><span class="gmark" aria-hidden="true">${k.mark}</span><span class="gt">${esc(t(b.h))}</span>${s ? `<span class="gfrom">${esc(t(s.title))}</span>` : ''}</h3>
    <ul>${b.items.map((it) => `<li>${esc(t(it))}</li>`).join('')}</ul></div>`;
}

/** "For your goal" card: three goal buttons; the reader's own goal is marked and opens first. */
function goalCard(s, goal, mine) {
  if (!s.goals) return '';
  const p = s.goals[goal];
  return `<div class="ggoal" role="group" aria-label="${esc(t('For your goal'))}">
    <div class="ggoal-h"><span class="ggoal-t">${esc(t('For your goal'))}</span><span class="dim small">${esc(mine ? t('Yours is marked') : t('Pick a goal'))}</span></div>
    <div class="seg gseg" role="tablist">${GOALS.map((g) => `<button type="button" role="tab" class="${g.id === goal ? 'on' : ''}" aria-selected="${g.id === goal}" data-act="guide-goal" data-g="${g.id}">${esc(t(g.name))}${g.id === mine ? `<i class="gmine" aria-label="${esc(t('(your goal)'))}">★</i>` : ''}</button>`).join('')}</div>
    <p class="gwhy">${esc(t(p.why))}</p>
    ${goalBlocks(s, goal).map((b) => block(b)).join('')}</div>`;
}

// ---------------------------------------------------------------------------
// Myth buster (1.15): guess first, then read. Guesses stay on this device (pt-myths).
// ---------------------------------------------------------------------------
const VERDICT = { myth: [N_('Myth'), 'v-myth', '✕'], true: [N_('True'), 'v-true', '✓'], part: [N_('Partly true'), 'v-part', '~'] };
const mythBanner = (o) => { const m = dailyMyth(o.today || ''), n = Object.keys(o.guesses || {}).length; return `<a class="mythban" href="#guide/myths"><i aria-hidden="true">?</i><span><small>${esc(t('Myth buster'))}${n ? ` · ${esc(t('{a} of {b} checked', { a: n, b: MYTHS.length }))}` : ''}</small><b>“${esc(t(m.claim))}”</b><em>${esc(t('True or myth? Take a guess'))} ›</em></span></a>`; };
function mythCard(m, g) {
  const [word, cls, mark] = VERDICT[m.v];
  const head = `<p class="mclaim">“${esc(t(m.claim))}”</p>`;
  if (!g) return `<section class="win myth" id="myth-${m.id}">${head}<div class="grid2"><button class="btn" data-act="myth-guess" data-id="${m.id}" data-v="t">${esc(t('True'))}</button><button class="btn" data-act="myth-guess" data-id="${m.id}" data-v="m">${esc(t('Myth'))}</button></div></section>`;
  const right = guessedRight(m, g);
  return `<section class="win myth open ${cls}" id="myth-${m.id}">${head}<div class="mverd"><b class="${cls}"><i aria-hidden="true">${mark}</i>${esc(t(word))}</b><span class="small dim">${esc(right ? t('You got it right') : t('Not quite. Here is why'))}</span></div>
    <p class="mshort">${esc(t(m.short))}</p><p class="mwhy">${esc(t(m.why))}</p>
    <div class="gblock g-tip"><h3><span class="gmark" aria-hidden="true">→</span><span class="gt">${esc(t('What to do'))}</span></h3><p style="margin:0">${esc(t(m.tip))}</p></div>
    ${m.src ? `<a class="msrc" href="${esc(m.src[1])}" target="_blank" rel="noopener noreferrer">${esc(t('Source'))}: ${esc(m.src[0])} ↗</a>` : ''}</section>`;
}
function mythsView(o) {
  const g = o.guesses || {}, cat = MYTH_CATS.some((c) => c.id === o.mythCat) ? o.mythCat : '';
  const n = Object.keys(g).length, right = MYTHS.filter((m) => g[m.id] && guessedRight(m, g[m.id])).length;
  const list = MYTHS.filter((m) => !cat || m.cat === cat);
  return `<a class="link mback" href="#guide${o.back ? `/${esc(o.back)}` : ''}">‹ ${esc(t('All guide topics'))}</a>${o.qz ? quizCard(o) : ''}
    <section class="win mythhead"><div class="win-h"><span class="tag">${esc(t('Myth buster'))}</span><span class="grow"></span>${n ? `<span class="dim small">${esc(t('{a} of {b} right', { a: right, b: n }))}</span>` : ''}</div>
      <p style="margin:0 0 10px">${esc(t('Things people often say about fitness. Guess first, then see what the research says. Careful: some are true.'))}</p>
      <span class="meter"><i style="width:${Math.round((n / MYTHS.length) * 100)}%"></i></span><div class="row" style="margin-top:6px"><span class="grow small dim">${esc(t('{a} of {b} checked', { a: n, b: MYTHS.length }))}</span>${n ? `<button class="btn ghost xs" data-act="myth-reset">${esc(t('Start again'))}</button>` : ''}</div></section>
    <div class="chips gchips mcats" role="tablist" aria-label="${esc(t('Topics'))}"><button class="chip ${cat ? '' : 'on'}" role="tab" aria-selected="${!cat}" data-act="myth-cat" data-v="">${esc(t('All'))}</button>${MYTH_CATS.map((c) => `<button class="chip ${cat === c.id ? 'on' : ''}" role="tab" aria-selected="${cat === c.id}" data-act="myth-cat" data-v="${c.id}">${esc(t(c.name))}</button>`).join('')}</div>
    ${list.map((m) => mythCard(m, g[m.id])).join('')}
    <p class="dim small" style="margin:0 4px">${esc(t('General information for healthy adults, not medical advice. Research can change; we update this page when it does.'))}</p>`;
}

/** The question people really ask about each topic, with a short answer: shown at the top of the topic, and linked from the question of the day. */
export const ASK = [
  ['basics', N_('What should I eat to reach my goal?'), N_('Stay near your daily calorie limit, hit your protein, and keep most of your food simple: lean meat, fish, eggs, rice, fruit and vegetables.')],
  ['groups', N_('What should I eat more of, and less of?'), N_('Nothing is banned. Build your plate from lean protein, vegetables and a normal portion of rice, and keep fried and sweet things small.')],
  ['protein', N_('How do I get enough protein?'), N_('Put some in every meal: eggs in the morning, meat, fish or tofu at lunch and dinner, and yogurt or milk in between.')],
  ['carbs', N_('Do I have to stop eating rice?'), N_('No. Rice doesn\'t make you fat; too many calories do. Keep a normal portion and put more protein and vegetables next to it.')],
  ['fat', N_('Is fat bad for me?'), N_('No, your body needs some. But it has more than twice the calories of protein or carbs, so oil and fried food add up fast.')],
  ['fibre', N_('What keeps me full and regular?'), N_('Fibre: fruit, vegetables, beans and oats. Add it little by little and drink enough water.')],
  ['out', N_('What should I grab at 7-Eleven?'), N_('Boiled eggs, unsweetened milk or soy milk, fruit, or a ready meal with plenty of meat or fish. The sweet drink is the first thing to skip.')],
  ['drinks', N_('How many calories am I drinking?'), N_('Often more than you think. One sweet iced tea or bubble tea can equal a small meal, and it doesn\'t fill you up.')],
  ['labels', N_('How do I read a label in 10 seconds?'), N_('Check three things: how many servings are in the pack, the calories per serving, and the protein.')],
  ['satiety', N_('Why am I hungry again after 2 hours?'), N_('The same calories can keep you full for hours, or hardly at all. Protein, fibre and watery foods win. Pastries, sweets and sweet drinks lose.')],
  ['salt', N_('Why did I gain 1 kg overnight?'), N_('It\'s water, not fat. A salty dinner, a big meal or hard training can add 0.5–1 kg, and it goes away again in a few days.')],
  ['fodmap', N_('Why is my stomach bloated?'), N_('Often it\'s certain carbs that gut bacteria ferment, like those in garlic, onion, beans and some fruit. Cut them only if they really bother you.')],
  ['gi', N_('Why am I sleepy after lunch?'), N_('A big plate of white rice or something sweet raises blood sugar fast. Eat a bit less of it, add protein and vegetables, and walk for 10 minutes after.')],
  ['insulin', N_('Does insulin make me fat?'), N_('Not by itself. Eating more than you burn does. Training, walking, good sleep and losing extra fat help your body use insulin well.')],
];
const askOf = (id) => ASK.find((a) => a[0] === id) || [id, (GUIDE.find((s) => s.id === id) || GUIDE[0]).title, ''];
export const MAIN = GUIDE.filter((s) => s.tier === 'main');
export const EXTRA = GUIDE.filter((s) => s.tier === 'extra');

// "Good to know" cards: a short name, a one-line reason to open it, and a small line icon.
const ICON = {
  bag: '<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  bowl: '<path d="M3 11h18a9 9 0 0 1-18 0z"/><path d="M8 7.5c0-1.5 1-2 1-3.5M12 7.5c0-1.5 1-2 1-3.5M16 7.5c0-1.5 1-2 1-3.5"/>',
  glass: '<path d="M6 3h12l-1.6 17.1a1.5 1.5 0 0 1-1.5 1.4H9.1a1.5 1.5 0 0 1-1.5-1.4L6 3z"/><path d="M6.6 9h10.8"/>',
  label: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  wind: '<path d="M3 9h11a3 3 0 1 0-3-3"/><path d="M3 15h15a3 3 0 1 1-3 3"/><path d="M3 12h7"/>',
  wave: '<path d="M3 20h18"/><path d="M3 15c2.5 0 3.5-9 6-9s3.5 9 6 9 3-3 6-3"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M13.5 9.5l2 2"/>',
  drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
};
export const HOOK = {
  insulin: [N_('Insulin'), N_('What it does to fat, muscle and health'), 'key'],
  out: [N_('Eating out'), N_('Best picks at stalls, cafés and 7-Eleven'), 'bag'],
  satiety: [N_('Satiety index'), N_('Which foods keep you full the longest'), 'bowl'],
  drinks: [N_('Drinks & alcohol'), N_('The calories you drink without noticing'), 'glass'],
  labels: [N_('Reading labels'), N_('Read any food label in 10 seconds'), 'label'],
  fodmap: [N_('Bloating'), N_('Foods that often cause gas and bloating'), 'wind'],
  gi: [N_('Blood sugar'), N_('Carbs that keep your energy steady'), 'wave'],
  salt: [N_('Salt & water'), N_('Why the scale jumps after salty meals'), 'drop'],
};
/** Rough reading time of a topic in minutes (ranked lists are scanned, not read). */
export function readMins(s) {
  let w = 0;
  const walk = (v) => { if (typeof v === 'string') w += v.split(/\s+/).length; else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  walk(s.intro); for (const b of s.blocks || []) if (b.kind !== 'rank') walk(b);
  if (s.goals) walk(s.goals.lose);
  return Math.max(1, Math.round(w / 200));
}

// ---------------------------------------------------------------------------
// Question of the day (1.16): on Status and at the top of the Myth buster. Answering pays +10 XP once a day,
// right or wrong, so nobody has to look it up or cheat.
// ---------------------------------------------------------------------------
const LIQUID = new Set(['Bubble milk tea with pearls', 'Thai iced coffee (oliang), sweet', 'Fresh orange juice', 'Yogurt drink, sweetened', 'Sports drink', 'Coconut water', 'Thai milk tea (cha yen), sweet', 'Iced latte, no sugar', 'Soy milk, unsweetened', 'Almond milk, unsweetened']);
const DUEL_TOPIC = { kcal: 'out', p: 'protein', sg: 'drinks', na: 'salt', fb: 'fibre' };
const duelName = (f) => (isTh() ? f[1] : t(f[0]));
const duelAmt = (f) => `${f[2]} ${LIQUID.has(f[0]) ? 'ml' : 'g'}`;
const duelVal = (q, f) => `${Number(f[3]).toLocaleString('en-US')} ${q.x.m === 'kcal' ? 'kcal' : q.x.m === 'na' ? 'mg' : 'g'}`;
/**
 * o = { qz: cleaned saved state, today, open: show the whole answer again, coach: the coach's preview (no XP) }.
 */
export function quizCard(o) {
  const q = dailyQuiz(o.today), z = o.qz, done = z.d === o.today && quizAnswerOk(q, z.v);
  const duel = q.kind === 'duel', right = done && quizRight(q, z.v);
  const ask = duel ? esc(t(DUEL_Q[q.x.m])) : `“${esc(t(q.x.claim))}”`;
  const score = z.n ? t('{a} of {b} right so far', { a: z.r, b: z.n }) : '';
  if (done && !o.open) return `<button type="button" class="qz qz-min ${right ? 'ok' : 'no'}" data-act="quiz-open" aria-expanded="false"><i aria-hidden="true">${right ? '✓' : '✕'}</i><span><b>${esc(right ? t('Question of the day: right!') : t('Question of the day: answered'))}</b><small>${esc([score, t('Next one tomorrow')].filter(Boolean).join(' · '))}</small></span><em>${esc(t('See why'))}</em></button>`;
  const head = `<div class="qz-h"><span><i aria-hidden="true">?</i>${esc(t('Question of the day'))}</span>${o.coach ? '' : `<b>${esc(done ? t('+10 XP') + ' ✓' : t('+10 XP'))}</b>`}</div><p class="qz-q">${ask}</p>`;
  if (!done) {
    const btn = (v, html, aria) => `<button type="button" class="qz-b" data-act="quiz" data-v="${v}" data-id="${esc(q.id)}"${aria ? ` aria-label="${esc(aria)}"` : ''}>${html}</button>`;
    return `<section class="qz" aria-label="${esc(t('Question of the day'))}">${head}<div class="qz-two ${duel ? 'duel' : ''}">${duel
      ? [q.left, q.right].map((f) => btn(f === q.x.a ? 'a' : 'b', `<b>${esc(duelName(f))}</b><small>${esc(duelAmt(f))}</small>`)).join(`<i class="qz-or" aria-hidden="true">${esc(t('or'))}</i>`)
      : btn('t', `<b>${esc(t('True'))}</b>`) + btn('m', `<b>${esc(t('Myth'))}</b>`)}</div></section>`;
  }
  let body, link;
  if (duel) {
    const max = q.x.a[3] || 1;
    body = `<div class="qz-bars">${[q.x.a, q.x.b].map((f, i) => `<div class="${i ? '' : 'top'}"><span><b>${esc(duelName(f))}</b><small>${esc(duelAmt(f))}</small></span><em class="num">${esc(duelVal(q, f))}</em><u><i style="width:${Math.max(3, Math.round((f[3] / max) * 100))}%"></i></u></div>`).join('')}</div><p class="qz-why">${esc(t(q.x.tip))}</p>`;
    const id = DUEL_TOPIC[q.x.m]; link = [`#guide/${id}`, t(askOf(id)[1])];
  } else {
    const [word, cls, mark] = VERDICT[q.x.v];
    body = `<p class="qz-v"><b class="${cls}"><i aria-hidden="true">${mark}</i>${esc(t(word))}</b> <span>${esc(t(q.x.short))}</span></p><p class="qz-why">${esc(t(q.x.why))}</p><p class="qz-tip"><b>${esc(t('What to do'))}:</b> ${esc(t(q.x.tip))}</p>`;
    link = ['#guide/myths', t('More myths to check')];
  }
  return `<section class="qz done ${right ? 'ok' : 'no'}" aria-label="${esc(t('Question of the day'))}">${head}
    <div class="qz-res" role="status"><i aria-hidden="true">${right ? '✓' : '✕'}</i><b>${esc(right ? t('Right!') : t('Not this time'))}</b><small>${esc(score)}</small></div>${body}
    <a class="qz-more" href="${link[0]}">${esc(link[1])} <span aria-hidden="true">›</span></a></section>`;
}

/**
 * The two rows on top of every topic (1.7–1.15, back in 1.18 because Pytt likes them best): Essentials as numbered tiles,
 * all visible, in reading order; Good to know as a row of small cards to swipe. Then the Myth buster.
 */
function topicNav(cur, o) {
  const read = new Set(o.read || []), on = (s) => !!cur && s.id === cur.id, done = (s) => read.has(s.id) && !on(s);
  const tile = (s, i) => `<a class="gtile${on(s) ? ' on' : ''}"${on(s) ? ' aria-current="page"' : ''} href="#guide/${s.id}" style="--gc:${s.color}"><i class="gnum${done(s) ? ' rd' : ''}" ${done(s) ? `role="img" aria-label="${esc(t('Read'))}"` : 'aria-hidden="true"'}>${done(s) ? '✓' : i + 1}</i><span>${esc(t(s.title))}</span></a>`;
  const card = (s) => {
    const [name, hook, ic] = HOOK[s.id];
    return `<a class="gx${on(s) ? ' on' : ''}"${on(s) ? ' aria-current="page"' : ''} href="#guide/${s.id}" style="--gc:${s.color}"><i class="gx-ic" aria-hidden="true"><svg viewBox="0 0 24 24">${ICON[ic]}</svg></i><span class="gx-t"><b>${esc(t(name))}</b><small>${esc(t(hook))}</small></span><em class="gx-m${done(s) ? ' rd' : ''}">${esc(done(s) ? t('✓ Read') : t('{n} min', { n: readMins(s) }))}</em></a>`;
  };
  const n = MAIN.filter((s) => read.has(s.id)).length;
  return `<nav class="gnav" aria-label="${esc(t('Guide topics'))}">
    <div class="grow-h"><span>${esc(t('Essentials'))}</span><small>${esc(n ? t('{n} of {of} read', { n, of: MAIN.length }) : t('Read these first, in order'))}</small></div>
    <div class="gmain">${MAIN.map(tile).join('')}</div>
    <div class="grow-h"><span>${esc(t('Good to know'))}</span><small>${esc(t('{n} short reads · swipe', { n: EXTRA.length }))}</small></div>
    <div class="gextra">${EXTRA.map(card).join('')}</div>${mythBanner(o)}</nav>`;
}
/** A long list folded away under its heading (the open ones stay open when the screen redraws, see app.js). */
function fold(b, s, i) {
  const open = i === 0 || b.kind === 'rank', k = b.kind === 'rank' ? { cls: 'g-rank', mark: '#' } : KIND[b.kind] || KIND.info;
  if (b.kind === 'rank' && b.rows) return block(b);
  return `<details class="gblock gfold ${k.cls}" id="gf-${s.id}-${i}"${open ? ' open' : ''}><summary><h3><span class="gmark" aria-hidden="true">${k.mark}</span><span class="gt">${esc(t(b.h))}</span><span class="gcount">${b.items.length}</span></h3></summary>
    <ul>${b.items.map((it) => `<li>${esc(t(it))}</li>`).join('')}</ul></details>`;
}
function topicView(cur, o) {
  const mine = o.mine || null, goal = GOALS.some((g) => g.id === o.goal) ? o.goal : (mine || 'lose');
  const [, q, quick] = askOf(cur.id), nx = GUIDE[GUIDE.indexOf(cur) + 1];
  return `<section class="win gsec" aria-label="${esc(t(cur.title))}" style="--gc:${cur.color}"><div class="win-h"><span class="tag">${esc(t(cur.title))}</span><span class="grow"></span><span class="gtier ${cur.tier}">${esc(cur.tier === 'main' ? t('Essential') : t('Good to know'))}</span></div>
      <h2 class="gq">${esc(t(q))}</h2><p class="gquick">${esc(t(quick))}</p>
      <p class="gintro">${esc(t(cur.intro))}</p>${goalCard(cur, goal, mine)}${cur.blocks.map((b, i) => fold(b, cur, i)).join('')}</section>
    ${nx ? `<a class="btn block" data-act="guide-next" href="#guide/${nx.id}">${esc(cur.tier === 'main' && nx.tier === 'extra' ? t('Essentials done. Good to know: {topic}', { topic: t(nx.title) }) : t('Next: {topic}', { topic: t(nx.title) }))}</a>` : ''}`;
}

/**
 * The whole guide screen. section = a GUIDE id, 'myths' or nothing (= the first essential); q = search text;
 * opts.goal = goal to show (defaults to opts.mine, the reader's own goal, if any).
 */
export function guideView(section, q, opts = {}) {
  if (section === 'myths' && !q) return mythsView(opts);
  const cur = GUIDE.find((s) => s.id === section) || GUIDE[0];
  const search = `<label class="f gsearch"><input class="in" id="guideQ" aria-label="${esc(t('Search the guide'))}" data-keep type="search" autocomplete="off" placeholder="${esc(t('Search, e.g. mango, insulin, beer, 7-Eleven'))}" value="${esc(q || '')}" maxlength="40"></label>`;
  let body;
  if (q) {
    const hits = searchGuide(q);
    body = hits.length ? `<section class="win"><div class="win-h"><span class="tag">${esc(t('Search'))}</span><span class="grow"></span><span class="dim small">${esc(tn(hits.length, '{n} match', '{n} matches'))}</span></div>${hits.map((h) => block(h.b, h.s)).join('')}</section>`
      : `<section class="win"><p style="margin:0">${esc(t('Nothing about "{q}" in the guide yet. Ask your coach in Chat.', { q }))}</p></section>`;
  } else body = topicView(cur, opts);
  return `${search}${topicNav(q ? null : cur, opts)}${body}
    <details class="win gsrc" id="gf-src"><summary class="dim small">${esc(t('Sources, and when to ask a professional'))}</summary>
      <p class="dim small">${esc(t('General guidance for healthy adults, not medical advice. If you are pregnant, have diabetes, kidney disease, an eating disorder or a gut condition, follow your doctor or dietitian first.'))}</p>
      ${isTh() ? `<p class="dim small">${esc(t('The sources are in English.'))}</p>` : ''}
      <ul class="small">${SOURCES.map(([title, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(title)}</a></li>`).join('')}</ul></details>`;
}

/** Short tags for a food from its per-100 g numbers (shown when logging). Thai/Codex claim rules for fibre. */
export function foodTags(f) {
  const tags = [];
  const k = Number(f.kcal100), p = Number(f.p100), fb = Number(f.fb100);
  if (k > 0 && p >= 8 && (p * 4) / k >= 0.3) tags.push(N_('high in protein'));
  if (fb >= 6) tags.push(N_('high in fibre')); else if (fb >= 3) tags.push(N_('source of fibre'));
  return tags;
}
