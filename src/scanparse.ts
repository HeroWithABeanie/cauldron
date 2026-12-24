import type { RecipeItem } from './types';

const UNITS: Record<string, string> = {
  g: 'g', gr: 'g', gram: 'g', grams: 'g',
  kg: 'kg', kilogram: 'kg', kilograms: 'kg',
  ml: 'ml', millilitre: 'ml', millilitres: 'ml', milliliter: 'ml', milliliters: 'ml',
  cl: 'cl', dl: 'dl', l: 'l', litre: 'l', litres: 'l', liter: 'l', liters: 'l',
  tsp: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp',
  tbsp: 'tbsp', tbs: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp',
  pinch: 'pinch', pinches: 'pinch',
  cup: 'cup', cups: 'cup', c: 'cup',
  bag: 'bag', bags: 'bag', bottle: 'bottle', bottles: 'bottle', box: 'box', boxes: 'box',
  bunch: 'bunch', bunches: 'bunch', can: 'can', cans: 'can', carton: 'carton', cartons: 'carton',
  container: 'container', containers: 'container', jar: 'jar', jars: 'jar', loaf: 'loaf', loaves: 'loaf',
  pack: 'pack', packs: 'pack', roll: 'roll', rolls: 'roll', slice: 'slice', slices: 'slice',
  tub: 'tub', tubs: 'tub', tube: 'tube', tubes: 'tube',
  pc: 'pcs', pcs: 'pcs', piece: 'pcs', pieces: 'pcs',
  st: 'pcs', tsk: 'tsp', msk: 'tbsp', krm: 'pinch',
  paket: 'pack', påse: 'bag', påsar: 'bag',
  burk: 'jar', burkar: 'jar', flaska: 'bottle', flaskor: 'bottle',
};

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };

function round2(n: number): number { return Math.round(n * 100) / 100; }

function splitQty(line: string): { qty: number; rest: string } | null {
  let m = line.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)\s*/);
  if (m && +m[3] !== 0) return { qty: round2(+m[1] + +m[2] / +m[3]), rest: line.slice(m[0].length) };
  m = line.match(/^(\d+)\s*\/\s*(\d+)\s*/);
  if (m && +m[2] !== 0) return { qty: round2(+m[1] / +m[2]), rest: line.slice(m[0].length) };
  m = line.match(/^(½|¼|¾|⅓|⅔)\s*/);
  if (m && FRACTIONS[m[1]] !== undefined) return { qty: round2(FRACTIONS[m[1]]), rest: line.slice(m[0].length) };
  m = line.match(/^(\d+(?:[.,]\d+)?)\s*/);
  if (m) return { qty: parseFloat(m[1].replace(',', '.')), rest: line.slice(m[0].length) };
  return null;
}

function splitImplicitUnit(line: string): { unit: string; rest: string } | null {
  const m = line.match(/^(?:(a|an)\s+)?([A-Za-z]+)\.?\s*/i);
  if (!m) return null;
  const unit = UNITS[m[2].toLowerCase()];
  if (!unit) return null;
  const restWithOf = line.slice(m[0].length).replace(/^[\s,]+/, '');
  if (!m[1] && !/^of\s+/i.test(restWithOf)) return null;
  const rest = restWithOf.replace(/^of\s+/i, '').replace(/^[\s,]+/, '');
  return rest ? { unit, rest } : null;
}

export function parseIngredients(text: string): RecipeItem[] {
  const items: RecipeItem[] = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim().replace(/^[-*•]\s+/, '');
    if (!line) continue;
    const parsed = splitQty(line);
    if (!parsed) {
      const implicit = splitImplicitUnit(line);
      if (implicit) items.push({ text: implicit.rest, qty: 1, unit: implicit.unit });
      else items.push({ text: line, qty: 1, unit: 'pcs' });
      continue;
    }
    const qty = parsed.qty;
    let rest = parsed.rest.replace(/^[\s,]+/, '');
    const u = rest.match(/^([A-Za-z]+)\.?\s*/);
    const unit = u ? UNITS[u[1].toLowerCase()] : undefined;
    if (unit && u) rest = rest.slice(u[0].length).replace(/^[\s,]+/, '').replace(/^of\s+/i, '').replace(/^[\s,]+/, '');
    if (!rest) { items.push({ text: line, qty: 1, unit: 'pcs' }); continue; }
    items.push({ text: rest, qty, unit: unit || 'pcs' });
  }
  return items;
}
