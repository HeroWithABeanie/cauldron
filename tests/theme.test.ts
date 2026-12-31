import { afterEach, describe, expect, it } from 'vitest';
import { createThemeSwitch, THEME_KEY, type Theme } from '../src/theme';
import { El } from './helpers/fakepage';

afterEach(() => { localStorage.clear(); });

function make(saved: string | null = null, system: Theme = 'light', watch?: (listener: () => void) => void) {
  if (saved !== null) localStorage.setItem(THEME_KEY, saved);
  const log: string[] = [];
  const root = new El(log, 'root');
  const switchEl = new El(log, 'themeSwitch');
  const autoEl = new El(log, 'themeAuto');
  createThemeSwitch({ root: root as any, switchEl: switchEl as any, autoEl: autoEl as any, systemTheme: () => system, watchSystemTheme: watch });
  return { root, switchEl, autoEl, setSystem: (value: Theme) => { system = value; } };
}

describe('the light and dark mode switch', () => {
  it('uses the device preference when nothing is saved', () => {
    const { root, switchEl, autoEl } = make(null, 'dark');
    expect(root.attrs['data-theme']).toBe('dark');
    expect(switchEl.classes.has('dark')).toBe(true);
    expect(switchEl.attrs['aria-checked']).toBe('true');
    expect(switchEl.attrs['aria-label']).toBe('Switch to light mode');
    expect((switchEl as any).title).toBe('Switch to light mode');
    expect(autoEl.checked).toBe(true);
  });

  it('uses a valid saved choice instead of the device preference', () => {
    const { root, switchEl, autoEl } = make('light', 'dark');
    expect(root.attrs['data-theme']).toBe('light');
    expect(switchEl.classes.has('dark')).toBe(false);
    expect(switchEl.attrs['aria-checked']).toBe('false');
    expect(autoEl.checked).toBe(false);
  });

  it('toggles the theme, updates the slider and saves each choice', () => {
    const { root, switchEl, autoEl } = make();
    switchEl.fire('click');
    expect([root.attrs['data-theme'], localStorage.getItem(THEME_KEY), switchEl.classes.has('dark'), switchEl.attrs['aria-checked'], autoEl.checked]).toEqual(['dark', 'dark', true, 'true', false]);
    switchEl.fire('click');
    expect([root.attrs['data-theme'], localStorage.getItem(THEME_KEY), switchEl.classes.has('dark'), switchEl.attrs['aria-checked'], autoEl.checked]).toEqual(['light', 'light', false, 'false', false]);
  });

  it('ignores an invalid saved value', () => {
    const { root, autoEl } = make('blue', 'dark');
    expect(root.attrs['data-theme']).toBe('dark');
    expect(autoEl.checked).toBe(true);
  });

  it('restores Auto from storage', () => {
    const { root, autoEl } = make('auto', 'dark');
    expect(root.attrs['data-theme']).toBe('dark');
    expect(autoEl.checked).toBe(true);
  });

  it('follows device theme changes while Auto is enabled', () => {
    let listener: (() => void) | null = null;
    const { root, switchEl, setSystem } = make(null, 'light', (cb) => { listener = cb; });
    setSystem('dark');
    listener!();
    expect([root.attrs['data-theme'], switchEl.classes.has('dark'), switchEl.attrs['aria-checked']]).toEqual(['dark', true, 'true']);
  });

  it('saves Auto and applies the current device theme when checked', () => {
    let listener: (() => void) | null = null;
    const { root, autoEl, setSystem } = make('dark', 'light', (cb) => { listener = cb; });
    autoEl.checked = true;
    autoEl.fire('change');
    expect([localStorage.getItem(THEME_KEY), root.attrs['data-theme'], autoEl.checked]).toEqual(['auto', 'light', true]);
    setSystem('dark');
    listener!();
    expect(root.attrs['data-theme']).toBe('dark');
  });

  it('keeps the current theme manually when Auto is unchecked', () => {
    let listener: (() => void) | null = null;
    const { root, autoEl, setSystem } = make(null, 'light', (cb) => { listener = cb; });
    autoEl.checked = false;
    autoEl.fire('change');
    expect(localStorage.getItem(THEME_KEY)).toBe('light');
    setSystem('dark');
    listener!();
    expect(root.attrs['data-theme']).toBe('light');
  });

  it('turns Auto off when the slider is used manually', () => {
    const { autoEl, switchEl } = make(null, 'light');
    switchEl.fire('click');
    expect([autoEl.checked, localStorage.getItem(THEME_KEY)]).toEqual([false, 'dark']);
  });
});
