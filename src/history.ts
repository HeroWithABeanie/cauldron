import type { HistoryEntry, Unit } from './types';

export interface HistoryRecord {
  text?: string;
  unit?: Unit;
  cat?: string;
  brand?: string;
}

export interface ItemHistoryCtx {
  readonly itemHistory: HistoryEntry[];
  saveHist(): void;
}

export interface ItemHistory {
  recordHistory(entries: HistoryRecord[]): void;
}

const MAX_BRANDS = 5;

export function withBrand(list: string[] | undefined, brand: string): string[] {
  const b = brand.trim(), k = b.toLowerCase();
  return [b].concat((list || []).filter(function (x) { return x.toLowerCase() !== k; })).slice(0, MAX_BRANDS);
}

export function createItemHistory(ctx: ItemHistoryCtx): ItemHistory {
  const itemHistory = ctx.itemHistory, saveHist = ctx.saveHist;

  function recordHistory(entries: HistoryRecord[]): void {
    const now = Date.now();
    entries.forEach(function (e) {
      if (!e || !e.text) return;
      const name = e.text.trim(), k = name.toLowerCase();
      const h = itemHistory.find(function (x) { return x.text.toLowerCase() === k; });
      const brand = (e.brand || '').trim();
      if (h) { h.text = name; if (e.unit) h.unit = e.unit; if (e.cat) h.cat = e.cat; if (brand) h.brands = withBrand(h.brands, brand); h.last = now; }
      else {
        const n: HistoryEntry = { text: name, unit: e.unit || '', cat: e.cat || '', last: now };
        if (brand) n.brands = [brand];
        itemHistory.push(n);
      }
    });
    if (itemHistory.length > 500) { itemHistory.sort(function (a, b) { return b.last - a.last; }); itemHistory.length = 500; }
    saveHist();
  }

  return { recordHistory };
}
