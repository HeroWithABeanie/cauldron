// The description indicator: a small pulsing red dot that shows an item has a description. It sits above the top left
// corner of a tile (tile layout) or the top right corner of a row (list layout) and is styled by .ddot in style.css.
// In both layouts it lives inside the part that slides with a swipe, so it moves along with the text.
import type { Item } from './types';

export function descDot(): HTMLElement {
  const d = document.createElement('span');
  d.className = 'ddot';
  d.setAttribute('aria-hidden', 'true');
  return d;
}

/**
 * Adds or removes the dot of every drawn item so it matches the item's description. Used when a description is saved or
 * an undo restores it, so the list does not have to be drawn again. A row keeps its dot inside the part that slides
 * with a swipe (.swfg); a tile keeps it inside its text block (.tin), which slides with a swipe.
 */
export function syncDescDots(list: ParentNode, items: Item[], keyOf: (it: Item) => string | number): void {
  const byKey: Record<string, Item> = {};
  items.forEach(function (it) { byKey[String(keyOf(it))] = it; });
  list.querySelectorAll('li[data-key]').forEach(function (li) {
    const it = byKey[(li as HTMLElement).dataset.key as string];
    if (!it) return;
    const host = li.querySelector(li.classList.contains('sw') ? '.swfg' : '.tin');
    if (!host) return;
    let cur: Element | null = null;
    Array.from(host.children).forEach(function (c) { if (c.classList.contains('ddot')) cur = c; });
    if (it.desc && !cur) host.appendChild(descDot());
    else if (!it.desc && cur) host.removeChild(cur);
  });
}
