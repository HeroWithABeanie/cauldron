// Data that arrives from the server: sync.ts hands it to store.ts (store.replaceAll / store.applyChanges), the store has already updated and
// saved the list, so all that is left to do is to redraw. Changes that arrive as a patch ('apply') are animated, a full replacement is not.
// The code is the code that used to be in app.ts (step 2-4b); only the typing and the context are new.
import type { Kind } from './types';
import type { RemoteHow } from './store';

/** What it needs from the app. subscribe is store.onRemoteChange; it is passed in so this module does not touch the store or the page. */
export interface RemoteCtx {
  subscribe: (cb: (kind: Kind, how: RemoteHow) => void) => unknown;
  withAnim: (kind: string, fn: () => void, lock?: boolean) => void;
  render: () => void;
  renderRecipes: () => void;
}

export function watchRemote(ctx: RemoteCtx): void {
  ctx.subscribe(function (kind, how) {
    if (kind === 'items') {
      if (how === 'apply') ctx.withAnim('list', ctx.render, true); else ctx.render();
    } else if (kind === 'recipes') {
      if (how === 'apply') ctx.withAnim('recipes', function () { ctx.renderRecipes(); ctx.render(); }, true);
      else { ctx.renderRecipes(); ctx.render(); }
    }
  });
}
