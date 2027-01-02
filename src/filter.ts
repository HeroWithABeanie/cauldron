// The search filter: hides everything that does not match the search text, highlights the matches, and unfolds
// the matching ingredients under a recipe card. Runs again after every change of the search text or of a list.
import { searchRe, fullName } from './names';
import { unitLabel } from './units';
import { nameFrag } from './ui';
import { clearMarks, markText, toggleEl, markLast, setLi, flipTiles } from './rowfx';
import { fitRTiles } from './tiles';
import { recipeCuisineLabels } from './cuisines';
import type { Item, Recipe } from './types';
import type { AppState } from './state';

/** What the filter needs to know about the app right now. app.ts passes an object with getters, so it is always current. */
export interface FilterState {
  readonly list: HTMLElement;
  readonly recipesEl: HTMLElement;
  readonly items: readonly Item[];
  readonly recipes: readonly Recipe[];
  readonly state: Pick<AppState, 'query' | 'currentView' | 'recipeLayout' | 'cuisineFilter'>;
}

/** The row effects the filter uses. Exposed only so tests can record the calls instead of running them in a browser. */
export const fx = { clearMarks, markText, toggleEl, markLast, setLi, fitRTiles, flipTiles };

/** Shopping list: animate = hide and show rows with the height-and-fade animation, and tiles with the glide-and-pop animation (false: instantly). */
export function applyListFilter(s: FilterState, animate: boolean): void {
  const q = s.state.currentView === 'list' ? s.state.query.trim().toLowerCase() : '';
  let any = false;
  const re = q ? searchRe(q, 'iu') : null, hre = q ? searchRe(q, 'giu') : null;
  const list = s.list;
  const grid = list.querySelector<HTMLElement>('ul.grid');
  if (grid) {
    let visibleCount = 0;
    const apply = function (): void {
      list.querySelectorAll<HTMLElement>('.grid>li').forEach(function (li) {
        const show = !q || (re as RegExp).test(li.dataset.name as string);
        li.hidden = !show; if (show) { any = true; visibleCount++; }
        const nm = li.querySelector<HTMLElement>('.tname');
        if (nm) { fx.clearMarks(nm); if (q) fx.markText(nm, hre as RegExp); }
      });
    };
    if (animate) fx.flipTiles(grid, '.grid>li:not(.tgone)', apply); else apply();
    const listCount = document.getElementById('listCount');
    if (listCount) listCount.textContent = visibleCount + (q ? (visibleCount === 1 ? ' result' : ' results') : (visibleCount === 1 ? ' item' : ' items'));
    fx.toggleEl(document.getElementById('noItems') as HTMLElement, !!q && !any && s.items.length > 0, false);
    return;
  }
  let totalVisible = 0;
  list.querySelectorAll<HTMLElement>('ul').forEach(function (ul) {
    if (ul.querySelector('li.empty')) { fx.markLast(ul); return; }
    const lis = ul.querySelectorAll<HTMLElement>('li'), shows: boolean[] = [];
    let n = 0;
    lis.forEach(function (li) {
      const show = !q || (re as RegExp).test(li.dataset.name as string); shows.push(show); if (show) n++;
      const nm = li.querySelector<HTMLElement>('.name');
      if (nm) { fx.clearMarks(nm); if (q) fx.markText(nm, hre as RegExp); }
    });
    totalVisible += n;
    if (ul.classList.contains('donegrp')) ul.dataset.count = String(n);
    const wasShown = ul.dataset.shown !== '0';
    if (n > 0) {
      any = true;
      if (!wasShown) {
        lis.forEach(function (li, i) { fx.setLi(li, shows[i], false); });
        ul.dataset.shown = '1'; fx.toggleEl(ul, true, animate);
      } else lis.forEach(function (li, i) { fx.setLi(li, shows[i], animate); });
    } else if (wasShown) { ul.dataset.shown = '0'; fx.toggleEl(ul, false, animate); }
    fx.markLast(ul);
  });
  const listCount = document.getElementById('listCount');
  if (listCount) listCount.textContent = totalVisible + (q ? (totalVisible === 1 ? ' result' : ' results') : (totalVisible === 1 ? ' item' : ' items'));
  fx.toggleEl(document.getElementById('noItems') as HTMLElement, !!q && !any && s.items.length > 0, animate);
}

/** Recipes: the same for the recipe cards and tiles. A match in the name or in any ingredient keeps a recipe visible;
 *  on top of that, an active cuisine filter (cuisinefilter.ts) keeps only recipes carrying a selected cuisine label. */
export function applyRecipeFilter(s: FilterState, animate: boolean): void {
  const q = s.state.currentView === 'recipes' ? s.state.query.trim().toLowerCase() : '';
  const cuisines = s.state.currentView === 'recipes' ? s.state.cuisineFilter : [];
  const cuisineOn = cuisines.length > 0;
  let any = false;
  let visibleCount = 0;
  const re = q ? searchRe(q, 'iu') : null, hre = q ? searchRe(q, 'giu') : null;
  const apply = function (): void { s.recipesEl.querySelectorAll<HTMLElement>('.recipe,.rtile').forEach(function (card) {
    const r = s.recipes.find(function (x) { return String(x.id) === card.dataset.rid; });
    if (!r) return;
    const nameHit = !q || (re as RegExp).test(r.name);
    const hits = q ? r.items.filter(function (it) { return (re as RegExp).test(fullName(it)); }) : [];
    const cuisineHit = !cuisineOn || recipeCuisineLabels(r.labels).some(function (l) { return cuisines.indexOf(l.name) > -1; });
    const visible = (nameHit || hits.length > 0) && cuisineHit, shown = card.dataset.shown !== '0';
    if (card.classList.contains('rtile')) {
      card.hidden = !visible; card.dataset.shown = visible ? '1' : '0'; if (visible) { any = true; visibleCount++; }
      const tnm = card.querySelector<HTMLElement>('.rname');
      if (tnm) { fx.clearMarks(tnm); if (q && visible) fx.markText(tnm, hre as RegExp); }
      return;
    }
    const title = card.querySelector<HTMLElement>('.ctitle') as HTMLElement;
    fx.clearMarks(title); if (q) fx.markText(title, hre as RegExp);
    // Matching ingredients unfold under the title; the card still opens the full recipe when tapped.
    const hb = card.querySelector<HTMLElement>('.hits') as HTMLElement, box = card.querySelector<HTMLElement>('.hrows') as HTMLElement;
    if (hits.length) {
      box.innerHTML = '';
      hits.forEach(function (it) {
        const row = document.createElement('span'); row.className = 'hrow';
        const a = document.createElement('span'); a.className = 'hq'; a.textContent = it.qty + '\u00a0' + unitLabel(it.qty, it.unit);
        const n = document.createElement('span'); n.className = 'hn'; n.appendChild(nameFrag(it));
        if (q) fx.markText(n, hre as RegExp);
        row.appendChild(a); row.appendChild(n); box.appendChild(row);
      });
    }
    hb.classList.toggle('open', hits.length > 0);
    hb.setAttribute('aria-hidden', hits.length ? 'false' : 'true');
    if (visible) {
      any = true; visibleCount++;
      if (!shown) { card.dataset.shown = '1'; fx.toggleEl(card, true, animate); }
    } else if (shown) { card.dataset.shown = '0'; fx.toggleEl(card, false, animate); }
  }); };
  const rgrid = animate && s.state.recipeLayout === 'tile' ? s.recipesEl.querySelector<HTMLElement>('.rgrid') : null;
  if (rgrid) fx.flipTiles(rgrid, '.rtile:not(.tgone)', apply); else apply();
  if (s.state.recipeLayout === 'tile') fx.fitRTiles();
  const recipeCount = document.getElementById('recipeCount');
  if (recipeCount) recipeCount.textContent = visibleCount + ((q || cuisineOn) ? (visibleCount === 1 ? ' result' : ' results') : (visibleCount === 1 ? ' recipe' : ' recipes'));
  fx.toggleEl(document.getElementById('noRecipes') as HTMLElement, (!!q || cuisineOn) && !any && s.recipes.length > 0, animate);
}
