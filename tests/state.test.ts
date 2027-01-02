(global as any).__realSetTimeout = (global as any).__realSetTimeout || setTimeout;
import { describe, it, expect, afterEach } from 'vitest';
import { loadState, LKEY, RLKEY, RSORT_KEY } from '../src/state';
import { RORDER } from '../src/chips';
import { SORT_KEY } from '../src/listsort';
import { rng } from './helpers/fakepage';
import { makeOldState } from './reference/oldState';

const g = globalThis as any;
const realStorage = g.localStorage;
afterEach(() => { g.localStorage = realStorage; });

// A localStorage with the given content. blocked lists the keys whose getItem throws; gone = a localStorage object without getItem (calling it is a TypeError).
function storage(stored: Record<string, string | null>, blocked: string[], gone: boolean, log: string[]) {
  if (gone) { g.localStorage = {}; return; }
  g.localStorage = {
    getItem(k: string) { log.push(k); if (blocked.includes(k)) throw new Error('blocked'); return Object.prototype.hasOwnProperty.call(stored, k) ? stored[k] : null; },
    setItem() { throw new Error('state.ts must never write'); },
  };
}

describe('state: what is saved is read the way app.js read it', () => {
  it('the keys are the ones the app has always used', () => {
    expect(LKEY).toBe('shopping-list-layout');
    expect(RLKEY).toBe('shopping-list-recipe-layout');
    expect(RSORT_KEY).toBe('shopping-list-rsort');
    expect(SORT_KEY).toBe('shopping-list-sort');
  });

  it('starts with nothing saved: rows, cards, recipe sort A to Z, list sort by recipe, Shopping list tab, no search, no filter', () => {
    storage({}, [], false, []);
    expect(loadState()).toEqual({ layoutMode: 'list', recipeLayout: 'card', sortMode: 'recipe', rsort: 'az', currentView: 'list', sliding: false, query: '', searchOpen: false, cuisineFilter: [] });
  });

  it('takes the saved layouts and sorts', () => {
    storage({ [LKEY]: 'grid', [RLKEY]: 'tile', [RSORT_KEY]: 'iu', [SORT_KEY]: 'cat' }, [], false, []);
    const s = loadState();
    expect([s.layoutMode, s.recipeLayout, s.rsort, s.sortMode]).toEqual(['grid', 'tile', 'iu', 'cat']);
    expect([s.currentView, s.sliding, s.query, s.searchOpen]).toEqual(['list', false, '', false]);
  });

  it('every Recipes sort that the chips can save is accepted', () => {
    RORDER.forEach((r) => { storage({ [RSORT_KEY]: r }, [], false, []); expect(loadState().rsort).toBe(r); });
    expect(RORDER).toEqual(['az', 'za', 'pu', 'pd', 'iu', 'id']);
  });

  it('values that are not valid are ignored, and the check is exact (case, spaces)', () => {
    storage({ [LKEY]: 'Grid', [RLKEY]: ' tile', [RSORT_KEY]: 'AZ', [SORT_KEY]: 'recipe ' }, [], false, []);
    const s = loadState();
    expect([s.layoutMode, s.recipeLayout, s.rsort, s.sortMode]).toEqual(['list', 'card', 'az', 'recipe']);
    storage({ [LKEY]: 'list', [RLKEY]: 'card', [RSORT_KEY]: 'recipe' }, [], false, []);
    expect([loadState().layoutMode, loadState().recipeLayout, loadState().rsort]).toEqual(['list', 'card', 'az']);
    storage({ [RSORT_KEY]: 'length' }, [], false, []);
    expect(loadState().rsort).toBe('az');
  });

  it('a blocked or missing storage keeps every default, and each choice is read on its own', () => {
    storage({}, [], true, []);
    expect(loadState()).toEqual({ layoutMode: 'list', recipeLayout: 'card', sortMode: 'recipe', rsort: 'az', currentView: 'list', sliding: false, query: '', searchOpen: false, cuisineFilter: [] });
    storage({ [LKEY]: 'grid', [RLKEY]: 'tile', [RSORT_KEY]: 'pd' }, [RLKEY], false, []);
    const s = loadState();
    expect([s.layoutMode, s.recipeLayout, s.rsort]).toEqual(['grid', 'card', 'pd']);
    storage({ [LKEY]: 'grid', [RLKEY]: 'tile', [RSORT_KEY]: 'pd' }, [LKEY, RSORT_KEY], false, []);
    const t = loadState();
    expect([t.layoutMode, t.recipeLayout, t.rsort]).toEqual(['list', 'tile', 'az']);
  });

  it('reads the four saved choices once each, in the old order, and never writes', () => {
    const log: string[] = [];
    storage({}, [], false, log);
    loadState();
    expect(log).toEqual([SORT_KEY, LKEY, RLKEY, RSORT_KEY]);
  });

  it('every call gives a new object, so one state never leaks into another', () => {
    storage({}, [], false, []);
    const a = loadState(), b = loadState();
    a.query = 'milk'; a.searchOpen = true; a.currentView = 'recipes'; a.sliding = true; a.layoutMode = 'grid';
    expect([b.query, b.searchOpen, b.currentView, b.sliding, b.layoutMode]).toEqual(['', false, 'list', false, 'list']);
  });
});

// ---- random comparison with a verbatim copy of the old code (tests/reference/oldState.ts) ----
const POOL = {
  layout: ['grid', 'list', 'Grid', '', null, 'x', ' grid', 'grid'],
  rlayout: ['tile', 'card', 'Tile', '', null, 'x', 'tile ', 'tile'],
  rsort: [...RORDER, ...RORDER, 'recipe', 'cat', '', 'x', null, 'AZ', 'length', 'toString'],
  sort: ['az', 'za', 'cat', 'recipe', 'x', null, 'Az', ''],
};

describe('state: random comparison with the old app.js code', () => {
  it('gives the same values, reads the same keys in the same order, and every branch is reached', () => {
    const r = rng(20261128);
    const pick = <T,>(a: T[]): T => a[Math.floor(r() * a.length)];
    const hit: Record<string, number> = {};
    const count = (k: string) => { hit[k] = (hit[k] || 0) + 1; };
    for (let i = 0; i < 6000; i++) {
      const stored: Record<string, string | null> = {};
      const l = pick(POOL.layout), rl = pick(POOL.rlayout), rs = pick(POOL.rsort), so = pick(POOL.sort);
      if (l !== null) stored[LKEY] = l; if (rl !== null) stored[RLKEY] = rl; if (rs !== null) stored[RSORT_KEY] = rs; if (so !== null) stored[SORT_KEY] = so;
      const gone = r() < 0.05;
      const blocked = [LKEY, RLKEY, RSORT_KEY, SORT_KEY].filter(() => r() < 0.12);
      const logOld: string[] = [], logNew: string[] = [];
      storage(stored, blocked, gone, logOld); const o = makeOldState();
      storage(stored, blocked, gone, logNew); const n = loadState();
      expect(n).toEqual({ layoutMode: o.layoutMode, recipeLayout: o.recipeLayout, sortMode: o.sortMode, rsort: o.rsort, currentView: o.currentView, sliding: o.sliding, query: o.query, searchOpen: o.searchOpen, cuisineFilter: [] });
      expect(logNew).toEqual(logOld);
      expect([LKEY, RLKEY]).toEqual([o.LKEY, o.RLKEY]);
      // coverage: what happened to each saved choice
      if (gone) count('storage gone');
      else {
        count('layout ' + (blocked.includes(LKEY) ? 'blocked' : l === 'grid' ? 'grid' : 'invalid-or-empty'));
        count('recipe layout ' + (blocked.includes(RLKEY) ? 'blocked' : rl === 'tile' ? 'tile' : 'invalid-or-empty'));
        count('rsort ' + (blocked.includes(RSORT_KEY) ? 'blocked' : rs === null ? 'empty' : RORDER.includes(rs) ? 'valid ' + rs : 'invalid'));
        count('sort ' + (blocked.includes(SORT_KEY) ? 'blocked' : so === 'az' || so === 'za' || so === 'cat' ? 'valid ' + so : 'invalid-or-empty'));
      }
    }
    const must = ['storage gone', 'layout blocked', 'layout grid', 'layout invalid-or-empty', 'recipe layout blocked', 'recipe layout tile', 'recipe layout invalid-or-empty',
      'rsort blocked', 'rsort empty', 'rsort invalid', 'sort blocked', 'sort valid az', 'sort valid za', 'sort valid cat', 'sort invalid-or-empty', ...RORDER.map((x) => 'rsort valid ' + x)];
    must.forEach((k) => { if (!((hit[k] || 0) > 100)) throw new Error('branch too rare: ' + k + ' = ' + (hit[k] || 0)); });
    expect(Object.keys(hit).length).toBeGreaterThan(14);
  }, 120000);
});
