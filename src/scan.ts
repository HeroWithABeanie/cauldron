import type { Recipe } from './types';
import { parseIngredients } from './scanparse';

export interface ScanCtx {
  readonly recipes: Recipe[];
  saveR(): void;
  withAnim(kind: string, fn: () => void, lock?: boolean): void;
  renderRecipes(): void;
  recognize(file: Blob, onStatus: (label: string) => void): Promise<string>;
  showToast(msg: string, action?: (() => void) | null, ms?: number, label?: string): void;
  closeMenu(): void;
}

export interface Scan {
  open(): void;
  pick(): void;
}

const STATUS_MS = 300000;
const ERROR_MS = 30000;

export function createScan(ctx: ScanCtx): Scan {
  const el = (id: string): HTMLElement => document.getElementById(id) as HTMLElement;
  const dlg = el('dlgScan') as HTMLDialogElement;
  const form = el('scanForm') as HTMLFormElement;
  const fileEl = el('scanFile') as HTMLInputElement;
  const pickBtn = el('scanPickBtn') as HTMLButtonElement;
  const statusEl = el('scanStatus');
  const nameEl = el('scanName') as HTMLInputElement;
  const portionsEl = el('scanPortions') as HTMLSelectElement;
  const itemsEl = el('scanItems') as HTMLTextAreaElement;
  const resultEls = ['scanNameField', 'scanPortionsField', 'scanItemsField', 'scanSave'].map(el);
  let busy = false;

  function showStatus(label: string): void {
    statusEl.textContent = label;
    statusEl.hidden = !label;
  }
  function reset(): void {
    fileEl.value = ''; nameEl.value = ''; portionsEl.value = ''; itemsEl.value = '';
    resultEls.forEach(function (f) { f.hidden = true; });
    showStatus(''); pickBtn.disabled = false; busy = false;
  }
  function show(): void {
    if (!dlg.open) dlg.showModal();
    dlg.setAttribute('tabindex', '-1');
    dlg.focus({ preventScroll: true });
  }
  function open(): void {
    reset();
    show();
  }
  function pick(): void {
    if (busy) return;
    reset();
    fileEl.click();
  }
  function report(label: string): void {
    if (dlg.open) showStatus(label);
    else ctx.showToast(label, null, STATUS_MS);
  }
  function fail(err: unknown): void {
    const detail = err instanceof Error ? (err.message || err.name)
      : typeof err === 'string' && err ? err : err ? String(err) : 'unknown error';
    showStatus('');
    const msg = detail === 'no text was found in the photo'
      ? 'No text was found in this photo. Try a sharper, well-lit photo.'
      : 'Sorry, this photo could not be read [' + detail + '].';
    ctx.showToast(msg, open, ERROR_MS, 'Try again');
  }

  el('scanClose').addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('click', function (ev) { if (ev.target === dlg) dlg.close(); });
  pickBtn.addEventListener('click', pick);
  fileEl.addEventListener('change', function () {
    const file = fileEl.files && fileEl.files[0];
    if (!file || busy) return;
    ctx.closeMenu();
    busy = true; pickBtn.disabled = true;
    report('Preparing the scanner…');
    ctx.recognize(file, report).then(function (text) {
      const cleaned = text.split('\n').map(function (l) { return l.trim(); }).filter(Boolean).join('\n');
      if (!cleaned) throw new Error('no text was found in the photo');
      itemsEl.value = cleaned;
      resultEls.forEach(function (f) { f.hidden = false; });
      showStatus('');
      show();
      nameEl.focus();
    }).catch(fail).finally(function () {
      busy = false; pickBtn.disabled = false;
    });
  });
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (busy) return;
    const name = nameEl.value.trim();
    const portions = parseInt(portionsEl.value, 10);
    const items = parseIngredients(itemsEl.value);
    if (!name || !(portions > 0)) { showStatus('Please fill in the recipe name and portions.'); return; }
    if (!items.length) { showStatus('No ingredients yet. Add at least one line.'); return; }
    ctx.recipes.unshift({ id: Date.now(), name: name, portions: portions, items: items });
    ctx.saveR();
    ctx.showToast('Recipe successfully added.');
    dlg.close();
    setTimeout(function () { ctx.withAnim('recipes', ctx.renderRecipes); }, 340);
  });
  return { open: open, pick: pick };
}
