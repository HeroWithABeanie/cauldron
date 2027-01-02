import { describe, it, expect, afterEach } from 'vitest';
import { createCuisineFilter } from '../src/cuisinefilter';
import { El } from './helpers/fakepage';

const g = globalThis as any;
afterEach(() => { delete g.document; });

function setup(cuisineFilter: string[] = []) {
  const log: string[] = [];
  const els: Record<string, El> = {};
  ['filterBtn', 'filterBadge', 'dlgFilter', 'dlgFilterClose', 'filterOptions', 'filterConfirm', 'filterClear'].forEach((id) => { els[id] = new El(log, id); });
  let n = 0;
  g.document = {
    getElementById: (id: string) => els[id] || null,
    createElement: (t: string) => new El(log, '<' + t + '>' + (++n)),
  };
  const state = { cuisineFilter: cuisineFilter.slice() };
  const calls: boolean[] = [];
  createCuisineFilter({ state, applyRecipeFilter: (a: boolean) => { calls.push(a); } });
  const pills = () => els.filterOptions.children;
  const pressed = (p: El) => p.getAttribute('aria-pressed') === 'true';
  return { log, els, state, calls, pills, pressed };
}

describe('createCuisineFilter (the Filter pill and its window)', () => {
  it('starts with Confirm and Clear filters inactive and no badge', () => {
    const { els } = setup();
    expect(els.filterConfirm.disabled).toBe(true);
    expect(els.filterClear.disabled).toBe(true);
    expect(els.filterBadge.hidden).toBe(true);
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

  it('opens the window with the applied filter pressed', () => {
    const { els, pills, pressed } = setup(['Greek']);
    els.filterBtn.fire('click');
    expect(els.dlgFilter.open).toBe(true);
    expect(pills().filter(pressed).map((p) => p.value)).toEqual(['Greek']);
    expect(els.filterConfirm.disabled).toBe(false);
    expect(els.filterClear.disabled).toBe(false);
  });

  it('focuses the window itself instead of a cuisine pill', () => {
    const { els, log } = setup();
    els.filterBtn.fire('click');
    expect(log.slice(-3)).toEqual([
      'dlgFilter.showModal',
      'dlgFilter.attr tabindex=-1',
      'dlgFilter.focus {"preventScroll":true}',
    ]);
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
    pills()[0].fire('click');   // Mexican
    pills()[5].fire('click');   // (none)
    expect(els.filterConfirm.disabled).toBe(false);
    els.filterConfirm.fire('click');
    expect(state.cuisineFilter).toEqual(['Mexican', '(none)']);
    expect(calls).toEqual([true]);   // the recipe filter runs with the search animation
    expect(els.dlgFilter.open).toBe(false);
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
    pills()[0].fire('click');   // untick Mexican
    expect(els.filterConfirm.disabled).toBe(true);   // nothing selected: nothing to confirm
    expect(els.filterClear.disabled).toBe(false);    // but a filter is still applied
  });

  it('the badge counts attributes, not selected values', () => {
    const { els, pills } = setup();
    els.filterBtn.fire('click');
    pills().forEach((p) => p.fire('click'));
    els.filterConfirm.fire('click');
    expect(els.filterBadge.textContent).toBe('1');
  });
});
