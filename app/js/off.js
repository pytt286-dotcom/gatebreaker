// ============================================================================
// off.js — packaged food by barcode (1.16): checks the number, asks Open Food
// Facts and turns the answer into the app's per-100 g numbers. Pure apart from
// fetch, so it is unit-tested in Node.
// Open Food Facts is free, made by volunteers (data: ODbL). Only the barcode
// number is sent: no name, account or cookie. Every result shows its source.
// ============================================================================
export const OFF = 'https://world.openfoodfacts.org';

/** Digits only, with a correct check digit (EAN-13, EAN-8, UPC-A, GTIN-14). Returns the digits or null. */
export function cleanCode(v) {
  const s = String(v ?? '').replace(/[\s-]/g, '');
  if (!/^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(s)) return null;
  let sum = 0;
  for (let i = s.length - 2, m = 3; i >= 0; i--, m = 4 - m) sum += Number(s[i]) * m;
  return (10 - (sum % 10)) % 10 === Number(s[s.length - 1]) ? s : null;
}
/** The same product can be written with or without leading zeros. */
export const sameCode = (a, b) => !!a && !!b && String(a).replace(/^0+/, '') === String(b).replace(/^0+/, '');

const num = (v, max) => { const n = typeof v === 'string' && v.trim() === '' ? NaN : Number(v); return v !== null && v !== undefined && Number.isFinite(n) && n >= 0 && n <= max ? n : null; };
const r1 = (v) => (v === null ? null : Math.round(v * 10) / 10);
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

const READY = /ข้าว(?!เกรียบ|โพด|ตัง|แต๋น|พอง|สาร|โอ๊ต)|ผัด|แกง|สปาเก|มักกะโร|ก๋วยเตี๋ยว|บะหมี่|เส้น|โจ๊ก|ต้ม|ซุป|\b(rice|spaghetti|macaroni|noodles?|curry|soup|basil)\b/i;
const DRY = /กึ่งสำเร็จรูป|อบกรอบ|ทอดกรอบ|ผง|ดิบ|มาม่า|ไวไว|ยำยำ|\b(instant|dry|dried|raw|crackers?|crisps?|chips|cakes?|powder|paste|ramen|vermicelli|snack|cereal|bran)\b/i;
/**
 * Open Food Facts product → {name, kcal100, p100 … cl100, serving, unit:'g'|'ml', ok}.
 * ok = false when there are no usable calories or the numbers contradict each other
 * (volunteers sometimes type kJ as kcal, or per pack instead of per 100 g).
 */
export function fromOff(p, th = false) {
  if (!p || typeof p !== 'object') return null;
  const n = p.nutriments && typeof p.nutriments === 'object' ? p.nutriments : {};
  const brand = clean(String(p.brands || '').split(',')[0], 30);
  let name = clean((th && p.product_name_th) || (!th && p.product_name_en) || p.product_name || p.product_name_th || p.product_name_en, 60);
  if (name && brand && !name.toLowerCase().includes(brand.toLowerCase())) name = `${name} (${brand})`;
  name = (name || brand).slice(0, 80);
  let p100 = num(n.proteins_100g, 100), c100 = num(n.carbohydrates_100g, 100), f100 = num(n.fat_100g, 100), fb100 = num(n.fiber_100g, 100);
  let k = num(n['energy-kcal_100g'], 950);
  if (k === null) { const kj = num(n.energy_100g, 4000); if (kj !== null) k = kj / 4.184; }
  const drink = /\bm?l\b|\bcl\b/i.test(String(p.quantity || '')) && !/\bk?g\b/i.test(String(p.quantity || ''));
  const size = num(p.serving_quantity, 2000), pack = (() => { const m = String(p.quantity || '').replace(',', '.').match(/([\d.]+)\s*(kg|g|cl|ml|l)\b/i); if (!m) return null; const x = Number(m[1]) * ({ kg: 1000, g: 1, cl: 10, ml: 1, l: 1000 })[m[2].toLowerCase()]; return x > 0 && x <= 600 ? x : null; })();
  // 1.17: volunteers often type a ready meal's whole-box numbers as "per 100 g" (430 kcal per 100 g of rice and pork is
  // impossible). Cooked meals stay under about 250, so such a box is spread over its weight and the screen says so.
  const whole = k !== null && k >= 280 && pack >= 150 && pack <= 480 && num(n.sodium_100g, 40) >= 0.25 && READY.test(name) && !DRY.test(name); // plain dry pasta has no salt
  const w = (v) => (whole && v !== null ? (v * 100) / pack : v);
  if (whole) { k = w(k); p100 = w(p100); c100 = w(c100); f100 = w(f100); fb100 = w(fb100); }
  let ok = k !== null && !!name;
  if (ok && p100 !== null && c100 !== null && f100 !== null) {
    const est = 4 * p100 + 4 * c100 + 9 * f100;
    if (p100 + c100 + f100 > 105 || (Math.max(est, k) > 40 && Math.abs(est - k) / Math.max(est, k) > 0.4 && !(num(n.alcohol_100g, 100) > 0))) ok = false;
  }
  // no serving size on file: a ready meal or a drink is one pack, but nobody eats a whole jar of spread or a family bag of chips
  const one = pack && k !== null && k > 350 && pack > 100 ? 30 : pack;
  let na = w(num(n.sodium_100g, 40));
  if (na !== null && na > 2 && drink) na = null; // mg typed as g
  const out = {
    ...(whole ? { whole: true } : {}), name, unit: drink ? 'ml' : 'g', ok,
    kcal100: k === null ? null : Math.ceil(k - 1e-6), p100: r1(p100), c100: r1(c100), f100: r1(f100), fb100: r1(fb100),
    sg100: c100 !== null ? r1(w(num(n.sugars_100g, whole ? 100 : c100 + 0.5))) : r1(num(n.sugars_100g, 100)), na100: na === null ? null : Math.round(na * 1000), po100: num(n.potassium_100g, 10) === null ? null : Math.round(num(n.potassium_100g, 10) * 1000),
    sf100: f100 !== null ? r1(w(num(n['saturated-fat_100g'], whole ? 100 : f100 + 0.5))) : r1(num(n['saturated-fat_100g'], 100)), cl100: num(n.cholesterol_100g, 5) === null ? null : Math.round(num(n.cholesterol_100g, 5) * 1000),
    serving: Math.round((size && size >= 5 ? size : one) || 100), pack: pack ? Math.round(pack) : null,
  };
  return out;
}

const FIELDS = 'code,product_name,product_name_th,product_name_en,brands,quantity,serving_quantity,nutriments';
/** → {st: 'ok' | 'nofacts' | 'none' | 'offline', item?}. Never throws. */
export async function lookupCode(code, { th = false, fetchFn = (...a) => fetch(...a), ms = 9000 } = {}) {
  const c = cleanCode(code); if (!c) return { st: 'none' };
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetchFn(`${OFF}/api/v2/product/${c}.json?fields=${FIELDS}&app_name=Gatebreaker`, { signal: ac.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (r.status === 404) return { st: 'none' };
    if (!r.ok) return { st: 'offline' };
    const d = await r.json();
    if (!d || d.status !== 1 || !d.product) return { st: 'none' };
    const item = fromOff(d.product, th);
    return item && item.ok ? { st: 'ok', item } : { st: 'nofacts', item };
  } catch (e) { return { st: 'offline' }; } finally { clearTimeout(to); }
}
