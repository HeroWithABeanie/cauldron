import { describe, it, expect, afterEach } from 'vitest';
import { rng, El } from './helpers/fakepage';
import { createRefreshLock } from '../src/pulltorefresh';
import { oldRefreshLock } from './reference/oldRefreshLock';

const g = globalThis as any;
afterEach(() => { delete g.document; });

// A fake page: the root element (class list) and a set of elements that match the selector, each with an inert flag.
function fakePage(count: number, startInert: boolean[]) {
  const log: string[] = [];
  const root = new El(log, 'root');
  const els = Array.from({ length: count }, (_, i) => {
    let v = !!startInert[i];
    return { id: 'e' + i, get inert() { return v; }, set inert(x: boolean) { v = x; log.push('e' + i + '.inert=' + x); } };
  });
  const asked: string[] = [];
  g.document = { documentElement: root, querySelectorAll: (sel: string) => { asked.push(sel); log.push('query'); return els; } };
  return { log, root, els, asked };
}
const calls = (log: string[]) => ({ closeOpenSwipe: () => { log.push('closeOpenSwipe'); }, closeMenu: () => { log.push('closeMenu'); } });

// ---- explicit behaviour (no old code involved) ----
describe('createRefreshLock', () => {
  const SEL = '.sort,#list,#recipes,.syncfoot,#menu,#menuBtn,#layoutToggle,#toastUndo';
  it('touches nothing when it is created', () => {
    const p = fakePage(2, [false, false]);
    createRefreshLock(calls(p.log));
    expect(p.log).toEqual([]);
  });
  it('lock on: marks the page, closes the swipe row and then the menu, makes every matching element inert', () => {
    const p = fakePage(2, [false, false]);
    createRefreshLock(calls(p.log))(true);
    expect(p.log).toEqual(['root.toggle ptrlock true', 'closeOpenSwipe', 'closeMenu', 'query', 'e0.inert=true', 'e1.inert=true']);
    expect(p.root.classes.has('ptrlock')).toBe(true);
    expect(p.els.map((e) => e.inert)).toEqual([true, true]);
  });
  it('lock off: removes the mark and the inert flags, and closes nothing', () => {
    const p = fakePage(2, [true, true]);
    p.root.classes.add('ptrlock');
    createRefreshLock(calls(p.log))(false);
    expect(p.log).toEqual(['root.toggle ptrlock false', 'query', 'e0.inert=false', 'e1.inert=false']);
    expect(p.root.classes.has('ptrlock')).toBe(false);
  });
  it('locks exactly the lists, sort chips, footer, menu, layout buttons and Undo (not the tabs, add buttons or search)', () => {
    const p = fakePage(0, []);
    createRefreshLock(calls(p.log))(true);
    expect(p.asked).toEqual([SEL]);
    expect(SEL.split(',')).toEqual(['.sort', '#list', '#recipes', '.syncfoot', '#menu', '#menuBtn', '#layoutToggle', '#toastUndo']);
  });
  it('looks the elements up again on every call (the page may have changed in between)', () => {
    const p = fakePage(1, [false]);
    const lock = createRefreshLock(calls(p.log)); lock(true); lock(false);
    expect(p.asked.length).toBe(2);
  });
  it('works without any matching element', () => {
    const p = fakePage(0, []);
    createRefreshLock(calls(p.log))(true);
    expect(p.log).toEqual(['root.toggle ptrlock true', 'closeOpenSwipe', 'closeMenu', 'query']);
  });
  it('locking twice closes the swipe row and the menu twice (nothing is remembered between calls)', () => {
    const p = fakePage(0, []);
    const lock = createRefreshLock(calls(p.log)); lock(true); lock(true);
    expect(p.log.filter((l) => l === 'closeMenu').length).toBe(2);
  });
});

// ---- random comparison with the old code ----
const COUNT: Record<string, number> = {};
const hit = (k: string) => { COUNT[k] = (COUNT[k] || 0) + 1; };

describe('createRefreshLock vs the old code from app.ts', () => {
  it('gives the same calls and page state in 1500 random scenarios', () => {
    const r = rng(777001);
    for (let n = 0; n < 1500; n++) {
      const count = r() < .25 ? 0 : 1 + Math.floor(r() * 6);
      const start = Array.from({ length: 7 }, () => r() < .5);
      const ops = Array.from({ length: 1 + Math.floor(r() * 7) }, () => r() < .5);
      const runWith = (make: (e: { closeOpenSwipe: () => void; closeMenu: () => void }) => (on: boolean) => void, counting: boolean) => {
        const p = fakePage(count, start);
        const lock = make(calls(p.log));
        for (const on of ops) {
          if (counting) { hit(on ? 'on' : 'off'); hit(count ? 'some-elements' : 'no-elements'); }
          lock(on);
        }
        return { log: p.log, classes: Array.from(p.root.classes), inert: p.els.map((e) => e.inert), asked: p.asked };
      };
      const a = runWith(createRefreshLock, true), b = runWith(oldRefreshLock, false);
      expect(a).toEqual(b);
    }
  }, 60000);
  it('reached every branch often enough', () => {
    for (const k of ['on', 'off', 'some-elements', 'no-elements']) expect(COUNT[k] || 0).toBeGreaterThan(100);
  });
});
