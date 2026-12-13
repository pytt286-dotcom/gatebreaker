// ============================================================================
// foods-micro.js — smaller nutrients for every built-in food (1.11), per 100 g:
//   [sugar g, sodium mg, potassium mg, saturated fat g, cholesterol mg]
// Sources: USDA FoodData Central (SR Legacy 2018 + FNDDS 2021–2023, public domain)
// for single foods and Western dishes; Thai dishes are estimates from their
// ingredients and Thai street-food sodium surveys (a plate of noodles or
// kra pao often has 1,200–2,000 mg sodium).
// Same rule as calories (coach's rule): the bad ones (sugar, sodium, saturated fat,
// cholesterol) use the HIGH end of the usual range, potassium the LOW end.
// Sugar never exceeds the food's carbs and saturated fat never its fat (tested).
// "Cooking oil" uses palm olein (the usual Thai frying oil), not soybean oil.
// Keyed by the English food name in foods.js (tests/train.test.mjs checks every food has a row).
// ============================================================================
export const MICRO = {
  // --- Thai dishes ---
  'Jasmine rice, cooked': [0.1, 2, 25, 0.1, 0], 'Sticky rice, cooked': [0.1, 5, 10, 0.1, 0], 'Brown rice, cooked': [0.3, 5, 80, 0.3, 0],
  'Riceberry rice, cooked': [0.3, 5, 80, 0.3, 0], 'Rice porridge (jok) with pork': [0.5, 300, 60, 1, 15], 'Khao tom (rice soup) with shrimp': [0.5, 280, 60, 0.4, 25],
  'Pad kra pao chicken (no rice)': [3, 650, 220, 2.5, 60], 'Pad kra pao pork (no rice)': [3, 650, 220, 5, 65], 'Pad kra pao with rice & fried egg': [1.5, 350, 110, 2.2, 80],
  'Khao man gai (chicken rice)': [1, 330, 90, 2.2, 35], 'Khao mok gai (chicken biryani)': [1, 300, 110, 2.5, 35], 'Khao pad (fried rice) chicken': [1, 330, 90, 1.5, 45],
  'Khao pad (fried rice) shrimp': [1, 330, 80, 1.3, 55], 'Pad thai with shrimp': [8, 500, 120, 1.6, 70], 'Pad see ew pork': [5, 450, 110, 2, 40],
  'Rad na': [2.5, 360, 100, 1.3, 15], 'Pad krapow moo krob (crispy pork)': [3, 700, 180, 9, 60], 'Khao kha moo (pork leg rice)': [4, 400, 100, 3.5, 60],
  'Moo ping (grilled pork skewer)': [9, 650, 220, 7, 60], 'Gai yang (grilled chicken)': [2, 550, 230, 3.8, 90], 'Kor moo yang (grilled pork neck)': [2, 600, 220, 11, 75],
  'Larb moo (minced pork salad)': [1.5, 520, 260, 4, 60], 'Larb gai (minced chicken salad)': [1.5, 520, 260, 2, 60], 'Nam tok moo': [2, 520, 260, 4.5, 60],
  'Som tam Thai (papaya salad)': [7, 600, 160, 0.4, 5], 'Som tam poo plara': [3, 900, 160, 0.3, 15], 'Yum woon sen (glass noodle salad)': [4, 480, 110, 1.5, 45],
  'Tom yum goong (clear)': [1.5, 450, 120, 0.4, 25], 'Tom yum goong (creamy)': [2, 450, 130, 3, 25], 'Tom kha gai': [2, 400, 150, 7.5, 20],
  'Green curry chicken': [3, 400, 160, 9.5, 25], 'Red curry pork': [3, 420, 160, 10, 25], 'Massaman curry chicken': [5, 380, 200, 9.5, 25],
  'Panang curry pork': [5, 450, 170, 12, 30], 'Kaeng som (sour curry) fish': [3, 500, 150, 0.4, 20], 'Kaeng jued (clear soup) tofu & pork': [0.8, 300, 90, 0.6, 10],
  'Khao soi chicken': [2.5, 380, 120, 6, 25], 'Kuay teow nam (noodle soup) pork': [1, 400, 60, 1, 15], 'Boat noodles (kuay teow ruea)': [2, 500, 70, 1.3, 20],
  'Yen ta fo': [3, 420, 60, 1, 15], 'Bami moo daeng (egg noodles red pork)': [3, 420, 100, 2, 35], 'Pad pak boong (morning glory)': [2.5, 550, 250, 1.5, 0],
  'Pad pak ruam (mixed stir-fried veg)': [2.5, 450, 180, 1.2, 0], 'Kai jeow (Thai omelette)': [0.5, 450, 120, 6, 300], 'Fried egg (kai dao)': [0.5, 210, 150, 5, 401],
  'Boiled egg': [1.1, 125, 125, 3.3, 373], 'Pla tod (fried fish)': [0.5, 400, 300, 3.5, 60], 'Pla nueng manao (steamed fish lime)': [2, 450, 320, 0.8, 50],
  'Goong ob woon sen (shrimp glass noodles)': [2, 550, 120, 2.5, 60], 'Satay chicken with peanut sauce': [7, 450, 250, 4, 50], 'Gai tod (fried chicken)': [0.5, 450, 220, 6, 80],
  'Spring rolls, fried': [5, 470, 200, 2.5, 10], 'Moo satay': [7, 450, 240, 6, 55], 'Thai sausage (sai krok)': [3, 800, 200, 10, 60],
  'Mango sticky rice': [18, 70, 110, 7, 0], 'Khanom krok': [12, 100, 120, 11, 0], 'Roti with condensed milk': [20, 300, 100, 8, 15],
  'Thai milk tea (cha yen), sweet': [13, 40, 70, 2.5, 8], 'Thai iced coffee (oliang), sweet': [15, 10, 50, 0.4, 0], 'Iced latte, no sugar': [3.5, 40, 120, 1.6, 8],
  'Bubble milk tea with pearls': [15, 25, 50, 2.5, 5], 'Coconut water': [2.7, 105, 250, 0.2, 0], 'Fresh orange juice': [8.4, 1, 200, 0.1, 0],
  // --- Proteins ---
  'Chicken breast, cooked': [0, 75, 250, 1.3, 85], 'Chicken thigh, skinless, cooked': [0, 110, 260, 3.3, 135], 'Chicken breast, raw': [0, 45, 330, 0.8, 73],
  'Pork loin, cooked': [0, 60, 400, 5.4, 82], 'Pork belly, cooked': [0, 35, 180, 20, 75], 'Minced pork, cooked': [0, 75, 360, 8.5, 94],
  'Beef steak (sirloin), cooked': [0, 60, 330, 6.1, 92], 'Lean minced beef, cooked': [0, 75, 310, 6.3, 88], 'Salmon, cooked': [0, 65, 380, 3.1, 63],
  'Tuna, canned in water': [0, 250, 175, 0.3, 36], 'Tuna, canned in oil, drained': [0, 420, 200, 1.6, 18], 'White fish (tilapia), cooked': [0, 60, 380, 1, 57],
  'Shrimp, cooked': [0, 220, 255, 0.3, 189], 'Squid, cooked': [0, 310, 275, 1.9, 260], 'Egg whites': [0.7, 170, 160, 0, 0],
  'Whole egg, raw': [0.4, 145, 135, 3.2, 372], 'Tofu, firm': [0.6, 15, 235, 1.3, 0], 'Tofu, soft/silken': [0.7, 10, 120, 0.6, 0],
  'Tempeh': [0, 10, 410, 2.6, 0], 'Whey protein powder': [7, 250, 500, 2.5, 120], 'Greek yogurt, plain 0%': [3.3, 40, 140, 0.2, 5],
  'Greek yogurt, plain full-fat': [4, 40, 140, 2.4, 13], 'Cottage cheese': [3.5, 320, 120, 1.3, 12], 'Chicken sausage': [2, 850, 200, 4.5, 80],
  'Ham, sliced': [1, 820, 280, 3.5, 57], 'Bacon, cooked': [0, 1700, 500, 14, 110], 'Edamame, shelled': [2.2, 10, 430, 0.7, 0],
  // --- Carbs ---
  'Oats, dry': [1, 10, 360, 1.2, 0], 'Oatmeal, cooked with water': [0.3, 5, 70, 0.3, 0], 'White bread, slice': [5.7, 490, 125, 0.7, 0],
  'Wholemeal bread, slice': [4.4, 460, 250, 0.8, 0], 'Pasta, cooked': [0.6, 5, 44, 0.2, 0], 'Rice noodles, cooked': [0.1, 20, 4, 0.1, 0],
  'Egg noodles, cooked': [0.4, 170, 38, 0.5, 29], 'Glass noodles, cooked': [0, 5, 5, 0, 0], 'Instant noodles (Mama), prepared': [1, 520, 50, 2, 0],
  'Potato, boiled': [0.9, 5, 325, 0, 0], 'Sweet potato, baked': [6.5, 36, 470, 0.1, 0], 'French fries': [0.4, 360, 430, 2.5, 1],
  'Corn, cooked': [4.6, 1, 215, 0.2, 0], 'Granola': [22, 165, 300, 3, 0], 'Cornflakes': [9.5, 710, 125, 0.2, 0],
  'Bagel': [6, 540, 100, 0.3, 0], 'Tortilla wrap': [3.8, 740, 125, 3, 0], 'Croissant': [11.5, 390, 115, 11.7, 67],
  // --- Fruit and vegetables ---
  'Banana': [12.3, 1, 355, 0.1, 0], 'Apple': [10.4, 1, 105, 0, 0], 'Mango, ripe': [15, 1, 165, 0.1, 0],
  'Pineapple': [9.9, 1, 105, 0, 0], 'Watermelon': [6.2, 1, 110, 0, 0], 'Papaya': [7.9, 8, 180, 0.1, 0],
  'Guava': [9, 2, 415, 0.3, 0], 'Orange': [9.4, 0, 180, 0, 0], 'Grapes': [15.5, 2, 190, 0.1, 0],
  'Dragon fruit': [8, 1, 200, 0.1, 0], 'Durian': [27, 2, 430, 2, 0], 'Longan': [15, 0, 265, 0.1, 0],
  'Strawberries': [4.9, 1, 150, 0, 0], 'Blueberries': [10, 1, 75, 0, 0], 'Avocado': [0.7, 7, 480, 2.2, 0],
  'Broccoli, cooked': [1.4, 41, 290, 0.1, 0], 'Mixed salad greens': [0.8, 28, 190, 0, 0], 'Cucumber': [1.7, 2, 145, 0, 0],
  'Tomato': [2.7, 5, 235, 0, 0], 'Carrot': [4.8, 70, 320, 0, 0], 'Chinese kale (kana), stir-fried': [2.5, 450, 200, 1, 0],
  // --- Dairy and fats ---
  'Milk, whole': [4.8, 43, 130, 1.9, 10], 'Milk, low-fat': [5, 44, 150, 0.7, 5], 'Soy milk, unsweetened': [0.5, 37, 120, 0.2, 0],
  'Soy milk, sweetened': [7, 50, 120, 0.3, 0], 'Cheddar cheese': [0.5, 655, 75, 19.2, 100], 'Mozzarella': [1, 490, 75, 13.9, 79],
  'Butter': [0.1, 645, 24, 51.4, 215], 'Olive oil': [0, 2, 1, 13.9, 0], 'Cooking oil (vegetable)': [0, 0, 0, 40, 0],
  'Peanut butter': [10.5, 430, 555, 10.4, 0], 'Almonds': [4.4, 1, 730, 3.8, 0], 'Cashews': [5.1, 640, 560, 9.2, 0],
  'Peanuts, roasted': [4.9, 410, 630, 7.8, 0],
  // --- Snacks and sweets ---
  'Dark chocolate 70%': [24, 20, 715, 24.5, 3], 'Milk chocolate': [51.5, 80, 370, 18.6, 23], 'Potato chips': [0.4, 530, 1190, 10, 0],
  'Protein bar': [15, 440, 180, 6.3, 6], 'Rice crackers': [6, 450, 110, 1.5, 0], 'Ice cream, vanilla': [21.3, 80, 195, 6.8, 44],
  'Donut, glazed': [22.8, 320, 100, 9.5, 30], 'Cookies': [33, 315, 170, 8.1, 20], 'Cake, sponge with cream': [30, 300, 90, 6, 80],
  'Honey': [82, 4, 52, 0, 0], 'Sugar': [99.8, 1, 2, 0, 0],
  // --- Fast food and other cuisines ---
  'Burger, beef (regular)': [5, 340, 195, 4.5, 33], 'Cheeseburger': [5.3, 630, 180, 7, 55], 'Pizza, cheese': [3.6, 620, 170, 5.5, 25],
  'Pizza, pepperoni': [3.6, 710, 155, 7, 37], 'Fried chicken (fast food)': [0.2, 600, 230, 4.5, 90], 'Chicken nuggets': [0.8, 600, 225, 4, 55],
  'Hot dog': [4, 750, 180, 8, 45], 'Sandwich, ham & cheese': [4, 750, 150, 4.5, 35], 'Onigiri (rice ball) tuna mayo': [3, 380, 60, 1.5, 15],
  'Sushi, salmon nigiri': [3, 420, 100, 0.6, 15], 'Gyoza, fried': [3, 470, 200, 2.6, 20], 'Dim sum (siu mai)': [2, 450, 200, 3, 40],
  'Ramen, tonkotsu': [0.5, 450, 90, 2.5, 30], 'Fried rice (generic)': [1, 360, 90, 1.5, 40], 'Caesar salad with chicken': [1.5, 330, 230, 3, 30],
  // --- Drinks ---
  'Cola': [11, 4, 2, 0, 0], 'Cola zero': [0, 12, 2, 0, 0], 'Beer': [0, 5, 25, 0, 0],
  'Red wine': [0.7, 5, 125, 0, 0], 'Orange soda': [12.5, 15, 2, 0, 0], 'Energy drink': [12, 40, 3, 0, 0],
  'Black coffee': [0, 2, 49, 0, 0], 'Cappuccino': [2.5, 25, 100, 0.6, 4], 'Mocha': [9.4, 50, 145, 0.9, 6],
  'Protein shake (whey + water)': [0.7, 25, 45, 0.3, 11], 'Protein shake (whey + milk)': [4.5, 50, 170, 0.9, 17], 'Smoothie, fruit': [9, 30, 170, 0.4, 4],
  'Sports drink': [6, 45, 15, 0, 0],
};
/** The five smaller nutrients: key on entries (per-100 g key = key + '100'), unit, label, and whether more is better. */
export const MICROS = [
  { k: 'sg', unit: 'g', name: 'Sugar', th: 'น้ำตาล', dp: 1, max: 300 },
  { k: 'na', unit: 'mg', name: 'Sodium', th: 'โซเดียม', dp: 0, max: 20000 },
  { k: 'po', unit: 'mg', name: 'Potassium', th: 'โพแทสเซียม', dp: 0, max: 20000, good: true },
  { k: 'sf', unit: 'g', name: 'Saturated fat', th: 'ไขมันอิ่มตัว', dp: 1, max: 200 },
  { k: 'cl', unit: 'mg', name: 'Cholesterol', th: 'คอเลสเตอรอล', dp: 0, max: 5000 },
];
