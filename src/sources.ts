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
