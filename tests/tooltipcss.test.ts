import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const rule = (sel: string): string => { const i = css.indexOf(sel + '{'); return i < 0 ? '' : css.slice(i, css.indexOf('}', i)); };

describe('the tooltip of the broken chain on a tile (v84)', () => {
  it('opens above the icon, against its right edge and no wider than the tile, instead of to its left where it ran off the screen', () => {
    const r = rule('.grid>li>.tbrk .tip');
    expect(r).toContain('right:0'); expect(r).toContain('bottom:calc(100% + 6px)'); expect(r).toContain('top:auto'); expect(r).toContain('transform:none');
    expect(r).toMatch(/max-width:min\(150px,calc\(100vw - 48px\)\)/);
  });
  it('the list layout keeps the tooltip to the left of the icon', () => {
    const r = rule('.tip');
    expect(r).toContain('right:calc(100% + 2px)'); expect(r).toContain('top:50%');
  });
});

describe('the Remove button of the "Remove from this item?" window (v84)', () => {
  it('is red when it can be used and an outlined, greyed button while the 3 seconds run', () => {
    expect(rule('#srcRemoveConfirm')).toContain('background:#c0392b'); expect(rule('#srcRemoveConfirm')).toContain('color:#fff');
    expect(rule('#srcRemoveConfirm.locked')).toContain('background:none'); expect(rule('#srcRemoveConfirm.locked')).toContain('cursor:not-allowed');
  });
  it('the button in the page has a countdown label and a fill', () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    expect(html).toContain('id="srcRemoveConfirm" aria-disabled="true"'); expect(html).toContain('id="srcRemoveFill"'); expect(html).toContain('id="srcRemoveLbl">Remove (3)</span>');
  });
});
