// The hamburger menu with the search bar nested in it. There is no dismissal layer behind the menu: taps outside the
// hamburger, the context menu and the search bar are caught by the document listener in controls.ts, which closes the menu
// instead of activating whatever is underneath. The first keystroke in the nested search (search.ts calls suspendMenu) hides
// the context menu while the hamburger stays an X and the bar stays open.
export function openMenu(fabbar: HTMLElement, menuBtn: HTMLElement): void {
  fabbar.classList.add('menu-open');
  menuBtn.setAttribute('aria-expanded', 'true');
}

// The first keystroke in the nested search: the context menu goes away, but the 'searching' class (owned by search.ts)
// keeps the hamburger as an X and the bar open, so the filtered list can be tapped.
export function suspendMenu(fabbar: HTMLElement, menuBtn: HTMLElement): void {
  if (!fabbar.classList.contains('menu-open')) return;
  fabbar.classList.remove('menu-open');
  menuBtn.setAttribute('aria-expanded', 'false');
}

export function closeMenu(fabbar: HTMLElement, menuBtn: HTMLElement): void {
  fabbar.classList.remove('menu-open');
  fabbar.classList.remove('searching');
  menuBtn.setAttribute('aria-expanded', 'false');
}
