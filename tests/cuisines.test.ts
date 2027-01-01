import { describe, it, expect } from 'vitest';
import { CUISINE_LABELS, clearCuisineLabels, recipeCuisineLabels, selectedCuisineLabels, setCuisineLabels } from '../src/cuisines';

describe('cuisine labels', () => {
  it('defines the five cuisine colors', () => {
    expect(CUISINE_LABELS.map((label) => [label.name, label.color])).toEqual([
      ['Mexican', '#F5C518'], ['Asian', '#C62828'], ['Greek', '#1F66A8'], ['Italian', '#2F7A45'], ['Western', '#6B3FA0'],
    ]);
  });

  it('gives every cuisine an icon that inherits the label text color', () => {
    CUISINE_LABELS.forEach((label) => {
      expect(label.icon).toContain('<svg viewBox="0 0 48 48"');
      expect(label.icon).toContain('stroke="currentColor"');
      expect(label.icon).toContain('<path ');
    });
  });

  it('keeps one selection and supports None', () => {
    const select = { value: 'Mexican' } as HTMLSelectElement;
    expect(selectedCuisineLabels(select)).toEqual(['Mexican']);
    setCuisineLabels(select, ['Asian']);
    expect(select.value).toBe('Asian');
    clearCuisineLabels(select);
    expect(select.value).toBe('');
    expect(selectedCuisineLabels(select)).toEqual([]);
    expect(recipeCuisineLabels(['Mexican', 'Asian']).map((label) => label.name)).toEqual(['Mexican']);
  });
});
