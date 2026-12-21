// The hamburger menu with the search bar nested in it. Opening the menu locks the page behind a transparent backdrop; the first
// keystroke in the nested search (search.ts calls suspendMenu) lifts that lock again so the filtered list can be tapped, while the
// hamburger stays an X and the bar stays open. The background selector deliberately matches #layoutSwitch instead of .fabcol (the
// hamburger lives in .fabcol now) and not #searchbar (the bar is used while the menu is open).
const BACKGROUND = '.tabs,.sort,#list,#recipes,.syncfoot,#openItem,#layoutSwitch,.toast,.authwrap';
const inertByBar = new WeakMap<HTMLElement, Map<HTMLElement, boolean>>();

function lockBackground(fabbar: HTMLElement): void {
  const previous = new Map<HTMLElement, boolean>();
  if (typeof document.querySelectorAll === 'function') {
    document.querySelectorAll<HTMLElement>(BACKGROUND).forEach(function (el) {
      previous.set(el, !!el.inert);
      el.inert = true;
    });
  }
  inertByBar.set(fabbar, previous);
}

function unlockBackground(fabbar: HTMLElement): void {
  const previous = inertByBar.get(fabbar);
  if (!previous) return;
  previous.forEach(function (inert, el) { el.inert = inert; });
  inertByBar.delete(fabbar);
}

function backdrop(): HTMLElement | null {
  return document.getElementById('menuBackdrop');
}

export function openMenu(fabbar: HTMLElement, menuBtn: HTMLElement): void {
  unlockBackground(fabbar);
  fabbar.classList.add('menu-open');
  menuBtn.setAttribute('aria-expanded', 'true');
  const dismiss = backdrop(); if (dismiss) dismiss.hidden = false;
  lockBackground(fabbar);
}

// The first keystroke in the nested search: the context menu and its backdrop go away, but the 'searching' class (owned by
// search.ts) keeps the hamburger as an X and the bar open, so the filtered list becomes tappable.
export function suspendMenu(fabbar: HTMLElement, menuBtn: HTMLElement): void {
  if (!fabbar.classList.contains('menu-open')) return;
  fabbar.classList.remove('menu-open');
  menuBtn.setAttribute('aria-expanded', 'false');
  const dismiss = backdrop(); if (dismiss) dismiss.hidden = true;
  unlockBackground(fabbar);
}

export function closeMenu(fabbar: HTMLElement, menuBtn: HTMLElement): void {
  const wasOpen = fabbar.classList.contains('menu-open');
  fabbar.classList.remove('menu-open');
  fabbar.classList.remove('searching');
  menuBtn.setAttribute('aria-expanded', 'false');
  if (!wasOpen) return;
  const dismiss = backdrop(); if (dismiss) dismiss.hidden = true;
  unlockBackground(fabbar);
}
