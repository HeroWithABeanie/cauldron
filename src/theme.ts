import { storageGet, storageSet } from './storage';

export const THEME_KEY = 'shopping-list-theme';
export type Theme = 'light' | 'dark';

export interface ThemeSwitchCtx {
  readonly root: HTMLElement;
  readonly switchEl: HTMLElement;
  readonly autoEl?: HTMLInputElement;
  readonly systemTheme?: () => Theme;
  readonly watchSystemTheme?: (listener: () => void) => void;
}

function deviceTheme(): Theme {
  return typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function watchDeviceTheme(listener: () => void): void {
  if (typeof window === 'undefined' || !window.matchMedia) return;
  const query = window.matchMedia('(prefers-color-scheme: dark)');
  if (query.addEventListener) query.addEventListener('change', listener);
  else query.addListener(listener);
}

export function createThemeSwitch(ctx: ThemeSwitchCtx): void {
  const saved = storageGet(THEME_KEY);
  const savedTheme: Theme | null = saved === 'light' || saved === 'dark' ? saved : null;
  const getSystemTheme = ctx.systemTheme || deviceTheme;
  const autoEl = ctx.autoEl;
  let auto = savedTheme === null;
  let theme: Theme = savedTheme || getSystemTheme();

  function sync(): void {
    const dark = theme === 'dark';
    ctx.root.setAttribute('data-theme', theme);
    ctx.switchEl.classList.toggle('dark', dark);
    ctx.switchEl.setAttribute('aria-checked', String(dark));
    const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
    ctx.switchEl.setAttribute('aria-label', label);
    ctx.switchEl.title = label;
    if (autoEl) autoEl.checked = auto;
  }

  ctx.switchEl.addEventListener('click', function () {
    auto = false;
    theme = theme === 'dark' ? 'light' : 'dark';
    storageSet(THEME_KEY, theme);
    sync();
  });

  if (autoEl) {
    autoEl.addEventListener('change', function () {
      auto = autoEl.checked;
      if (auto) {
        theme = getSystemTheme();
        storageSet(THEME_KEY, 'auto');
      } else storageSet(THEME_KEY, theme);
      sync();
    });
  }

  function systemChanged(): void {
    if (!auto) return;
    theme = getSystemTheme();
    sync();
  }

  const watch = ctx.watchSystemTheme || (ctx.systemTheme ? null : watchDeviceTheme);
  if (watch) watch(systemChanged);
  sync();
}
