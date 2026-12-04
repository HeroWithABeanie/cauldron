import { nameParts, hyphenBreak, cutLength } from './names';
import { unitLabel } from './units';
import { isDesk } from './ui';
import type { Unit } from './types';

// Tile titles may break after . , - _ : / \ * + ! ? and ) and before (, except between two digits (1.5, 0,5).
// The name shrinks to fit its box first (down to TILE_LIMITS.min); then a word that is too wide is hyphenated, then a long name is shortened, and only what still does not fit is cut off with "...".
// Plain text nodes with <wbr> between them, so a name can never be read as HTML.
export function setTileName(el: HTMLElement, t: string, brand?: string): void {
  function addParts(into: HTMLElement, text: string): void {
    nameParts(text).forEach(function (part, i) {
      if (i) into.appendChild(document.createElement('wbr'));
      into.appendChild(document.createTextNode(part));
    });
  }
  el.textContent = '';
  if (brand) {
    const bb = document.createElement('b'); bb.className = 'brand';
    addParts(bb, brand);
    el.appendChild(bb);
    el.appendChild(document.createTextNode(' '));
  }
  addParts(el, t);
}

export function qtyText(it: { qty?: number; unit: Unit }): string {
  return it.qty ? it.qty + '\u00a0' + unitLabel(it.qty, it.unit) : '';
}

export function tileFit(el: HTMLElement, base: number, min: number, extra?: number): void {
  const tile = el.closest('.tile') as HTMLElement;
  const avail = tile.clientWidth - 39 - (extra || 0);
  let s = base;
  el.style.fontSize = s + 'px';
  while (el.scrollWidth > avail && s > min) { s -= .5; el.style.fontSize = s + 'px'; }
}

// Start sizes (px) of the name fit below. The fit only ever shrinks, so a short name keeps its start size and only long names shrink from it.
// A plain object so the test page (harness/tiles.html) can try other values.
export const TILE_START = { list: 24, recipePhone: 25.6, recipeDesk: 28 };

// The other limits of a tile name. A name that does not fit is handled in this order:
// 1. the font shrinks from its start size down to min (px); 2. a word that is still wider than the tile at min is hyphenated (only that word, see
// hyphenateName); 3. if the name still does not fit and has more than cutAbove characters, it is shortened to keep characters plus "...";
// 4. anything that still does not fit is cut off by the browser with "...".
// Hyphenation (hyphenBreak): a word of hyphenAfter characters or fewer is never broken; a word of up to splitUpTo characters is broken after
// splitAt characters; a longer word gets hyphenAfter characters and a hyphen on its first line. What is left is measured again and broken again only if it is still too wide.
export const TILE_LIMITS = { min: 15, hyphenAfter: 10, splitUpTo: 13, splitAt: 6, cutAbove: 36, keep: 33 };

// Names wrap onto up to three lines and shrink to fill the free space; at the minimum size they are cut off.
// Shared by Shopping list tiles and recipe tiles: break at spaces and punctuation, shrink the font until the name fits
// its box, and only at the smallest size cut it off with "...".
export function tileFitName(el: HTMLElement, s?: number, min?: number, lines?: number): void {
  const start = s || TILE_START.list, lo = min || TILE_LIMITS.min, n_ = lines || 3;
  let size = start;
  const box = el.parentNode as HTMLElement;
  function over(): boolean { return el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > box.clientHeight + 1 || el.scrollHeight > n_ * size * 1.4 + .4 * size + 2; }
  function shrink(): void {
    size = start;
    el.style.cssText = 'max-height:' + box.clientHeight + 'px;font-size:' + size + 'px;';
    while (over() && size > lo) { size -= .5; el.style.fontSize = size + 'px'; }
  }
  if (el.classList) { uncutName(el); unhyphenateName(el); }   // every fit starts from the whole name
  shrink();
  // a word that is still wider than the tile at the smallest size is hyphenated, and the name is fitted again
  if (over() && el.classList && el.scrollWidth > el.clientWidth + 1 && hyphenateName(el)) shrink();
  if (over() && el.classList && (el.textContent || '').length > TILE_LIMITS.cutAbove) {
    cutName(el, cutLength(el.textContent || '', TILE_LIMITS.keep));
    shrink();
  }
  if (over()) {
    const n = Math.min(n_, Math.max(1, Math.floor(box.clientHeight / (size * 1.4))));
    el.style.cssText += 'overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:' + n + ';';
  }
}

/** The pieces of a name that cannot be broken by the browser: [start, end] positions in the text, between spaces, soft break points (wbr) and our own line breaks. */
function unitsOf(el: HTMLElement): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const tw = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let pos = 0, start = -1;
  function end(): void { if (start >= 0) { out.push([start, pos]); start = -1; } }
  while (tw.nextNode()) {
    const n = tw.currentNode;
    if (n.nodeType === 1) { if (n.nodeName === 'WBR' || n.nodeName === 'BR') end(); continue; }
    const v = n.nodeValue || '';
    for (let i = 0; i < v.length; i++, pos++) {
      if (/\s/.test(v.charAt(i))) end(); else if (start < 0) start = pos;
    }
  }
  end();
  return out;
}

/** The text node and offset that hold the character position `at` of the name. */
function pointAt(el: HTMLElement, at: number): { node: Text; off: number } | null {
  const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let left = at;
  while (tw.nextNode()) {
    const n = tw.currentNode as Text, len = (n.nodeValue || '').length;
    if (left <= len) return { node: n, off: left };
    left -= len;
  }
  return null;
}

/** Breaks the words of a name that are wider than the tile (measured at the current font size, which is the smallest size when this is called).
 *  A hyphen and a line break go in, at the places hyphenBreak chooses; nothing is deleted, so search highlights stay. The hyphen is drawn by CSS (.hy::after).
 *  Returns true when something was broken. unhyphenateName takes the breaks out again. */
export function hyphenateName(el: HTMLElement): boolean {
  let changed = false;
  for (let guard = 0; guard < 40; guard++) {
    const cs = getComputedStyle(el);
    const room = el.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0) + .5;
    let broke = false;
    for (const u of unitsOf(el)) {
      const k = hyphenBreak(u[1] - u[0], TILE_LIMITS.hyphenAfter, TILE_LIMITS.splitUpTo, TILE_LIMITS.splitAt);
      if (!k) continue;
      const a = pointAt(el, u[0]), b = pointAt(el, u[1]);
      if (!a || !b) continue;
      const r = document.createRange(); r.setStart(a.node, a.off); r.setEnd(b.node, b.off);
      if (r.getBoundingClientRect().width <= room) continue;
      const p = pointAt(el, u[0] + k);
      if (!p) continue;
      const rest = p.node.splitText(p.off), parent = rest.parentNode as Node;
      const h = document.createElement('span'); h.className = 'hy';
      parent.insertBefore(h, rest); parent.insertBefore(document.createElement('br'), rest);
      broke = true; changed = true;
      break;   // the pieces changed: measure again
    }
    if (!broke) break;
  }
  return changed;
}

/** Takes out the breaks that hyphenateName put in. */
export function unhyphenateName(el: HTMLElement): void {
  const hs = el.querySelectorAll('span.hy');
  if (!hs.length) return;
  hs.forEach(function (h) {
    const nx = h.nextSibling;
    if (nx && nx.nodeName === 'BR') (nx as Element).remove();
    h.remove();
  });
  el.normalize();
}

/** Shortens a tile name to its first `keep` characters followed by "...". The rest is not deleted: it moves into a hidden span, so the search
 *  highlights keep working and uncutName can put the whole name back. The "..." is drawn by CSS (.ctd::after), so it is never part of the text. */
export function cutName(el: HTMLElement, keep: number): void {
  const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let left = keep, node: Text | null = null;
  while (tw.nextNode()) {
    const n = tw.currentNode as Text, len = (n.nodeValue || '').length;
    if (left <= len) { node = n; break; }
    left -= len;
  }
  if (!node) return;
  const c = (node.nodeValue || '').charCodeAt(left - 1);
  if (left > 0 && c >= 0xd800 && c <= 0xdbff) left--;   // never split an emoji
  const r = document.createRange();
  if (left === (node.nodeValue || '').length) {   // the cut falls at the end of a piece of text: start after it (and after a highlight or brand around it), so no empty copy of that element is left behind
    let n: Node = node;
    while (n.parentNode !== el && !n.nextSibling) n = n.parentNode as Node;
    r.setStartAfter(n);
  } else r.setStart(node, left);
  r.setEnd(el, el.childNodes.length);
  const rest = document.createElement('span'); rest.className = 'cutrest';
  rest.appendChild(r.extractContents());
  el.appendChild(rest); el.classList.add('ctd');
}

/** Puts back the part of a shortened name that cutName hid. */
export function uncutName(el: HTMLElement): void {
  el.classList.remove('ctd');
  const rest = Array.from(el.children).find(function (c) { return c.classList.contains('cutrest'); });
  if (!rest) return;
  while (rest.firstChild) el.insertBefore(rest.firstChild, rest);
  el.removeChild(rest);
  // a highlight or brand that was split by the cut becomes one element again
  el.querySelectorAll('mark.hl,b.brand').forEach(function (e) { if (!e.textContent) e.remove(); });
  el.querySelectorAll('mark.hl,b.brand').forEach(function (e) {
    let nx = e.nextSibling;
    while (nx && nx.nodeType === 1 && (nx as Element).tagName === e.tagName && (nx as Element).className === e.className) {
      while (nx.firstChild) e.appendChild(nx.firstChild);
      const gone = nx; nx = nx.nextSibling; el.removeChild(gone);
    }
  });
  el.normalize();
}

/** Calls onChange when one of the elements changes width without a window resize, for example a scrollbar appearing or disappearing while a search
 *  changes the number of tiles. The tile names are fitted again then, because the tiles just became wider or narrower. */
export function watchGridWidth(els: HTMLElement[], onChange: () => void): void {
  if (typeof ResizeObserver === 'undefined') return;
  els.forEach(function (el) {
    let w = el.clientWidth;
    new ResizeObserver(function () { if (el.clientWidth === w) return; w = el.clientWidth; onChange(); }).observe(el);
  });
}

/** Fit the text of every tile in the Shopping list grid. */
export function fitAll(): void {
  (document.getElementById('list') as HTMLElement).querySelectorAll<HTMLElement>('.tile').forEach(function (t) {
    if (!t.offsetWidth) return;
    const c = t.querySelector<HTMLElement>('.tcat'); if (c) tileFit(c, 12.8, 8);
    tileFitName(t.querySelector<HTMLElement>('.tname') as HTMLElement);
    tileFit(t.querySelector<HTMLElement>('.tqty') as HTMLElement, 17, 10, 0);
  });
}

// Recipe tiles follow the same rules as Shopping list tiles; computers allow one more line.
export function fitRTiles(): void {
  document.querySelectorAll<HTMLElement>('.rtile .rname').forEach(function (el) {
    if (!el.offsetWidth) return;
    const d = isDesk();
    tileFitName(el, d ? TILE_START.recipeDesk : TILE_START.recipePhone, TILE_LIMITS.min, d ? 4 : 3);
  });
}
