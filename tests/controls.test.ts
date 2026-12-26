import { describe, it, expect, afterEach } from 'vitest';
import { createControls } from '../src/controls';
import { flipListLayout } from '../src/listview';
import { flipRecipeLayout } from '../src/recipeview';
import { lockUI } from '../src/ui';
import { El } from './helpers/fakepage';

const g = globalThis as any;
const real = { setTimeout: g.setTimeout, clearTimeout: g.clearTimeout };
afterEach(() => { delete g.document; delete g.window; Object.assign(g, real); try { g.localStorage.clear(); } catch (e) { /* none */ } });

const IDS = ['layoutSwitch', 'layoutBtnRow', 'recipeLayoutBtn', 'menuBtn', 'menu', 'fabbar', 'wipe', 'clear', 'uncheck', 'searchbar', 'other', 'openItem', 'addRecipeMenu', 'scanFile', 'themeDivider'];

let idCounter = 1000;
function clock() {
  let now = 0; const q: { t: number; id: number; fn: () => void }[] = [];
  return {
    setTimeout: (fn: () => void, ms: number) => { const id = ++idCounter; q.push({ t: now + (ms || 0), id, fn }); return id; },
    clear: (i: number) => { const k = q.findIndex((x) => x.id === i); if (k > -1) q.splice(k, 1); },
    advance(ms: number) { const end = now + ms; for (;;) { q.sort((a, b) => a.t - b.t || a.id - b.id); if (!q.length || q[0].t > end) break; const x = q.shift()!; now = x.t; x.fn(); } now = end; },
  };
}

function mini(opts: { n?: number; done?: number; recipes?: number; view?: string; search?: boolean; grid?: boolean; tile?: boolean } = {}) {
  const log: string[] = [], els: Record<string, El> = {}, clk = clock();
  for (const id of IDS) els[id] = new El(log, id);
  (els.menuBtn as any).closest = () => true; (els.menu as any).closest = () => true; (els.searchbar as any).closest = () => true; (els.other as any).closest = () => null;
  const docL: ((e: any) => void)[] = [];
  g.document = { getElementById: (id: string) => els[id], addEventListener: (_t: string, f: (e: any) => void) => { docL.push(f); }, documentElement: { classList: { add() { }, remove() { } } } };
  g.window = {}; g.setTimeout = clk.setTimeout; g.clearTimeout = clk.clear; g.localStorage.clear();
  const items: any[] = Array.from({ length: opts.n ?? 0 }, (_, i) => ({ id: 'i' + i, text: 'x', qty: 1, unit: 'g', done: i < (opts.done ?? 0) }));
  const recipes: any[] = Array.from({ length: opts.recipes ?? 0 }, (_, i) => ({ id: i, name: 'R', portions: 1, items: [] }));
  const st = { layoutMode: opts.grid ? 'grid' : 'list', recipeLayout: opts.tile ? 'tile' : 'card', searchOpen: !!opts.search, currentView: opts.view ?? 'list' };
  const calls: string[] = [];
  const api = createControls({ items, recipes, fabbar: els.fabbar as any, wipeBtn: els.wipe as any, clearBtn: els.clear as any, uncheckBtn: els.uncheck as any,
    openSearch: () => { calls.push('openSearch'); }, closeSearch: (c) => { calls.push('closeSearch ' + c); }, state: st as any });
  const layoutCtx: any = { state: st, LKEY: 'LK', syncLayoutBtn: api.syncLayoutBtn, render: () => calls.push('render') };
  const recipeLayoutCtx: any = { state: st, RLKEY: 'RLK', syncLayoutBtn: api.syncLayoutBtn, renderRecipes: () => calls.push('renderRecipes') };
  els.layoutSwitch.addEventListener('click', () => {
    if (st.currentView === 'recipes') flipRecipeLayout(recipeLayoutCtx);
    else flipListLayout(layoutCtx);
  });
  els.layoutBtnRow.addEventListener('click', () => flipListLayout(layoutCtx));
  els.recipeLayoutBtn.addEventListener('click', () => flipRecipeLayout(recipeLayoutCtx));
  return { els, api, st, items, recipes, calls, clk, doc: (target: El) => {
    const ev = { target, prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; } };
    docL.forEach((f) => f(ev)); return ev;
  }, hidden: () => ['wipe', 'clear', 'uncheck', 'menuBtn', 'layoutSwitch', 'layoutBtnRow', 'recipeLayoutBtn', 'menu'].map((i) => els[i].hidden) };
}

describe('the unified layout switch, the menu and syncClear', () => {
  it('on the Shopping list tab the buttons follow the number of items and of ticked-off items', () => {
    const none = mini({ n: 0, recipes: 2 }); none.api.syncClear();
    expect(none.hidden()).toEqual([true, true, true, true, true, true, false, false]);
    const one = mini({ n: 3, done: 0, recipes: 0 }); one.api.syncClear();
    expect(one.hidden()).toEqual([false, true, true, false, false, false, true, false]);
    const done1 = mini({ n: 3, done: 1 }); done1.api.syncClear(); expect([done1.els.clear.hidden, done1.els.uncheck.hidden]).toEqual([false, true]);
    const done2 = mini({ n: 3, done: 2 }); done2.api.syncClear(); expect([done2.els.clear.hidden, done2.els.uncheck.hidden]).toEqual([false, false]);
  });
  it('on the Recipes tab the hamburger opens the theme slider with the nested search', () => {
    const m = mini({ n: 3, done: 2, recipes: 1, view: 'recipes' }); m.els.fabbar.classes.add('menu-open'); m.api.syncClear();
    expect([m.els.menuBtn.hidden, m.els.menu.hidden, m.els.layoutSwitch.hidden, m.els.recipeLayoutBtn.hidden]).toEqual([false, false, false, false]);
    expect(m.els.fabbar.classes.has('menu-open')).toBe(true);   // the menu may stay open on Recipes
    const e = mini({ n: 3, recipes: 0, view: 'recipes', search: true }); e.els.fabbar.classes.add('menu-open'); e.api.syncClear();
    expect([e.els.menuBtn.hidden, e.els.layoutSwitch.hidden, e.els.recipeLayoutBtn.hidden]).toEqual([true, true, true]);
    expect(e.els.fabbar.classes.has('menu-open')).toBe(false);
    expect(e.calls).toEqual(['closeSearch false']);
  });
  it('keeps the theme slider in both menus and divides it from Shopping list actions only', () => {
    const list = mini({ n: 1, recipes: 1 }); list.api.syncClear();
    expect([list.els.menu.hidden, list.els.themeDivider.hidden]).toEqual([false, false]);
    const recipes = mini({ n: 1, recipes: 1, view: 'recipes' }); recipes.api.syncClear();
    expect([recipes.els.menu.hidden, recipes.els.themeDivider.hidden, recipes.els.wipe.hidden]).toEqual([false, true, true]);
  });
  it('an empty Shopping list hides the hamburger, closes the menu and an open search', () => {
    const m = mini({ n: 0, recipes: 3, search: true }); m.els.fabbar.classes.add('menu-open'); m.api.syncClear();
    expect([m.els.menuBtn.hidden, m.els.fabbar.classes.has('menu-open'), m.calls]).toEqual([true, false, ['closeSearch false']]);
  });
  it('the layout switch shows the current layout of the active view', () => {
    const m = mini({ grid: true, view: 'list' });
    expect([m.els.layoutSwitch.classes.has('grid'), m.els.layoutSwitch.attrs['aria-checked'], (m.els.layoutSwitch as any).title]).toEqual([true, 'true', 'Switch to list layout']);
    const l = mini({ grid: false, view: 'list' });
    expect([l.els.layoutSwitch.classes.has('grid'), l.els.layoutSwitch.attrs['aria-checked'], (l.els.layoutSwitch as any).title]).toEqual([false, 'false', 'Switch to grid layout']);
    const r = mini({ tile: true, view: 'recipes' });
    expect([r.els.layoutSwitch.classes.has('grid'), r.els.layoutSwitch.attrs['aria-checked'], (r.els.layoutSwitch as any).title]).toEqual([true, 'true', 'Switch to card layout']);
    const r2 = mini({ tile: false, view: 'recipes' });
    expect([r2.els.layoutSwitch.classes.has('grid'), r2.els.layoutSwitch.attrs['aria-checked'], (r2.els.layoutSwitch as any).title]).toEqual([false, 'false', 'Switch to tile layout']);
  });
  it('the layout switch flips the layout of the active view, remembers it and redraws', () => {
    const m = mini({ n: 1, view: 'list' });
    m.els.layoutSwitch.fire('click');
    expect([m.st.layoutMode, m.calls, localStorage.getItem('LK'), m.els.layoutSwitch.classes.has('grid')]).toEqual(['grid', ['render'], 'grid', true]);
    m.els.layoutSwitch.fire('click');
    expect([m.st.layoutMode, localStorage.getItem('LK'), m.calls.length]).toEqual(['list', 'list', 2]);
    const r = mini({ recipes: 1, view: 'recipes' });
    r.els.layoutSwitch.fire('click');
    expect([r.st.recipeLayout, r.calls, localStorage.getItem('RLK'), r.els.layoutSwitch.classes.has('grid')]).toEqual(['tile', ['renderRecipes'], 'tile', true]);
  });
  it('the desktop sort-row buttons still flip their respective layouts', () => {
    const m = mini({ n: 1, recipes: 1 });
    m.els.layoutBtnRow.fire('click');
    expect([m.st.layoutMode, m.calls, localStorage.getItem('LK')]).toEqual(['grid', ['render'], 'grid']);
    m.calls.length = 0;
    m.els.recipeLayoutBtn.fire('click');
    expect([m.st.recipeLayout, m.calls, localStorage.getItem('RLK')]).toEqual(['tile', ['renderRecipes'], 'tile']);
  });
  it('nothing flips while the screen is locked', () => {
    const m = mini({});
    lockUI(50);
    for (const b of ['layoutSwitch', 'layoutBtnRow', 'recipeLayoutBtn']) m.els[b].fire('click');
    expect([m.st.layoutMode, m.st.recipeLayout, m.calls, localStorage.getItem('LK'), localStorage.getItem('RLK')]).toEqual(['list', 'card', [], null, null]);
    m.clk.advance(50); m.els.layoutSwitch.fire('click'); expect(m.st.layoutMode).toBe('grid');
  });
  it('the menu button opens the menu with its nested search; tapping again closes both', () => {
    const m = mini({ n: 2 });
    m.els.menuBtn.fire('click');
    expect([m.els.fabbar.classes.has('menu-open'), m.els.menuBtn.attrs['aria-expanded'], m.calls]).toEqual([true, 'true', ['openSearch']]);
    m.st.searchOpen = true; m.els.fabbar.classes.add('searching'); m.calls.length = 0;
    m.els.menuBtn.fire('click');
    expect([m.els.fabbar.classes.has('menu-open'), m.els.fabbar.classes.has('searching'), m.els.menuBtn.attrs['aria-expanded'], m.calls]).toEqual([false, false, 'false', ['closeSearch true']]);
  });
  it('the menu button stays shut while the screen is locked for server animations', () => {
    const m = mini({ n: 2 });
    lockUI(50); m.els.menuBtn.fire('click');
    expect([m.els.fabbar.classes.has('menu-open'), m.calls]).toEqual([false, []]);
    m.clk.advance(50); m.els.menuBtn.fire('click'); expect(m.els.fabbar.classes.has('menu-open')).toBe(true);
    m.clk.advance(100000);
  });
  it('picking a menu entry closes the menu and the search; a click elsewhere closes them, a click on the menu, the hamburger or the search bar does not', () => {
    for (const b of ['wipe', 'clear', 'uncheck']) {
      const m = mini({ n: 2 }); m.els.menuBtn.fire('click'); m.st.searchOpen = true; m.calls.length = 0;
      m.els[b].fire('click');
      expect([b, m.els.fabbar.classes.has('menu-open'), m.calls]).toEqual([b, false, ['closeSearch true']]);
    }
    const m = mini({ n: 2 }); m.els.menuBtn.fire('click'); m.st.searchOpen = true; m.calls.length = 0;
    const ev = m.doc(m.els.other);
    expect(m.els.fabbar.classes.has('menu-open')).toBe(false); expect(m.els.menuBtn.attrs['aria-expanded']).toBe('false');
    expect([ev.prevented, ev.stopped, m.calls]).toEqual([true, true, ['closeSearch true']]);   // the outside tap dismisses instead of activating
    m.els.fabbar.classes.add('menu-open');
    m.doc(m.els.menu); m.doc(m.els.menuBtn); m.doc(m.els.searchbar); expect(m.els.fabbar.classes.has('menu-open')).toBe(true);
    m.doc(m.els.other); expect(m.els.fabbar.classes.has('menu-open')).toBe(false);
  });
  it('opens and closes the Add recipe menu on the Recipes tab without opening search', () => {
    const m = mini({ recipes: 1, view: 'recipes' });
    m.api.syncClear();
    expect(m.els.openItem.attrs['aria-haspopup']).toBe('true');
    m.api.toggleAddMenu();
    expect([m.els.fabbar.classes.has('menu-open'), m.els.fabbar.classes.has('add-menu-open'), m.els.openItem.attrs['aria-expanded'], m.calls]).toEqual([true, true, 'true', []]);
    m.api.toggleAddMenu();
    expect([m.els.fabbar.classes.has('menu-open'), m.els.fabbar.classes.has('add-menu-open'), m.els.openItem.attrs['aria-expanded']]).toEqual([false, false, 'false']);
  });
  it('keeps the Add recipe menu open for its own taps and dismisses it on an outside tap', () => {
    const m = mini({ recipes: 1, view: 'recipes' });
    (m.els.openItem as any).closest = () => true;
    (m.els.addRecipeMenu as any).closest = () => true;
    m.api.toggleAddMenu();
    m.doc(m.els.addRecipeMenu);
    expect(m.els.fabbar.classes.has('add-menu-open')).toBe(true);
    const ev = m.doc(m.els.other);
    expect(m.els.fabbar.classes.has('add-menu-open')).toBe(false);
    expect(m.els.openItem.attrs['aria-expanded']).toBe('false');
    expect([ev.prevented, ev.stopped]).toEqual([true, true]);
  });
  it('does not treat the photo input click as an outside tap', () => {
    const m = mini({ recipes: 1, view: 'recipes' });
    (m.els.scanFile as any).closest = (selector: string) => selector.includes('#scanFile') ? m.els.scanFile : null;
    m.api.toggleAddMenu();
    const ev = m.doc(m.els.scanFile);
    expect(m.els.fabbar.classes.has('add-menu-open')).toBe(true);
    expect([ev.prevented, ev.stopped]).toEqual([false, false]);
  });
  it('the module only shows and hides: it never changes the lists', () => {
    const m = mini({ n: 3, done: 2, recipes: 2 }); m.api.syncClear(); m.api.closeMenu(); expect([m.items.length, m.recipes.length, m.items.filter((x) => x.done).length]).toEqual([3, 2, 2]);
  });
});
