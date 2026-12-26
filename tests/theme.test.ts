import { afterEach, describe, expect, it } from 'vitest';
import { createThemeSwitch, THEME_KEY, type Theme } from '../src/theme';
import { El } from './helpers/fakepage';

afterEach(() => { localStorage.clear(); });

function make(saved: string | null = null, system: Theme = 'light') {
  if (saved !== null) localStorage.setItem(THEME_KEY, saved);
  const log: string[] = [];
  const root = new El(log, 'root');
  const switchEl = new El(log, 'themeSwitch');
  createThemeSwitch({ root: root as any, switchEl: switchEl as any, systemTheme: () => system });
  return { root, switchEl };
}

describe('the light and dark mode switch', () => {
  it('uses the device preference when nothing is saved', () => {
    const { root, switchEl } = make(null, 'dark');
    expect(root.attrs['data-theme']).toBe('dark');
    expect(switchEl.classes.has('dark')).toBe(true);
    expect(switchEl.attrs['aria-checked']).toBe('true');
    expect(switchEl.attrs['aria-label']).toBe('Switch to light mode');
    expect((switchEl as any).title).toBe('Switch to light mode');
  });

  it('uses a valid saved choice instead of the device preference', () => {
    const { root, switchEl } = make('light', 'dark');
    expect(root.attrs['data-theme']).toBe('light');
    expect(switchEl.classes.has('dark')).toBe(false);
    expect(switchEl.attrs['aria-checked']).toBe('false');
  });

  it('toggles the theme, updates the slider and saves each choice', () => {
    const { root, switchEl } = make();
    switchEl.fire('click');
    expect([root.attrs['data-theme'], localStorage.getItem(THEME_KEY), switchEl.classes.has('dark'), switchEl.attrs['aria-checked']]).toEqual(['dark', 'dark', true, 'true']);
    switchEl.fire('click');
    expect([root.attrs['data-theme'], localStorage.getItem(THEME_KEY), switchEl.classes.has('dark'), switchEl.attrs['aria-checked']]).toEqual(['light', 'light', false, 'false']);
  });

  it('ignores an invalid saved value', () => {
    const { root } = make('blue', 'dark');
    expect(root.attrs['data-theme']).toBe('dark');
  });
});
