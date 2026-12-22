import { describe, it, expect, afterEach } from 'vitest';
import { createScan } from '../src/scan';
import { El } from './helpers/fakepage';

const g = globalThis as any;
const realSetTimeout = g.setTimeout;
const realNow = Date.now;

let log: string[];
let els: Map<string, El>;
let recipes: any[];
let recognizeImpl: (file: Blob, onStatus: (label: string) => void) => Promise<string>;

function setup() {
  log = []; els = new Map(); recipes = [];
  g.document = { getElementById: (id: string) => { if (!els.has(id)) els.set(id, new El(log, id)); return els.get(id)!; } };
  Date.now = () => 1000;
  recognizeImpl = () => Promise.resolve('2 cups flour\n1 tsp salt');
  createScan({
    recipes,
    saveR: () => log.push('saveR'),
    withAnim: (kind: string, fn: () => void) => { log.push('withAnim ' + kind); fn(); },
    renderRecipes: () => log.push('renderRecipes'),
    recognize: (file, onStatus) => recognizeImpl(file, onStatus),
  });
}

afterEach(() => { delete g.document; g.setTimeout = realSetTimeout; Date.now = realNow; });

const el = (id: string) => els.get(id)!;
const flush = () => new Promise((r) => realSetTimeout(r, 0));

async function scanPhoto() {
  el('recipeScanBtn').fire('click');
  (el('scanFile') as any).files = [new Blob(['x'])];
  el('scanFile').fire('change');
  await flush();
}

describe('the Scan a recipe window', () => {
  it('opens from the Add recipe window button and resets its fields', () => {
    setup();
    el('scanName').value = 'old';
    el('recipeScanBtn').fire('click');
    expect(log).toContain('dlgScan.showModal');
    expect(el('scanName').value).toBe('');
    expect(el('scanNameField').hidden).toBe(true);
    expect(el('scanStatus').hidden).toBe(true);
  });
  it('reads a chosen photo and shows the editable result', async () => {
    setup();
    await scanPhoto();
    expect(log).toContain('scanStatus.textContent="Preparing the scanner…"');
    expect(el('scanItems').value).toBe('2 cups flour\n1 tsp salt');
    expect(el('scanNameField').hidden).toBe(false);
    expect(el('scanPortionsField').hidden).toBe(false);
    expect(el('scanItemsField').hidden).toBe(false);
    expect(el('scanSave').hidden).toBe(false);
    expect(el('scanStatus').hidden).toBe(true);
  });
  it('cleans up empty lines from the recognized text', async () => {
    setup();
    recognizeImpl = () => Promise.resolve('  2 cups flour  \n\n 1 tsp salt\n');
    await scanPhoto();
    expect(el('scanItems').value).toBe('2 cups flour\n1 tsp salt');
  });
  it('saves the recipe with parsed ingredients and closes both windows', async () => {
    setup();
    el('dlgRecipe').showModal();
    await scanPhoto();
    el('scanName').value = ' Pancakes ';
    el('scanPortions').value = '4';
    el('scanForm').fire('submit');
    expect(recipes.length).toBe(1);
    expect(recipes[0]).toEqual({
      id: 1000, name: 'Pancakes', portions: 4,
      items: [{ text: 'flour', qty: 2, unit: 'cup' }, { text: 'salt', qty: 1, unit: 'tsp' }],
    });
    expect(log.filter((l) => l === 'saveR').length).toBe(1);
    expect(log).toContain('dlgScan.close');
    expect(log).toContain('dlgRecipe.close');
    await new Promise((r) => realSetTimeout(r, 400));
    expect(log).toContain('withAnim recipes');
    expect(log).toContain('renderRecipes');
  });
  it('does not save without a name, portions or ingredient lines', async () => {
    setup();
    el('dlgRecipe').showModal();
    await scanPhoto();
    el('scanForm').fire('submit');
    expect(recipes).toEqual([]);
    expect(el('scanStatus').textContent).toBe('Please fill in the recipe name and portions.');
    el('scanName').value = 'Soup'; el('scanPortions').value = '2';
    el('scanItems').value = '   ';
    el('scanForm').fire('submit');
    expect(recipes).toEqual([]);
    expect(el('scanStatus').textContent).toBe('No ingredients yet. Add at least one line.');
    expect(log).not.toContain('saveR');
    expect(log).not.toContain('dlgScan.close');
  });
  it('shows an error when the photo cannot be read', async () => {
    setup();
    recognizeImpl = () => Promise.reject(new Error('boom'));
    await scanPhoto();
    await flush();
    expect(el('scanStatus').textContent).toContain('could not be read');
    expect(el('scanStatus').hidden).toBe(false);
    expect(el('scanNameField').hidden).toBe(true);
    expect(el('scanPickBtn').disabled).toBe(false);
    expect(recipes).toEqual([]);
  });
  it('closes by the Close button or a tap on the backdrop, not by a tap inside', () => {
    setup();
    el('recipeScanBtn').fire('click');
    el('dlgScan').fire('click', { target: el('scanName') });
    expect(log).not.toContain('dlgScan.close');
    el('dlgScan').fire('click', { target: el('dlgScan') });
    expect(log).toContain('dlgScan.close');
    el('recipeScanBtn').fire('click');
    el('scanClose').fire('click');
    expect(log.filter((l) => l === 'dlgScan.close').length).toBe(2);
  });
});
