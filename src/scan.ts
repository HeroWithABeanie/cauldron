import type { Recipe } from './types';
import { parseIngredients } from './scanparse';

export interface ScanCtx {
  readonly recipes: Recipe[];
  saveR(): void;
  withAnim(kind: string, fn: () => void, lock?: boolean): void;
  renderRecipes(): void;
  recognize(file: Blob, onStatus: (label: string) => void): Promise<string>;
}

export interface Scan {
  open(): void;
}

export function createScan(ctx: ScanCtx): Scan {
  const el = (id: string): HTMLElement => document.getElementById(id) as HTMLElement;
  const dlg = el('dlgScan') as HTMLDialogElement;
  const dlgRecipe = el('dlgRecipe') as HTMLDialogElement;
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
  function open(): void {
    reset();
    dlg.showModal();
    dlg.setAttribute('tabindex', '-1');
    dlg.focus({ preventScroll: true });
  }
  el('recipeScanBtn').addEventListener('click', open);
  el('scanClose').addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('click', function (ev) { if (ev.target === dlg) dlg.close(); });
  pickBtn.addEventListener('click', function () { fileEl.click(); });
  fileEl.addEventListener('change', function () {
    const file = fileEl.files && fileEl.files[0];
    if (!file || busy) return;
    busy = true; pickBtn.disabled = true;
    showStatus('Preparing the scanner…');
    ctx.recognize(file, showStatus).then(function (text) {
      itemsEl.value = text.split('\n').map(function (l) { return l.trim(); }).filter(Boolean).join('\n');
      resultEls.forEach(function (f) { f.hidden = false; });
      showStatus('');
      nameEl.focus();
    }).catch(function (err) {
      const detail = err && err.message ? ' [' + err.message + ']' : '';
      showStatus('Sorry, this photo could not be read' + detail + '. Try a sharper, well-lit photo.');
    }).finally(function () {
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
    dlg.close();
    dlgRecipe.close();
    setTimeout(function () { ctx.withAnim('recipes', ctx.renderRecipes); }, 340);
  });
  return { open: open };
}
