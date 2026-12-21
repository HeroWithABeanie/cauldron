import { describe, it, expect, afterEach } from 'vitest';
import { createSearch } from '../src/search';
import { openMenu } from '../src/menu';
import { lockUI } from '../src/ui';
import { El } from './helpers/fakepage';

const g = globalThis as any;
afterEach(() => { delete g.window; delete g.document; });

let timerIds = 0;
function clock() {
  let now = 0; const q: { t: number; id: number; fn: () => void }[] = [];
  return {
    setTimeout: (fn: () => void, ms: number) => { const id = ++timerIds; q.push({ t: now + (ms || 0), id, fn }); return id; },
    clear: (i: number) => { const k = q.findIndex((x) => x.id === i); if (k > -1) q.splice(k, 1); },
    advance(ms: number) { const end = now + ms; for (;;) { q.sort((a, b) => a.t - b.t || a.id - b.id); if (!q.length || q[0].t > end) break; const x = q.shift()!; now = x.t; x.fn(); } now = end; },
  };
}

function make() {
  const log: string[] = [], els: Record<string, El> = {}, clk = clock();
  for (const id of ['searchbar', 'searchPh', 'searchPhText', 'searchClose', 'menuBtn', 'openItemLabel', 'openItem', 'fabbar', 'input'])
    els[id] = new El(log, id);
  const input = els.input as any;
  input.blur = () => { log.push('input.blur'); };
  g.setTimeout = clk.setTimeout; g.clearTimeout = clk.clear;
  g.document = {
    getElementById: (id: string) => els[id] ?? null,
    documentElement: { classList: { add() { }, remove() { } } },
  };
  g.window = { matchMedia: () => ({ matches: false }), addEventListener: () => { } };
  const ctx: any = { state: { query: '', searchOpen: false, currentView: 'list' }, searchInput: input, fabbar: els.fabbar,
    applyListFilter: (a: boolean) => { log.push('applyListFilter ' + a); }, applyRecipeFilter: (a: boolean) => { log.push('applyRecipeFilter ' + a); } };
  const search = createSearch(ctx);
  return { log, els, clk, ctx, search, input };
}

describe('the search bar nested in the hamburger menu', () => {
  it('open shows the bar next to the hamburger without focusing the field, per view', () => {
    const { ctx, search, els, log } = make();
    search.open();
    expect(ctx.state.searchOpen).toBe(true);
    expect(els.fabbar.classes.has('searching')).toBe(true);
    expect(els.searchbar.hidden).toBe(false);
    expect(els.searchPhText.textContent).toBe('Search ingredients or items...');
    expect(log.some((l) => l.startsWith('input.focus'))).toBe(false);   // the keyboard waits for a tap
    search.open();   // a second open is a no-op
    expect(log.filter((l) => l === 'searchbar.hidden=false')).toHaveLength(1);
    const r = make(); r.ctx.state.currentView = 'recipes'; r.search.open();
    expect(r.els.searchPhText.textContent).toBe('Search recipes or ingredients...');
  });

  it('does not open while the page is locked for server animations', () => {
    const { ctx, search, clk } = make();
    lockUI(50); search.open();
    expect(ctx.state.searchOpen).toBe(false);
    clk.advance(50); search.open();
    expect(ctx.state.searchOpen).toBe(true);
  });

  it('the first keystroke hides the context menu so the filtered list can be tapped', () => {
    const { ctx, search, els, log, input } = make();
    openMenu(els.fabbar as any, els.menuBtn as any);   // what controls.openMenu does: menu first, then the nested search
    search.open();
    expect(els.fabbar.classes.has('menu-open')).toBe(true);
    input.value = 'mil'; els.input.fire('input');
    expect(ctx.state.query).toBe('mil');
    expect(log).toContain('applyListFilter true');
    expect(els.fabbar.classes.has('menu-open')).toBe(false);      // the context menu is hidden
    expect(els.fabbar.classes.has('searching')).toBe(true);        // the bar and the X stay
    expect(els.menuBtn.attrs['aria-expanded']).toBe('false');
    input.value = ''; els.input.fire('input');   // clearing the text does not bring the context menu back
    expect(ctx.state.query).toBe('');
    expect(els.fabbar.classes.has('menu-open')).toBe(false);
  });

  it('typing filters the recipes on the Recipes tab and needs no open menu', () => {
    const { ctx, search, els, log, input } = make();
    ctx.state.currentView = 'recipes'; search.open();
    input.value = 'pasta'; els.input.fire('input');
    expect(log).toContain('applyRecipeFilter true');
    expect(els.fabbar.classes.has('menu-open')).toBe(false);   // no menu was open: nothing to suspend
  });

  it('the bar x clears the text and the filter but keeps the bar open', () => {
    const { ctx, search, els, log, input } = make();
    openMenu(els.fabbar as any, els.menuBtn as any); search.open();
    input.value = 'mil'; els.input.fire('input');
    expect(ctx.state.query).toBe('mil');
    expect(els.fabbar.classes.has('menu-open')).toBe(false);   // typing hid the context menu
    log.length = 0;
    els.searchClose.fire('click');
    expect(input.value).toBe('');
    expect(ctx.state.query).toBe('');
    expect(ctx.state.searchOpen).toBe(true);
    expect(els.searchbar.hidden).toBe(false);
    expect(els.fabbar.classes.has('searching')).toBe(true);    // the bar and the X stay
    expect(els.fabbar.classes.has('menu-open')).toBe(false);   // clearing does not bring the context menu back
    expect(log).toContain('applyListFilter true');             // the filter is lifted
    expect(log.some((l) => l.startsWith('input.focus'))).toBe(true);
    expect(log).not.toContain('input.blur');
  });

  it('Escape only dismisses the keyboard; the text and the filter stay', () => {
    const { ctx, search, els, log, input } = make();
    search.open();
    input.value = 'mil'; els.input.fire('input');
    log.length = 0;
    els.input.fire('keydown', { key: 'Escape' });
    expect(log).toContain('input.blur');
    expect(ctx.state.searchOpen).toBe(true);
    expect(ctx.state.query).toBe('mil');
    expect(input.value).toBe('mil');
    els.input.fire('keydown', { key: 'a' });   // any other key is ignored
    expect(log.filter((l) => l === 'input.blur')).toHaveLength(1);
  });

  it('closing the menu closes the bar and clears the filter; closing twice is a no-op', () => {
    const { ctx, search, els, log, input } = make();
    openMenu(els.fabbar as any, els.menuBtn as any); search.open();
    input.value = 'mil'; els.input.fire('input');
    search.close(true);
    expect(ctx.state.searchOpen).toBe(false);
    expect(ctx.state.query).toBe('');
    expect(input.value).toBe('');
    expect(els.searchbar.hidden).toBe(true);
    expect(els.fabbar.classes.has('searching')).toBe(false);
    expect(log).toContain('applyListFilter true');   // the filter is reapplied with the empty query
    log.length = 0; search.close(true); expect(log).toEqual([]);
    const n = make(); n.search.open(); n.search.close(false);
    expect(n.log).toContain('applyListFilter false');
  });

  it('updateRow only changes the add button wording', () => {
    const { search, els } = make();
    search.updateRow('recipes'); expect(els.openItemLabel.textContent).toBe('Add recipe');
    search.updateRow('list'); expect(els.openItemLabel.textContent).toBe('Add item');
  });
});
