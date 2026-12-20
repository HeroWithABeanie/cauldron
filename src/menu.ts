const BACKGROUND = '.tabs,.sort,#list,#recipes,.syncfoot,#openItem,.fabcol,#searchbar,.toast,.authwrap';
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

export function closeMenu(fabbar: HTMLElement, menuBtn: HTMLElement): void {
  const wasOpen = fabbar.classList.contains('menu-open');
  fabbar.classList.remove('menu-open');
  menuBtn.setAttribute('aria-expanded', 'false');
  if (!wasOpen) return;
  const dismiss = backdrop(); if (dismiss) dismiss.hidden = true;
  unlockBackground(fabbar);
}
