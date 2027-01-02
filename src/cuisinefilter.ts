// The cuisine filter of the Recipes tab: the Filter pill next to the recipe counter opens a window with a checkbox per
// cuisine label. Confirm applies the checked cuisines, Clear filters removes the filter; both close the window and let
// the recipe filter animate the change (filter.ts, same animation as the search). The selection lives in the shared
// state (state.ts, cuisineFilter) and is not saved; the badge on the pill counts the active filter attributes, not the
// selected values (so it shows 1 while only cuisine is a filter attribute).
import { CUISINE_LABELS } from './cuisines';
import { uiLocked } from './ui';
import type { AppState } from './state';

export interface CuisineFilterCtx {
  readonly state: Pick<AppState, 'cuisineFilter'>;
  applyRecipeFilter(animate: boolean): void;
}

export function createCuisineFilter(ctx: CuisineFilterCtx): void {
  const el = function (id: string): HTMLElement { return document.getElementById(id) as HTMLElement; };
  const filterBtn = el('filterBtn'), filterBadge = el('filterBadge'),
    dlgFilter = el('dlgFilter') as HTMLDialogElement, filterOptions = el('filterOptions'),
    filterConfirm = el('filterConfirm') as HTMLButtonElement, filterClear = el('filterClear') as HTMLButtonElement;

  // One checkbox per cuisine label, followed by the label pill in its own colors; the label wraps both, so tapping the
  // pill ticks the box too.
  const boxes: HTMLInputElement[] = [];
  CUISINE_LABELS.forEach(function (cuisine) {
    const wrap = document.createElement('label'); wrap.className = 'filteroption';
    const box = document.createElement('input'); box.type = 'checkbox'; box.value = cuisine.name;
    const pill = document.createElement('span'); pill.className = 'cuisine-label';
    pill.style.backgroundColor = cuisine.color; pill.style.color = cuisine.ink;
    const icon = document.createElement('span'); icon.className = 'cuisine-label-icon'; icon.innerHTML = cuisine.icon;
    const text = document.createElement('span'); text.textContent = cuisine.name.toUpperCase();
    pill.appendChild(icon); pill.appendChild(text);
    wrap.appendChild(box); wrap.appendChild(pill);
    filterOptions.appendChild(wrap);
    box.addEventListener('change', syncButtons);
    boxes.push(box);
  });

  function anyChecked(): boolean { return boxes.some(function (b) { return b.checked; }); }
  // The number of filter attributes currently on; each new attribute (beyond cuisine) adds one here.
  function attributeCount(): number { return ctx.state.cuisineFilter.length > 0 ? 1 : 0; }
  function syncButton(): void {
    const n = attributeCount();
    filterBtn.classList.toggle('on', n > 0);
    filterBadge.hidden = n === 0;
    filterBadge.textContent = String(n);
  }
  // Confirm needs a selection; Clear filters is also offered while a filter is applied, even if the boxes were unticked.
  function syncButtons(): void {
    const any = anyChecked();
    filterConfirm.disabled = !any;
    filterClear.disabled = !any && ctx.state.cuisineFilter.length === 0;
  }
  function open(): void {
    if (uiLocked) return;
    boxes.forEach(function (b) { b.checked = ctx.state.cuisineFilter.indexOf(b.value) > -1; });
    syncButtons();
    filterBtn.setAttribute('aria-expanded', 'true');
    dlgFilter.showModal();
  }
  filterBtn.addEventListener('click', open);
  el('dlgFilterClose').addEventListener('click', function () { dlgFilter.close(); });
  dlgFilter.addEventListener('click', function (ev) { if (ev.target === dlgFilter) dlgFilter.close(); });
  dlgFilter.addEventListener('close', function () { filterBtn.setAttribute('aria-expanded', 'false'); });
  filterConfirm.addEventListener('click', function () {
    ctx.state.cuisineFilter = boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; });
    syncButton();
    dlgFilter.close();
    ctx.applyRecipeFilter(true);
  });
  filterClear.addEventListener('click', function () {
    ctx.state.cuisineFilter = [];
    boxes.forEach(function (b) { b.checked = false; });
    syncButton();
    dlgFilter.close();
    ctx.applyRecipeFilter(true);
  });
  syncButton(); syncButtons();
}
