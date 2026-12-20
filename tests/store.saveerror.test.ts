// The store reports failed list saves through onSaveError (the app shows a toast then).
// One notification at a time: further failures stay silent until a save succeeds again.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { freshStore, seed } from './storeHelper';

const g = globalThis as any;
const realStorage = g.localStorage;
afterEach(() => { g.localStorage = realStorage; });

function blockingStorage(): void {
  g.localStorage = {
    getItem() { throw new Error('blocked'); },
    setItem() { throw new Error('blocked'); },
  };
}

describe('onSaveError', () => {
  it('notifies once until a save succeeds again', async () => {
    seed({ items: [] });
    const store = await freshStore();
    const cb = vi.fn();
    store.onSaveError(cb);

    blockingStorage();
    store.save('items');
    store.save('items');
    expect(cb).toHaveBeenCalledTimes(1);

    g.localStorage = realStorage;
    store.save('items');
    expect(cb).toHaveBeenCalledTimes(1);

    blockingStorage();
    store.save('items');
    expect(cb).toHaveBeenCalledTimes(2);
  });

  it('does not notify when saves succeed', async () => {
    seed({ items: [] });
    const store = await freshStore();
    const cb = vi.fn();
    store.onSaveError(cb);
    store.save('items');
    store.saveLocal('recipes');
    expect(cb).not.toHaveBeenCalled();
  });

  it('stops notifying after unsubscribe', async () => {
    seed({ items: [] });
    const store = await freshStore();
    const cb = vi.fn();
    const off = store.onSaveError(cb);
    off();
    blockingStorage();
    store.save('items');
    expect(cb).not.toHaveBeenCalled();
  });
});
