import { describe, it, expect, afterEach, vi } from 'vitest';
import { closeTips, brokenLink, tipButton } from '../src/tips';
import { WARN_SVG, UNLINK_SVG } from '../src/icons';

const g = globalThis as any;
afterEach(() => { vi.useRealTimers(); delete g.document; delete g.window; });

// ---- a fake button, and a fake document that knows every button it created ----
class Btn {
  type = ''; className = ''; innerHTML = ''; style: Record<string, string> = {};
  attrs: Record<string, string> = {};
  listeners: Record<string, ((e: any) => void)[]> = {};
  stopped = 0;
  children: any[] = [];
  textContent = '';
  constructor(public doc: Doc, public tag = 'button') {}
  get cls() { return this.className.split(' ').filter(Boolean); }
  get classList() {
    const self = this;
    return {
      add(c: string) { if (!self.cls.includes(c)) self.className = self.cls.concat(c).join(' '); },
      remove(c: string) { self.className = self.cls.filter((x) => x !== c).join(' '); },
      contains(c: string) { return self.cls.includes(c); },
    };
  }
  setAttribute(k: string, v: string) { this.attrs[k] = v; }
  addEventListener(t: string, f: (e: any) => void) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  fire(type: string) { const ev = { type, stopPropagation: () => { this.stopped++; } }; (this.listeners[type] || []).forEach((f) => f(ev)); }
  appendChild(child: any) { this.children.push(child); }
  isTip = false;
  tipButtonSnap() { return JSON.stringify([this.type, this.cls.filter((c) => c !== 'hovtip').sort().join(' '), this.innerHTML, this.children.map((c) => c.textContent), this.attrs, this.style, this.stopped, this.cls.includes('show')]); }
  snap() { return JSON.stringify([this.type, this.className.split(' ').sort().join(' '), this.innerHTML, this.children.map((c) => c.textContent), this.attrs, this.style, Object.keys(this.listeners).sort(), this.stopped]); }
}
class Doc {
  buttons: Btn[] = [];
  createElement(tag: string) { if (tag !== 'button' && tag !== 'span') throw new Error('unexpected ' + tag); const b = new Btn(this, tag); if (tag === 'button') this.buttons.push(b); return b; }
  querySelectorAll(sel: string) {
    if (sel !== '.unlinked.show') throw new Error('unexpected selector ' + sel);
    return this.buttons.filter((b) => b.cls.includes('unlinked') && b.cls.includes('show'));
  }
}
const setup = (desk = false) => { vi.useFakeTimers(); const d = new Doc(); g.document = d; g.window = { matchMedia: (q: string) => ({ matches: desk && q === '(hover:hover) and (pointer:fine)' }) }; return d; };

describe('WARN_SVG', () => {
  it('is a valid SVG icon', () => {
    expect(WARN_SVG.startsWith('<svg viewBox="0 0 24 24"')).toBe(true);
    expect(UNLINK_SVG.startsWith('<svg')).toBe(true);
  });
});

describe('closeTips', () => {
  it('hides every open tooltip and nothing else', () => {
    const d = setup();
    const a = tipButton('warn', '<i/>', 'x') as any, b = tipButton('warn', '<i/>', 'y') as any;
    a.fire('click'); b.classList.add('act');
    expect(d.querySelectorAll('.unlinked.show').length).toBe(1);
    closeTips();
    expect(a.cls.includes('show')).toBe(false);
    expect(b.cls.includes('act')).toBe(true);
  });
});

describe('tipButton', () => {
  it('builds the button with its tooltip, using the same hover style as the unlinked button', () => {
    setup();
    const b = tipButton('warn', '<svg/>', 'Portion size was changed.') as any;
    expect(b.type).toBe('button');
    expect(b.className).toBe('unlinked hovtip warn');
    expect(b.attrs['aria-label']).toBe('Portion size was changed.');
    expect(b.innerHTML).toBe('<svg/>');
    expect(b.children.length).toBe(1);
    expect(b.children[0].textContent).toBe('Portion size was changed.');
  });
  it('with a mouse: no script-driven tooltip at all, so it cannot linger (the CSS hover shows it)', () => {
    setup(true);
    const b = tipButton('warn', '', 'a') as any;
    expect(Object.keys(b.listeners)).toEqual(['click']);   // no mouseenter any more
    b.fire('click');
    expect(b.cls.includes('show')).toBe(false);
    expect(b.stopped).toBe(1);                              // the click still does not reach the row underneath
    vi.advanceTimersByTime(10000);
    expect(b.cls.includes('show')).toBe(false);
  });
  it('on touch: a tap shows the tooltip, closes the others, and hides it after 3.5 seconds', () => {
    const d = setup(false);
    const a = tipButton('warn', '', 'a') as any, b = tipButton('warn', '', 'b') as any;
    a.fire('click');
    expect(a.cls.includes('show')).toBe(true);
    b.fire('click');
    expect(a.cls.includes('show')).toBe(false);
    expect(b.cls.includes('show')).toBe(true);
    expect(b.stopped).toBe(1);
    vi.advanceTimersByTime(3499); expect(b.cls.includes('show')).toBe(true);
    vi.advanceTimersByTime(2); expect(b.cls.includes('show')).toBe(false);
    expect(d.querySelectorAll('.unlinked.show').length).toBe(0);
  });
  it('on touch: a second tap restarts the 3.5 seconds', () => {
    setup(false);
    const a = tipButton('warn', '', 'a') as any;
    a.fire('click'); vi.advanceTimersByTime(3000); a.fire('click'); vi.advanceTimersByTime(3000);
    expect(a.cls.includes('show')).toBe(true);
    vi.advanceTimersByTime(600);
    expect(a.cls.includes('show')).toBe(false);
  });
  it('on touch: tapping the unlinked icon closes a warning that is still showing', () => {
    setup(false);
    const warn = tipButton('warn', '', 'w') as any, unl = brokenLink('', null) as any;
    warn.fire('click'); unl.fire('click');
    expect(warn.cls.includes('show')).toBe(false);
    expect(unl.cls.includes('show')).toBe(true);
  });
});

describe('brokenLink', () => {
  it('without an action: a plain button whose tap shows the tooltip', () => {
    setup();
    const b = brokenLink('tbrk', null) as any;
    expect(b.className).toBe('unlinked hovtip tbrk');
    expect(b.attrs['aria-label']).toBe('This item was unlinked from a recipe.');
    expect(b.style.cursor).toBe('default');
    b.fire('click');
    expect(b.cls.includes('show')).toBe(true);
  });
  it('with an action: a tap plays the press animation, then runs the action once', () => {
    setup();
    let ran = 0;
    const b = brokenLink('', () => { ran++; }) as any;
    expect(b.cls.includes('act')).toBe(true);
    expect(b.attrs['aria-label']).toBe('This item was unlinked from a recipe. Tap to re-link it.');
    b.fire('click'); b.fire('click');           // the second tap during the animation does nothing
    expect(b.cls.includes('pressed')).toBe(true);
    expect(ran).toBe(0);
    vi.advanceTimersByTime(250);
    expect(ran).toBe(1);
    expect(b.cls.includes('pressed')).toBe(false);
  });
  it('uses a custom note as tooltip text', () => {
    setup();
    const b = brokenLink('cardbrk', null, 'Custom note') as any;
    expect(b.children.length).toBe(1);
    expect(b.children[0].textContent).toBe('Custom note');
    expect(b.attrs['aria-label']).toBe('Custom note');
  });
});


