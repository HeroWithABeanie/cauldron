// The buttons around the lists: the unified vertical layout switch (Shopping list rows/tiles, Recipes cards/tiles), the hamburger
// menu with its nested search bar, Shopping list actions and theme slider, and syncClear, which shows or hides them for the
// current tab. Opening the menu opens the search bar next to the hamburger; closing it (the X, a menu entry, an outside tap or a
// tab change) closes the bar and clears the filter too. The code is the code that used to be in app.js (step 1c-6b); only the
// typing is new.
import { closeMenu as closeMenuElement, openMenu as openMenuElement } from './menu';
import { uiLocked } from './ui';
import type { Item, Recipe } from './types';
import type { AppState } from './state';

/** What the controls need from the app. The two layouts, the search flag and the tab are shared with other parts of the app, so they live in the state object (state.ts). */
export interface ControlsCtx {
  /** The two lists are only ever changed in place (see store.setList), so they can be passed directly. */
  readonly items: Item[];
  readonly recipes: Recipe[];
  /** This module reads the layouts, search flag and tab. */
  readonly state: Pick<AppState, 'layoutMode' | 'recipeLayout' | 'searchOpen' | 'currentView'>;
  readonly fabbar: HTMLElement;
  readonly wipeBtn: HTMLElement;
  readonly clearBtn: HTMLElement;
  readonly uncheckBtn: HTMLElement;
  /** The search bar nested in the menu (search.ts). */
  openSearch(): void;
  closeSearch(commit: boolean): void;
  closeFilter?(): void;
}

export interface Controls {
  /** Shows or hides the buttons that belong to the current tab (and closes the menu when it has nothing to hold). */
  syncClear(): void;
  syncLayoutBtn(): void;
  /** Closes the menu and its nested search, clearing the filter. */
  closeMenu(animate?: boolean): void;
  toggleAddMenu(): void;
}

export function createControls(ctx: ControlsCtx): Controls {
  const items = ctx.items, recipes = ctx.recipes, fabbar = ctx.fabbar, wipeBtn = ctx.wipeBtn, clearBtn = ctx.clearBtn, uncheckBtn = ctx.uncheckBtn;
  const el = function (id: string): HTMLElement { return document.getElementById(id) as HTMLElement; };

  const layoutSwitch = el('layoutSwitch'), layoutBtnRow = el('layoutBtnRow'), recipeLayoutBtn = el('recipeLayoutBtn');
  function syncLayoutBtn(): void {
    const onList = ctx.state.currentView === 'list';
    const active = onList ? ctx.state.layoutMode === 'grid' : ctx.state.recipeLayout === 'tile';
    layoutSwitch.classList.toggle('grid', active);
    layoutSwitch.setAttribute('aria-checked', active ? 'true' : 'false');
    const lbl = onList
      ? (active ? 'Switch to list layout' : 'Switch to grid layout')
      : (active ? 'Switch to card layout' : 'Switch to tile layout');
    layoutSwitch.setAttribute('aria-label', lbl); layoutSwitch.title = lbl;
    layoutBtnRow.classList.toggle('grid', ctx.state.layoutMode === 'grid');
    layoutBtnRow.setAttribute('aria-checked', ctx.state.layoutMode === 'grid' ? 'true' : 'false');
    recipeLayoutBtn.classList.toggle('grid', ctx.state.recipeLayout === 'tile');
    recipeLayoutBtn.setAttribute('aria-checked', ctx.state.recipeLayout === 'tile' ? 'true' : 'false');
  }
  syncLayoutBtn();
  const menuBtn = el('menuBtn'), menu = el('menu'), addBtn = el('openItem');
  const themeDivider = document.getElementById('themeDivider');
  function openMenu(): void {
    if (uiLocked) return;
    if (ctx.closeFilter) ctx.closeFilter();
    fabbar.classList.remove('add-menu-open');
    addBtn.setAttribute('aria-expanded', 'false');
    openMenuElement(fabbar, menuBtn);
    ctx.openSearch();   // the search bar lives inside the menu: it opens next to the hamburger
  }
  function openAddMenu(): void {
    if (uiLocked) return;
    if (ctx.closeFilter) ctx.closeFilter();
    closeMenuElement(fabbar, menuBtn);
    if (ctx.state.searchOpen) ctx.closeSearch(false);
    fabbar.classList.add('menu-open');
    fabbar.classList.add('add-menu-open');
    addBtn.setAttribute('aria-expanded', 'true');
  }
  function toggleAddMenu(): void {
    if (fabbar.classList.contains('add-menu-open')) closeMenu(); else openAddMenu();
  }
  function closeMenu(animate = true): void {
    if (ctx.closeFilter) ctx.closeFilter();
    closeMenuElement(fabbar, menuBtn);
    fabbar.classList.remove('add-menu-open');
    addBtn.setAttribute('aria-expanded', 'false');
    if (ctx.state.searchOpen) ctx.closeSearch(animate);
  }
  menuBtn.addEventListener('click', function () {
    if (fabbar.classList.contains('menu-open') || fabbar.classList.contains('searching')) closeMenu(); else openMenu();
  });
  [wipeBtn, clearBtn, uncheckBtn].forEach(function (b) { b.addEventListener('click', function () { closeMenu(); }); });
  document.addEventListener('click', function (ev) {
    if (!fabbar.classList.contains('menu-open')) return;
    if ((ev.target as Element).closest('#menuBtn,#menu,#searchbar,#openItem,#addRecipeMenu,#scanFile,#filterBtn,#filterMenu')) return;
    ev.preventDefault();
    ev.stopPropagation();
    closeMenu();
  }, true);
  function syncClear(): void {
    const n = items.filter(function (x) { return x.done; }).length;
    const onList = ctx.state.currentView === 'list', has = onList ? items.length > 0 : recipes.length > 0;
    wipeBtn.hidden = !onList || !items.length;
    clearBtn.hidden = !onList || n < 1;
    uncheckBtn.hidden = !onList || n < 2;
    menuBtn.hidden = !has;
    menu.hidden = !onList && !has;   // both views keep the theme slider; the other entries are Shopping list only
    if (themeDivider) themeDivider.hidden = !onList;
    layoutSwitch.hidden = !has;
    recipeLayoutBtn.hidden = !recipes.length;
    layoutBtnRow.hidden = !items.length;
    if (!has) closeMenu(false);
    if (ctx.state.currentView === 'recipes') addBtn.setAttribute('aria-haspopup', 'true');
    else addBtn.removeAttribute('aria-haspopup');
    addBtn.setAttribute('aria-expanded', String(fabbar.classList.contains('add-menu-open')));
    syncLayoutBtn();
  }

  return { syncClear, syncLayoutBtn, closeMenu, toggleAddMenu };
}
