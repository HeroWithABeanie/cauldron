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
  const boxes = () => els.filterOptions.children.map((l) => l.children[0]);
  return { log, els, state, calls, boxes };
}

describe('createCuisineFilter (the Filter pill and its window)', () => {
  it('starts with Confirm and Clear filters inactive and no badge', () => {
    const { els } = setup();
    expect(els.filterConfirm.disabled).toBe(true);
    expect(els.filterClear.disabled).toBe(true);
    expect(els.filterBadge.hidden).toBe(true);
  });

  it('offers one checkbox per cuisine label', () => {
    const { boxes } = setup();
    expect(boxes().map((b) => b.value)).toEqual(['Mexican', 'Asian', 'Greek', 'Italian', 'Western']);
  });

  it('opens the window with the applied filter ticked', () => {
    const { els, boxes } = setup(['Greek']);
    els.filterBtn.fire('click');
    expect(els.dlgFilter.open).toBe(true);
    expect(boxes().filter((b) => b.checked).map((b) => b.value)).toEqual(['Greek']);
    expect(els.filterConfirm.disabled).toBe(false);
    expect(els.filterClear.disabled).toBe(false);
  });

  it('Confirm applies the selection, closes the window, animates and shows the badge', () => {
    const { els, state, calls, boxes } = setup();
    els.filterBtn.fire('click');
    const mexican = boxes().find((b) => b.value === 'Mexican')!;
    mexican.checked = true; mexican.fire('change');
    expect(els.filterConfirm.disabled).toBe(false);
    els.filterConfirm.fire('click');
    expect(state.cuisineFilter).toEqual(['Mexican']);
    expect(calls).toEqual([true]);   // the recipe filter runs with the search animation
    expect(els.dlgFilter.open).toBe(false);
    expect(els.filterBadge.hidden).toBe(false);
    expect(els.filterBadge.textContent).toBe('1');
    expect(els.filterBtn.classes.has('on')).toBe(true);
  });

  it('Clear filters removes the filter and animates', () => {
    const { els, state, calls, boxes } = setup(['Mexican', 'Greek']);
    els.filterBtn.fire('click');
    els.filterClear.fire('click');
    expect(state.cuisineFilter).toEqual([]);
    expect(calls).toEqual([true]);
    expect(boxes().some((b) => b.checked)).toBe(false);
    expect(els.filterBadge.hidden).toBe(true);
    expect(els.filterBtn.classes.has('on')).toBe(false);
  });

  it('keeps Clear filters available while a filter is applied, even with nothing ticked', () => {
    const { els, boxes } = setup(['Mexican']);
    els.filterBtn.fire('click');
    const mexican = boxes().find((b) => b.value === 'Mexican')!;
    expect(mexican.checked).toBe(true);
    mexican.checked = false; mexican.fire('change');
    expect(els.filterConfirm.disabled).toBe(true);   // nothing selected: nothing to confirm
    expect(els.filterClear.disabled).toBe(false);    // but a filter is still applied
  });

  it('the badge counts attributes, not selected values', () => {
    const { els, boxes } = setup();
    els.filterBtn.fire('click');
    boxes().forEach((b) => { b.checked = true; });
    els.filterConfirm.fire('click');
    expect(els.filterBadge.textContent).toBe('1');
  });
});
