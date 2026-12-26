import { storageGet, storageSet } from './storage';

export const THEME_KEY = 'shopping-list-theme';
export type Theme = 'light' | 'dark';

export interface ThemeSwitchCtx {
  readonly root: HTMLElement;
  readonly switchEl: HTMLElement;
  readonly systemTheme?: () => Theme;
}

function deviceTheme(): Theme {
  return typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function createThemeSwitch(ctx: ThemeSwitchCtx): void {
  const saved = storageGet(THEME_KEY);
  let theme: Theme = saved === 'light' || saved === 'dark' ? saved : (ctx.systemTheme || deviceTheme)();

  function sync(): void {
    const dark = theme === 'dark';
    ctx.root.setAttribute('data-theme', theme);
    ctx.switchEl.classList.toggle('dark', dark);
    ctx.switchEl.setAttribute('aria-checked', String(dark));
    const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
    ctx.switchEl.setAttribute('aria-label', label);
    ctx.switchEl.title = label;
  }

  ctx.switchEl.addEventListener('click', function () {
    theme = theme === 'dark' ? 'light' : 'dark';
    storageSet(THEME_KEY, theme);
    sync();
  });
  sync();
}
