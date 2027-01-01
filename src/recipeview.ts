// The Recipes tab on screen (cards or tiles, with the swipe-to-add-to-shopping-list gesture) and the recipe window that opens
// when a card is tapped (the ingredient list with swipe-to-delete and drag-to-reorder).
import { fullName } from './names';
import { unitLabel } from './units';
import { setTileName, fitRTiles } from './tiles';
import { tileSwipe, swipeRow } from './swipe';
import type { TileSwipe } from './swipe';
import { nameFrag, isDesk, uiLocked } from './ui';
import { popList, spinPlus } from './rowfx';
import { CART_SVG } from './icons';
import { ingText, portionsText, infoLine } from './viewtext';
import type { Item, Recipe, RecipeItem } from './types';
import { storageSet } from './storage';
import type { AppState } from './state';
import { recipeCuisineLabels } from './cuisines';

/**
 * What the recipe view needs from the app. The DOM elements are handed in once; the state comes through getters (so it is
 * always current); the actions are the app's own functions (hoisted function declarations or late-bound wrappers in app.ts).
 * showToast comes in through here because toast.ts touches the page when it is imported.
 */
export interface RecipeViewCtx {
  readonly recipesEl: HTMLElement;
  readonly dlgView: HTMLDialogElement;
  readonly viewList: HTMLElement;
  readonly recipes: Recipe[];
  readonly items: Item[];
  readonly state: Pick<AppState, 'recipeLayout' | 'rsort' | 'query'>;
  sortedRecipes(): Recipe[];
  save(): void;
  saveR(): void;
  render(): void;
  applyRecipeFilter(animate: boolean): void;
  syncClear(): void;
  dismissSearch(): void;
  enableDrag(grip: HTMLElement, li: HTMLElement, ul: HTMLElement, r: Recipe): void;
  openRecipeEdit(r: Recipe, it: RecipeItem): void;
  showToast(msg: string, undo: () => void): void;
}

export interface RecipeView {
  renderRecipes(): void;
  /** Sizes the ingredient list so six rows and half of the seventh show (the rest scrolls). */
  fitView(): void;
  /** The recipe that is open in the recipe window, or null when the window is closed. */
  getTarget(): Recipe | null;
}

export interface RecipeLayoutCtx {
  readonly state: Pick<AppState, 'recipeLayout'>;
  readonly RLKEY: string;
  syncLayoutBtn(): void;
  renderRecipes(): void;
}

export function flipRecipeLayout(ctx: RecipeLayoutCtx): void {
  if (uiLocked) return;
  ctx.state.recipeLayout = ctx.state.recipeLayout === 'tile' ? 'card' : 'tile';
  storageSet(ctx.RLKEY, ctx.state.recipeLayout);
  ctx.syncLayoutBtn(); ctx.renderRecipes();
}

function identifierBadge(r: Recipe): HTMLElement | null {
  const value = (r.identifier || '').trim();
  if (!value) return null;
  const badge = document.createElement('span');
  badge.className = 'recipe-identifier';
  badge.textContent = value;
  return badge;
}

export function createRecipeView(ctx: RecipeViewCtx): RecipeView {
  const recipesEl = ctx.recipesEl, dlgView = ctx.dlgView, viewList = ctx.viewList;
  let viewTarget: Recipe | null = null;

  function requestShop(r: Recipe): void {
    recipesEl.dispatchEvent(new CustomEvent('recipeshop', { detail: r }));
  }

  // ---- Swipe a recipe left to add it to the Shopping list (same gesture as swipe-to-delete, but filled accent colour) ----
  function addSwipe(host: HTMLElement, tin: HTMLElement, r: Recipe, mount: HTMLElement, isTile: boolean): TileSwipe | null {
    if (!r.items.length) return null;
    const act = document.createElement('button'); act.type = 'button'; act.className = 'tact add'; act.tabIndex = -1;
    act.setAttribute('aria-label', 'Add ' + r.name + ' to shopping list'); act.innerHTML = CART_SVG;
    host.appendChild(act);
    const sw = tileSwipe(host, act, tin, function () { requestShop(r); }, function () {}, { keep: true, onHop: popList, onArm: spinPlus, lock: isTile ? 0 : .15, size: isTile ? 0 : .25, commit: isTile ? 0 : .55 });
    // mouse and trackpad do not swipe: a button shows on hover instead
    const hb = document.createElement('button'); hb.type = 'button'; hb.className = isTile ? 'tdel add' : 'radd';
    hb.setAttribute('aria-label', 'Add ' + r.name + ' to shopping list'); hb.title = 'Add to shopping list'; hb.innerHTML = CART_SVG;
    hb.addEventListener('click', function (e) {
      e.stopPropagation();
      if (hb.classList.contains('busy')) return;
      hb.classList.add('busy');
      popList(hb.firstChild as HTMLElement); spinPlus(hb.firstChild as HTMLElement);
      setTimeout(function () { hb.classList.remove('busy'); requestShop(r); }, 350);
    });
    if (isTile) {
      const zone = document.createElement('div'); zone.className = 'tzone';
      zone.appendChild(hb); host.appendChild(zone);
    } else mount.appendChild(hb);
    return sw;
  }

  function renderRecipes(): void {
    recipesEl.innerHTML = '';
    const recipes = ctx.recipes, recipeLayout = ctx.state.recipeLayout, rsort = ctx.state.rsort;
    const recipeCount = document.getElementById('recipeCount');
    if (recipeCount) { const n = recipes.length; recipeCount.textContent = n + (n === 1 ? ' recipe' : ' recipes'); }
    if (!recipes.length) {
      const p = document.createElement('p'); p.className = 'empty';
      p.textContent = 'No recipes yet. Add your first recipe below.';
      recipesEl.appendChild(p);
    }
    let host = recipesEl;
    if (recipeLayout === 'tile' && recipes.length) { host = document.createElement('div'); host.className = 'rgrid'; recipesEl.appendChild(host); }
    ctx.sortedRecipes().forEach(function (r) {
      if (recipeLayout === 'tile') {
        const tile = document.createElement('div'); tile.className = 'rtile'; tile.dataset.rid = String(r.id);
        const top = document.createElement('button'); top.type = 'button'; top.className = 'topen';
        const identifierText = (r.identifier || '').trim();
        const identifierLabel = identifierText ? ', identifier ' + identifierText : '';
        top.setAttribute('aria-label', r.name + identifierLabel + ', ' + ((rsort === 'iu' || rsort === 'id') ? ingText(r) + ', ' + portionsText(r.portions) : portionsText(r.portions) + ', ' + ingText(r)));
        const nw = document.createElement('span'); nw.className = 'rnw';
        const nm = document.createElement('span'); nm.className = 'rname';
        setTileName(nm, r.name);
        nw.appendChild(nm);
        const tp = document.createElement('span'); tp.className = 'portions'; tp.textContent = portionsText(r.portions);
        const ti = document.createElement('span'); ti.className = 'portions'; ti.textContent = ingText(r);
        const sub = document.createElement('span'); sub.className = 'rsub'; const ingFirst = (rsort === 'iu' || rsort === 'id'); sub.appendChild(ingFirst ? ti : tp); sub.appendChild(ingFirst ? tp : ti);
        top.appendChild(nw); top.appendChild(sub);
        const rin = document.createElement('div'); rin.className = 'rin'; rin.appendChild(top); tile.appendChild(rin);
        const tileIdentifier = identifierBadge(r);
        if (tileIdentifier) rin.appendChild(tileIdentifier);
        const sw = addSwipe(tile, rin, r, tile, true);
        top.addEventListener('click', function (e) { if (sw && sw.open) { sw.close(); return; } if (e.detail > 0 && isDesk()) return; openView(r); });
        tile.addEventListener('contextmenu', function (e) { if (isDesk()) { e.preventDefault(); openView(r); } });
        host.appendChild(tile);
        return;
      }
      const card = document.createElement('section'); card.className = 'recipe';
      card.dataset.rid = String(r.id);
      const head = document.createElement('div'); head.className = 'chead';
      const open = document.createElement('button'); open.type = 'button'; open.className = 'cbtn';
      const t = document.createElement('span'); t.className = 'ctitle'; t.textContent = r.name;
      const pt = document.createElement('span'); pt.className = 'portions'; pt.textContent = infoLine(r, rsort);
      const cardIdentifier = identifierBadge(r);
      if (cardIdentifier) {
        card.classList.add('has-identifier');
        const titleRow = document.createElement('span'); titleRow.className = 'ctitle-row';
        titleRow.appendChild(t); titleRow.appendChild(cardIdentifier); open.appendChild(titleRow);
      } else open.appendChild(t);
      open.appendChild(pt);
      head.appendChild(open);
      const more = document.createElement('button'); more.type = 'button'; more.className = 'cbtn cbhits'; more.tabIndex = -1;
      more.innerHTML = '<span class="hits"><span><span class="hrows"></span></span></span>';
      const rin = document.createElement('div'); rin.className = 'rin';
      rin.appendChild(head); rin.appendChild(more); card.appendChild(rin);
      const sw = addSwipe(card, rin, r, head, false);
      const openIt = function (e?: MouseEvent): void { if (sw && sw.open) { sw.close(); return; } if (e && e.detail > 0 && isDesk()) return; openView(r); };
      open.addEventListener('click', openIt);
      more.addEventListener('click', openIt);
      card.addEventListener('contextmenu', function (e) { if (isDesk()) { e.preventDefault(); openView(r); } });
      host.appendChild(card);
    });
    if (viewTarget) {
      const id = String(viewTarget.id);
      const nr = recipes.find(function (x) { return String(x.id) === id; });
      if (nr) viewTarget = nr;
      else { viewTarget = null; if (dlgView.open) dlgView.close(); }
    }
    if (viewTarget && dlgView.open) renderView();
    ctx.applyRecipeFilter(false);
    fitRTiles(); ctx.syncClear();
  }

  // ---- The recipe window: opens when a card is tapped. Only the ingredient list scrolls (6 rows and half of the 7th).
  function fitView(): void {
    viewList.style.maxHeight = '';
    const rows = viewList.querySelectorAll<HTMLElement>('li:not(.empty)');
    if (rows.length > 6) {
      const a = rows[0], g = rows[6];
      viewList.style.maxHeight = (g.offsetTop + g.offsetHeight / 2 - a.offsetTop + 3) + 'px';
    }
  }

  function renderView(): void {
    const r = viewTarget; if (!r) return;
    (document.getElementById('viewTitle') as HTMLElement).textContent = r.name;
    (document.getElementById('viewPortions') as HTMLElement).textContent = infoLine(r, ctx.state.rsort);
    const viewIdentifier = document.getElementById('viewIdentifier');
    if (viewIdentifier) {
      const identifier = (r.identifier || '').trim();
      viewIdentifier.textContent = identifier;
      viewIdentifier.hidden = !identifier;
    }
    const viewLabels = document.getElementById('viewLabels');
    if (viewLabels) {
      const labels = recipeCuisineLabels(r.labels);
      viewLabels.innerHTML = '';
      labels.forEach(function (label) {
        const pill = document.createElement('span');
        pill.className = 'cuisine-label';
        pill.style.backgroundColor = label.color;
        pill.style.color = label.ink;
        const icon = document.createElement('span');
        icon.className = 'cuisine-label-icon';
        icon.innerHTML = label.icon;
        const text = document.createElement('span');
        text.textContent = label.name.toUpperCase();
        pill.appendChild(icon);
        pill.appendChild(text);
        viewLabels.appendChild(pill);
      });
      viewLabels.hidden = labels.length === 0;
    }
    const st = viewList.scrollTop;
    viewList.innerHTML = '';
    if (!r.items.length) {
      const e = document.createElement('li'); e.className = 'empty'; e.textContent = 'No ingredients yet.'; viewList.appendChild(e);
    }
    r.items.forEach(function (it) {
      const li = document.createElement('li');
      const span = document.createElement('span'); span.className = 'name';
      const q = document.createElement('strong'); q.className = 'qty';
      q.textContent = it.qty + '\u00a0' + unitLabel(it.qty, it.unit) + ' ';
      span.appendChild(q); span.appendChild(nameFrag(it));
      const doDel = function (): void {
        const idx = r.items.indexOf(it);
        r.items = r.items.filter(function (x) { return x !== it; });
        const hit = ctx.items.filter(function (x) {
          return !x.unlinked && x.unit === it.unit && fullName(x).toLowerCase() === fullName(it).toLowerCase() && (x.from || []).some(function (f) { return f.id === r.id; });
        });
        hit.forEach(function (x) { x.unlinked = true; });
        ctx.dismissSearch();
        ctx.saveR(); ctx.save(); renderRecipes(); ctx.render();
        ctx.showToast('Item removed.', function () {
          r.items.splice(Math.min(idx, r.items.length), 0, it);
          hit.forEach(function (x) { delete x.unlinked; });
          ctx.saveR(); ctx.save(); renderRecipes(); ctx.render();
        });
      };
      const grip = document.createElement('span'); grip.className = 'grip'; grip.title = 'Drag to reorder';
      grip.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>';
      const eb = document.createElement('button'); eb.type = 'button'; eb.className = 'itembtn';
      eb.setAttribute('aria-label', 'Edit ' + it.text);
      eb.appendChild(span);
      eb.addEventListener('click', function () { ctx.openRecipeEdit(r, it); });
      const fg = swipeRow(li, doDel, it.text); fg.appendChild(grip); fg.appendChild(eb); fg.finish(); viewList.appendChild(li);
      if (ctx.state.query.trim()) { grip.style.opacity = '.35'; grip.style.cursor = 'default'; grip.title = 'Reordering is off while searching'; }
      ctx.enableDrag(grip, li, viewList, r);
    });
    if (dlgView.open) { fitView(); viewList.scrollTop = st; }
  }

  function openView(r: Recipe): void {
    viewTarget = r;
    renderView();
    dlgView.showModal();
    dlgView.setAttribute('tabindex', '-1');
    dlgView.focus({ preventScroll: true });
    fitView(); viewList.scrollTop = 0;
  }

  dlgView.addEventListener('close', function () { viewTarget = null; });

  return { renderRecipes, fitView, getTarget: function () { return viewTarget; } };
}
