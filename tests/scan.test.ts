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
let discardThen: (() => void) | null;
let toasts: { msg: string; action?: (() => void) | null; ms?: number; label?: string }[];

const el = (id: string) => {
  if (!els.has(id)) els.set(id, new El(log, id));
  return els.get(id)!;
};
const flush = () => new Promise((r) => realSetTimeout(r, 0));

function setup() {
  log = []; els = new Map(); recipes = []; toasts = []; discardThen = null;
  let created = 0;
  g.document = {
    getElementById: (id: string) => el(id),
    createElement: (tag: string) => new El(log, tag + '#' + (++created)),
    createTextNode: (text: string) => {
      const node = new El(log, 'text#' + (++created));
      node.textContent = text;
      return node;
    },
  };
  Date.now = () => 1000;
  recognizeImpl = () => Promise.resolve('2 cups flour\n1 tsp salt');
  (el('scanFile') as any).click = () => log.push('scanFile.click');
  const scan = createScan({
    recipes,
    saveR: () => log.push('saveR'),
    withAnim: (kind: string, fn: () => void) => { log.push('withAnim ' + kind); fn(); },
    renderRecipes: () => log.push('renderRecipes'),
    recognize: (file, onStatus) => recognizeImpl(file, onStatus),
    showToast: (msg, action, ms, label) => { toasts.push({ msg, action, ms, label }); log.push('toast ' + msg + ' ' + label); },
    closeMenu: () => log.push('closeMenu'),
    openDiscard: (then) => { log.push('openDiscard'); discardThen = then; },
  });
  const previewList = el('scanPreviewList') as any;
  previewList.querySelectorAll = () => previewList.children.map((row: El, index: number) => {
    (row as any).offsetTop = index * 60;
    return row;
  });
  return scan;
}

afterEach(() => { delete g.document; g.setTimeout = realSetTimeout; Date.now = realNow; });

async function choosePhoto() {
  (el('scanFile') as any).files = [new Blob(['x'])];
  el('scanFile').fire('change');
  await flush();
}

describe('the Edit scanned recipe flow', () => {
  it('opens the OS photo picker immediately without opening the scan window', () => {
    const scan = setup();
    scan.pick();
    expect(log).toContain('scanFile.value=""');
    expect(log).toContain('scanFile.click');
    expect(log).not.toContain('dlgScan.showModal');
    expect(log).not.toContain('closeMenu');
  });
  it('opens a reset standalone scan window for Try again', () => {
    const scan = setup();
    el('scanName').value = 'old';
    el('scanItems').value = 'old ingredients';
    el('scanNameField').hidden = false;
    scan.open();
    expect(log).toContain('dlgScan.showModal');
    expect(el('scanName').value).toBe('');
    expect(el('scanItems').value).toBe('');
    expect(el('scanNameField').hidden).toBe(true);
    expect(el('scanStatus').hidden).toBe(true);
  });
  it('reads a chosen photo and opens the editable result window', async () => {
    const scan = setup();
    scan.pick();
    await choosePhoto();
    expect(log).toContain('dlgScan.showModal');
    expect(log).toContain('closeMenu');
    expect(el('scanItems').value).toBe('2 cups flour\n1 tsp salt');
    expect(el('scanNameField').hidden).toBe(false);
    expect(el('scanPortionsField').hidden).toBe(false);
    expect(el('scanItemsField').hidden).toBe(false);
    expect(el('scanSave').hidden).toBe(false);
    expect(el('scanStatus').hidden).toBe(true);
  });
  it('cleans up empty lines from the recognized text', async () => {
    const scan = setup();
    recognizeImpl = () => Promise.resolve('  2 cups flour  \n\n 1 tsp salt\n');
    scan.pick();
    await choosePhoto();
    expect(el('scanItems').value).toBe('2 cups flour\n1 tsp salt');
  });
  it('shows a banner with Try again when no text is found', async () => {
    const scan = setup();
    recognizeImpl = () => Promise.resolve('  \n ');
    scan.pick();
    await choosePhoto();
    expect(toasts.length).toBe(2);
    expect(toasts[1].msg).toBe('No text was found in this photo. Try a sharper, well-lit photo.');
    expect(toasts[1].label).toBe('Try again');
    expect(log).not.toContain('dlgScan.showModal');
    toasts[1].action!();
    expect(log).toContain('dlgScan.showModal');
  });
  it('shows a banner with Try again when the photo cannot be read', async () => {
    const scan = setup();
    recognizeImpl = () => Promise.reject(new Error('boom'));
    scan.pick();
    await choosePhoto();
    expect(toasts.length).toBe(2);
    expect(toasts[1].msg).toContain('could not be read [boom]');
    expect(toasts[1].label).toBe('Try again');
    expect(log).not.toContain('dlgScan.showModal');
    toasts[1].action!();
    expect(log).toContain('dlgScan.showModal');
    expect(el('scanPickBtn').disabled).toBe(false);
  });
  it('previews the recipe with parsed ingredients before saving it', async () => {
    const scan = setup();
    scan.pick();
    await choosePhoto();
    el('scanName').value = ' Pancakes ';
    el('scanPortions').value = '4';
    el('scanForm').fire('submit');
    expect(recipes).toEqual([]);
    expect(log).not.toContain('saveR');
    expect(log).toContain('dlgScan.close');
    expect(log).toContain('dlgScanPreview.showModal');
    expect(el('scanPreviewName').textContent).toBe('Pancakes');
    expect(el('scanPreviewPortions').textContent).toBe('up to 4 portions · 2 ingredients');
    expect(el('scanPreviewList').children.length).toBe(2);
    const firstName = el('scanPreviewList').children[0].children[0];
    expect(firstName.className).toBe('name');
    expect(firstName.children[0].className).toBe('qty');
    expect(firstName.children[0].textContent).toBe('2' + String.fromCharCode(160) + 'cups ');
    expect(firstName.children[1].textContent).toBe('flour');
    el('scanConfirm').fire('click');
    expect(recipes.length).toBe(1);
    expect(recipes[0]).toEqual({
      id: 1000, name: 'Pancakes', portions: 4,
      items: [{ text: 'flour', qty: 2, unit: 'cup' }, { text: 'salt', qty: 1, unit: 'tsp' }],
    });
    expect(log.filter((l) => l === 'saveR').length).toBe(1);
    expect(log).toContain('dlgScanPreview.close');
    await new Promise((r) => realSetTimeout(r, 400));
    expect(log).toContain('withAnim recipes');
    expect(log).toContain('renderRecipes');
  });
  it('caps a long preview list at six and a half rows', () => {
    const scan = setup();
    scan.open();
    el('scanName').value = 'Long recipe';
    el('scanPortions').value = '4';
    el('scanItems').value = Array.from({ length: 8 }, (_, i) => '1 pcs item ' + (i + 1)).join(String.fromCharCode(10));
    el('scanForm').fire('submit');
    expect(el('scanPreviewList').style.maxHeight).toBe('393px');
    el('scanEditAgain').fire('click');
    el('scanItems').value = '1 pcs one' + String.fromCharCode(10) + '2 cups two';
    el('scanForm').fire('submit');
    expect(el('scanPreviewList').style.maxHeight).toBe('');
  });
  it('clears the previous recipe values when picking a new photo', async () => {
    const scan = setup();
    el('scanName').value = 'Pisang goreng';
    el('scanPortions').value = '4';
    el('scanItems').value = 'old ingredients';
    el('scanNameField').hidden = false;
    scan.pick();
    expect(el('scanName').value).toBe('');
    expect(el('scanPortions').value).toBe('');
    expect(el('scanItems').value).toBe('');
    expect(el('scanNameField').hidden).toBe(true);
    await choosePhoto();
    expect(el('scanName').value).toBe('');
    expect(el('scanPortions').value).toBe('');
    expect(el('scanItems').value).toBe('2 cups flour\n1 tsp salt');
  });
  it('shows a confirmation banner only after Confirm', () => {
    const scan = setup();
    scan.open();
    el('scanName').value = 'Pancakes';
    el('scanPortions').value = '4';
    el('scanItems').value = '2 cups flour';
    el('scanForm').fire('submit');
    expect(recipes).toEqual([]);
    expect(toasts.some((t) => t.msg === 'Recipe successfully added.')).toBe(false);
    el('scanConfirm').fire('click');
    expect(recipes.length).toBe(1);
    expect(toasts.some((t) => t.msg === 'Recipe successfully added.')).toBe(true);
  });
  it('returns to the editable scan window without saving when Edit again is chosen', () => {
    const scan = setup();
    scan.open();
    el('scanName').value = 'Pancakes';
    el('scanPortions').value = '4';
    el('scanItems').value = '2 cups flour';
    el('scanForm').fire('submit');
    el('scanEditAgain').fire('click');
    expect(recipes).toEqual([]);
    expect(log).not.toContain('saveR');
    expect(log).toContain('dlgScanPreview.close');
    expect(log).toContain('dlgScan.showModal');
    expect(el('scanName').value).toBe('Pancakes');
    expect(el('scanPortions').value).toBe('4');
    expect(el('scanItems').value).toBe('2 cups flour');
  });
  it('does not save without a name, portions or ingredient lines', async () => {
    const scan = setup();
    scan.open();
    el('scanForm').fire('submit');
    expect(recipes).toEqual([]);
    expect(toasts.some((t) => t.msg === 'Please fill in the recipe name and portions.')).toBe(true);
    expect(el('scanStatus').hidden).toBe(true);
    el('scanName').value = 'Soup'; el('scanPortions').value = '2';
    el('scanItems').value = '   ';
    el('scanForm').fire('submit');
    expect(recipes).toEqual([]);
    expect(toasts.some((t) => t.msg === 'No ingredients yet. Add at least one line.')).toBe(true);
    expect(el('scanStatus').hidden).toBe(true);
    expect(log).not.toContain('saveR');
    expect(log).not.toContain('dlgScan.close');
  });
  it('closes an empty scan window without asking', () => {
    const scan = setup();
    scan.open();
    el('scanClose').fire('click');
    expect(log).not.toContain('openDiscard');
    expect(log).toContain('dlgScan.close');
  });
  it('asks before discarding a scan window that has something typed', () => {
    const scan = setup();
    scan.open();
    el('scanName').value = 'Pancakes';
    el('scanItems').value = '2 cups flour';
    el('scanClose').fire('click');
    expect(log).toContain('openDiscard');
    expect(log).not.toContain('dlgScan.close');
    discardThen!();
    expect(log).toContain('dlgScan.close');
  });
  it('asks before discarding a scan window when its backdrop is tapped', () => {
    const scan = setup();
    scan.open();
    el('scanPortions').value = '4';
    el('dlgScan').fire('click', { target: el('dlgScan') });
    expect(log).toContain('openDiscard');
    expect(log).not.toContain('dlgScan.close');
    discardThen!();
    expect(log).toContain('dlgScan.close');
  });
  it('asks before discarding everything from the preview window', () => {
    const scan = setup();
    scan.open();
    el('scanName').value = 'Pancakes';
    el('scanPortions').value = '4';
    el('scanItems').value = '2 cups flour';
    el('scanForm').fire('submit');
    expect(log).toContain('dlgScanPreview.showModal');
    el('scanPreviewClose').fire('click');
    expect(log).toContain('openDiscard');
    expect(log).not.toContain('dlgScanPreview.close');
    discardThen!();
    expect(log).toContain('dlgScanPreview.close');
    expect(recipes).toEqual([]);
  });
  it('asks before discarding from the preview window when its backdrop is tapped', () => {
    const scan = setup();
    scan.open();
    el('scanName').value = 'Pancakes';
    el('scanPortions').value = '4';
    el('scanItems').value = '2 cups flour';
    el('scanForm').fire('submit');
    el('dlgScanPreview').fire('click', { target: el('dlgScanPreview') });
    expect(log).toContain('openDiscard');
    expect(log).not.toContain('dlgScanPreview.close');
    discardThen!();
    expect(log).toContain('dlgScanPreview.close');
    expect(recipes).toEqual([]);
  });
  it('closes by the Close button or a tap on the backdrop, not by a tap inside', () => {
    const scan = setup();
    scan.open();
    el('dlgScan').fire('click', { target: el('scanName') });
    expect(log).not.toContain('dlgScan.close');
    el('dlgScan').fire('click', { target: el('dlgScan') });
    expect(log).toContain('dlgScan.close');
    scan.open();
    el('scanClose').fire('click');
    expect(log.filter((l) => l === 'dlgScan.close').length).toBe(2);
  });
});
