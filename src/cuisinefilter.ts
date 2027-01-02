// The cuisine filter of the Recipes tab: the Filter pill next to the recipe counter opens a window where each cuisine
// label (plus '(none)' for recipes without a label) is a toggle button, lined up in wrapping rows. An unselected pill
// is just an outline in the label's color; a selected one is filled in like the labels on the recipe window, and the
// switch between the two states is animated in CSS. Confirm applies the selection, Clear filters removes it; both
// close the window and let the recipe filter animate the change (filter.ts, same animation as the search). The
// selection lives in the shared state (state.ts, cuisineFilter) and is not saved; the badge on the pill counts the
// active filter attributes, not the selected values (so it shows 1 while only cuisine is a filter attribute).
import { CUISINE_LABELS, CUISINE_NONE_LABEL, type CuisineLabel } from './cuisines';
import { uiLocked } from './ui';
import type { AppState } from './state';

export interface CuisineFilterCtx {
  readonly state: Pick<AppState, 'cuisineFilter'>;
  applyRecipeFilter(animate: boolean): void;
  onOpen?(): void;
}

export interface CuisineFilter {
  close(restoreFocus?: boolean): void;
}

export function createCuisineFilter(ctx: CuisineFilterCtx): CuisineFilter {
  const el = function (id: string): HTMLElement { return document.getElementById(id) as HTMLElement; };
  const filterBtn = el('filterBtn'), filterBadge = el('filterBadge'),
    filterMenu = el('filterMenu'), filterBackdrop = el('filterBackdrop'), countrow = el('recipeCountrow'), filterOptions = el('filterOptions'),
    filterConfirm = el('filterConfirm') as HTMLButtonElement, filterClear = el('filterClear') as HTMLButtonElement;
  let isOpen = false;

  // One toggle pill per cuisine label, plus '(none)'. The colors ride on CSS variables (--c the label's color, --ci
  // its ink) so the outline and filled states can transition into each other; the pressed state is aria-pressed.
  const pills: HTMLButtonElement[] = [];
  const options: CuisineLabel[] = CUISINE_LABELS.concat([CUISINE_NONE_LABEL]);
  options.forEach(function (cuisine) {
    const pill = document.createElement('button'); pill.type = 'button';
    pill.className = 'cuisine-label filterpill'; pill.value = cuisine.name;
    pill.style.setProperty('--c', cuisine.color); pill.style.setProperty('--ci', cuisine.ink);
    if (cuisine.lightColor) pill.style.setProperty('--c-light', cuisine.lightColor);
    if (cuisine.darkColor) pill.style.setProperty('--c-dark', cuisine.darkColor);
    pill.setAttribute('aria-pressed', 'false');
    const icon = document.createElement('span'); icon.className = 'cuisine-label-icon'; icon.innerHTML = cuisine.icon;
    const text = document.createElement('span'); text.textContent = cuisine.name.toUpperCase();
    pill.appendChild(icon); pill.appendChild(text);
    filterOptions.appendChild(pill);
    pill.addEventListener('click', function () { toggle(pill); });
    pills.push(pill);
  });

  function pressed(pill: HTMLButtonElement): boolean { return pill.getAttribute('aria-pressed') === 'true'; }
  function toggle(pill: HTMLButtonElement): void { pill.setAttribute('aria-pressed', String(!pressed(pill))); syncButtons(); }
  function anySelected(): boolean { return pills.some(pressed); }
  // The number of filter attributes currently on; each new attribute (beyond cuisine) adds one here.
  function attributeCount(): number { return ctx.state.cuisineFilter.length > 0 ? 1 : 0; }
  function syncButton(): void {
    const n = attributeCount();
    filterBtn.classList.toggle('on', n > 0);
    filterBadge.hidden = n === 0;
    filterBadge.textContent = String(n);
  }
  // Confirm needs a selection; Clear filters is also offered while a filter is applied, even if no pill is pressed.
  function syncButtons(): void {
    const any = anySelected();
    filterConfirm.disabled = !any;
    filterClear.disabled = !any && ctx.state.cuisineFilter.length === 0;
  }
  function positionBackdrop(): void { filterBackdrop.style.top = countrow.getBoundingClientRect().bottom + 'px'; }
  function setOpen(next: boolean, restoreFocus = true): void {
    if (isOpen === next) return;
    isOpen = next;
    filterBackdrop.classList.toggle('open', next);
    filterBtn.setAttribute('aria-expanded', String(next));
    filterBtn.setAttribute('aria-label', next ? 'Close filter' : 'Filter recipes');
    filterMenu.setAttribute('aria-hidden', String(!next));
    filterMenu.inert = !next;
    if (next) {
      filterMenu.setAttribute('tabindex', '-1');
      filterMenu.focus({ preventScroll: true });
    } else if (restoreFocus) filterBtn.focus({ preventScroll: true });
  }
  function open(): void {
    if (uiLocked || isOpen) return;
    if (ctx.onOpen) ctx.onOpen();
    pills.forEach(function (p) { p.setAttribute('aria-pressed', String(ctx.state.cuisineFilter.indexOf(p.value) > -1)); });
    syncButtons();
    positionBackdrop();
    setOpen(true);
  }
  function close(restoreFocus = true): void { setOpen(false, restoreFocus); }
  function toggleFilter(): void { if (isOpen) close(); else open(); }
  filterBtn.addEventListener('click', toggleFilter);
  document.addEventListener('click', function (ev) {
    if (!isOpen) return;
    const target = ev.target as Element;
    if (target && target.closest && target.closest('#filterBtn,#filterMenu')) return;
    ev.preventDefault(); ev.stopPropagation(); close();
  }, true);
  document.addEventListener('keydown', function (ev) {
    if (!isOpen || ev.key !== 'Escape') return;
    ev.preventDefault(); close();
  });
  if (typeof window !== 'undefined') window.addEventListener('resize', function () { if (isOpen) positionBackdrop(); });
  filterConfirm.addEventListener('click', function () {
    ctx.state.cuisineFilter = pills.filter(pressed).map(function (p) { return p.value; });
    syncButton();
    close();
    ctx.applyRecipeFilter(true);
  });
  filterClear.addEventListener('click', function () {
    ctx.state.cuisineFilter = [];
    pills.forEach(function (p) { p.setAttribute('aria-pressed', 'false'); });
    syncButton();
    close();
    ctx.applyRecipeFilter(true);
  });
  filterBtn.setAttribute('aria-expanded', 'false');
  filterMenu.setAttribute('aria-hidden', 'true');
  filterMenu.inert = true;
  filterBackdrop.classList.remove('open');
  syncButton(); syncButtons();
  return { close };
}
