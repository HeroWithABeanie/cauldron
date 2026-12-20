import { describe, it, expect, afterEach } from 'vitest';
import * as store from '../src/store';
import { createRecipeDialogs } from '../src/recipedialogs';
import { mergeIngredient, sourceTotal, handAmount, amountText, sourceAmountText } from '../src/sources';
import { fillSourceAmounts } from '../src/startup';
import { El } from './helpers/fakepage';

// ---- helpers ----
const src = (id: number, name: string, qty: number | undefined, unit?: string, extra: any = {}) => {
  const f: any = { id, name, rp: 4, sp: 4, ...extra };
  if (qty !== undefined) { f.qty = qty; f.unit = unit; }
  return f;
};
const item = (o: any = {}) => ({ id: 'a', text: 'milk', qty: 200, unit: 'g', done: false, ...o });
const milk = (qty: number, unit = 'g') => ({ text: 'milk', qty, unit });
const recipe = (items: any[], extra: any = {}) => ({ id: 1, name: 'Pasta', portions: 4, items, ...extra });
const recipeB = (items: any[]) => ({ id: 2, name: 'Soup', portions: 4, items });
const merge = (m: any, it: any, r: any, sp = 4, partial = false, touched: Set<any> = new Set()) => mergeIngredient(m, it, r, sp, partial, touched);

// ---- the helpers that read the amounts ----
describe('reading the amounts of an item', () => {
  it('sourceTotal adds the recipes up in the item unit, and is unknown when a source has no amount, there are none, or units do not match', () => {
    expect(sourceTotal(item({ from: [src(1, 'A', 200, 'g'), src(2, 'B', 1, 'kg')] }) as any)).toBe(1200);
    expect(sourceTotal(item({ unit: 'kg', qty: 1.25, from: [src(1, 'A', 1, 'kg'), src(2, 'B', 250, 'g')] }) as any)).toBe(1.25);
    expect(sourceTotal(item({ from: [src(1, 'A', 200, 'g'), src(2, 'B', undefined)] }) as any)).toBeNull();
    expect(sourceTotal(item() as any)).toBeNull();
    expect(sourceTotal(item({ from: [] }) as any)).toBeNull();
    expect(sourceTotal(item({ from: [src(1, 'A', 2, 'pcs')] }) as any)).toBeNull();
    expect(sourceTotal(item({ from: [src(1, 'A', 0.1, 'g'), src(2, 'B', 0.2, 'g')] }) as any)).toBe(0.3);
  });
  it('handAmount is what the recipes do not account for, and 0 when that is nothing, negative or not known', () => {
    expect(handAmount(item({ qty: 250, from: [src(1, 'A', 200, 'g')] }) as any)).toBe(50);
    expect(handAmount(item({ qty: 200, from: [src(1, 'A', 200, 'g')] }) as any)).toBe(0);
    expect(handAmount(item({ qty: 150, from: [src(1, 'A', 200, 'g')] }) as any)).toBe(0);   // lowered by hand: nothing was added by hand
    expect(handAmount(item({ qty: 250, from: [src(1, 'A', undefined)] }) as any)).toBe(0);
    expect(handAmount(item({ qty: 250 }) as any)).toBe(0);
    expect(handAmount(item({ qty: 1.5, unit: 'kg', from: [src(1, 'A', 1000, 'g')] }) as any)).toBe(0.5);
  });
  it('writes amounts as text, with the unit in its plural form, and nothing when the amount is not known', () => {
    expect(amountText(200, 'g')).toBe('200\u00a0g');
    expect(amountText(1, 'pcs')).toBe('1\u00a0pc');
    expect(amountText(2, 'pack')).toBe('2\u00a0packs');
    expect(sourceAmountText(src(1, 'A', 1.5, 'kg'))).toBe('1.5\u00a0kg');
    expect(sourceAmountText(src(1, 'A', undefined))).toBe('');
  });
});

// ---- the amounts of items from before they were kept ----
describe('fillSourceAmounts (items made before amounts were kept)', () => {
  it('a linked item from one recipe added exactly its quantity', () => {
    const a: any = item({ qty: 350, unit: 'g', from: [{ id: 1, name: 'A', rp: 4, sp: 4 }] }); fillSourceAmounts([a]);
    expect([a.from[0].qty, a.from[0].unit]).toEqual([350, 'g']);
  });
  it('an item that was unlinked by changing it takes the original amount it kept', () => {
    const a: any = item({ qty: 500, unlinked: true, orig: { qty: 200, unit: 'g' }, from: [{ id: 1, name: 'A', rp: 4, sp: 4 }] }); fillSourceAmounts([a]);
    expect([a.from[0].qty, a.from[0].unit]).toEqual([200, 'g']);
  });
  it('leaves unknown what cannot be worked out: unlinked without an original, topped up by hand, several recipes, and items without recipes', () => {
    const noOrig: any = item({ unlinked: true, from: [{ id: 1, name: 'A' }] });
    const manual: any = item({ unlinked: true, manual: true, orig: { qty: 1, unit: 'g' }, from: [{ id: 1, name: 'A' }] });
    const multi: any = item({ from: [{ id: 1, name: 'A' }, { id: 2, name: 'B' }] });
    const plain: any = item(), empty: any = item({ from: [] });
    fillSourceAmounts([noOrig, manual, multi, plain, empty]);
    expect('qty' in noOrig.from[0]).toBe(false); expect('qty' in manual.from[0]).toBe(false);
    expect('qty' in multi.from[0] || 'qty' in multi.from[1]).toBe(false); expect('from' in plain).toBe(false); expect(empty.from).toEqual([]);
  });
  it('never overwrites an amount that is known, and doing it twice changes nothing', () => {
    const a: any = item({ qty: 350, from: [{ id: 1, name: 'A', qty: 100, unit: 'g' }] }); fillSourceAmounts([a]); fillSourceAmounts([a]);
    expect([a.from[0].qty, a.from[0].unit]).toEqual([100, 'g']);
  });
});

// ---- adding ingredients through the various sources ----
describe('mergeIngredient: adding to an item that is on the list already', () => {
  it('an item added by hand first, then a recipe: the recipe gets its amount, the item becomes unlinked and manual, the hand part stays visible', () => {
    const m: any = item({ qty: 100 }), d = merge(m, milk(50), recipe([milk(50)]));
    expect(d).toBe(50); expect(m.qty).toBe(150); expect([m.unlinked, m.manual]).toEqual([true, true]);
    expect(m.from).toEqual([src(1, 'Pasta', 50, 'g')]); expect(handAmount(m)).toBe(100); expect(sourceTotal(m)).toBe(50);
  });
  it('the same recipe added again (shop window): amounts and portions both add up', () => {
    const m: any = item({ from: [src(1, 'Pasta', 200, 'g')] });
    merge(m, milk(100), recipe([milk(100)]));
    expect(m.qty).toBe(300); expect(m.from).toEqual([src(1, 'Pasta', 300, 'g', { sp: 8 })]); expect(handAmount(m)).toBe(0);
  });
  it('a second recipe: two sources, each with its own amount, nothing left over', () => {
    const m: any = item({ from: [src(1, 'Pasta', 200, 'g')] });
    merge(m, milk(100), recipeB([milk(100)]));
    expect(m.qty).toBe(300); expect(m.from).toEqual([src(1, 'Pasta', 200, 'g'), src(2, 'Soup', 100, 'g')]); expect(sourceTotal(m)).toBe(300); expect(handAmount(m)).toBe(0);
    expect(m.unlinked).toBeUndefined(); expect(m.manual).toBeUndefined();
  });
  it('an item from two recipes, added again through the first: only that recipe grows', () => {
    const m: any = item({ qty: 300, from: [src(1, 'Pasta', 200, 'g'), src(2, 'Soup', 100, 'g')] });
    merge(m, milk(50), recipe([milk(50)]));
    expect(m.qty).toBe(350); expect(m.from).toEqual([src(1, 'Pasta', 250, 'g', { sp: 8 }), src(2, 'Soup', 100, 'g')]); expect(handAmount(m)).toBe(0);
  });
  it('a new ingredient with a name the recipe has already (single top-up): the amount grows, the portions stay', () => {
    const m: any = item({ qty: 300, from: [src(1, 'Pasta', 200, 'g'), src(2, 'Soup', 100, 'g')] });
    merge(m, milk(50), recipe([milk(200), milk(50)]), 4, true);
    expect(m.qty).toBe(350); expect(m.from[0]).toEqual(src(1, 'Pasta', 250, 'g')); expect(m.from[1]).toEqual(src(2, 'Soup', 100, 'g'));
  });
  it('a single ingredient from another recipe than the one(s) on the item: a new source with its amount', () => {
    const m: any = item({ from: [src(1, 'Pasta', 200, 'g')] });
    merge(m, milk(50), recipeB([milk(50)]), 2, true);
    expect(m.qty).toBe(250); expect(m.from[1]).toEqual(src(2, 'Soup', 50, 'g', { sp: 2 }));
  });
  it('units are converted: grams onto a kilogram item, kilograms onto a gram item, and a recipe added again in another unit', () => {
    const kg: any = item({ unit: 'kg', qty: 1, from: [src(1, 'Pasta', 1, 'kg')] });
    merge(kg, milk(250), recipeB([milk(250)]));
    expect(kg.qty).toBe(1.25); expect(kg.from[1]).toEqual(src(2, 'Soup', 250, 'g')); expect(sourceTotal(kg)).toBe(1.25);
    const g: any = item({ from: [src(1, 'Pasta', 200, 'g')] });
    merge(g, milk(1, 'kg'), recipeB([milk(1, 'kg')]));
    expect(g.qty).toBe(1200); expect(g.from[1]).toEqual(src(2, 'Soup', 1, 'kg')); expect(sourceTotal(g)).toBe(1200);
    const again: any = item({ from: [src(1, 'Pasta', 200, 'g')] });
    merge(again, milk(0.5, 'kg'), recipe([milk(0.5, 'kg')]));
    expect(again.qty).toBe(700); expect(again.from[0]).toEqual(src(1, 'Pasta', 700, 'g', { sp: 8 }));
  });
  it('an item from before amounts were kept stays unknown when the same recipe is added again, and a new recipe still gets its amount', () => {
    const m: any = item({ from: [src(1, 'Pasta', undefined)] });
    merge(m, milk(50), recipe([milk(50)]));
    expect(m.qty).toBe(250); expect('qty' in m.from[0]).toBe(false); expect(sourceTotal(m)).toBeNull(); expect(handAmount(m)).toBe(0);
    merge(m, milk(100), recipeB([milk(100)]));
    expect(m.from[1]).toEqual(src(2, 'Soup', 100, 'g')); expect(sourceTotal(m)).toBeNull();
  });
  it('without a recipe it is a plain top-up: the quantity grows and the recipes on the item are left alone', () => {
    const m: any = item({ from: [src(1, 'Pasta', 200, 'g')] });
    expect(merge(m, milk(50), null)).toBe(50);
    expect(m.qty).toBe(250); expect(m.from).toEqual([src(1, 'Pasta', 200, 'g')]); expect(m.unlinked).toBeUndefined(); expect(handAmount(m)).toBe(50);
  });
  it('quantities are rounded to two decimals, and a category is taken over when the item has none', () => {
    const m: any = item({ qty: 0.1, unit: 'l' }); merge(m, { text: 'milk', qty: 0.2, unit: 'l', cat: 'Dairy' }, null);
    expect(m.qty).toBe(0.3); expect(m.cat).toBe('Dairy');
    const k: any = item({ cat: 'Pantry' }); merge(k, { text: 'milk', qty: 1, unit: 'g', cat: 'Dairy' }, null); expect(k.cat).toBe('Pantry');
  });
  it('a recipe that lists the ingredient twice, added in one go: the portions are counted once and the amounts add up', () => {
    const m: any = item({ qty: 100, from: [src(1, 'Pasta', 100, 'g')] }), touched = new Set<any>(), r = recipe([milk(100), milk(200)]);
    merge(m, milk(100), r, 4, false, touched); merge(m, milk(200), r, 4, false, touched);
    expect(m.qty).toBe(400); expect(m.from).toEqual([src(1, 'Pasta', 400, 'g', { sp: 8 })]);
  });
});

describe('mergeIngredient: an ingredient that is added to a recipe again (partial add)', () => {
  const removed = (o: any = {}) => item({ unlinked: true, from: [src(1, 'Pasta', 200, 'g')], ...o });   // deleted from the recipe: the item is unlinked
  it('deleted and added again with the same amount: the quantity stays, the item is linked to the recipe again', () => {
    const m: any = removed(); const d = merge(m, milk(200), recipe([milk(200)]), 4, true);
    expect(d).toBe(0); expect(m.qty).toBe(200); expect(m.from).toEqual([src(1, 'Pasta', 200, 'g')]); expect(m.unlinked).toBeUndefined();
  });
  it('deleted and added again with another amount: the recipe amount is replaced, not doubled', () => {
    const m: any = removed(); const d = merge(m, milk(250), recipe([milk(250)]), 4, true);
    expect(d).toBe(50); expect(m.qty).toBe(250); expect(m.from[0].qty).toBe(250); expect(m.unlinked).toBeUndefined();
    const less: any = removed(); expect(merge(less, milk(150), recipe([milk(150)]), 4, true)).toBe(-50); expect(less.qty).toBe(150);
  });
  it('linking again also forgets the original values that the item kept', () => {
    const m: any = removed({ orig: { qty: 200, unit: 'g', text: 'milk' } }); merge(m, milk(200), recipe([milk(200)]), 4, true);
    expect(m.unlinked).toBeUndefined(); expect('orig' in m).toBe(false);
  });
  it('the quantity was changed by hand meanwhile: the hand part is kept and the item stays unlinked', () => {
    const m: any = removed({ qty: 300, orig: { qty: 200, unit: 'g', text: 'milk' } }); const d = merge(m, milk(200), recipe([milk(200)]), 4, true);
    expect(d).toBe(0); expect(m.qty).toBe(300); expect(m.unlinked).toBe(true); expect(m.orig).toEqual({ qty: 200, unit: 'g', text: 'milk' }); expect(handAmount(m)).toBe(100);
    const up: any = removed({ qty: 300 }); expect(merge(up, milk(220), recipe([milk(220)]), 4, true)).toBe(20); expect(up.qty).toBe(320); expect(handAmount(up)).toBe(100);
  });
  it('an item that was topped up by hand: only the recipe part is replaced; it stays unlinked and manual', () => {
    const m: any = removed({ manual: true, qty: 250 }); const d = merge(m, milk(220), recipe([milk(220)]), 4, true);
    expect(d).toBe(20); expect(m.qty).toBe(270); expect([m.unlinked, m.manual]).toEqual([true, true]); expect(handAmount(m)).toBe(50);
  });
  it('an item from several recipes: only the amount of this recipe is replaced, and the item stays unlinked', () => {
    const m: any = item({ qty: 300, unlinked: true, from: [src(1, 'Pasta', 200, 'g'), src(2, 'Soup', 100, 'g')] });
    expect(merge(m, milk(200), recipe([milk(200)]), 4, true)).toBe(0);
    expect(m.qty).toBe(300); expect(m.unlinked).toBe(true); expect(m.from[0].qty).toBe(200); expect(m.from[1].qty).toBe(100);
    expect(merge(m, milk(250), recipe([milk(250)]), 4, true)).toBe(50);
    expect(m.qty).toBe(350); expect(m.from[0].qty).toBe(250); expect(m.from[1].qty).toBe(100); expect(sourceTotal(m)).toBe(350);
  });
  it('a recipe with the ingredient listed twice, one of them deleted and added again with the same amount: nothing is added, and it is linked again', () => {
    const m: any = removed({ qty: 300, from: [src(1, 'Pasta', 300, 'g')] });
    expect(merge(m, milk(200), recipe([milk(100), milk(200)]), 4, true)).toBe(0);
    expect(m.qty).toBe(300); expect(m.from[0].qty).toBe(300); expect(m.unlinked).toBeUndefined();
  });
  it('the same, added again with another amount: it cannot be told from a new ingredient, so it is added (known limit)', () => {
    const m: any = removed({ qty: 300, from: [src(1, 'Pasta', 300, 'g')] });
    expect(merge(m, milk(250), recipe([milk(100), milk(250)]), 4, true)).toBe(250);
    expect(m.qty).toBe(550); expect(m.from[0].qty).toBe(550); expect(m.unlinked).toBe(true);
  });
  it('a recipe ingredient that was edited (the item no longer follows it) and a second ingredient with that name: the new one is added on top', () => {
    const m: any = removed();   // the recipe says 300 now, the item still has the 200 it was linked with
    expect(merge(m, milk(100), recipe([milk(300), milk(100)]), 4, true)).toBe(100);
    expect(m.qty).toBe(300); expect(m.from[0].qty).toBe(300); expect(m.unlinked).toBe(true);
  });
  it('a recipe listed for fewer portions than it has: the comparison uses the portions on the list', () => {
    const one: any = removed();   // the list has 2 of the recipe\'s 4 portions: 400 g in the recipe is 200 g here
    expect(merge(one, milk(200), recipe([milk(400)]), 2, true)).toBe(0); expect(one.unlinked).toBeUndefined();
    const two: any = removed();
    expect(merge(two, milk(100), recipe([milk(200), milk(200)]), 2, true)).toBe(0); expect(two.qty).toBe(200); expect(two.unlinked).toBeUndefined();
  });
  it('the amount was kept in another unit than the item: it is converted, and a unit that differs from the item keeps it unlinked', () => {
    const a: any = removed({ from: [src(1, 'Pasta', 0.2, 'kg')] });
    expect(merge(a, milk(200), recipe([milk(200)]), 4, true)).toBe(0); expect(a.from[0]).toEqual(src(1, 'Pasta', 200, 'g')); expect(a.unlinked).toBeUndefined();
    const b: any = removed({ unit: 'kg', qty: 0.2, from: [src(1, 'Pasta', 0.2, 'kg')] });
    expect(merge(b, milk(250), recipe([milk(250)]), 4, true)).toBe(0.05); expect(b.qty).toBe(0.25); expect(b.from[0]).toEqual(src(1, 'Pasta', 250, 'g')); expect(b.unlinked).toBe(true);
  });
  it('a linked item (the link was never broken) takes the new amount for the recipe as well', () => {
    const m: any = item({ from: [src(1, 'Pasta', 200, 'g')] });
    expect(merge(m, milk(300), recipe([milk(300)]), 4, true)).toBe(100); expect(m.qty).toBe(300); expect(m.from[0].qty).toBe(300); expect(m.unlinked).toBeUndefined();
  });
  it('an item from before amounts were kept cannot be told: the amount is added as before and nothing is recorded', () => {
    const m: any = item({ unlinked: true, from: [src(1, 'Pasta', undefined)] });
    expect(merge(m, milk(200), recipe([milk(200)]), 4, true)).toBe(200);
    expect(m.qty).toBe(400); expect('qty' in m.from[0]).toBe(false); expect(m.unlinked).toBe(true);
  });
  it('it does not matter how the name is written (capitals, brand)', () => {
    const m: any = removed({ brand: 'Arla', text: 'Milk' });
    expect(merge(m, { text: 'milk', brand: 'arla', qty: 200, unit: 'g' }, recipe([{ text: 'MILK', brand: 'ARLA', qty: 200, unit: 'g' }]), 4, true)).toBe(0);
    expect(m.unlinked).toBeUndefined();
  });
  it('a single ingredient from a recipe the item does not list yet is a new source, never a replacement', () => {
    const m: any = removed();
    expect(merge(m, milk(200), recipeB([milk(200)]), 4, true)).toBe(200);
    expect(m.qty).toBe(400); expect(m.from.length).toBe(2); expect(m.from[1]).toEqual(src(2, 'Soup', 200, 'g')); expect(m.unlinked).toBe(true);
  });
});

// ---- through the real windows: the Shopping list, undo, ticked-off items ----
const IDS = ['dlg', 'ingRecipeName', 'ingQty', 'ingUnit', 'ingName', 'ingCat', 'ingBrand', 'ingPortionsInfo', 'dlgClose', 'ingForm', 'suggestR',
  'dlgShop', 'shopPortions', 'shopRecipe', 'shopPortionsInfo', 'shopPreview', 'shopWarn', 'shopWarnText', 'shopSubmit', 'dlgShopClose', 'shopForm',
  'dlgChange', 'changeName', 'changePortions', 'dlgChangeClose', 'changeForm',
  'dlgAddList', 'addListNo', 'addListFill', 'addListLbl', 'addListName', 'addListPortions', 'addListYes'];
const g = globalThis as any;
afterEach(() => { delete g.document; delete g.window; delete g.getComputedStyle; });
function mini(itemsIn: any[]) {
  const log: string[] = [], els: Record<string, El> = {};
  for (const id of IDS) els[id] = new El(log, id);
  store.setList('items', itemsIn);
  const items = store.items as any[]; let created = 0;
  g.document = { getElementById: (id: string) => els[id] ?? null, createElement: (t: string) => new El(log, t + '#' + (++created)), createDocumentFragment: () => new El(log, 'frag#' + (++created)), createTextNode: () => new El(log, 'text#' + (++created)) };
  g.window = {}; g.getComputedStyle = () => ({ borderBottomWidth: '1px' });
  const api = createRecipeDialogs({
    items, unitHTML: 'U', COOK_HTML: 'C', viewList: els.dlg,
    save: () => { }, saveR: () => { }, render: () => { }, renderRecipes: () => { }, recordHistory: () => { }, dismissSearch: () => { },
    openDiscard: () => { }, ensureOpt: () => { },
    linkedToRecipe: () => false, listedPortions: () => 0,
    makeSuggest: () => ({ hide() { } }), showToast: () => { },
  } as any);
  return { api, items };
}
describe('addToShopping with amounts', () => {
  it('a new item from a recipe records the amount, and undo takes the item away', () => {
    const m = mini([]), r = recipe([milk(200)]);
    const undo = m.api.addToShopping([milk(200)], r as any, 4);
    expect(m.items.length).toBe(1); expect(m.items[0].from).toEqual([src(1, 'Pasta', 200, 'g')]);
    undo(); expect(m.items.length).toBe(0);
  });
  it('adding the same recipe twice: 400 g, 8 portions, one source with 400 g; undoing the second add gives back 200 g and 4 portions', () => {
    const m = mini([]), r = recipe([milk(200)]);
    m.api.addToShopping([milk(200)], r as any, 4); const undo = m.api.addToShopping([milk(200)], r as any, 4);
    const it = m.items[0]; expect([m.items.length, it.qty, it.from[0].sp, it.from[0].qty]).toEqual([1, 400, 8, 400]);
    undo(); expect([it.qty, it.from[0].sp, it.from[0].qty]).toEqual([200, 4, 200]);
  });
  it('a recipe that lists the ingredient twice makes one item with the portions counted once, and undo removes it', () => {
    const m = mini([]), r = recipe([milk(100), milk(200)]);
    const undo = m.api.addToShopping([milk(100), milk(200)], r as any, 4);
    expect(m.items.length).toBe(1); expect([m.items[0].qty, m.items[0].from[0].sp, m.items[0].from[0].qty]).toEqual([300, 4, 300]);
    undo(); expect(m.items.length).toBe(0);
  });
  it('two recipes, then the first again: each source keeps its own amount; undoing step by step walks back through them', () => {
    const m = mini([]), a = recipe([milk(200)]), b = recipeB([milk(100)]);
    m.api.addToShopping([milk(200)], a as any, 4); const u2 = m.api.addToShopping([milk(100)], b as any, 4); const u3 = m.api.addToShopping([milk(50)], a as any, 4);
    const it = m.items[0]; expect([it.qty, it.from.map((f: any) => f.qty)]).toEqual([350, [250, 100]]);
    u3(); expect([it.qty, it.from.map((f: any) => f.qty)]).toEqual([300, [200, 100]]);
    u2(); expect([it.qty, it.from.length, it.unlinked]).toEqual([200, 1, undefined]);
  });
  it('an ingredient deleted from the recipe and added again: replaced and linked again, and undo brings back the unlinked item with its original values', () => {
    const it: any = item({ unlinked: true, orig: { qty: 200, unit: 'g', text: 'milk' }, from: [src(1, 'Pasta', 200, 'g')] }), m = mini([it]);
    const undo = m.api.addToShopping([milk(250)], recipe([milk(250)]) as any, 4, true);
    expect([it.qty, it.from[0].qty, it.unlinked, 'orig' in it]).toEqual([250, 250, undefined, false]);
    undo(); expect([it.qty, it.from[0].qty, it.unlinked, it.orig]).toEqual([200, 200, true, { qty: 200, unit: 'g', text: 'milk' }]);
  });
  it('a ticked-off item is left alone: the recipe makes a new item', () => {
    const done: any = item({ done: true, from: [src(1, 'Pasta', 200, 'g')] }), m = mini([done]);
    m.api.addToShopping([milk(100)], recipe([milk(100)]) as any, 4);
    expect(m.items.length).toBe(2); expect(done.qty).toBe(200); expect(m.items[1].qty).toBe(100);
  });
  it('an item added by hand, then a recipe, then the same recipe again: the hand part stays, and undo takes the last add away', () => {
    const it: any = item({ qty: 100 }), m = mini([it]), r = recipe([milk(50)]);
    m.api.addToShopping([milk(50)], r as any, 4); const undo = m.api.addToShopping([milk(50)], r as any, 4);
    expect([it.qty, it.from[0].qty, handAmount(it)]).toEqual([200, 100, 100]);
    undo(); expect([it.qty, it.from[0].qty]).toEqual([150, 50]);
  });
});
