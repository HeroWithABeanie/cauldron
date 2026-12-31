import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');

function rule(selector: string): string {
  const start = css.indexOf(selector + '{');
  return start < 0 ? '' : css.slice(start, css.indexOf('}', start));
}

describe('recipe identifier placement', () => {
  it('puts the recipe window badge after the title and centers it on the right', () => {
    const title = html.indexOf('id="viewTitle"');
    const badge = html.indexOf('id="viewIdentifier"');
    const close = html.indexOf('id="viewClose"');
    expect(title).toBeGreaterThan(-1);
    expect(badge).toBeGreaterThan(title);
    expect(close).toBeGreaterThan(badge);
    expect(rule('.vhead>.recipe-identifier')).toContain('align-self:center');
  });

  it('keeps tile badges in the swipeable text container at the top-right corner', () => {
    const badge = rule('.rtile .rin>.recipe-identifier');
    expect(badge).toContain('position:absolute');
    expect(badge).toContain('top:-12px');
    expect(badge).toContain('right:-14px');
  });
});
