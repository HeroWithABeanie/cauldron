import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { descDot, syncDescDots } from '../src/descdot';

const g = globalThis as any;
afterEach(() => { delete g.document; });

// A tiny page: elements with a class, children, dataset and the few calls descdot.ts makes.
class El {
  children: El[] = []; parent: El | null = null; className = ''; dataset: Record<string, string> = {}; attrs: Record<string, string> = {};
  constructor(public tag: string, cls = '') { this.className = cls; }
  get classList() { const s = this; return { contains: (c: string) => s.className.split(' ').includes(c) }; }
  appendChild(c: El) { c.parent = this; this.children.push(c); return c; }
  removeChild(c: El) { this.children = this.children.filter((x) => x !== c); c.parent = null; return c; }
  setAttribute(k: string, v: string) { this.attrs[k] = v; }
  descendants(): El[] { return this.children.reduce((a: El[], c) => a.concat([c], c.descendants()), []); }
  querySelectorAll(_sel: string) { return this.descendants().filter((d) => d.tag === 'li' && 'key' in d.dataset); }
  querySelector(sel: string) { return this.descendants().find((d) => d.classList.contains(sel.slice(1))) || null; }
  dots() { return this.children.filter((c) => c.classList.contains('ddot')).length; }
}
function setup() { g.document = { createElement: (t: string) => new El(t) }; }
const items = [{ id: 'a', text: 'Eggs', desc: 'free range' }, { id: 'b', text: 'Milk' }] as any[];
const keyOf = (it: any) => it.id;

function tiles() {
  const ul = new El('ul', 'grid');
  const lis = items.map((it) => { const li = new El('li'); li.dataset.key = it.id; li.appendChild(new El('button', 'tile')); ul.appendChild(li); return li; });
  const tins = lis.map((li) => li.children[0].appendChild(new El('span', 'tin')));
  return { ul, lis, tins };
}
function rows() {
  const ul = new El('ul');
  const out = items.map((it) => { const li = new El('li', 'sw'); li.dataset.key = it.id; const fg = new El('div', 'swfg'); li.appendChild(new El('button', 'swact')); li.appendChild(fg); ul.appendChild(li); return { li, fg }; });
  return { ul, out };
}

describe('the description dot', () => {
  it('is a hidden decoration', () => {
    setup(); const d = descDot() as any;
    expect(d.tag).toBe('span'); expect(d.className).toBe('ddot'); expect(d.attrs['aria-hidden']).toBe('true');
  });
  it('tiles: added to the text block of an item with a description, never twice, removed when the description goes', () => {
    setup(); const { ul, lis, tins } = tiles();
    syncDescDots(ul as any, items, keyOf);
    expect([tins[0].dots(), tins[1].dots(), lis[0].dots()]).toEqual([1, 0, 0]);
    syncDescDots(ul as any, items, keyOf);
    expect(tins[0].dots()).toBe(1);
    const prev = items[0].desc; delete items[0].desc;
    syncDescDots(ul as any, items, keyOf);
    expect(tins[0].dots()).toBe(0);
    items[0].desc = prev;
  });
  it('rows: the dot goes inside the sliding part, not the li', () => {
    setup(); const { ul, out } = rows();
    syncDescDots(ul as any, items, keyOf);
    expect([out[0].fg.dots(), out[0].li.dots(), out[1].fg.dots()]).toEqual([1, 0, 0]);
    items[1].desc = 'ripe'; syncDescDots(ul as any, items, keyOf);
    expect(out[1].fg.dots()).toBe(1);
    delete items[1].desc; syncDescDots(ul as any, items, keyOf);
    expect(out[1].fg.dots()).toBe(0);
  });
  it('ignores rows whose item is gone', () => {
    setup(); const { ul, tins } = tiles();
    syncDescDots(ul as any, [items[1]], keyOf);
    expect([tins[0].dots(), tins[1].dots()]).toEqual([0, 0]);
  });
});

describe('the dot in the code', () => {
  const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  const lv = readFileSync(new URL('../src/listview.ts', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8');
  it('is a 7px red dot with a ping ring', () => {
    expect(css).toMatch(/\.ddot\{[^}]*width:7px;height:7px;[^}]*background:var\(--dot\)/);
    expect(css).toMatch(/\.ddot::after\{[^}]*animation:ddping 1\.8s/);
    expect(css).toMatch(/@keyframes ddping\{/);
  });
  it('sits at the top left of a tile (inside its text block) and 6px from the top right of a row', () => {
    expect(css).toMatch(/\.tin>\.ddot\{top:-3\.5px;left:-9\.5px\}/);
    expect(css).toMatch(/\.swfg>\.ddot\{top:6px;right:6px\}/);
  });
  it('dims and stops pulsing on checked items, tiles and rows', () => {
    expect(css).toMatch(/\.tile\.done \.ddot,li\.done \.ddot\{opacity:\.4\}/);
    expect(css).toMatch(/\.tile\.done \.ddot::after,li\.done \.ddot::after\{[^}]*animation:none;display:none/);
  });
  it('stops pulsing with reduced motion, and has a colour for light and dark', () => {
    expect(css).toMatch(/prefers-reduced-motion:reduce\)\{\.ddot::after\{animation:none;display:none\}\}/);
    expect(css).toContain('--dot:#e03a2c'); expect(css.match(/--dot:#ff5a4a/g)!.length).toBe(2);
  });
  it('is drawn in both layouts and kept in step when a description is saved or undone', () => {
    expect(lv.match(/descDot\(\)/g)!.length).toBe(2);
    expect(lv).toContain('syncDots');
    expect(app).toContain("store.onLocalChange('items',listView.syncDots)");
  });
});
