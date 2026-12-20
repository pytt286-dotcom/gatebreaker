// ============================================================================
// order.js — the coach's own client order and pins (1.16). Pure, unit-tested.
// Kept on coachPrivate/settings {order: [ids], pins: [ids]}: clients never see it.
// No order saved = the automatic order (whoever needs the coach first).
// ============================================================================
const ids = (a) => [...new Set((Array.isArray(a) ? a : []).filter((x) => typeof x === 'string' && x))];
export const hasOrder = (st) => ids(st && st.order).length > 0;
export const isPinned = (st, id) => hasOrder(st) && ids(st.pins).includes(id);
/**
 * Sort rows for the list. With an order: pinned first, then clients who are not in it yet (new ones,
 * so they are noticed), then the rest; nobody moves by themselves. auto = compare function used without one.
 */
export function inOrder(rows, st, idOf, auto) {
  if (!hasOrder(st)) return auto ? [...rows].sort(auto) : [...rows];
  const at = new Map(ids(st.order).map((id, i) => [id, i])), pin = new Set(ids(st.pins));
  const rank = (r) => { const id = idOf(r); return pin.has(id) ? 0 : at.has(id) ? 2 : 1; };
  return rows.map((r, i) => [r, i]).sort(([a, i], [b, j]) => rank(a) - rank(b) || (at.get(idOf(a)) ?? -1) - (at.get(idOf(b)) ?? -1) || i - j).map(([r]) => r);
}
