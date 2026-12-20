export function closeMenu(fabbar: HTMLElement, menuBtn: HTMLElement): void {
  fabbar.classList.remove('menu-open');
  menuBtn.setAttribute('aria-expanded', 'false');
}
