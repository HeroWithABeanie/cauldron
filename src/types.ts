export type Unit = string;
/** One recipe an item came from: its portions (`rp` the recipe's, `sp` the ones put on the list) and how much it added (`qty` and `unit`; missing on older items). */
export interface RecipeSource { id: number | string; name: string; rp?: number; sp?: number; qty?: number; unit?: Unit }
export interface OrigValues { qty: number; unit: Unit; text?: string; brand?: string }
export interface Item {
  id: string; text: string; brand?: string; qty: number; unit: Unit; cat?: string; done: boolean;
  desc?: string; from?: RecipeSource[]; unlinked?: boolean; manual?: boolean; orig?: OrigValues;
}
export interface RecipeItem { text: string; brand?: string; qty: number; unit: Unit; cat?: string }
export interface Recipe { id: number | string; name: string; portions: number; items: RecipeItem[]; identifier?: string; labels?: string[] }
/** One remembered name. `brands` are the brands last used with it (newest first, at most 5); only present once a brand was used. */
export interface HistoryEntry { text: string; unit: Unit; cat: string; last: number; brands?: string[] }
export type Kind = 'items' | 'recipes' | 'history';
export interface KnownEntry { j: string; u: number; del: boolean }

declare global {
  interface Window {
    APP_VERSION: string;
  }
}
