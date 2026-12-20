// Two small data clean-ups that app.ts does once at start-up, before the first draw. The code is the code that used to be in app.ts (step 2-4a);
// only the typing is new, and the lists are now passed in.
import type { Item, Recipe } from './types';

/** The entries the history service takes. */
export type HistorySeed = { text?: string; unit?: string; cat?: string };

/** The history is empty (first start with this data): fill it with everything that is on the Shopping list and in the recipes.
 *  `record` is the history service's recordHistory method. */
export function seedHistory(items: Item[], recipes: Recipe[], history: unknown[], record: (entries: HistorySeed[]) => void): void {
  if (!history.length) {
    const seed = items.map(function (i) { return { text: i.text, unit: i.unit, cat: i.cat }; });
    recipes.forEach(function (r) { (r.items || []).forEach(function (i) { seed.push({ text: i.text, unit: i.unit, cat: i.cat }); }); });
    if (seed.length) record(seed);
  }
}

/** Items that came from a recipe and do not know how many portions that recipe had when they were added (an old copy of the data):
 *  take the recipe's current portions. */
export function fillRecipePortions(items: Item[], recipes: Recipe[]): void {
  items.forEach(function (it) {
    (it.from || []).forEach(function (f) {
      if (f.rp === undefined) { const rc = recipes.find(function (x) { return x.id === f.id; }); if (rc) f.rp = rc.portions; }
    });
  });
}

/** Items from a single recipe that do not know how much that recipe added (made before amounts were kept): a linked item added exactly
 *  its quantity, and an item that was unlinked by changing it kept the original in `orig`. Anything else (several recipes, a top-up by hand,
 *  an unlinked item without an original) cannot be worked out and stays unknown. */
export function fillSourceAmounts(items: Item[]): void {
  items.forEach(function (it) {
    const f = it.from && it.from.length === 1 ? it.from[0] : null;
    if (!f || f.qty !== undefined || it.manual) return;
    if (!it.unlinked) { f.qty = it.qty; f.unit = it.unit; }
    else if (it.orig) { f.qty = it.orig.qty; f.unit = it.orig.unit; }
  });
}
