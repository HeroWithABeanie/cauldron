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

describe('the hamburger menu with its nested search', () => {
  it('puts the search bar in the button row and the hamburger below the slider in the right-hand column', () => {
    const row = html.indexOf('id="fabRow"'), add = html.indexOf('id="openItem"'), bar = html.indexOf('id="searchbar"'),
      col = html.indexOf('class="fabcol"'), slider = html.indexOf('id="layoutSwitch"'), menu = html.indexOf('class="menuwrap"'), btn = html.indexOf('id="menuBtn"');
    expect(row).toBeGreaterThan(-1);
    expect(add).toBeGreaterThan(row);
    expect(bar).toBeGreaterThan(add);
    expect(col).toBeGreaterThan(bar);
    expect(slider).toBeGreaterThan(col);
    expect(menu).toBeGreaterThan(slider);
    expect(btn).toBeGreaterThan(menu);
    expect(html).not.toContain('searchbtn');
    expect(html).not.toContain('fabrow');
  });

  it('right-aligns the context menu on the hamburger instead of centering it', () => {
    const closed = rule('.fabmenu');
    const open = rule('.fabbar.menu-open:not(.add-menu-open) #menu');
    expect(closed).toContain('right:0');
    expect(closed).toContain('left:auto');
    expect(closed).toContain('transform-origin:bottom right');
    expect(closed).not.toContain('left:50%');
    expect(open).toContain('transform:none');
  });

  it('has a separate Add recipe menu with manual and photo entries', () => {
    expect(html).toContain('id="addRecipeMenu"');
    expect(html.indexOf('id="addRecipeMenu"')).toBeGreaterThan(html.indexOf('class="menuwrap addmenuwrap"'));
    expect(html.indexOf('id="addRecipeMenu"')).toBeLessThan(html.indexOf('id="searchbar"'));
    expect(html).toContain('id="addManualBtn"');
    expect(html).toContain('Enter manually');
    expect(html).toContain('id="addScanBtn"');
    expect(html).toContain('Scan from photo');
    expect(html).not.toContain('id="recipeScanBtn"');
    const closed = rule('#addRecipeMenu');
    expect(closed).toContain('left:0');
    expect(closed).toContain('right:auto');
    expect(closed).toContain('transform-origin:bottom left');
    expect(rule('.fabbar.menu-open.add-menu-open #addRecipeMenu')).toContain('transform:none');
  });

  it('has a sun and moon theme slider below a divider in the Shopping list menu', () => {
    expect(html).toContain('id="themeDivider"');
    expect(html).toContain('id="themeSwitch"');
    expect(html).toContain('id="themeAuto"');
    expect(html).toContain('theme-sun');
    expect(html).toContain('theme-moon');
    expect(html.indexOf('id="themeDivider"')).toBeGreaterThan(html.indexOf('id="wipe"'));
    expect(html.indexOf('id="themeSwitch"')).toBeGreaterThan(html.indexOf('id="themeDivider"'));
    expect(html.indexOf('id="themeAuto"')).toBeGreaterThan(html.indexOf('id="themeSwitch"'));
    expect(html.indexOf('<span>Auto</span>')).toBeLessThan(html.indexOf('id="themeAuto"'));
    expect(rule('.menu-divider')).toContain('height:1px');
    expect(rule('.theme-switch.dark .lthumb')).toContain('translateX(100%)');
    expect(rule('.theme-auto')).toContain('justify-content:space-between');
  });

  it('turns the Add recipe button into its own animated close button', () => {
    expect(rule('#openItemLabel')).toContain('max-width:200px');
    expect(rule('.fabbar.add-menu-open #openItem')).toContain('padding:12px');
    expect(rule('.fabbar.add-menu-open #openItem')).toContain('gap:0');
    expect(rule('.fabbar.add-menu-open #openItemLabel')).toContain('max-width:0');
    expect(rule('.fabbar.add-menu-open #openItemLabel')).toContain('opacity:0');
    expect(rule('.fabbar.add-menu-open #openItem svg')).toContain('transform:rotate(45deg)');
    expect(css).toContain('.fabbar.menu-open:not(.add-menu-open) #menuBtn,.fabbar.searching #menuBtn{background:var(--accent);color:var(--accent-ink)}');
  });

  it('has no dismissal layer element behind the menu', () => {
    expect(html).not.toContain('menuBackdrop');
    expect(css).not.toContain('.menu-backdrop');
  });

  it('dims and blurs the app behind the open menu, below the menu bar, and hides it once searching starts or the keyboard opens', () => {
    const base = rule('.fabbar::before');
    const open = rule('.fabbar.menu-open::before');
    const kb = rule('html.kb .fabbar.menu-open::before');
    expect(base).toContain('position:fixed');
    expect(base).toContain('inset:0');
    expect(base).toContain('visibility:hidden');
    expect(base).toContain('rgba(0,0,0,.35)');
    expect(base).toContain('backdrop-filter:blur(4px)');
    expect(open).toContain('opacity:1');
    expect(open).toContain('visibility:visible');
    expect(kb).toContain('opacity:0');
    expect(kb).toContain('visibility:hidden');
    expect(zIndex('.fabbar::before')).toBe(4);
    expect(zIndex('.fabbar')).toBe(5);
    expect(zIndex('.fabbar.menu-open')).toBeGreaterThan(zIndex('.filterwrap'));
    expect(css).not.toContain('body:has(.fabbar.searching)');
  });

  it('paints the context menu above the slider and add button', () => {
    expect(zIndex('.fabmenu')).toBeGreaterThan(zIndex('.lic'));
    expect(zIndex('.fabmenu')).toBeGreaterThan(zIndex('.fabbar #openItem'));
  });

  it('keeps the active menu above the frost and inactive controls below it', () => {
    const frost = zIndex('.fabbar::before');
    expect(zIndex('.fabbar.menu-open:not(.add-menu-open) .fabcol .menuwrap')).toBeGreaterThan(frost);
    expect(zIndex('.fabbar.add-menu-open .addmenuwrap')).toBeGreaterThan(frost);
    expect(zIndex('.searchbar')).toBeGreaterThan(frost);
    expect(zIndex('.fabbar #openItem')).toBeLessThan(frost);
    expect(zIndex('.lswitch')).toBeLessThan(frost);
    expect(rule('.fabbar')).toContain('left:0');
    expect(rule('.fabbar')).toContain('right:0');
    expect(rule('.fabbar')).toContain('margin:0 auto');
    expect(rule('.fabbar')).not.toContain('transform:');
  });

  it('makes room for the nested search bar and keeps the hamburger as an X while searching', () => {
    expect(css).toContain('.fabbar.menu-open:not(.add-menu-open) .addmenuwrap,.fabbar.searching .addmenuwrap{display:none}');
    expect(css).toContain('.fabbar.searching #menuBtn');
    const bar = rule('.searchbar');
    expect(bar).toContain('flex:1');
    expect(bar).toContain('height:53px');   // same height as the hamburger button
    expect(bar).toContain('pointer-events:auto');
    expect(bar).not.toContain('position:absolute');
  });
});

describe('the filter context window', () => {
  it('anchors a title-less menu below the filter button on the left', () => {
    expect(html).toContain('class="menuwrap filterwrap"');
    expect(html).toContain('id="filterMenu"');
    expect(html).not.toContain('id="dlgFilter"');
    expect(html).not.toContain('Filter by...');
    const menu = rule('#filterMenu');
    expect(menu).toContain('top:calc(100% + 10px)');
    expect(menu).toContain('left:0');
    expect(menu).toContain('right:auto');
    expect(menu).toContain('transform-origin:top left');
    expect(rule('#filterBtn[aria-expanded="true"] + #filterMenu')).toContain('visibility:visible');
  });

  it('turns the filter button into a circular close button with sliding content', () => {
    const open = rule('#filterBtn[aria-expanded="true"]');
    expect(open).toContain('max-width:36px');
    expect(open).toContain('border-radius:50%');
    expect(open).toContain('background:var(--accent)');
    expect(css).toContain('translateX(-150%)');
    expect(rule('#filterBtn[aria-expanded="true"] .filterclose')).toContain('translate(-50%,-50%) rotate(0)');
    expect(css).toContain('transform:translate(150%,-50%) rotate(90deg)');
    expect(rule('#filterMenu .filteractions>button')).toContain('padding:8px 10px');
    expect(rule('#filterMenu .filteractions>button')).toContain('border-radius:12px');
    expect(rule('#filterBtn[aria-expanded="true"] .filterbadge')).toContain('display:none');
  });

  it('adds a filter-owned blur below the count row over the bottom controls', () => {
    expect(html).toContain('id="recipeCountrow"');
    expect(html).toContain('id="filterBackdrop"');
    expect(html.indexOf('id="filterBackdrop"')).toBeGreaterThan(html.indexOf('id="recipeCountrow"'));
    const backdrop = rule('.filterbackdrop');
    expect(backdrop).toContain('position:fixed');
    expect(backdrop).toContain('bottom:0');
    expect(backdrop).toContain('backdrop-filter:blur(4px)');
    expect(rule('.filterbackdrop.open')).toContain('visibility:visible');
    expect(zIndex('.filterwrap')).toBeGreaterThan(zIndex('.filterbackdrop'));
    expect(zIndex('.filterwrap')).toBeGreaterThan(zIndex('.fabbar'));
    expect(zIndex('.fabbar')).toBeLessThan(zIndex('.filterbackdrop'));
  });
});
