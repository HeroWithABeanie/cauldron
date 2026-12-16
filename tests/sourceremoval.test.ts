import { describe, it, expect } from 'vitest';
import { manualPart, planRemoval, removeSource, removalText } from '../src/sources';

const src = (id: number, name: string, qty?: number, unit?: string) => { const f: any = { id, name, rp: 4, sp: 4 }; if (qty !== undefined) { f.qty = qty; f.unit = unit; } return f; };
const item = (o: any = {}) => ({ id: 'a', text: 'milk', qty: 300, unit: 'g', done: false, ...o });
const clone = (x: any) => JSON.parse(JSON.stringify(x));
const A = () => src(1, 'Pasta', 200, 'g'), B = () => src(2, 'Soup', 100, 'g');

describe('manualPart (the manual card under the recipe slider)', () => {
  it('is there only when recipes are on the item and something was added by hand', () => {
    expect(manualPart(item() as any)).toBeNull();                                                       // no recipes
    expect(manualPart(item({ from: [A(), B()] }) as any)).toBeNull();                                     // the recipes add up to the quantity
    expect(manualPart(item({ qty: 350, from: [A(), B()] }) as any)).toEqual({ amount: 50 });
    expect(manualPart(item({ qty: 250, from: [A()], unlinked: true, manual: true }) as any)).toEqual({ amount: 50 });
  });
  it('an item that says it was topped up by hand but has no amounts has a manual part of unknown size', () => {
    expect(manualPart(item({ from: [src(1, 'Pasta')], unlinked: true, manual: true }) as any)).toEqual({ amount: null });
  });
  it('the flag alone is not enough when the amounts are known and add up (the quantity was lowered by hand afterwards)', () => {
    expect(manualPart(item({ qty: 250, from: [A(), B()], manual: true, unlinked: true }) as any)).toBeNull();
  });
});

describe('planRemoval', () => {
  it('refuses what cannot be removed: no recipes, a recipe that is not on the item, the manual part when there is none, the only source', () => {
    expect(planRemoval(item() as any, 'manual')).toBeNull();
    expect(planRemoval(item({ from: [A(), B()] }) as any, src(9, 'Other', 1, 'g'))).toBeNull();
    expect(planRemoval(item({ from: [A(), B()] }) as any, 'manual')).toBeNull();
    const one: any = item({ qty: 200, from: [A()] }); expect(planRemoval(one, one.from[0])).toBeNull();
  });
  it('a recipe off an item from two recipes: the quantity is what the other one added, and the item is linked to it', () => {
    const m: any = item({ from: [A(), B()] });
    expect(planRemoval(m, m.from[0])).toEqual({ qtyAfter: 100, amountKnown: true, recipesAfter: 1, linkedAfter: true });
    expect(planRemoval(m, m.from[1])).toEqual({ qtyAfter: 200, amountKnown: true, recipesAfter: 1, linkedAfter: true });
  });
  it('with a manual part the quantity keeps it, and the item stays unlinked', () => {
    const m: any = item({ qty: 350, unlinked: true, manual: true, from: [A(), B()] });
    expect(planRemoval(m, m.from[0])).toEqual({ qtyAfter: 150, amountKnown: true, recipesAfter: 1, linkedAfter: false });
    expect(planRemoval(m, 'manual')).toEqual({ qtyAfter: 300, amountKnown: true, recipesAfter: 2, linkedAfter: true });
  });
  it('the last recipe can go when a manual part is there: what is left is a plain item', () => {
    const m: any = item({ qty: 250, unlinked: true, manual: true, from: [A()] });
    expect(planRemoval(m, m.from[0])).toEqual({ qtyAfter: 50, amountKnown: true, recipesAfter: 0, linkedAfter: false });
  });
  it('an amount that was not kept leaves the quantity alone', () => {
    const m: any = item({ from: [src(1, 'Pasta'), src(2, 'Soup')] });
    expect(planRemoval(m, m.from[0])).toEqual({ qtyAfter: 300, amountKnown: false, recipesAfter: 1, linkedAfter: false });
    const k: any = item({ from: [src(1, 'Pasta'), B()] });   // the removed one is known but the other is not: still not worked out
    expect(planRemoval(k, k.from[1])!.amountKnown).toBe(false);
  });
  it('units are converted into the unit of the item', () => {
    const m: any = item({ qty: 1200, from: [A(), src(2, 'Soup', 1, 'kg')] });
    expect(planRemoval(m, m.from[1])!.qtyAfter).toBe(200); expect(planRemoval(m, m.from[0])!.qtyAfter).toBe(1000);
    const kg: any = item({ unit: 'kg', qty: 1.25, from: [src(1, 'Pasta', 1, 'kg'), src(2, 'Soup', 250, 'g')] });
    expect(planRemoval(kg, kg.from[1])!.qtyAfter).toBe(1); expect(planRemoval(kg, kg.from[0])!.qtyAfter).toBe(0.25);
  });
  it('does not change the item', () => {
    const m: any = item({ qty: 350, unlinked: true, manual: true, from: [A(), B()] }), before = clone(m);
    planRemoval(m, m.from[0]); planRemoval(m, 'manual'); expect(m).toEqual(before);
  });
});

describe('removeSource', () => {
  it('a recipe off a linked item from two recipes: the other recipe stays, linked, with the quantity it added', () => {
    const m: any = item({ from: [A(), B()] }); const gone = m.from[0];
    removeSource(m, gone);
    expect(m.from).toEqual([B()]); expect(m.qty).toBe(100); expect(m.unlinked).toBeUndefined(); expect(m.manual).toBeUndefined();
  });
  it('the manual part off an item with recipes: the quantity falls to what the recipes add up to and the item is linked again, without its original values', () => {
    const m: any = item({ qty: 350, unlinked: true, manual: true, orig: { qty: 1, unit: 'g' }, from: [A(), B()] });
    removeSource(m, 'manual');
    expect([m.qty, m.unlinked, m.manual, 'orig' in m, m.from.length]).toEqual([300, undefined, undefined, false, 2]);
  });
  it('one recipe and a manual part: removing the manual part leaves the linked recipe, removing the recipe leaves a plain item with the manual amount', () => {
    const base = () => item({ qty: 250, unlinked: true, manual: true, from: [A()] });
    const a: any = base(); removeSource(a, 'manual'); expect([a.qty, a.from, a.unlinked, a.manual]).toEqual([200, [A()], undefined, undefined]);
    const b: any = base(); removeSource(b, b.from[0]);
    expect(b.qty).toBe(50); expect('from' in b).toBe(false); expect('unlinked' in b).toBe(false); expect('manual' in b).toBe(false); expect('orig' in b).toBe(false);
  });
  it('removing one recipe while a manual part stays: the item stays unlinked and manual, and the manual part is kept', () => {
    const m: any = item({ qty: 350, from: [A(), B()] }); removeSource(m, m.from[0]);
    expect([m.qty, m.unlinked, m.manual, m.from]).toEqual([150, true, true, [B()]]);
  });
  it('a quantity that was lowered by hand is set to what the recipes add up to', () => {
    const m: any = item({ qty: 250, unlinked: true, orig: { qty: 300, unit: 'g' }, from: [A(), B()] }); removeSource(m, m.from[0]);
    expect([m.qty, m.unlinked, 'orig' in m]).toEqual([100, undefined, false]);
  });
  it('amounts that were not kept: the label goes, the quantity stays, and the flags stay as they were', () => {
    const m: any = item({ unlinked: true, from: [src(1, 'Pasta'), src(2, 'Soup')] }); removeSource(m, m.from[0]);
    expect([m.qty, m.unlinked, m.manual, m.from.map((f: any) => f.id)]).toEqual([300, true, undefined, [2]]);
    const man: any = item({ unlinked: true, manual: true, orig: { qty: 200, unit: 'g' }, from: [src(1, 'Pasta')] }); removeSource(man, 'manual');
    expect([man.qty, man.unlinked, man.manual, man.orig, man.from.length]).toEqual([300, true, undefined, { qty: 200, unit: 'g' }, 1]);   // single recipe with its original: the chain can re-link it
    const last: any = item({ unlinked: true, manual: true, from: [src(1, 'Pasta')] }); removeSource(last, last.from[0]);
    expect([last.qty, 'from' in last, 'unlinked' in last, 'manual' in last]).toEqual([300, false, false, false]);
  });
  it('gives null and changes nothing for what cannot be removed', () => {
    const m: any = item({ qty: 200, from: [A()] }), before = clone(m);
    expect(removeSource(m, m.from[0])).toBeNull(); expect(removeSource(m, 'manual')).toBeNull(); expect(m).toEqual(before);
  });
  it('undo puts back everything: quantity, recipes with their amounts, the flags and the original values', () => {
    const cases: any[] = [
      item({ from: [A(), B()] }),
      item({ qty: 350, unlinked: true, manual: true, orig: { qty: 1, unit: 'g', text: 'milk' }, from: [A(), B()] }),
      item({ qty: 250, unlinked: true, manual: true, from: [A()] }),
      item({ unlinked: true, manual: true, from: [src(1, 'Pasta'), src(2, 'Soup')] }),
    ];
    for (const c of cases) {
      const keys: any[] = [...c.from, ...(manualPart(c) ? ['manual'] : [])];
      for (const k of keys) { const m = clone(c), before = clone(c), target = k === 'manual' ? k : m.from.find((f: any) => f.id === k.id); const undo = removeSource(m, target); if (undo) { undo(); expect(m).toEqual(before); } }
    }
  });
});

describe('removalText', () => {
  it('says what changes: quantity, links and the manual part', () => {
    const m: any = item({ qty: 350, unlinked: true, manual: true, from: [A(), B()] });
    expect(removalText(m, m.from[0], planRemoval(m, m.from[0])!)).toBe('This recipe will be removed from this item. The quantity changes from 350\u00a0g to 150\u00a0g. The part you added manually stays.');
    expect(removalText(m, 'manual', planRemoval(m, 'manual')!)).toBe('The part you added manually will be removed from this item. The quantity changes from 350\u00a0g to 300\u00a0g. The item will be linked to its recipes again.');
    const l: any = item({ from: [A(), B()] });
    expect(removalText(l, l.from[0], planRemoval(l, l.from[0])!)).toBe('This recipe will be removed from this item. The quantity changes from 300\u00a0g to 100\u00a0g. The item will be linked to its recipe.');
  });
  it('says so when the amount was not kept, and when no recipe is left', () => {
    const u: any = item({ from: [src(1, 'Pasta'), src(2, 'Soup')] });
    expect(removalText(u, u.from[0], planRemoval(u, u.from[0])!)).toBe('This recipe will be removed from this item. The amount it added was not kept, so the quantity stays 300\u00a0g. You can change it in Edit item.');
    const m: any = item({ qty: 250, unlinked: true, manual: true, from: [A()] });
    expect(removalText(m, m.from[0], planRemoval(m, m.from[0])!)).toBe('This recipe will be removed from this item. The quantity changes from 250\u00a0g to 50\u00a0g. The item is no longer linked to a recipe.');
  });
});
