// ============================================================================
// looks.js — Appearance rewards (1.6). Levels, ranks and titles unlock cosmetic
// parts that clients mix and match: colour, background, window frame, calorie
// ring, progress bars, rank emblem, name style, title and effect.
// Cosmetic only: nothing here changes a number, a rule or a warning colour.
// Pure data + logic (no imports, no DOM at load) so the unit tests can run it.
// ============================================================================

export const SLOTS = [
  { id: 'theme', name: 'Colour', desc: 'Main colour of buttons, rings and glow' },
  { id: 'bg', name: 'Background', desc: 'Behind every screen' },
  { id: 'frame', name: 'Window frame', desc: 'The edges of every card' },
  { id: 'ring', name: 'Calorie ring', desc: 'The ring on Status (warning colours stay the same)' },
  { id: 'bar', name: 'Progress bars', desc: 'XP, macro and goal bars' },
  { id: 'emblem', name: 'Rank emblem', desc: 'The shape around your rank letter' },
  { id: 'name', name: 'Name style', desc: 'Your name at the top of Status' },
  { id: 'title', name: 'Title', desc: 'Shown next to your name' },
  { id: 'fx', name: 'Effect', desc: 'A short burst when you log food or level up' },
];

const RANK_IDS = ['E', 'D', 'C', 'B', 'A', 'S', 'N'];
const RANK_NAMES = { E: 'E-Rank', D: 'D-Rank', C: 'C-Rank', B: 'B-Rank', A: 'A-Rank', S: 'S-Rank', N: 'National Level' };
const RANK_TITLES = { E: 'Awakened Hunter', D: 'Disciplined Hunter', C: 'Proven Hunter', B: 'Elite Hunter', A: 'Vanguard', S: 'Apex Hunter', N: 'National Level Hunter' };
const ACH_TITLES = [
  ['awakened', 'Awakened'], ['honest', 'Honest Hunter'], ['iron', 'Iron Will'], ['checkin', 'Reporter'], ['protein', 'Protein Hunter'],
  ['chronicler', 'Chronicler'], ['quarter', 'First Gate'], ['halfway', 'Halfway Gate'], ['unbreakable', 'Unbreakable'], ['goal', 'Gatebreaker'], ['centurion', 'Centurion'],
  // 1.11 training titles
  ['firstrep', 'First Rep'], ['regular', 'Gym Regular'], ['records', 'Record Breaker'], ['routine', 'Unbroken Routine'], ['heroic', 'Heroic'], ['legendary', 'Living Legend'],
];
// titles earned by level (1.7): fantasy ranks for long-term players
const LV_TITLES = [['gatewalker', 'Gatewalker', 12], ['runeseeker', 'Rune Seeker', 26], ['dragonrider', 'Dragon Rider', 45], ['mythic', 'Mythic Hunter', 55], ['ascendant', 'Ascendant', 60]];

// sw = how the tile preview is drawn (CSS background); need: {} free · {lv} · {rank} · {title}
const I = (slot, v, name, need, sw, desc = '') => ({ id: `${slot}:${v}`, slot, v, name, need, sw, desc });
export const ITEMS = [
  // Colour themes: accents stay in blue / cyan / violet / pink / silver so a healthy ring never
  // looks like a warning (amber, red) or a macro (orange, yellow, green).
  I('theme', 'blue', 'Blue', {}, 'linear-gradient(135deg,#4cc3ff,#1658e0)'),
  I('theme', 'rose', 'Rose', {}, 'linear-gradient(135deg,#ff86c0,#b82a76)'),
  I('theme', 'violet', 'Violet', {}, 'linear-gradient(135deg,#b89aff,#5a2fd6)'),
  I('theme', 'silver', 'Silver', {}, 'linear-gradient(135deg,#f2f5fa,#434f63)'),
  I('theme', 'frost', 'Frost', { lv: 8 }, 'linear-gradient(135deg,#e6fbff,#8fdcff 45%,#2b6f9c)', 'Ice white and pale cyan'),
  I('theme', 'abyss', 'Abyss', { lv: 20 }, 'linear-gradient(135deg,#8c9bff,#3a2fd6 55%,#05041a)', 'Electric indigo on near-black'),
  I('theme', 'nebula', 'Nebula', { rank: 'B' }, 'linear-gradient(135deg,#f08cff,#7b4dff 55%,#1a0830)', 'Magenta and violet'),
  I('theme', 'sakura', 'Sakura', { lv: 30 }, 'linear-gradient(135deg,#ffd1e4,#ff9cc8 50%,#6b3a7a)', 'Soft blossom pink'),
  I('theme', 'monarch', 'Monarch', { rank: 'S' }, 'linear-gradient(135deg,#ffe29a,#9d7bff 40%,#1a0d33)', 'Royal violet with gold'),
  I('theme', 'eclipse', 'Eclipse', { lv: 50 }, 'radial-gradient(circle at 60% 40%,#000 34%,#fff 36%,#9fd8ff 44%,#0b0b14 60%)', 'Black and silver light'),
  I('theme', 'obsidian', 'Obsidian', { rank: 'N' }, 'linear-gradient(135deg,#ffffff,#9ab0c8 35%,#000 70%)', 'Pure black glass'),
  I('theme', 'celestial', 'Celestial', { lv: 36 }, 'linear-gradient(135deg,#f4f0ff,#a9c8ff 40%,#c3a6ff 65%,#070a1c)', 'Starlight blue and lavender'),
  // Backgrounds
  I('bg', 'grid', 'Grid', {}, 'linear-gradient(rgba(var(--acc-rgb),.35) 1px,transparent 1px) 0 0/8px 8px,linear-gradient(90deg,rgba(var(--acc-rgb),.35) 1px,var(--bar-bg) 1px) 0 0/8px 8px'),
  I('bg', 'plain', 'Plain', {}, 'var(--bar-bg)', 'Clean, no pattern'),
  I('bg', 'stars', 'Night sky', { lv: 3 }, 'radial-gradient(1px 1px at 20% 30%,#fff,transparent),radial-gradient(1px 1px at 70% 60%,#fff,transparent),radial-gradient(1.5px 1.5px at 45% 80%,#fff,transparent),radial-gradient(1px 1px at 85% 20%,#fff,transparent),#05060f'),
  I('bg', 'gate', 'Gate rift', { rank: 'D' }, 'radial-gradient(circle at 50% 45%,rgba(var(--acc-rgb),.9),rgba(var(--acc2-rgb),.5) 25%,transparent 55%),var(--bar-bg)', 'A glowing gate behind everything'),
  I('bg', 'aurora', 'Aurora', { lv: 15 }, 'linear-gradient(160deg,transparent 20%,rgba(var(--acc-rgb),.55) 45%,rgba(var(--alt-rgb),.45) 60%,transparent 80%),var(--bar-bg)'),
  I('bg', 'runes', 'Rune circle', { title: 'chronicler' }, 'center/90% no-repeat url(img/looks/bg-runes.webp),var(--bar-bg)', 'For logging food on 30 days'),
  I('bg', 'hex', 'Hex mesh', { lv: 25 }, 'radial-gradient(circle,rgba(var(--acc-rgb),.5) 1.5px,transparent 2px) 0 0/10px 10px,var(--bar-bg)'),
  I('bg', 'void', 'Monarch void', { rank: 'S' }, 'radial-gradient(circle at 50% 110%,rgba(var(--alt-rgb),.8),transparent 60%),radial-gradient(circle at 50% -10%,rgba(var(--acc-rgb),.6),transparent 55%),#020106'),
  // Window frames
  I('bg', 'scales', 'Dragon scales', { lv: 26 }, 'radial-gradient(circle at 50% 100%,transparent 6px,rgba(var(--acc-rgb),.6) 7px,transparent 9px) 0 0/16px 10px,radial-gradient(circle at 50% 100%,transparent 6px,rgba(var(--acc-rgb),.6) 7px,transparent 9px) 8px 5px/16px 10px,var(--bar-bg)', 'A faint scale pattern'),
  I('bg', 'circle', 'Summoning circle', { lv: 33 }, 'center/90% no-repeat url(img/looks/bg-circle.webp),var(--bar-bg)', 'A slowly turning magic circle'),
  I('bg', 'citadel', 'Sky citadel', { lv: 42 }, 'center bottom/cover no-repeat url(img/looks/bg-citadel.webp),var(--bar-bg)', 'A castle on the mountains under the moon'),
  I('bg', 'wyrm', 'Sleeping dragon', { rank: 'A' }, 'center/80% no-repeat url(img/looks/bg-wyrm.webp),var(--bar-bg)', 'A great dragon watches over you'),

  I('frame', 'brackets', 'Brackets', {}, 'var(--panel-b)'),
  I('frame', 'minimal', 'Minimal', {}, 'var(--panel-b)', 'Thin border, no corner marks'),
  I('frame', 'double', 'Double line', { lv: 5 }, 'var(--panel-b)'),
  I('frame', 'corners', 'Four corners', { lv: 12 }, 'var(--panel-b)'),
  I('frame', 'notched', 'Notched', { rank: 'C' }, 'var(--panel-b)', 'Cut corners, like a System window'),
  I('frame', 'glow', 'Glow edge', { lv: 35 }, 'var(--panel-b)'),
  I('frame', 'royal', 'Royal', { rank: 'S' }, 'var(--panel-b)', 'Gold scrolls at the corners'),
  I('frame', 'vine', 'Silver vine', { lv: 11 }, 'var(--panel-b)', 'Filigree scrolls in your colour'),
  I('frame', 'thorn', 'Thorn rose', { lv: 21 }, 'var(--panel-b)', 'Engraved rose-gold roses'),
  I('frame', 'knot', 'Runic knot', { lv: 27 }, 'var(--panel-b)', 'Carved ivory knotwork'),
  I('frame', 'blade', 'Silverblade', { rank: 'B' }, 'var(--panel-b)', 'Silver swords along every card'),
  I('frame', 'dragon', 'Twin dragons', { lv: 45 }, 'var(--panel-b)', 'Two golden dragons face each other on every card'),
  I('frame', 'crest', 'Gilded crest', { lv: 60 }, 'var(--panel-b)', 'Gold lilies, laurels and a crown'),
  // Calorie ring (shape only: green/amber/red warnings never change)
  I('ring', 'classic', 'Classic', {}, ''),
  I('ring', 'thin', 'Thin', {}, ''),
  I('ring', 'segments', 'Segments', { lv: 4 }, ''),
  I('ring', 'thick', 'Heavy', { lv: 10 }, ''),
  I('ring', 'gradient', 'Gradient', { lv: 18 }, '', 'Two-colour ring while you are on track'),
  I('ring', 'pulse', 'Pulse', { title: 'iron' }, '', 'Breathing glow. For a 7-day streak'),
  I('ring', 'double', 'Double', { rank: 'B' }, ''),
  I('ring', 'runic', 'Rune ring', { lv: 23 }, '', 'Ancient runes circle the ring'),
  I('ring', 'ornate', 'Ornate', { lv: 32 }, '', 'A fine silver filigree ring'),
  I('ring', 'wyrm', 'Ouroboros', { lv: 55 }, '', 'A golden dragon coils around the ring'),
  // Progress bars (macro colours stay the same)
  I('bar', 'smooth', 'Smooth', {}, ''),
  I('bar', 'striped', 'Striped', { lv: 6 }, ''),
  I('bar', 'blocks', 'Blocks', { lv: 14 }, ''),
  I('bar', 'glow', 'Bright glow', { lv: 22 }, ''),
  I('bar', 'shimmer', 'Shimmer', { rank: 'A' }, '', 'A light sweeps across the bars'),
  I('bar', 'runic', 'Runes', { lv: 19 }, '', 'Carved runes along the bars'),
  I('bar', 'scales', 'Dragon scale', { lv: 38 }, ''),
  I('bar', 'gilded', 'Gilded', { lv: 48 }, '', 'A gold edge and a jewel at the tip'),
  // Rank emblems
  I('emblem', 'hex', 'Hexagon', {}, ''),
  I('emblem', 'shield', 'Shield', { lv: 9 }, ''),
  I('emblem', 'diamond', 'Diamond', { lv: 16 }, ''),
  I('emblem', 'star', 'Star', { lv: 28 }, ''),
  I('emblem', 'crown', 'Crown', { lv: 40 }, ''),
  I('emblem', 'seal', 'Monarch seal', { rank: 'N' }, ''),
  I('emblem', 'wings', 'Winged', { lv: 29 }, ''),
  I('emblem', 'laurel', 'Laurel wreath', { lv: 36 }, ''),
  I('emblem', 'dragon', 'Heraldic dragon', { lv: 47 }, ''),
  // Name styles
  I('name', 'plain', 'Plain', {}, ''),
  I('name', 'glow', 'Glow', { lv: 7 }, ''),
  I('name', 'gradient', 'Gradient', { lv: 13 }, ''),
  I('name', 'system', 'System brackets', { lv: 24 }, ''),
  I('name', 'gold', 'Gold', { rank: 'S' }, ''),
  I('name', 'shimmer', 'Living light', { rank: 'N' }, ''),
  I('name', 'arcane', 'Arcane', { lv: 31 }, '', 'Shifting violet and blue light'),
  I('name', 'flourish', 'Flourish', { lv: 44 }, '', 'Ornate scrolls on both sides'),
  I('name', 'runic', 'Runeforged', { rank: 'A' }, '', 'Engraved silver with a rune line'),
  // Titles: no title, every rank title you've reached, every achievement title you've earned
  I('title', 'none', 'No title', {}, ''),
  ...RANK_IDS.map((r) => I('title', `rank-${r}`, RANK_TITLES[r], r === 'E' ? {} : { rank: r }, '')),
  ...ACH_TITLES.map(([id, n]) => I('title', id, n, { title: id }, '')),
  ...LV_TITLES.map(([id, n, lv]) => I('title', id, n, { lv }, '')),
  // Effects
  I('fx', 'none', 'None', {}, ''),
  I('fx', 'sparks', 'Sparks', { lv: 2 }, ''),
  I('fx', 'runes', 'Rune ring', { lv: 17 }, ''),
  I('fx', 'shock', 'Shockwave', { rank: 'C' }, ''),
  I('fx', 'arise', 'Arise', { title: 'unbreakable' }, '', 'Shadows rise. For a 30-day streak'),
  I('fx', 'petals', 'Rose petals', { lv: 21 }, '', 'Petals drift down'),
  I('fx', 'circle', 'Summoning', { lv: 33 }, '', 'A magic circle opens'),
  I('fx', 'dragon', 'Dragon flight', { lv: 45 }, '', 'A dragon sweeps across the screen'),
];
export const DEFAULTS = { bg: 'grid', frame: 'brackets', ring: 'classic', bar: 'smooth', emblem: 'hex', name: 'plain', title: 'none', fx: 'none' };
export const THEME_IDS = ITEMS.filter((i) => i.slot === 'theme').map((i) => i.v);
const byId = new Map(ITEMS.map((i) => [i.id, i]));
export const itemById = (id) => byId.get(id) || null;

/** Is the requirement met right now? j = calc.journey() result. */
export function meets(need, j) {
  if (!need || (!need.lv && !need.rank && !need.title)) return true;
  if (!j) return false;
  if (need.lv) return j.level >= need.lv;
  if (need.rank) return j.rankIndex >= RANK_IDS.indexOf(need.rank);
  if (need.title) return !!(j.titles || []).find((t) => t.id === need.title && t.unlocked);
  return false;
}
/** Plain-words requirement. */
export function needText(need) {
  if (!need || (!need.lv && !need.rank && !need.title)) return 'Free';
  if (need.lv) return `Reach Lv ${need.lv}`;
  if (need.rank) return `Reach ${RANK_NAMES[need.rank]}`;
  const t = ACH_TITLES.find(([id]) => id === need.title);
  return `Earn the title "${t ? t[1] : need.title}"`;
}
/** How far along, 0–1 (for the bar on a locked tile). */
export function needProgress(need, j) {
  if (!need || !j) return 0;
  // never shows 100% until it is actually earned (Lv 11 at 99% XP is not Lv 12 yet)
  if (need.lv) return j.level >= need.lv ? 1 : Math.min(0.99, (j.level - 1 + (j.frac || 0)) / (need.lv - 1));
  if (need.rank) { const t = RANK_IDS.indexOf(need.rank); return j.rankIndex >= t ? 1 : Math.min(0.99, j.rankIndex / t); }
  return 0;
}
/** Unlocked = coach (sees everything), already earned before (never taken away), or earned now. */
export function isUnlocked(item, j, got = [], coach = false) {
  if (!item) return false;
  return coach || got.includes(item.id) || meets(item.need, j);
}
/** Ids unlocked right now by progress (free items not included: they are always yours). */
export function earnedNow(j) {
  return ITEMS.filter((i) => (i.need.lv || i.need.rank || i.need.title) && meets(i.need, j)).map((i) => i.id);
}
/** Newly earned ids that aren't saved yet. */
export function newlyEarned(j, got = []) { return earnedNow(j).filter((id) => !got.includes(id)); }
/** The next few rewards, nearest first (levels by levels to go; ranks next in line; titles last). */
export function nextRewards(j, got = [], n = 3) {
  const locked = ITEMS.filter((i) => !isUnlocked(i, j, got));
  const score = (i) => (i.need.lv ? i.need.lv - j.level : i.need.rank ? 5 + (RANK_IDS.indexOf(i.need.rank) - j.rankIndex) * 15 : 60);
  return locked.sort((a, b) => score(a) - score(b)).slice(0, n);
}
/**
 * What is equipped, cleaned: unknown or locked parts fall back to the default, so a broken or
 * old saved value can never leave the app looking odd. theme comes from the colour theme.
 */
export function equipped(look, theme, j, coach = false) {
  const eq = { ...DEFAULTS, theme };
  const got = (look && Array.isArray(look.got)) ? look.got : [];
  const src = (look && look.eq && typeof look.eq === 'object') ? look.eq : {};
  for (const s of Object.keys(DEFAULTS)) {
    const it = itemById(`${s}:${src[s]}`);
    if (it && isUnlocked(it, j, got, coach)) eq[s] = it.v;
  }
  return eq;
}
/** Text of the equipped title (or ''). */
export function titleText(eq) {
  if (!eq || !eq.title || eq.title === 'none') return '';
  const it = itemById(`title:${eq.title}`);
  return it ? it.name : '';
}
/**
 * Sanitise a look before saving: every slot written out (default if unknown, so a merge on the
 * server can never keep an old value), only known ids, each id once.
 */
export function cleanLook(look) {
  const eq = {};
  const src = (look && look.eq) || {};
  for (const s of Object.keys(DEFAULTS)) eq[s] = itemById(`${s}:${src[s]}`) ? String(src[s]) : DEFAULTS[s];
  const got = [...new Set(((look && look.got) || []).filter((id) => byId.has(id)))];
  return { eq, got };
}

// --------------------------- applying (browser only) ---------------------------
// background, frames, bars and effect are page-wide (attributes on <html>); ring, emblem, name and
// title are drawn by the screens themselves from the equipped look.
const ATTR = { bg: 'data-bg', frame: 'data-frame', bar: 'data-bar', fx: 'data-fx' };
/** Put the page-wide parts on <html> (CSS does the rest) and remember them for the next start. */
export function applyLook(eq) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const keep = {};
  for (const [s, a] of Object.entries(ATTR)) {
    const v = eq && eq[s] && eq[s] !== DEFAULTS[s] ? eq[s] : null;
    if (v) { keep[s] = v; if (root.getAttribute(a) !== v) root.setAttribute(a, v); } else if (root.hasAttribute(a)) root.removeAttribute(a);
  }
  try { localStorage.setItem('pt-look', JSON.stringify(keep)); } catch (e) { /* ignore */ }
}
/** The short celebration burst (respects "reduce motion"; nothing if no effect is equipped). */
export function playFx(kind) {
  if (typeof document === 'undefined') return;
  const fx = document.documentElement.getAttribute('data-fx');
  if (!fx) return;
  try { if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; } catch (e) { /* ignore */ }
  const el = document.createElement('div');
  el.className = `fxburst fx-${fx}${kind === 'big' ? ' big' : ''}`;
  el.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 12; i++) { const s = document.createElement('i'); s.style.setProperty('--a', `${i * 30}deg`); el.appendChild(s); }
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1400);
}

// --------------------------- device-only bits ---------------------------
/** The coach's own appearance (every part is open to the coach; saved on this device). */
export function coachLook() { try { return JSON.parse(localStorage.getItem('pt-look-coach') || 'null'); } catch (e) { return null; } }
export function saveCoachLook(look) { try { localStorage.setItem('pt-look-coach', JSON.stringify(cleanLook(look))); } catch (e) { /* ignore */ } }
/** Unlocks this person has already looked at (for the "new" badges). */
export function seenGet(uid) { try { const v = JSON.parse(localStorage.getItem('pt-look-seen-' + uid) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
export function seenAdd(uid, ids) {
  const cur = seenGet(uid); const add = ids.filter((id) => !cur.includes(id));
  if (!add.length) return false;
  try { localStorage.setItem('pt-look-seen-' + uid, JSON.stringify([...cur, ...add])); } catch (e) { /* ignore */ }
  return true;
}
/** Earned looks this person hasn't looked at yet. */
export function unseen(uid, got) { const seen = seenGet(uid); return (got || []).filter((id) => !seen.includes(id)); }
