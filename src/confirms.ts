// The four confirmation windows: delete a recipe, discard changes, clear the whole list and remove the checked items.
// The first, third and fourth keep their button locked for a few seconds (timedConfirm); each also closes on its Cancel / No
// button and when its backdrop is clicked.
import { timedConfirm } from './timedconfirm';
import type { Item, Recipe } from './types';

/** What the windows need from the app: the actions that follow a confirmation. */
export interface ConfirmsCtx {
  readonly items: Item[];
  readonly wipeBtn: HTMLElement;
  dismissSearch(): void;
  performDelete(r: Recipe): void;
  doWipe(): void;
  removeChecked(): void;
}

export interface Confirms {
  openDelete(r: Recipe): void;
  /** Asks "Discard changes?"; `then` runs when it is confirmed (the caller's window closes). */
  openDiscard(then: () => void): void;
  openWipe(): void;
  openRemoveChecked(): void;
}

export function createConfirms(ctx: ConfirmsCtx): Confirms {
  const el = function (id: string): HTMLElement { return document.getElementById(id) as HTMLElement; };

  // ---- Delete recipe ----
  const dlgDelete = el('dlgDelete') as HTMLDialogElement,
    deleteYes = el('deleteYes'),
    deleteFill = el('deleteFill'),
    deleteLbl = el('deleteLbl');
  let deleteTarget: Recipe | null = null;
  const deleteConfirm = timedConfirm(dlgDelete, deleteYes, deleteFill, deleteLbl, 'Yes', 5);
  function openDelete(r: Recipe): void {
    deleteTarget = r;
    el('deleteName').textContent = r.name;
    el('deletePortions').textContent = 'up to ' + r.portions + (r.portions === 1 ? ' portion' : ' portions');
    el('deleteMsg').textContent = 'Delete this recipe and all of its ingredients?';
    deleteConfirm.open();
  }
  deleteYes.addEventListener('click', function () {
    if (deleteConfirm.locked()) return;
    if (!deleteTarget) return;
    const r = deleteTarget; deleteTarget = null;
    dlgDelete.close();
    ctx.dismissSearch();
    ctx.performDelete(r);
  });
  el('deleteCancel').addEventListener('click', function () { dlgDelete.close(); });
  el('deleteClose').addEventListener('click', function () { dlgDelete.close(); });
  dlgDelete.addEventListener('click', function (ev) { if (ev.target === dlgDelete) dlgDelete.close(); });

  // ---- Discard changes ----
  const dlgDiscard = el('dlgDiscard') as HTMLDialogElement,
    discardYes = el('discardYes'),
    discardFill = el('discardFill'),
    discardLbl = el('discardLbl');
  let discardThen: (() => void) | null = null;
  const discConfirm = timedConfirm(dlgDiscard, discardYes, discardFill, discardLbl, 'Yes', 2);
  function openDiscard(then: () => void): void {
    discardThen = then;
    discConfirm.open();
  }
  discardYes.addEventListener('click', function () {
    if (discConfirm.locked()) return;
    dlgDiscard.close();
    if (discardThen) discardThen();
  });
  el('discardCancel').addEventListener('click', function () { dlgDiscard.close(); });
  dlgDiscard.addEventListener('click', function (ev) { if (ev.target === dlgDiscard) dlgDiscard.close(); });

  // ---- Clear the whole list ----
  const dlgWipe = el('dlgWipe') as HTMLDialogElement,
    wipeYes = el('wipeYes'),
    wipeFill = el('wipeFill'),
    wipeLbl = el('wipeLbl'),
    wipeConfirm = timedConfirm(dlgWipe, wipeYes, wipeFill, wipeLbl, 'Yes', 5);
  function openWipe(): void {
    wipeConfirm.open();
  }
  ctx.wipeBtn.addEventListener('click', function () { if (ctx.items.length) openWipe(); });
  wipeYes.addEventListener('click', function () {
    if (wipeConfirm.locked()) return;
    dlgWipe.close();
    ctx.doWipe();
  });
  el('wipeNo').addEventListener('click', function () { dlgWipe.close(); });
  dlgWipe.addEventListener('click', function (ev) { if (ev.target === dlgWipe) dlgWipe.close(); });

  // ---- Remove the checked items ----
  const dlgRemove = el('dlgRemove') as HTMLDialogElement,
    removeYes = el('removeYes'),
    removeFill = el('removeFill'),
    removeLbl = el('removeLbl'),
    removeConfirm = timedConfirm(dlgRemove, removeYes, removeFill, removeLbl, 'Yes', 3);
  function openRemoveChecked(): void {
    removeConfirm.open();
  }
  removeYes.addEventListener('click', function () {
    if (removeConfirm.locked()) return;
    dlgRemove.close();
    ctx.removeChecked();
  });
  el('removeNo').addEventListener('click', function () { dlgRemove.close(); });
  dlgRemove.addEventListener('click', function (ev) { if (ev.target === dlgRemove) dlgRemove.close(); });

  return { openDelete, openDiscard, openWipe, openRemoveChecked };
}
