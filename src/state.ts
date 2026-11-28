// The shared mutable variables of the app in one place (step 1d-2). They used to be separate `var`s in app.js: layoutMode, recipeLayout,
// sortMode, rsort, currentView, sliding, query and searchOpen. The saved choices are read the way app.js read them (a blocked or
// invalid localStorage keeps the default); app.js still hands the values to the modules through get/set properties of its context objects.
import { loadListSort } from './listsort';
import { RORDER } from './chips';
import type { ListSort, RecipeSort } from './sorting';

/** localStorage key of the Shopping list layout ('list' or 'grid'). */
export const LKEY = 'shopping-list-layout';
/** localStorage key of the Recipes layout ('card' or 'tile'). */
export const RLKEY = 'shopping-list-recipe-layout';
/** localStorage key of the Recipes sort. */
export const RSORT_KEY = 'shopping-list-rsort';

export type LayoutMode = 'list' | 'grid';
export type RecipeLayout = 'card' | 'tile';
export type View = 'list' | 'recipes';

export interface AppState {
  /** Shopping list as rows ('list') or tiles ('grid'). */
  layoutMode: LayoutMode;
  /** Recipes as cards or tiles. */
  recipeLayout: RecipeLayout;
  /** Sort of the Shopping list (saved by listsort.ts). */
  sortMode: ListSort;
  /** Sort of the Recipes (saved by chips.ts). */
  rsort: RecipeSort;
  /** The tab that is on screen. */
  currentView: View;
  /** True while the tabs slide from one view to the other. */
  sliding: boolean;
  /** The text in the search bar. */
  query: string;
  /** True while the search bar is open. */
  searchOpen: boolean;
}

/** A fresh state: the saved sort and layouts from localStorage, the Shopping list tab on screen, no search. */
export function loadState(): AppState {
  const sortMode = loadListSort();
  let layoutMode: LayoutMode = 'list';
  try { if (localStorage.getItem(LKEY) === 'grid') layoutMode = 'grid'; } catch (e) { /* storage not available: keep the default */ }
  let recipeLayout: RecipeLayout = 'card';
  try { if (localStorage.getItem(RLKEY) === 'tile') recipeLayout = 'tile'; } catch (e) { /* storage not available: keep the default */ }
  let rsort: RecipeSort = 'az';
  try { const rs = localStorage.getItem(RSORT_KEY); if (rs !== null && RORDER.indexOf(rs) > -1) rsort = rs as RecipeSort; } catch (e) { /* storage not available: keep the default */ }
  return { layoutMode, recipeLayout, sortMode, rsort, currentView: 'list', sliding: false, query: '', searchOpen: false };
}
