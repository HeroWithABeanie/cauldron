import { describe, it, expect } from 'vitest';
import { rng } from './helpers/fakepage';
import { seedHistory, fillRecipePortions } from '../src/startup';
import { oldStartup } from './reference/oldStartup';

// ---- explicit behaviour (no old code involved) ----
const rec = () => { const calls: any[][] = []; return { calls, record: (e: any[]) => { calls.push(e); } }; };

describe('seedHistory', () => {
  it('fills an empty history with the list items first, then the recipe ingredients, in order', () => {
    const r = rec();
    seedHistory([{ id: 'a', text: 'Milk', unit: 'l', cat: 'dairy', qty: 1, done: false }, { id: 'b', text: 'Eggs', unit: 'pcs', qty: 6, done: true }] as any,
      [{ id: 1, name: 'R', portions: 2, items: [{ text: 'Flour', unit: 'g', cat: 'baking', qty: 200 }] }] as any, [], r.record);
    expect(r.calls.length).toBe(1);
    expect(r.calls[0]).toEqual([{ text: 'Milk', unit: 'l', cat: 'dairy' }, { text: 'Eggs', unit: 'pcs', cat: undefined }, { text: 'Flour', unit: 'g', cat: 'baking' }]);
  });
  it('does nothing when the history already has an entry', () => {
    const r = rec();
    seedHistory([{ id: 'a', text: 'Milk', unit: 'l', qty: 1, done: false }] as any, [], [{ text: 'x' }], r.record);
    expect(r.calls.length).toBe(0);
  });
  it('does not call record when there is nothing to remember', () => {
    const r = rec();
    seedHistory([], [{ id: 1, name: 'Empty', portions: 1 } as any, { id: 2, name: 'Also empty', portions: 1, items: [] }], [], r.record);
    expect(r.calls.length).toBe(0);
  });
  it('copes with a recipe that has no items list', () => {
    const r = rec();
    seedHistory([], [{ id: 1, name: 'No list', portions: 1 } as any, { id: 2, name: 'R', portions: 1, items: [{ text: 'Salt', unit: 'pinch', qty: 1 }] }], [], r.record);
    expect(r.calls[0]).toEqual([{ text: 'Salt', unit: 'pinch', cat: undefined }]);
  });
});

describe('fillRecipePortions', () => {
  const recipes: any[] = [{ id: 'r1', name: 'One', portions: 4, items: [] }, { id: 'r1', name: 'Same id again', portions: 9, items: [] }, { id: 7, name: 'Seven', portions: 2, items: [] }];
  it('takes the portions of the first recipe with that id', () => {
    const items: any[] = [{ id: 'a', text: 'x', from: [{ id: 'r1', name: 'One' }] }];
    fillRecipePortions(items, recipes);
    expect(items[0].from[0].rp).toBe(4);
  });
  it('leaves rp alone when it is known (also 0) or null, and when the recipe is gone', () => {
    const items: any[] = [{ id: 'a', text: 'x', from: [{ id: 'r1', name: 'One', rp: 0 }, { id: 'r1', name: 'One', rp: null }, { id: 'gone', name: 'Gone' }] }];
    fillRecipePortions(items, recipes);
    expect(items[0].from[0].rp).toBe(0);
    expect(items[0].from[1].rp).toBe(null);
    expect('rp' in items[0].from[2]).toBe(false);
  });
  it('matches ids strictly (7 is not "7") and copes with items that have no from', () => {
    const items: any[] = [{ id: 'a', text: 'x', from: [{ id: '7', name: 'Seven' }] }, { id: 'b', text: 'y' }, { id: 'c', text: 'z', from: undefined }];
    fillRecipePortions(items, recipes);
    expect(items[0].from[0].rp).toBe(undefined);
  });
});

// ---- random comparison with the old code ----
const COUNT: Record<string, number> = {};
const hit = (k: string) => { COUNT[k] = (COUNT[k] || 0) + 1; };
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x, (k, v) => (v === undefined ? '__undef__' : v)), (k, v) => (v === '__undef__' ? undefined : v));

function scenario(r: () => number) {
  const pick = <T>(a: T[]) => a[Math.floor(r() * a.length)];
  const rid = () => pick<any>([1, 2, 3, '1', '2', 'x', 'y']);
  const names = ['Milk', 'Eggs', 'Flour', 'Salt', 'Apples', ''];
  const cat = () => pick<any>(['dairy', 'baking', undefined, '', 'produce']);
  const recipes: any[] = [];
  for (let i = 0, n = Math.floor(r() * 5); i < n; i++) {
    const m = r();
    const rcp: any = { id: rid(), name: 'R' + i, portions: pick([0, 1, 2, 4, 6]) };
    if (m < .2) { /* no items list at all */ } else if (m < .3) rcp.items = [];
    else rcp.items = Array.from({ length: Math.floor(r() * 4) }, () => ({ text: pick(names), unit: pick(['g', 'pcs', 'l']), qty: 1, cat: cat() }));
    recipes.push(rcp);
  }
  const items: any[] = [];
  for (let i = 0, n = r() < .15 ? 0 : Math.floor(r() * 6); i < n; i++) {
    const it: any = { id: 'i' + i, text: pick(names), unit: pick(['g', 'pcs', 'l']), qty: 1, done: r() < .5, cat: cat() };
    const m = r();
    if (m < .3) { /* no from */ } else if (m < .4) it.from = undefined; else if (m < .5) it.from = [];
    else it.from = Array.from({ length: 1 + Math.floor(r() * 3) }, () => {
      const f: any = { id: rid(), name: 'F' };
      const k = r();
      if (k < .45) { /* rp missing */ } else if (k < .6) f.rp = undefined; else if (k < .7) f.rp = null; else if (k < .8) f.rp = 0; else f.rp = pick([1, 2, 5]);
      return f;
    });
    items.push(it);
  }
  const history: any[] = r() < .35 ? [{ text: 'old', unit: 'g', cat: '', last: 1 }] : [];
  return { items, recipes, history };
}

function runBoth(sc: ReturnType<typeof scenario>) {
  const a = clone(sc), b = clone(sc);
  const ra = rec(), rb = rec();
  oldStartup({ items: a.items, recipes: a.recipes, itemHistory: a.history, adding: { recordHistory: ra.record } });
  seedHistory(b.items, b.recipes, b.history, rb.record);
  fillRecipePortions(b.items, b.recipes);
  return { a, b, ra, rb };
}

describe('startup clean-ups (new startup.ts vs the old code from app.ts)', () => {
  it('behave exactly like the old code in 4000 random scenarios', () => {
    const r = rng(20261130);
    for (let n = 0; n < 4000; n++) {
      const sc = scenario(r);
      const { a, b, ra, rb } = runBoth(sc);
      expect(rb.calls).toEqual(ra.calls);
      expect(b.items).toEqual(a.items);
      expect(b.recipes).toEqual(a.recipes);
      // undefined vs missing property must match too (the old code only ever sets rp)
      expect(JSON.stringify(b.items, (k, v) => (v === undefined ? '__u' : v))).toBe(JSON.stringify(a.items, (k, v) => (v === undefined ? '__u' : v)));
      if (sc.history.length) hit('history not empty (nothing seeded)'); else hit('history empty');
      if (!sc.history.length && ra.calls.length) hit('seeded');
      if (!sc.history.length && !ra.calls.length) hit('empty history, nothing to seed');
      if (!sc.history.length && sc.recipes.some((x: any) => x.items === undefined)) hit('recipe without items list');
      if (!sc.history.length && sc.recipes.some((x: any) => x.items && x.items.length)) hit('recipe ingredients seeded');
      sc.items.forEach((it: any) => (it.from || []).forEach((f: any, k: number) => {
        const after = b.items[sc.items.indexOf(it)].from[k];
        if (!('rp' in f) || f.rp === undefined) {
          if (sc.recipes.some((x: any) => x.id === f.id)) { hit('rp filled from the recipe'); if (after.rp !== undefined) hit('rp really set'); } else hit('rp missing, recipe gone');
        } else if (f.rp === null) hit('rp null kept'); else if (f.rp === 0) hit('rp 0 kept'); else hit('rp known kept');
      }));
      if (sc.items.some((it: any) => it.from === undefined || !('from' in it))) hit('item without from');
      if (sc.recipes.some((x: any, i: number) => sc.recipes.findIndex((y: any) => y.id === x.id) !== i)) hit('two recipes with the same id');
      if (sc.items.some((it: any) => (it.from || []).some((f: any) => typeof f.id === 'string' && sc.recipes.some((x: any) => x.id == f.id && x.id !== f.id)))) hit('id 1 vs "1" (strict match)');
    }
    for (const k of ['history empty', 'history not empty (nothing seeded)', 'seeded', 'empty history, nothing to seed', 'recipe without items list', 'recipe ingredients seeded', 'rp filled from the recipe', 'rp really set', 'rp missing, recipe gone', 'rp null kept', 'rp 0 kept', 'rp known kept', 'item without from', 'two recipes with the same id', 'id 1 vs "1" (strict match)']) {
      expect(COUNT[k] || 0).toBeGreaterThan(100);
    }
  }, 120000);
});
