import type { Recipe } from './types';
import { parseIngredients } from './scanparse';
import { parseHelloFreshRecipe } from './scanhellofresh';
import { unitLabel } from './units';
import { infoLine } from './viewtext';
import { createCamera } from './camera';

export interface ScanCtx {
  readonly recipes: Recipe[];
  saveR(): void;
  withAnim(kind: string, fn: () => void, lock?: boolean): void;
  renderRecipes(): void;
  recognize(file: Blob, onStatus: (label: string) => void): Promise<string>;
  showToast(msg: string, action?: (() => void) | null, ms?: number, label?: string): void;
  closeMenu(): void;
  /** Asks "Discard changes?"; `then` runs when it is confirmed. */
  openDiscard(then: () => void): void;
}

export interface Scan {
  open(): void;
  pick(): void;
  pickHelloFresh(): void;
  /** What Esc / a swipe down runs for the Edit scanned recipe window: ask first when something was typed. */
  requestCloseScan(): void;
  /** What Esc / a swipe down runs for the Preview recipe window: always ask before discarding the scan. */
  requestClosePreview(): void;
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
  const debugField = el('scanDebugField');
  const debugToggle = el('scanDebugToggle') as HTMLButtonElement;
  const debugEl = el('scanDebug') as HTMLTextAreaElement;
  let rawOcrText = '';
  const resultEls = ['scanNameField', 'scanPortionsField', 'scanItemsField', 'scanSave'].map(el);
  const previewDlg = el('dlgScanPreview') as HTMLDialogElement;
  const previewName = el('scanPreviewName');
  const previewPortions = el('scanPreviewPortions');
  const previewList = el('scanPreviewList') as HTMLUListElement;
  let pending: Recipe | null = null;
  let busy = false;
  let scanMode: 'generic' | 'hellofresh' = 'generic';

  // Process an image Blob through OCR and populate the scan dialog
  function processImage(file: Blob): void {
    if (busy) return;
    ctx.closeMenu();
    busy = true; pickBtn.disabled = true;
    report('Preparing the scanner…');
    ctx.recognize(file, report).then(function (text) {
      rawOcrText = text;
      debugEl.value = text;
      debugField.hidden = false;
      let cleaned: string;
      if (scanMode === 'hellofresh') {
        cleaned = parseHelloFreshRecipe(text);
        if (cleaned) {
          ctx.showToast('Pantry items added with 1 pcs — please adjust amounts before saving.', null, 8000);
        }
      } else {
        cleaned = text.split('\n').map(function (l) { return l.trim(); }).filter(Boolean).join('\n');
      }
      if (!cleaned) throw new Error('no text was found in the photo');
      itemsEl.value = cleaned;
      resultEls.forEach(function (f) { f.hidden = false; });
      showStatus('');
      show();
    }).catch(fail).finally(function () {
      busy = false; pickBtn.disabled = false; scanMode = 'generic';
    });
  }

  // Camera for guided HelloFresh capture
  const camera = createCamera({
    onCapture: function (blob) { processImage(blob); },
    onCancel: function () { scanMode = 'generic'; }
  });

  function showStatus(label: string): void {
    statusEl.textContent = label;
    statusEl.hidden = !label;
  }
  function reset(): void {
    fileEl.value = ''; nameEl.value = ''; portionsEl.value = ''; itemsEl.value = '';
    rawOcrText = ''; debugEl.value = ''; debugEl.hidden = true; debugToggle.textContent = 'Show raw OCR text';
    debugField.hidden = true;
    resultEls.forEach(function (f) { f.hidden = true; });
    showStatus(''); pickBtn.disabled = false; busy = false; pending = null;
  }
  function showDialog(dialog: HTMLDialogElement): void {
    if (!dialog.open) dialog.showModal();
    dialog.setAttribute('tabindex', '-1');
    dialog.focus({ preventScroll: true });
  }
  function show(): void {
    showDialog(dlg);
  }
  function open(): void {
    reset();
    show();
  }
  function pick(mode: 'generic' | 'hellofresh' = 'generic'): void {
    if (busy) return;
    scanMode = mode;
    reset();
    if (mode === 'hellofresh') {
      camera.open();
    } else {
      fileEl.click();
    }
  }
  function pickHelloFresh(): void {
    pick('hellofresh');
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

  function renderPreview(r: Recipe): void {
    previewName.textContent = r.name;
    previewPortions.textContent = infoLine(r, 'az');
    previewList.innerHTML = '';
    r.items.forEach(function (it) {
      const li = document.createElement('li');
      const span = document.createElement('span'); span.className = 'name';
      const qty = document.createElement('strong'); qty.className = 'qty';
      qty.textContent = it.qty + '\u00a0' + unitLabel(it.qty, it.unit) + ' ';
      span.appendChild(qty);
      span.appendChild(document.createTextNode(it.text));
      li.appendChild(span);
      previewList.appendChild(li);
    });
  }
  function fitPreview(): void {
    previewList.style.maxHeight = '';
    const rows = previewList.querySelectorAll<HTMLElement>('li:not(.empty)');
    if (rows.length > 6) {
      const a = rows[0], g = rows[6];
      previewList.style.maxHeight = (g.offsetTop + g.offsetHeight / 2 - a.offsetTop + 3) + 'px';
    }
  }
  function openPreview(r: Recipe): void {
    pending = r;
    renderPreview(r);
    dlg.close();
    showDialog(previewDlg);
    fitPreview();
    previewList.scrollTop = 0;
  }
  function scanDirty(): boolean {
    return !!(nameEl.value.trim() || itemsEl.value.trim() || portionsEl.value);
  }
  function requestCloseScan(): void {
    if (scanDirty()) ctx.openDiscard(function () { dlg.close(); });
    else dlg.close();
  }
  function requestClosePreview(): void {
    if (!pending) { previewDlg.close(); return; }
    ctx.openDiscard(function () { pending = null; previewDlg.close(); });
  }
  function editAgain(): void {
    if (!pending) return;
    pending = null;
    previewDlg.close();
    show();
  }
  function confirmRecipe(): void {
    const r = pending;
    if (!r) return;
    pending = null;
    ctx.recipes.unshift(r);
    ctx.saveR();
    previewDlg.close();
    ctx.showToast('Recipe successfully added.');
    setTimeout(function () { ctx.withAnim('recipes', ctx.renderRecipes); }, 340);
  }

  el('scanClose').addEventListener('click', requestCloseScan);
  dlg.addEventListener('click', function (ev) { if (ev.target === dlg) requestCloseScan(); });
  el('scanPreviewClose').addEventListener('click', requestClosePreview);
  el('scanEditAgain').addEventListener('click', editAgain);
  el('scanConfirm').addEventListener('click', confirmRecipe);
  previewDlg.addEventListener('click', function (ev) { if (ev.target === previewDlg) requestClosePreview(); });
  pickBtn.addEventListener('click', function () { pick(); });
  debugToggle.addEventListener('click', function () {
    debugEl.hidden = !debugEl.hidden;
    debugToggle.textContent = debugEl.hidden ? 'Show raw OCR text' : 'Hide raw OCR text';
  });
  fileEl.addEventListener('change', function () {
    const file = fileEl.files && fileEl.files[0];
    if (!file || busy) return;
    processImage(file);
  });
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (busy) return;
    const name = nameEl.value.trim();
    const portions = parseInt(portionsEl.value, 10);
    const items = parseIngredients(itemsEl.value);
    if (!name || !(portions > 0)) { ctx.showToast('Please fill in the recipe name and portions.'); return; }
    if (!items.length) { ctx.showToast('No ingredients yet. Add at least one line.'); return; }
    openPreview({ id: Date.now(), name: name, portions: portions, items: items });
  });
  return { open: open, pick: pick, pickHelloFresh: pickHelloFresh, requestCloseScan: requestCloseScan, requestClosePreview: requestClosePreview };
}
