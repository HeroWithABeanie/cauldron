import { EASE, noMotion } from './ui';

// ---- Show / hide rows with a height-and-fade animation (used by the search filter and the lists) ----
const PROPS = ['paddingTop', 'paddingBottom', 'marginTop', 'marginBottom', 'borderTopWidth', 'borderBottomWidth'];

function snap(el: HTMLElement): Keyframe {
  const cs = getComputedStyle(el) as unknown as Record<string, string>;
  const o: Keyframe = { height: el.getBoundingClientRect().height + 'px', opacity: cs.opacity };
  PROPS.forEach(function (p) { o[p] = cs[p]; });
  return o;
}
function zero(): Keyframe {
  const o: Keyframe = { height: '0px', opacity: 0 };
  PROPS.forEach(function (p) { o[p] = '0px'; });
  return o;
}

export function toggleEl(el: HTMLElement, show: boolean, animate?: boolean): void {
  const running = el.getAnimations().length > 0;
  if (!animate || noMotion() || !el.animate) {
    el.getAnimations().forEach(function (a) { a.cancel(); });
    el.hidden = !show; el.style.overflow = ''; return;
  }
  if (!running && el.hidden === !show) return;
  const wasHidden = el.hidden, cur = running ? snap(el) : null;
  el.getAnimations().forEach(function (a) { a.cancel(); });
  el.hidden = false; el.style.overflow = 'hidden';
  const nat = snap(el);
  const a = el.animate([cur || (wasHidden ? zero() : nat), show ? nat : zero()], { duration: 260, easing: EASE, fill: 'forwards' });
  a.onfinish = function () { if (!show) el.hidden = true; el.style.overflow = ''; a.cancel(); };
}

export function setLi(li: HTMLElement, show: boolean, animate?: boolean): void {
  const nw = show ? '1' : '0';
  if (animate && (li.dataset.show || '1') === nw) return;
  li.dataset.show = nw; toggleEl(li, show, animate);
}

export function markLast(ul: HTMLElement): void {
  let last: HTMLElement | null = null;
  ul.classList.add('f');
  ul.querySelectorAll<HTMLElement>('li').forEach(function (li) {
    li.classList.remove('last');
    if ((li.dataset.show || '1') === '1') last = li;
  });
  if (last) (last as HTMLElement).classList.add('last');
}

// ---- Search highlighting ----
export function clearMarks(root: HTMLElement): void {
  root.querySelectorAll('mark.hl').forEach(function (m) { m.replaceWith(document.createTextNode(m.textContent || '')); });
  root.normalize();
}

// Search treats every character that is not a letter or digit as a space: "coconut cashew", "coconut/cashew"
// and "coconut - cashew" all find "Coconut/Cashew". With no letters or digits typed, the text is searched as typed.
// Marks every match, also when it runs across the line breaks of a tile title (several text pieces).
export function markText(el: HTMLElement, re: RegExp): void {
  const nodes: Text[] = [], tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) {
    const pn = tw.currentNode.parentNode as Element;
    if (!(pn.closest && pn.closest('.qty'))) nodes.push(tw.currentNode as Text);
  }
  if (!nodes.length) return;
  const full = nodes.map(function (n) { return n.nodeValue; }).join(''), ranges: Array<[number, number]> = [];
  let m: RegExpExecArray | null;
  re.lastIndex = 0;
  while ((m = re.exec(full))) {
    if (!m[0].length) { re.lastIndex++; continue; }
    ranges.push([m.index, m.index + m[0].length]);
  }
  if (!ranges.length) return;
  let off = 0;
  nodes.forEach(function (n) {
    const t = n.nodeValue as string, start = off, end = off + t.length, segs: Array<[number, number]> = [];
    off = end;
    ranges.forEach(function (r) {
      const a = Math.max(r[0], start), b = Math.min(r[1], end);
      if (a < b) segs.push([a - start, b - start]);
    });
    if (!segs.length) return;
    const frag = document.createDocumentFragment(); let pos = 0;
    segs.forEach(function (sg) {
      frag.appendChild(document.createTextNode(t.slice(pos, sg[0])));
      const mk = document.createElement('mark'); mk.className = 'hl'; mk.textContent = t.slice(sg[0], sg[1]);
      frag.appendChild(mk);
      pos = sg[1];
    });
    frag.appendChild(document.createTextNode(t.slice(pos)));
    n.replaceWith(frag);
  });
}

// ---- Reorder animation (FLIP): remember where each element is, re-render, then slide each one from its old place ----
const keyOf = new WeakMap<object, number>();
let keyCount = 0;
/** A stable number for an object, used as the data-key of its row so the row can be found again after a re-render. */
export function keyFor(o: object): number {
  if (!keyOf.has(o)) keyOf.set(o, ++keyCount);
  return keyOf.get(o) as number;
}

export function flipReorder(container: ParentNode, sel: string, key: string, renderFn: () => void): void {
  const first: Record<string, DOMRect> = {};
  container.querySelectorAll<HTMLElement>(sel).forEach(function (el) { first[el.dataset[key] as string] = el.getBoundingClientRect(); });
  renderFn();
  if (noMotion()) return;
  container.querySelectorAll<HTMLElement>(sel).forEach(function (el) {
    const f = first[el.dataset[key] as string];
    if (!f || !f.height || !el.animate) return;
    const l = el.getBoundingClientRect(), dy = f.top - l.top, dx = f.left - l.left;
    if (Math.abs(dy) < 1 && Math.abs(dx) < 1) return;
    el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'translate(0,0)' }], { duration: 450, easing: EASE });
  });
}

// ---- Search in the tile layouts: tiles that stay glide to their new places, new matches pop in, tiles that drop out shrink away ----
// Our own animations per tile, so a new keystroke can replace them without touching other animations (the highlight of a new tile, for example).
const tileFx = new WeakMap<HTMLElement, Animation[]>();
// The inline position of a grid before the ghosts needed it to be "relative", so it can be put back.
const gridPos = new WeakMap<HTMLElement, string>();

/** Runs apply (which shows and hides tiles of the grid) and animates the change: the tiles that stay slide from where they were,
 *  new matches pop in, and a tile that drops out shrinks away as a ghost copy (the real one is hidden at once, so the layout is right straight away).
 *  sel finds the tiles inside the grid. Typing fast is fine: the next keystroke starts from where each tile is on screen at that moment. */
export function flipTiles(grid: HTMLElement, sel: string, apply: () => void): void {
  if (noMotion() || !grid.animate) { apply(); return; }
  const els = Array.from(grid.querySelectorAll<HTMLElement>(sel));
  const first = new Map<HTMLElement, DOMRect>(), opacity = new Map<HTMLElement, string>();
  els.forEach(function (el) {
    if (el.hidden) return;
    first.set(el, el.getBoundingClientRect());
    if (tileFx.has(el)) opacity.set(el, getComputedStyle(el).opacity);
  });
  apply();
  els.forEach(function (el) { (tileFx.get(el) || []).forEach(function (a) { a.cancel(); }); tileFx.delete(el); });
  const gr = grid.getBoundingClientRect(), gone: Array<{ el: HTMLElement; r: DOMRect }> = [];
  els.forEach(function (el) {
    const f = first.get(el);
    if (el.hidden) { if (f && f.width) gone.push({ el, r: f }); return; }
    const l = el.getBoundingClientRect();
    if (!l.width) return;
    let a: Animation;
    if (!f || !f.width) {
      a = el.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 380, delay: 90, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'backwards' });
    } else {
      const dx = f.left + f.width / 2 - (l.left + l.width / 2), dy = f.top + f.height / 2 - (l.top + l.height / 2), sx = f.width / l.width;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < .01) return;
      a = el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + sx + ')', opacity: opacity.get(el) || '1' }, { transform: 'none', opacity: '1' }], { duration: 450, easing: EASE });
    }
    tileFx.set(el, [a]);
  });
  if (!gone.length) return;
  if (!gridPos.has(grid)) gridPos.set(grid, grid.style.position);
  if (getComputedStyle(grid).position === 'static') grid.style.position = 'relative';
  const wrap = document.createElement('div');
  wrap.className = 'tghosts'; wrap.setAttribute('aria-hidden', 'true');
  wrap.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;z-index:5';
  grid.appendChild(wrap);
  gone.forEach(function (x) {
    const g = x.el.cloneNode(true) as HTMLElement;
    g.hidden = false; g.removeAttribute('id');
    Object.keys(g.dataset).forEach(function (k) { delete g.dataset[k]; });   // so the filters and fits never mistake the copy for a real tile
    g.classList.add('tgone'); g.setAttribute('inert', '');
    g.style.cssText += ';position:absolute;display:block;box-sizing:border-box;margin:0;list-style:none;left:' + (x.r.left - gr.left) + 'px;top:' + (x.r.top - gr.top) + 'px;width:' + x.r.width + 'px;height:' + x.r.height + 'px';
    wrap.appendChild(g);
    g.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.6)' }], { duration: 260, easing: 'ease-in', fill: 'forwards' }).onfinish = function () {
      g.remove();
      if (wrap.childNodes.length) return;
      wrap.remove();
      if (!grid.querySelector('.tghosts')) { grid.style.position = gridPos.get(grid) || ''; gridPos.delete(grid); }
    };
  });
}

// ---- Icons of the swipe-to-add-to-shopping-list gesture (recipe tiles and the recipe window) ----
export function popList(svg: Element | null | undefined): void {
  if (noMotion() || !svg || !svg.animate) return;
  const l = svg.querySelector('.lns'), p = svg.querySelector('.pls');
  if (l && l.animate) l.animate([{ transform: 'scaleX(.15)' }, { transform: 'scaleX(1.12)', offset: .55 }, { transform: 'scaleX(.97)', offset: .8 }, { transform: 'scaleX(1)' }], { duration: 600, easing: 'ease-out' });
  if (p && p.animate) p.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.6)', offset: .5 }, { transform: 'scale(.9)', offset: .75 }, { transform: 'scale(1)' }], { duration: 600, easing: 'ease-out' });
}
export function spinPlus(svg: Element | null | undefined): void {
  if (noMotion() || !svg || !svg.animate) return;
  const p = svg.querySelector('.pls');
  if (p && p.animate) p.animate([{ transform: 'rotate(0deg) scale(1)' }, { transform: 'rotate(180deg) scale(1.7)', offset: .5 }, { transform: 'rotate(360deg) scale(1)' }], { duration: 520, easing: 'cubic-bezier(.34,1.3,.64,1)' });
}
