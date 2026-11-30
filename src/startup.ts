// Two small data clean-ups that app.ts does once at start-up, before the first draw. The code is the code that used to be in app.ts (step 2-4a);
// only the typing is new, and the lists are now passed in.
import type { Item, Recipe } from './types';

/** The entries adding.recordHistory takes. */
export type HistorySeed = { text?: string; unit?: string; cat?: string };

/** The history is empty (first start with this data): fill it with everything that is on the Shopping list and in the recipes.
 *  `record` is adding.recordHistory. */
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
