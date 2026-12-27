// The search bar nested in the hamburger menu: opening the menu opens the bar to the left of the hamburger button (the field is not
// focused, so the keyboard waits for a tap), the first keystroke or the keyboard opening hides the menu's context menu so the filtered list can be tapped,
// and closing the menu closes the bar and clears the filter. The bar's own x clears the text so you can start over; Escape only
// dismisses the keyboard. `query` and `searchOpen` live in the shared state object (state.ts; the filters, the menu and the tabs
// read them too); they come in through ctx.state, which is also where this module writes them.
import { uiLocked } from './ui';
import { createSearchHint } from './searchph';
import { suspendMenu } from './menu';
import type { AppState } from './state';

export interface SearchCtx {
  readonly state: Pick<AppState, 'query' | 'searchOpen' | 'currentView'>;
  readonly searchInput: HTMLInputElement;
  readonly fabbar: HTMLElement;
  applyListFilter(animate: boolean): void;
  applyRecipeFilter(animate: boolean): void;
}

export interface Search {
  /** The bar appears next to the hamburger when the menu opens. */
  open(): void;
  /** Closing the menu: the bar collapses and the filter is cleared. */
  close(animate: boolean): void;
  /** The bar's x: clears the text and the filter; the bar stays open. */
  clear(): void;
  /** The wording of the add button of the new view ('list' or 'recipes'). */
  updateRow(v: string): void;
}

export function createSearch(ctx: SearchCtx): Search {
  const el = function (id: string): HTMLElement { return document.getElementById(id) as HTMLElement; };
  const searchbar = el('searchbar'), searchInput = ctx.searchInput, fabbar = ctx.fabbar,
    searchPhEl = el('searchPh'), searchPhText = el('searchPhText'), searchCloseBtn = el('searchClose'), menuBtn = el('menuBtn');
  // The search hint's slide animation (wait, slide, hold, jump back, repeat) lives in searchph.ts.
  const searchHint = createSearchHint({ searchPhEl, searchPhText, searchInput, get searchOpen() { return ctx.state.searchOpen; } });
  function stopPh(): void { searchHint.stop(); }
  function startPh(): void { searchHint.start(); }
  function updateRow(v: string): void {
    el('openItemLabel').textContent = v === 'recipes' ? 'Add recipe' : 'Add item';
  }
  function applyCurrent(animate: boolean): void { if (ctx.state.currentView === 'list') ctx.applyListFilter(animate); else ctx.applyRecipeFilter(animate); }
  function open(): void {
    if (ctx.state.searchOpen || uiLocked) return;
    ctx.state.searchOpen = true;
    fabbar.classList.add('searching');
    const phText = ctx.state.currentView === 'list' ? 'Search ingredients or items...' : 'Search recipes or ingredients...';
    stopPh(); searchPhEl.classList.remove('hide'); searchPhText.textContent = phText;
    searchInput.setAttribute('aria-label', phText.replace(/\.+$/, ''));
    searchbar.hidden = false;
    startPh();
  }
  function close(animate: boolean): void {
    if (!ctx.state.searchOpen) return;
    ctx.state.searchOpen = false;
    searchInput.blur();   // the keyboard slides away while the bar collapses
    fabbar.classList.remove('searching');
    ctx.state.query = ''; searchInput.value = '';
    searchHint.pause(); searchPhEl.classList.remove('hide');
    applyCurrent(animate);
    stopPh(); searchbar.hidden = true;
  }
  // The bar's x clears the text so you can start over: the filter lifts, the bar stays open and the field keeps the focus.
  function clear(): void {
    if (!ctx.state.searchOpen) return;
    const hadQuery = !!ctx.state.query;
    searchInput.value = ''; ctx.state.query = '';
    if (hadQuery) applyCurrent(true);
    searchPhEl.classList.remove('hide');
    startPh();
    searchInput.focus({ preventScroll: true });
  }
  function dismissKeyboard(): void {
    if (!ctx.state.searchOpen) return;
    searchInput.blur();   // Escape: only the keyboard goes; the bar and the filter stay open
  }
  searchCloseBtn.addEventListener('click', clear);
  searchInput.addEventListener('input', function () {
    ctx.state.query = searchInput.value; applyCurrent(true);
    if (ctx.state.query) { searchPhEl.classList.add('hide'); stopPh(); suspendMenu(fabbar, menuBtn); }
    else { searchPhEl.classList.remove('hide'); startPh(); }
  });
  searchInput.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') dismissKeyboard(); });
  window.addEventListener('resize', function () { if (ctx.state.searchOpen && !searchInput.value && searchHint.resized()) startPh(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (ctx.state.searchOpen && !searchInput.value) startPh(); });
  return { open, close, clear, updateRow };
}
