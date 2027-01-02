import { describe, it, expect, afterEach } from 'vitest';
import { createCuisineFilter } from '../src/cuisinefilter';
import { El } from './helpers/fakepage';

const g = globalThis as any;
afterEach(() => { delete g.document; delete g.window; });

function setup(cuisineFilter: string[] = []) {
  const log: string[] = [];
  const els: Record<string, El> = {};
  ['filterBtn', 'filterBadge', 'filterMenu', 'filterBackdrop', 'recipeCountrow', 'filterOptions', 'filterConfirm', 'filterClear'].forEach((id) => { els[id] = new El(log, id); });
  const listeners: Record<string, ((e: any) => void)[]> = {};
  let n = 0;
  g.document = {
    getElementById: (id: string) => els[id] || null,
    createElement: (t: string) => new El(log, '<' + t + '>' + (++n)),
    addEventListener: (t: string, f: (e: any) => void) => { (listeners[t] = listeners[t] || []).push(f); },
  };
  (els.recipeCountrow as any).getBoundingClientRect = () => ({ bottom: 120 });
  g.window = { addEventListener: () => {} };
  (els.filterBtn as any).closest = () => els.filterBtn;
  (els.filterMenu as any).closest = () => els.filterMenu;
  const outside = new El(log, 'outside');
  (outside as any).closest = () => null;
  const state = { cuisineFilter: cuisineFilter.slice() };
  const calls: boolean[] = [];
  const api = createCuisineFilter({ state, applyRecipeFilter: (a: boolean) => { calls.push(a); } });
  const pills = () => els.filterOptions.children;
  const pressed = (p: El) => p.getAttribute('aria-pressed') === 'true';
  const doc = (target: El, type = 'click', key?: string) => {
    const ev = {
      target, key, prevented: false, stopped: false,
      preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; },
    };
    (listeners[type] || []).forEach((f) => f(ev));
    return ev;
  };
  return { log, els, state, calls, pills, pressed, outside, doc, api };
}

describe('createCuisineFilter (the Filter pill and its context window)', () => {
  it('starts with Confirm and Clear filters inactive and no badge', () => {
    const { els } = setup();
    expect(els.filterConfirm.disabled).toBe(true);
    expect(els.filterClear.disabled).toBe(true);
    expect(els.filterBadge.hidden).toBe(true);
    expect(els.filterBtn.attrs['aria-expanded']).toBe('false');
    expect(els.filterMenu.attrs['aria-hidden']).toBe('true');
    expect((els.filterMenu as any).inert).toBe(true);
    expect(els.filterBackdrop.classes.has('open')).toBe(false);
  });

  it('offers one toggle pill per cuisine label, plus (none)', () => {
    const { pills } = setup();
    expect(pills().map((p) => p.value)).toEqual(['Mexican', 'Asian', 'Greek', 'Italian', 'Western', '(none)']);
    expect(pills().every((p) => p.getAttribute('aria-pressed') === 'false')).toBe(true);
  });

  it('a tap on a pill toggles its pressed state', () => {
    const { pills, pressed } = setup();
    pills()[0].fire('click');
    expect(pressed(pills()[0])).toBe(true);
    pills()[0].fire('click');
    expect(pressed(pills()[0])).toBe(false);
  });

  it('opens the context window with the applied filter pressed', () => {
    const { els, pills, pressed } = setup(['Greek']);
    els.filterBtn.fire('click');
    expect(els.filterBtn.attrs['aria-expanded']).toBe('true');
    expect(els.filterMenu.attrs['aria-hidden']).toBe('false');
    expect((els.filterMenu as any).inert).toBe(false);
    expect(els.filterBackdrop.classes.has('open')).toBe(true);
    expect((els.filterBackdrop.style as any).top).toBe('120px');
    expect(pills().filter(pressed).map((p) => p.value)).toEqual(['Greek']);
    expect(els.filterConfirm.disabled).toBe(false);
    expect(els.filterClear.disabled).toBe(false);
  });

  it('focuses the context window itself instead of a cuisine pill', () => {
    const { els, log } = setup();
    els.filterBtn.fire('click');
    expect(log.slice(-2)).toEqual([
      'filterMenu.attr tabindex=-1',
      'filterMenu.focus {"preventScroll":true}',
    ]);
  });

  it('toggles the window closed from the same button and restores its focus', () => {
    const { els, log } = setup();
    els.filterBtn.fire('click');
    els.filterBtn.fire('click');
    expect(els.filterBtn.attrs['aria-expanded']).toBe('false');
    expect(els.filterMenu.attrs['aria-hidden']).toBe('true');
    expect((els.filterMenu as any).inert).toBe(true);
    expect(els.filterBackdrop.classes.has('open')).toBe(false);
    expect(log).toContain('filterBtn.focus {"preventScroll":true}');
  });

  it('dismisses on an outside tap but keeps inside taps open', () => {
    const { els, outside, doc } = setup();
    els.filterBtn.fire('click');
    doc(els.filterMenu);
    expect(els.filterBtn.attrs['aria-expanded']).toBe('true');
    const ev = doc(outside);
    expect(els.filterBtn.attrs['aria-expanded']).toBe('false');
    expect([ev.prevented, ev.stopped]).toEqual([true, true]);
  });

  it('closes on Escape', () => {
    const { els, doc } = setup();
    els.filterBtn.fire('click');
    doc(els.filterMenu, 'keydown', 'Escape');
    expect(els.filterBtn.attrs['aria-expanded']).toBe('false');
  });

  it('keeps the original Mexican colors and provides a darker light-mode color', () => {
    const { pills } = setup();
    const mexican = pills()[0];
    expect(mexican.style['--c']).toBe('#F5C518');
    expect(mexican.style['--c-light']).toBe('#8A6500');
    expect(mexican.style['--ci']).toBe('#1F2A22');
  });

  it('provides brighter dark-mode colors without changing the selected colors', () => {
    const { pills } = setup();
    const colored = pills().slice(1, 5);
    expect(colored.map((p) => p.style['--c-dark'])).toEqual(['#FF5252', '#64B5F6', '#66BB6A', '#C77DFF']);
    expect(colored.map((p) => p.style['--c'])).toEqual(['#C62828', '#1F66A8', '#2F7A45', '#6B3FA0']);
    expect(pills()[0].style['--c-dark']).toBeUndefined();
    expect(pills()[5].style['--c-dark']).toBe('#AAB4AC');
    expect(pills()[5].style['--c']).toBe('#79827B');
  });

  it('Confirm applies the selection, closes the window, animates and shows the badge', () => {
    const { els, state, calls, pills } = setup();
    els.filterBtn.fire('click');
    pills()[0].fire('click');
    pills()[5].fire('click');
    expect(els.filterConfirm.disabled).toBe(false);
    els.filterConfirm.fire('click');
    expect(state.cuisineFilter).toEqual(['Mexican', '(none)']);
    expect(calls).toEqual([true]);
    expect(els.filterMenu.attrs['aria-hidden']).toBe('true');
    expect(els.filterBadge.hidden).toBe(false);
    expect(els.filterBadge.textContent).toBe('1');
    expect(els.filterBtn.classes.has('on')).toBe(true);
  });

  it('Clear filters removes the filter and animates', () => {
    const { els, state, calls, pills, pressed } = setup(['Mexican', 'Greek']);
    els.filterBtn.fire('click');
    els.filterClear.fire('click');
    expect(state.cuisineFilter).toEqual([]);
    expect(calls).toEqual([true]);
    expect(pills().some(pressed)).toBe(false);
    expect(els.filterBadge.hidden).toBe(true);
    expect(els.filterBtn.classes.has('on')).toBe(false);
  });

  it('keeps Clear filters available while a filter is applied, even with nothing pressed', () => {
    const { els, pills } = setup(['Mexican']);
    els.filterBtn.fire('click');
    pills()[0].fire('click');
    expect(els.filterConfirm.disabled).toBe(true);
    expect(els.filterClear.disabled).toBe(false);
  });

  it('the badge counts attributes, not selected values', () => {
    const { els, pills } = setup();
    els.filterBtn.fire('click');
    pills().forEach((p) => p.fire('click'));
    els.filterConfirm.fire('click');
    expect(els.filterBadge.textContent).toBe('1');
  });
});
