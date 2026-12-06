import { describe, it, expect, afterEach } from 'vitest';
import { nameCandidates, brandCandidates, makeSuggest } from '../src/suggest';
import { oldNameCandidates } from './reference/oldSuggest';

const li = (text: string, extra: any = {}) => ({ id: text, text, qty: 1, unit: 'pcs', done: false, ...extra });
const rec = (name: string, texts: string[]) => ({ id: name, name, portions: 2, items: texts.map((t) => ({ text: t, qty: 1, unit: 'g', cat: 'Dairy' })) });
const hist = (text: string) => ({ text, unit: 'pcs', cat: '', last: 1 });
const names = (l: any[]) => l.map((x) => x.name);

describe('nameCandidates', () => {
  it('finds names containing the text, those starting with it first, then A to Z', () => {
    const r = nameCandidates('ap', undefined, [li('Pineapple'), li('Apple')] as any, [], [hist('Grape'), hist('Apricot')] as any);
    expect(names(r)).toEqual(['Apple', 'Apricot', 'Grape', 'Pineapple']);
  });
  it('reports where a name comes from, the list winning over recipes and history', () => {
    const r = nameCandidates('milk', undefined, [li('Milk')] as any, [rec('R', ['milk', 'milk chocolate'])] as any, [hist('MILK'), hist('Oat milk')] as any);
    expect(r.map((x) => [x.name, x.src])).toEqual([['Milk', 'list'], ['milk chocolate', 'recipe'], ['Oat milk', 'history']]);
  });
  it('keeps the first spelling when two non-list sources differ only in case', () => {
    const r = nameCandidates('egg', undefined, [], [rec('R', ['Egg'])] as any, [hist('egg')] as any);
    expect(r).toEqual([{ name: 'Egg', src: 'recipe', unit: 'g', cat: 'Dairy' }]);
  });
  it('respects the limit', () => {
    const l = ['aa', 'ab', 'ac', 'ad'].map((t) => li(t));
    expect(names(nameCandidates('a', 2, l as any, [], []))).toEqual(['aa', 'ab']);
  });
  it('returns nothing when nothing matches', () => expect(nameCandidates('zzz', undefined, [li('a')] as any, [], [])).toEqual([]));
});

describe('brandCandidates', () => {
  it('finds only brands that start with the text (not ones that merely contain it), A to Z', () => {
    const r = brandCandidates('ar', undefined, [li('Milk', { brand: 'Arla' }), li('Oats', { brand: 'Quaker' }), li('Rice', { brand: 'Barilla' })] as any, [], []);
    expect(names(r)).toEqual(['Arla']);
  });
  it('every extra letter narrows the list: "a" finds Alpro and Arla but not Barilla, "al" only Alpro', () => {
    const l = [li('Milk', { brand: 'Arla' }), li('Oat drink', { brand: 'Alpro' }), li('Rice', { brand: 'Barilla' })] as any;
    expect(names(brandCandidates('a', undefined, l, [], []))).toEqual(['Alpro', 'Arla']);
    expect(names(brandCandidates('al', undefined, l, [], []))).toEqual(['Alpro']);
    expect(names(brandCandidates('alx', undefined, l, [], []))).toEqual([]);
  });
  it('takes brands from the list and from recipes, without a source', () => {
    const r = brandCandidates('a', undefined, [li('Milk', { brand: 'Arla' })] as any, [{ id: 'r', name: 'R', portions: 2, items: [{ text: 'Pasta', brand: 'Alpro', qty: 1, unit: 'g' }] }] as any, []);
    expect(r).toEqual([{ name: 'Alpro' }, { name: 'Arla' }]);
  });
  it('lists a brand once, however it is spelled, the list spelling winning', () => {
    const r = brandCandidates('arla', undefined, [li('Milk', { brand: 'Arla' })] as any, [{ id: 'r', name: 'R', portions: 2, items: [{ text: 'Cream', brand: 'ARLA', qty: 1, unit: 'g' }] }] as any, []);
    expect(names(r)).toEqual(['Arla']);
  });
  it('ignores items without a brand and blank brands', () => {
    expect(brandCandidates('a', undefined, [li('Apple'), li('Pear', { brand: '  ' })] as any, [], [])).toEqual([]);
  });
  it('also takes the brands remembered in the history, listed once next to the same brand from the list', () => {
    const h = [{ text: 'Milk', unit: 'l', cat: '', last: 1, brands: ['Alpro', 'arla'] }, { text: 'Tea', unit: '', cat: '', last: 1 }];
    const r = brandCandidates('a', undefined, [li('Milk', { brand: 'Arla' })] as any, [], h as any);
    expect(r).toEqual([{ name: 'Alpro' }, { name: 'Arla' }]);
    expect(brandCandidates('zz', undefined, [], [], h as any)).toEqual([]);
  });
  it('respects the limit', () => {
    const l = ['Aa', 'Ab', 'Ac'].map((b) => li('x' + b, { brand: b }));
    expect(names(brandCandidates('a', 2, l as any, [], []))).toEqual(['Aa', 'Ab']);
  });
});

function rng(seed: number) { let s = seed; return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; }
describe('old app.js nameCandidates vs suggest.ts (random)', () => {
  it('gives identical results', () => {
    const rnd = rng(11);
    const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
    const words = ['Apple', 'apple', 'Äpfel', 'milk', 'Milk', 'oat milk', 'rice', 'egg', 'Egg', 'flour', 'constructor', 'toString', 'Bean'];
    for (let n = 0; n < 400; n++) {
      const items = Array.from({ length: Math.floor(rnd() * 6) }, () => li(pick(words), { cat: rnd() < 0.5 ? 'Dairy' : undefined }));
      const recipes = Array.from({ length: Math.floor(rnd() * 4) }, (_, i) => rec('R' + i, Array.from({ length: Math.floor(rnd() * 4) }, () => pick(words))));
      const history = Array.from({ length: Math.floor(rnd() * 6) }, () => hist(pick(words)));
      for (const q of ['a', 'm', 'milk', 'e', 'con', 'to', 'zz', 'ä']) {
        for (const limit of [undefined, 3]) {
          expect(nameCandidates(q, limit, items as any, recipes as any, history as any)).toEqual(oldNameCandidates(q, limit, items, recipes, history));
        }
      }
    }
  });
});

class FakeEl {
  value = ''; hidden = false; className = ''; type = ''; textContent = ''; parentNode: any = null; style: any = {};
  children: FakeEl[] = []; listeners: Record<string, ((ev: any) => void)[]> = {};
  classList = { add() { }, remove() { }, toggle() { } };
  _x: any;
  set innerHTML(_v: string) { this.children = []; }
  get innerHTML() { return ''; }
  addEventListener(t: string, f: (ev: any) => void) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  appendChild(c: FakeEl) { this.children.push(c); return c; }
  setAttribute() { }
  contains(n: unknown) { return this.children.includes(n as FakeEl); }
  querySelector() { return null; }
  querySelectorAll() { return this.children; }
  getBoundingClientRect() { return { top: 0 }; }
  fire(t: string, ev: any = {}) { (this.listeners[t] || []).forEach((f) => f(ev)); }
}

describe('makeSuggest: brand suggestions', () => {
  const g = globalThis as any;
  afterEach(() => { delete g.window; delete g.document; });

  it('shows a brand without a source label, and picking it fills only the brand', () => {
    g.window = { innerHeight: 800, addEventListener() { }, visualViewport: undefined };
    g.document = { createElement: () => new FakeEl(), addEventListener() { } };
    const inp = new FakeEl(), box = new FakeEl();
    inp.parentNode = new FakeEl();
    const qty = { value: 1 as unknown, focus: () => { throw new Error('must not move focus'); } };
    makeSuggest(inp as any, box as any, null, qty as any, null, (q) => brandCandidates(q, undefined, [li('Milk', { brand: 'Arla' })] as any, [], []));
    inp.value = 'ar'; inp.fire('input');
    expect(box.children.length).toBe(1);
    expect(box.children[0].children.length).toBe(1);
    box.children[0].fire('click');
    expect(inp.value).toBe('Arla');
    expect(box.hidden).toBe(true);
  });
});

describe('makeSuggest: the category when a suggestion is picked', () => {
  const g = globalThis as any;
  afterEach(() => { delete g.window; delete g.document; });

  function setup(cat: string, found: { name: string; cat?: string }, overwriteCat?: boolean) {
    g.window = { innerHeight: 800, addEventListener() { }, visualViewport: undefined };
    g.document = { createElement: () => new FakeEl(), addEventListener() { } };
    const inp = new FakeEl(), box = new FakeEl(), qty = new FakeEl(), catSel = { value: cat };
    inp.parentNode = new FakeEl();
    makeSuggest(inp as any, box as any, null, qty as any, catSel, () => [{ ...found, src: 'list' as const }], overwriteCat);
    return { inp, box, catSel };
  }
  /** Types text into the name field so the suggestions open. */
  function type(s: ReturnType<typeof setup>, text: string) { s.inp.value = text; s.inp.fire('input'); }

  it('with overwriteCat, picking a suggestion replaces the category with that of the picked item', () => {
    const s = setup('Dairy', { name: 'Orange juice', cat: 'Drinks' }, true);
    type(s, 'orange');
    s.box.children[0].fire('click');
    expect(s.inp.value).toBe('Orange juice');
    expect(s.catSel.value).toBe('Drinks');
  });

  it('with overwriteCat, a picked item without a category keeps the current one', () => {
    const s = setup('Dairy', { name: 'Orange juice' }, true);
    type(s, 'orange');
    s.box.children[0].fire('click');
    expect(s.inp.value).toBe('Orange juice');
    expect(s.catSel.value).toBe('Dairy');
  });

  it('with overwriteCat, typing a known name without picking it leaves the category alone', () => {
    const s = setup('Dairy', { name: 'Orange juice', cat: 'Drinks' }, true);
    type(s, 'Orange juice');
    expect(s.box.children.length).toBe(1);
    expect(s.catSel.value).toBe('Dairy');
  });

  it('without overwriteCat, the category is only filled when it is empty', () => {
    const kept = setup('Dairy', { name: 'Orange juice', cat: 'Drinks' });
    type(kept, 'orange'); kept.box.children[0].fire('click');
    expect(kept.catSel.value).toBe('Dairy');
    const filled = setup('', { name: 'Orange juice', cat: 'Drinks' });
    type(filled, 'orange'); filled.box.children[0].fire('click');
    expect(filled.catSel.value).toBe('Drinks');
  });
});
