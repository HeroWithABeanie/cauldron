import { describe, it, expect, afterEach } from 'vitest';
import { qtyText, fitRTiles, tileFitName, watchGridWidth, TILE_START, TILE_LIMITS } from '../src/tiles';
import { hyphenBreak, cutLength } from '../src/names';
import { fitRTiles as oldFitRTiles } from './reference/oldHelpers';

const g = globalThis as any;
afterEach(() => { delete g.window; delete g.document; });

describe('qtyText', () => {
  it('is empty without a quantity', () => {
    expect(qtyText({ qty: 0, unit: 'pack' })).toBe('');
    expect(qtyText({ unit: 'pack' })).toBe('');
  });
  it('joins quantity and unit with a non-breaking space', () => {
    expect(qtyText({ qty: 500, unit: 'ml' })).toBe('500\u00a0ml');
  });
  it('uses the singular for 1 and the plural otherwise', () => {
    expect(qtyText({ qty: 1, unit: 'pack' })).toBe('1\u00a0pack');
    expect(qtyText({ qty: 2, unit: 'pack' })).toBe('2\u00a0packs');
    expect(qtyText({ qty: 1, unit: 'pcs' })).toBe('1\u00a0pc');
  });
  it('keeps a blank unit as is', () => {
    expect(qtyText({ qty: 3, unit: '' })).toBe('3\u00a0');
  });
});

// ---- fitRTiles: recipe tile names are fitted like list tiles; computers allow one more line ----
function fakeName(o: { offsetWidth: number; scrollWidth: number; clientWidth: number; scrollHeight: number; boxH: number }) {
  return { offsetWidth: o.offsetWidth, scrollWidth: o.scrollWidth, clientWidth: o.clientWidth, scrollHeight: o.scrollHeight, parentNode: { clientHeight: o.boxH }, style: { cssText: '', fontSize: '' } };
}
function setup(desk: boolean, els: any[]) {
  g.window = { matchMedia: (q: string) => ({ matches: desk && q === '(hover:hover) and (pointer:fine)' }) };
  g.document = { querySelectorAll: (sel: string) => { if (sel !== '.rtile .rname') throw new Error('wrong selector ' + sel); return els; } };
}

describe('tileFitName', () => {
  it('starts at 24px for list tiles and keeps a short name at that size', () => {
    expect(TILE_START.list).toBe(24);
    const a = fakeName({ offsetWidth: 100, scrollWidth: 50, clientWidth: 100, scrollHeight: 34, boxH: 90 });
    tileFitName(a as any);
    expect(a.style.cssText).toBe('max-height:90px;font-size:24px;');
  });
  it('shrinks a long name in steps of 0.5px until it fits', () => {
    const a = fakeName({ offsetWidth: 100, scrollWidth: 150, clientWidth: 100, scrollHeight: 34, boxH: 90 });
    let n = 0; Object.defineProperty(a, 'scrollWidth', { get: () => (n++ < 6 ? 150 : 50) });
    tileFitName(a as any);
    expect(a.style.fontSize).toBe('21px');
  });
});

describe('watchGridWidth', () => {
  function fakeObserver() {
    const cbs: Array<() => void> = [];
    g.ResizeObserver = class { constructor(cb: () => void) { cbs.push(cb); } observe() {} };
    return cbs;
  }
  afterEach(() => { delete g.ResizeObserver; });
  it('calls back only when the width really changed', () => {
    const cbs = fakeObserver(); const el: any = { clientWidth: 300 }; let calls = 0;
    watchGridWidth([el], () => calls++);
    cbs[0](); expect(calls).toBe(0);
    el.clientWidth = 285; cbs[0](); expect(calls).toBe(1);
    cbs[0](); expect(calls).toBe(1);
    el.clientWidth = 300; cbs[0](); expect(calls).toBe(2);
  });
  it('watches every element on its own', () => {
    const cbs = fakeObserver(); const a: any = { clientWidth: 100 }, b: any = { clientWidth: 100 }; let calls = 0;
    watchGridWidth([a, b], () => calls++);
    b.clientWidth = 90; cbs[0](); expect(calls).toBe(0);
    cbs[1](); expect(calls).toBe(1);
  });
  it('does nothing where ResizeObserver does not exist', () => {
    delete g.ResizeObserver;
    expect(() => watchGridWidth([{ clientWidth: 1 } as any], () => {})).not.toThrow();
  });
});

describe('tile name limits', () => {
  it('has the agreed limits', () => {
    expect(TILE_LIMITS).toEqual({ min: 15, hyphenAfter: 10, splitUpTo: 13, splitAt: 6, cutAbove: 36, keep: 33 });
  });
  it('never shrinks below the minimum', () => {
    const a = fakeName({ offsetWidth: 100, scrollWidth: 150, clientWidth: 100, scrollHeight: 34, boxH: 90 });
    tileFitName(a as any);
    expect(a.style.fontSize).toBe('15px');
  });
  it('never breaks a word of up to 10 characters', () => {
    expect(hyphenBreak(4, 10, 13, 6)).toBe(0);
    expect(hyphenBreak(10, 10, 13, 6)).toBe(0);
  });
  it('breaks a word of 11 to 13 characters after 6', () => {
    expect(hyphenBreak(11, 10, 13, 6)).toBe(6);
    expect(hyphenBreak(12, 10, 13, 6)).toBe(6);
    expect(hyphenBreak(13, 10, 13, 6)).toBe(6);
  });
  it('gives a longer word 10 characters on the first line', () => {
    expect(hyphenBreak(14, 10, 13, 6)).toBe(10);
    expect(hyphenBreak(22, 10, 13, 6)).toBe(10);
  });
  it('shortens to 33 characters and never ends on a space', () => {
    const t = 'Spaghetti Bolognese with extra parmesan and basil';
    expect(t.length).toBe(49);
    expect(cutLength(t, 33)).toBe(33);
    expect(cutLength('x'.repeat(32) + ' yyyy', 33)).toBe(32);
    expect(cutLength('short', 33)).toBe(5);
  });
});

describe('fitRTiles', () => {
  it('starts at 25.6px on phones and 28px on computers', () => {
    const fits = { offsetWidth: 100, scrollWidth: 50, clientWidth: 100, scrollHeight: 20, boxH: 80 };
    const a = fakeName(fits); setup(false, [a]); fitRTiles();
    expect(a.style.cssText).toBe('max-height:80px;font-size:25.6px;');
    const b = fakeName(fits); setup(true, [b]); fitRTiles();
    expect(b.style.cssText).toBe('max-height:80px;font-size:28px;');
  });
  it('skips names that are not visible', () => {
    const a = fakeName({ offsetWidth: 0, scrollWidth: 50, clientWidth: 100, scrollHeight: 20, boxH: 80 });
    setup(false, [a]); fitRTiles();
    expect(a.style.cssText).toBe('');
  });
  it('shrinks and cuts off long names exactly like the old code (random sizes)', () => {
    let seed = 99; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let k = 0; k < 300; k++) {
      const spec = Array.from({ length: 1 + Math.floor(rnd() * 4) }, () => ({
        offsetWidth: rnd() < .15 ? 0 : 100, scrollWidth: Math.floor(rnd() * 400), clientWidth: 60 + Math.floor(rnd() * 100),
        scrollHeight: Math.floor(rnd() * 160), boxH: 30 + Math.floor(rnd() * 90),
      }));
      const desk = rnd() < .5;
      const a = spec.map(fakeName), b = spec.map(fakeName);
      setup(desk, a); oldFitRTiles();
      setup(desk, b); fitRTiles();
      expect(b.map((x) => x.style)).toEqual(a.map((x) => x.style));
    }
  });
});
