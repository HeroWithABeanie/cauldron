import { describe, it, expect } from 'vitest';
import { parseIngredients } from '../src/scanparse';

describe('parseIngredients', () => {
  it('parses quantities with units', () => {
    expect(parseIngredients('2 cups flour\n1 tsp salt\n500 g sugar')).toEqual([
      { text: 'flour', qty: 2, unit: 'cup' },
      { text: 'salt', qty: 1, unit: 'tsp' },
      { text: 'sugar', qty: 500, unit: 'g' },
    ]);
  });
  it('handles fractions, mixed numbers and decimal commas', () => {
    expect(parseIngredients('1/2 cup sugar')).toEqual([{ text: 'sugar', qty: 0.5, unit: 'cup' }]);
    expect(parseIngredients('1 1/2 cups flour')).toEqual([{ text: 'flour', qty: 1.5, unit: 'cup' }]);
    expect(parseIngredients('2,5 dl milk')).toEqual([{ text: 'milk', qty: 2.5, unit: 'dl' }]);
    expect(parseIngredients('½ tsp salt')).toEqual([{ text: 'salt', qty: 0.5, unit: 'tsp' }]);
  });
  it('defaults to pieces when there is no quantity or no known unit', () => {
    expect(parseIngredients('Salt to taste')).toEqual([{ text: 'Salt to taste', qty: 1, unit: 'pcs' }]);
    expect(parseIngredients('2 large eggs')).toEqual([{ text: 'large eggs', qty: 2, unit: 'pcs' }]);
  });
  it('skips empty lines and strips list bullets', () => {
    expect(parseIngredients('\n- 2 cans tomatoes\n• 1 onion\n\n')).toEqual([
      { text: 'tomatoes', qty: 2, unit: 'can' },
      { text: 'onion', qty: 1, unit: 'pcs' },
    ]);
  });
  it('keeps the whole line when nothing usable remains after the quantity', () => {
    expect(parseIngredients('2 cups')).toEqual([{ text: '2 cups', qty: 1, unit: 'pcs' }]);
  });
  it('maps English unit names to the app units', () => {
    expect(parseIngredients('1 can coconut milk\n2 tablespoons oil')).toEqual([
      { text: 'coconut milk', qty: 1, unit: 'can' },
      { text: 'oil', qty: 2, unit: 'tbsp' },
    ]);
  });
  it('maps Swedish units to the app units', () => {
    expect(parseIngredients('1 tsk salt\n2 st lökar\n0,5 dl vatten\n1 msk olja')).toEqual([
      { text: 'salt', qty: 1, unit: 'tsp' },
      { text: 'lökar', qty: 2, unit: 'pcs' },
      { text: 'vatten', qty: 0.5, unit: 'dl' },
      { text: 'olja', qty: 1, unit: 'tbsp' },
    ]);
  });
  it('treats an article before a known unit as quantity one', () => {
    expect(parseIngredients('a bottle of tomato ketchup\na bunch of parsley\na pinch of salt')).toEqual([
      { text: 'tomato ketchup', qty: 1, unit: 'bottle' },
      { text: 'parsley', qty: 1, unit: 'bunch' },
      { text: 'salt', qty: 1, unit: 'pinch' },
    ]);
  });
  it('recognizes an implicit unit before of without an article', () => {
    expect(parseIngredients('bottle of tomato ketchup\nbunch of parsley')).toEqual([
      { text: 'tomato ketchup', qty: 1, unit: 'bottle' },
      { text: 'parsley', qty: 1, unit: 'bunch' },
    ]);
    expect(parseIngredients('cup cake')).toEqual([{ text: 'cup cake', qty: 1, unit: 'pcs' }]);
  });
  it('ignores a standalone of after a unit with an explicit quantity', () => {
    expect(parseIngredients('1 bottle of tomato ketchup\n2 bunches of parsley\n1 cup of tea')).toEqual([
      { text: 'tomato ketchup', qty: 1, unit: 'bottle' },
      { text: 'parsley', qty: 2, unit: 'bunch' },
      { text: 'tea', qty: 1, unit: 'cup' },
    ]);
  });
  it('leaves articles before other ingredients as pieces', () => {
    expect(parseIngredients('an onion')).toEqual([{ text: 'an onion', qty: 1, unit: 'pcs' }]);
  });
  it('returns no items for empty text', () => {
    expect(parseIngredients('')).toEqual([]);
    expect(parseIngredients('  \n \n')).toEqual([]);
  });
});
