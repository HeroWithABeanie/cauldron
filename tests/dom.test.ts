import { describe, it, expect, afterEach } from 'vitest';
import { byId } from '../src/dom';

const g = globalThis as any;
afterEach(() => { delete g.document; });

function rng(seed: number) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** A fake page that only knows getElementById and writes every question into a log. A Map is used (not an object) so that ids like "constructor" are not found by accident. */
function fakePage(els: Map<string, object>, log: string[]) {
  return { getElementById(id: string) { log.push(id); return els.has(id) ? els.get(id)! : null; } };
}

/** An element that fails the test when anything reads or writes one of its properties. */
function untouchable(): object {
  return new Proxy({}, {
    get() { throw new Error('the element was touched (get)'); },
    set() { throw new Error('the element was touched (set)'); },
    has() { throw new Error('the element was touched (has)'); },
  });
}

function thrown(fn: () => unknown): Error | null { try { fn(); } catch (e) { return e as Error; } return null; }

describe('byId: what it promises', () => {
  it('returns the very element the page gives for that id', () => {
    const el = { tag: 'dialog' }; const log: string[] = [];
    g.document = fakePage(new Map([['dlgItem', el]]), log);
    expect(byId('dlgItem')).toBe(el);
  });
  it('asks the page once, with exactly that id', () => {
    const log: string[] = [];
    g.document = fakePage(new Map([['qty', {}]]), log);
    byId('qty');
    expect(log).toEqual(['qty']);
  });
  it('does not read or change anything on the element it returns', () => {
    const el = untouchable();
    g.document = fakePage(new Map([['x', el]]), []);
    expect(byId('x')).toBe(el);
  });
  it('fails with the id in the message when the page has no such element', () => {
    g.document = fakePage(new Map(), []);
    const e = thrown(() => byId('nope'));
    expect(e).not.toBeNull();
    expect(e!.name).toBe('Error');
    expect(e!.message).toBe('Missing element #nope');
  });
  it('treats an empty id, an id with spaces and names like "constructor" as missing when the page has none', () => {
    g.document = fakePage(new Map([['a', {}]]), []);
    for (const id of ['', ' a', 'a ', 'constructor', '__proto__', 'toString']) {
      const e = thrown(() => byId(id));
      expect(e === null).toBe(false);
      expect(e!.message).toBe('Missing element #' + id);
    }
  });
  it('can be called again after a failure and after another call', () => {
    const el = {}; const els = new Map<string, object>();
    g.document = fakePage(els, []);
    expect(thrown(() => byId('late'))).not.toBeNull();
    els.set('late', el);                         // the element arrives later
    expect(byId('late')).toBe(el);
    expect(byId('late')).toBe(el);
  });
});

describe('byId: random comparison with the old direct document.getElementById call', () => {
  it('same element where the old call found one, a failure naming the id where the old call gave null', () => {
    const rand = rng(20261129);
    const hits = { found: 0, missing: 0, emptyId: 0, caseDiffers: 0, manyElements: 0 };
    for (let run = 0; run < 400; run++) {
      const n = Math.floor(rand() * 12);
      const els = new Map<string, object>();
      for (let i = 0; i < n; i++) els.set('id' + Math.floor(rand() * 20) + (rand() < .3 ? 'X' : ''), { n: i });
      if (rand() < .1) els.set('', { empty: true });
      const log: string[] = [];
      g.document = fakePage(els, log);
      for (let q = 0; q < 6; q++) {
        const id = rand() < .08 ? '' : 'id' + Math.floor(rand() * 20) + (rand() < .3 ? 'X' : (rand() < .2 ? 'x' : ''));
        const old = g.document.getElementById(id);   // the old code
        log.length = 0;
        const e = thrown(() => byId(id));
        if (old) { hits.found++; expect(e).toBeNull(); expect(byId(id)).toBe(old); }
        else { hits.missing++; expect(e === null).toBe(false); expect(e!.message).toBe('Missing element #' + id); }
        if (id === '') hits.emptyId++;
        if (id.endsWith('x')) hits.caseDiffers++;
        if (n >= 8) hits.manyElements++;
        expect(log.length).toBeGreaterThan(0);
        expect(log[0]).toBe(id);
      }
    }
    for (const k of Object.keys(hits) as (keyof typeof hits)[]) expect(hits[k]).toBeGreaterThan(100);
  });
});
