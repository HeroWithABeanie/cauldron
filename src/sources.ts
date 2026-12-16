// What each recipe added to an item. A recipe source on an item (`from`) remembers the amount that recipe put on the list
// (`qty` and `unit`), so an item from several recipes can be traced back, and so an ingredient that is added again can be
// told apart from a new one. The amounts are a record of what was added: editing the item's quantity by hand leaves them alone,
// and whatever is left over once the recipes' amounts are taken off the item's quantity counts as added by hand.
import { fullName } from './names';
import { convertQty, unitLabel } from './units';
import type { Item, RecipeSource, Unit } from './types';

const r2 = (n: number): number => Math.round(n * 100) / 100;
const same = (a: number, b: number): boolean => Math.abs(a - b) < 0.005;

/** One ingredient on its way to the Shopping list. */
export interface NewIngredient { text: string; brand?: string; qty: number; unit: Unit; cat?: string }
/** The part of a recipe the merge needs. */
export interface RecipeLike { id: number | string; name: string; portions: number; items: { text: string; brand?: string; qty: number; unit: Unit }[] }

/** True when the source knows the amount it added. */
export function hasAmount(f: RecipeSource): boolean { return typeof f.qty === 'number' && !!f.unit; }

/** The amounts of all sources added up, in the item's unit; null when there are no sources or one of them has no amount
 *  (an item from before amounts were kept) or cannot be converted. */
export function sourceTotal(it: Item): number | null {
  if (!it.from || !it.from.length) return null;
  let sum = 0;
  for (const f of it.from) {
    if (!hasAmount(f)) return null;
    const c = convertQty(f.qty as number, f.unit as Unit, it.unit);
    if (c === null) return null;
    sum += c;
  }
  return r2(sum);
}

/** How much of the item's quantity no recipe accounts for (topped up by hand): 0 when it is not known or not positive. */
export function handAmount(it: Item): number {
  const t = sourceTotal(it);
  if (t === null) return 0;
  const rest = r2(it.qty - t);
  return rest > 0.005 ? rest : 0;
}

/** "200 g", "1 pc", "2 packs". */
export function amountText(qty: number, unit: Unit): string { return qty + '\u00a0' + unitLabel(qty, unit); }

/** The amount a source added as text, or '' when it is not known. */
export function sourceAmountText(f: RecipeSource): string { return hasAmount(f) ? amountText(f.qty as number, f.unit as Unit) : ''; }

/** What `mergeIngredient` needs to remember between the ingredients of one add: the sources already touched, so the portions of a
 *  recipe are not counted twice when it lists the same ingredient twice. */
export type Touched = Set<RecipeSource>;

/** The ingredients of the recipe that have the same name as `it` and a unit that can be converted. */
function sameName(src: RecipeLike, it: NewIngredient): RecipeLike['items'] {
  const nm = fullName(it).toLowerCase();
  return (src.items || []).filter(function (x) { return fullName(x).toLowerCase() === nm && convertQty(x.qty, x.unit, it.unit) !== null; });
}

/** Puts one ingredient on an existing item `m` (already chosen: same name, units that can be converted) and returns how much
 *  `m.qty` changed (the undo takes it off again). Without a recipe it is a plain top-up.
 *
 *  With a recipe, `m` gets the recipe as a source (with the amount) or, when it has that source already:
 *  - a single ingredient added to a recipe that is on the list (`partial`) whose name the recipe no longer had (it was deleted from the
 *    recipe and is now added again): the recipe's amount is replaced, not doubled; and when the item is then back to what the recipe says
 *    (one source, no top-up by hand, same unit) it is linked again;
 *  - the same, when the recipe lists the name more than once and the amount already is what the recipe adds up to: nothing is added;
 *  - anything else (the recipe added again, a new ingredient with a name that is already there): the amounts are added up. */
export function mergeIngredient(m: Item, it: NewIngredient, src: RecipeLike | null, sp: number, partial: boolean, touched: Touched): number {
  const add = m.unit === it.unit ? it.qty : r2(convertQty(it.qty, it.unit, m.unit) as number);
  let delta = add;
  if (!m.cat && it.cat) m.cat = it.cat;
  if (src) {
    const hadFrom = !!m.from;
    const from = m.from = m.from || [];
    const ex = from.find(function (f) { return f.id === src.id; });
    if (!ex) {
      const n: RecipeSource = { id: src.id, name: src.name, rp: src.portions, sp: sp, qty: it.qty, unit: it.unit };
      from.push(n); touched.add(n);
    } else {
      const known = hasAmount(ex), nowInItem = known ? convertQty(ex.qty as number, ex.unit as Unit, m.unit) : null;
      const rows = partial && known && nowInItem !== null ? sameName(src, it) : null;
      let readded = false;
      if (rows && rows.length <= 1) {
        // the ingredient is back after it was deleted from the recipe: this recipe's amount is what it is now
        delta = r2(add - (nowInItem as number));
        ex.qty = it.qty; ex.unit = it.unit; readded = true;
      } else if (rows) {
        const fac = src.portions ? sp / src.portions : 1;
        let sum = 0;
        for (const x of rows) sum += convertQty(Math.max(0.01, r2(x.qty * fac)), x.unit, ex.unit as Unit) as number;
        if (same(sum, ex.qty as number)) { delta = 0; readded = true; }
      }
      if (readded) {
        if (m.unlinked && !m.manual && from.length === 1 && m.unit === ex.unit && same(r2((m.qty || 0) + delta), ex.qty as number)) { delete m.unlinked; delete m.orig; }
      } else {
        // the same recipe added again: its portions add up, so the label matches the quantity (not when only a single new ingredient is
        // topped up, and not twice in one add when the recipe lists the ingredient twice)
        if (!partial && !touched.has(ex) && ex.sp && sp) ex.sp += sp;
        if (known) {
          const c = convertQty(it.qty, it.unit, ex.unit as Unit);
          if (c === null) { delete ex.qty; delete ex.unit; } else ex.qty = r2((ex.qty as number) + c);
        }
      }
      touched.add(ex);
    }
    // an item that was added manually first: the recipe is merged in, the link is broken, and it counts as several sources
    if (!hadFrom) { m.unlinked = true; m.manual = true; }
  }
  m.qty = r2((m.qty || 0) + delta);
  return delta;
}

// ---- Taking a source off an item: a recipe, or the part that was added by hand ----

/** The part of an item that was added by hand while recipes are on it (and only then). `amount` is null when the item says it was topped
 *  up by hand but the amounts were not kept (an item from before v83), so how much is not known. */
export function manualPart(it: Item): { amount: number | null } | null {
  if (!it.from || !it.from.length) return null;
  const hand = handAmount(it);
  if (hand) return { amount: hand };
  if (it.manual && sourceTotal(it) === null) return { amount: null };
  return null;
}

/** What can be removed from an item: one of its recipe sources, or the manual part. */
export type SourceKey = RecipeSource | 'manual';

/** What removing a source would do. `amountKnown` is false when an amount involved was not kept; the quantity then stays as it is. */
export interface Removal {
  qtyAfter: number;
  amountKnown: boolean;
  /** how many recipes are left on the item */
  recipesAfter: number;
  /** nothing left that was not added by hand: the item is linked to its recipes (again) */
  linkedAfter: boolean;
}

/** What removing `which` does, or null when it cannot be removed: it is not on the item, or it is the only thing the item came from
 *  (deleting the item does that). */
export function planRemoval(it: Item, which: SourceKey): Removal | null {
  const from = it.from;
  if (!from || !from.length) return null;
  const mp = manualPart(it);
  if (which === 'manual') {
    if (!mp) return null;
    if (mp.amount === null) return { qtyAfter: it.qty, amountKnown: false, recipesAfter: from.length, linkedAfter: false };
    return { qtyAfter: r2(it.qty - mp.amount), amountKnown: true, recipesAfter: from.length, linkedAfter: true };
  }
  if (from.indexOf(which) < 0) return null;
  if (from.length === 1 && !mp) return null;
  const rest = from.filter(function (f) { return f !== which; });
  const total = sourceTotal(it), remTotal = rest.length ? sourceTotal({ ...it, from: rest }) : 0;
  if (total === null || remTotal === null) return { qtyAfter: it.qty, amountKnown: false, recipesAfter: rest.length, linkedAfter: false };
  const hand = mp && mp.amount !== null ? mp.amount : 0;
  return { qtyAfter: r2(remTotal + hand), amountKnown: true, recipesAfter: rest.length, linkedAfter: rest.length > 0 && hand === 0 };
}

/** Takes `which` off the item and gives back the undo, or null when it cannot be removed. The quantity becomes what the remaining recipes
 *  add up to (plus what was added by hand and is still there); an item with nothing but recipes left is linked to them again, and an item
 *  with no recipe left is a plain item. When an amount was not kept the quantity stays and only the label goes. */
export function removeSource(it: Item, which: SourceKey): (() => void) | null {
  const plan = planRemoval(it, which);
  if (!plan) return null;
  const prev = { qty: it.qty, from: (it.from as RecipeSource[]).map(function (f) { return Object.assign({}, f); }), unlinked: it.unlinked, manual: it.manual, orig: it.orig };
  if (which !== 'manual') it.from = (it.from as RecipeSource[]).filter(function (f) { return f !== which; });
  it.qty = plan.qtyAfter;
  if (plan.recipesAfter === 0) { delete it.from; delete it.unlinked; delete it.manual; delete it.orig; }
  else if (plan.linkedAfter) { delete it.unlinked; delete it.manual; delete it.orig; }
  else if (plan.amountKnown) { it.unlinked = true; it.manual = true; }   // a part added by hand is still there
  else if (which === 'manual') delete it.manual;
  return function undo(): void {
    it.qty = prev.qty; it.from = prev.from;
    if (prev.unlinked) it.unlinked = prev.unlinked; else delete it.unlinked;
    if (prev.manual) it.manual = prev.manual; else delete it.manual;
    if (prev.orig) it.orig = prev.orig; else delete it.orig;
  };
}

/** The sentences of the question that asks before a source is removed. */
export function removalText(it: Item, which: SourceKey, plan: Removal): string {
  const out = [(which === 'manual' ? 'The part you added manually' : 'This recipe') + ' will be removed from this item.'];
  if (plan.amountKnown) out.push('The quantity changes from ' + amountText(it.qty, it.unit) + ' to ' + amountText(plan.qtyAfter, it.unit) + '.');
  else out.push('The amount it added was not kept, so the quantity stays ' + amountText(it.qty, it.unit) + '. You can change it in Edit item.');
  if (plan.recipesAfter === 0) out.push('The item is no longer linked to a recipe.');
  else if (plan.linkedAfter) out.push('The item will be linked to ' + (plan.recipesAfter === 1 ? 'its recipe' : 'its recipes') + (which === 'manual' ? ' again.' : '.'));
  else if (plan.amountKnown) out.push('The part you added manually stays.');
  return out.join(' ');
}
