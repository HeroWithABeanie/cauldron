import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8');

function groups(src: string): { label: string; names: string[] }[] {
  return Array.from(src.matchAll(/<optgroup label="([^"]+)">([\s\S]*?)<\/optgroup>/g)).map((m) => ({
    label: m[1],
    names: Array.from(m[2].matchAll(/<option value="[^"]*">([^<]+)<\/option>/g)).map((o) => o[1]),
  }));
}

const cooking = (app.match(/COOK_HTML='([^']*)'/) || [])[1] || '';
const all = groups(html).concat(groups(cooking));

describe('unit lists', () => {
  it('has the four categories in order', () => {
    expect(all.map((g) => g.label)).toEqual(['Mass', 'Volume', 'Packages', 'Cooking']);
  });
  it('sorts the units alphabetically within each category', () => {
    for (const g of all) expect(g.names).toEqual(g.names.slice().sort((a, b) => a.localeCompare(b)));
  });
  it('offers roll as a package unit', () => {
    expect(all.find((g) => g.label === 'Packages')!.names).toContain('roll');
  });
  it('has no Choose unit placeholder', () => {
    expect(html).not.toContain('Choose unit');
    expect(html).not.toMatch(/<select id="unit"[^>]*>\s*<option value="">/);
  });
});
