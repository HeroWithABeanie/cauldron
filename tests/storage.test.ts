import { describe, it, expect, afterEach } from 'vitest';
import { storageGet, storageSet } from '../src/storage';

const g = globalThis as any;
const realStorage = g.localStorage;
afterEach(() => { g.localStorage = realStorage; });

function mockStorage(throws: boolean) {
  const data = new Map<string, string>();
  g.localStorage = {
    getItem(k: string) { if (throws) throw new Error('blocked'); return data.has(k) ? data.get(k)! : null; },
    setItem(k: string, v: string) { if (throws) throw new Error('blocked'); data.set(k, v); },
  };
  return data;
}

describe('storageGet', () => {
  it('returns the stored value', () => {
    const data = mockStorage(false);
    data.set('k', 'v');
    expect(storageGet('k')).toBe('v');
  });
  it('returns null for a missing key', () => {
    mockStorage(false);
    expect(storageGet('missing')).toBeNull();
  });
  it('returns null instead of throwing when storage is blocked', () => {
    mockStorage(true);
    expect(storageGet('k')).toBeNull();
  });
});

describe('storageSet', () => {
  it('writes the value and returns true', () => {
    const data = mockStorage(false);
    expect(storageSet('k', 'v')).toBe(true);
    expect(data.get('k')).toBe('v');
  });
  it('returns false instead of throwing when storage is blocked', () => {
    mockStorage(true);
    expect(storageSet('k', 'v')).toBe(false);
  });
});
