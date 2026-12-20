// Safe access to localStorage, in one place. Storage can be blocked (privacy settings) or full, and every
// caller used to repeat its own try/catch around it with a slightly different comment. The policy is the
// same everywhere and stays intentional: a read that fails returns null (callers keep their default), a
// write that fails saves nothing and reports false so the store can tell the person their list was not saved.
// JSON parsing stays with the caller: only the storage access itself is guarded here.

/** Reads a key. Returns null when the key is missing or storage is blocked. */
export function storageGet(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

/** Writes a key. Returns false when storage is full or blocked (nothing is saved in that case). */
export function storageSet(key: string, value: string): boolean {
  try { localStorage.setItem(key, value); return true; } catch { return false; }
}
