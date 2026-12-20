import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');

function rule(selector: string): string {
  const start = css.indexOf(selector + '{');
  return start < 0 ? '' : css.slice(start, css.indexOf('}', start));
}

function zIndex(selector: string): number {
  const match = rule(selector).match(/z-index:(\d+)/);
  return match ? Number(match[1]) : 0;
}

describe('the Shopping list hamburger menu layout', () => {
  it('puts the menu wrapper immediately after the add button and before the right-hand controls', () => {
    const add = html.indexOf('id="openItem"');
    const menu = html.indexOf('class="menuwrap"');
    const rightControls = html.indexOf('class="fabcol"');
    expect(add).toBeGreaterThan(-1);
    expect(menu).toBeGreaterThan(add);
    expect(rightControls).toBeGreaterThan(menu);
  });

  it('centers the context menu on the hamburger button', () => {
    const closed = rule('.fabmenu');
    const open = rule('.fabbar.menu-open .fabmenu');
    expect(closed).toContain('left:50%');
    expect(closed).toContain('right:auto');
    expect(closed).toContain('transform-origin:bottom center');
    expect(closed).toContain('translateX(-50%)');
    expect(open).toContain('transform:translateX(-50%)');
  });

  it('covers the screen while the menu is open and keeps the fabbar above it', () => {
    expect(rule('.menu-backdrop')).toContain('position:fixed');
    expect(rule('.menu-backdrop')).toContain('inset:0');
    expect(rule('.fabbar.menu-open')).toContain('z-index:1001');
  });

  it('paints the context menu above the slider and add button', () => {
    expect(zIndex('.fabmenu')).toBeGreaterThan(zIndex('.lic'));
    expect(zIndex('.fabmenu')).toBeGreaterThan(zIndex('.fabbar #openItem'));
  });
});
