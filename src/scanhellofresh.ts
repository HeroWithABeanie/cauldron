// HelloFresh recipe card parser: extracts ingredients for 4 portions from OCR text
// of HelloFresh recipe cards (Swedish). Handles the consistent card layout with
// portion columns (2P, 3P, 4P, ...), allergen numbers in names, and the
// "Basvaror"/"Skafferivaror" pantry section.

const SECTION_ING = 'ingredienser';
const SECTION_PANTRY = ['basvaror', 'skafferivaror'];
const SECTION_NUTRITION = 'näringsvärde';
const SECTION_ALLERGENS = 'allergener';

// Units that appear in parentheses after the ingredient name, e.g. "Långkornigt vitt ris (g)"
const UNIT_PAREN = /\((g|kg|ml|cl|dl|l|st|tsk|msk|krm|paket|påse|burk|flaska)\)/i;

// Allergen numbers like (75), 72), 13) 15), (g) 9) — remove them from names
function cleanAllergenNumbers(s: string): string {
  return s
    .replace(/\s*\(?\d+\)?\s*\)/g, ' ')   // (75), 72), 13)
    .replace(/\s*\d+\)\s*/g, ' ')          // 9) 15)
    .replace(/\s+/g, ' ')
    .trim();
}

// Extract unit from "(g)", "(st)", "(tsk)" etc. in the name
function extractUnit(name: string): { name: string; unit: string | null } {
  const m = name.match(UNIT_PAREN);
  if (m) {
    const unit = m[1].toLowerCase();
    const cleanName = name.replace(UNIT_PAREN, '').trim();
    return { name: cleanName, unit };
  }
  return { name, unit: null };
}

// Split a line into name part and quantity numbers
function splitNameAndQuantities(line: string): { name: string; quantities: number[] } | null {
  // Find the first quantity number (not part of an allergen number)
  // Quantities are standalone numbers, possibly with decimal comma
  const qtyPattern = /(?:^|\s)(\d+(?:[.,]\d+)?)(?=\s|$)/g;
  const matches: { index: number; value: number; raw: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = qtyPattern.exec(line)) !== null) {
    matches.push({ index: m.index, value: parseFloat(m[1].replace(',', '.')), raw: m[1] });
  }
  if (matches.length === 0) return null;
  const firstIdx = matches[0].index;
  const name = line.slice(0, firstIdx).trim();
  const quantities = matches.map(x => x.value);
  return { name, quantities };
}

// Detect portion column layout from a header row like "2P 3P 4P 5P 6P"
function detectColumns(line: string): { headers: string[]; fourPIndex: number } | null {
  const matches = line.match(/\dP/g);
  if (!matches || matches.length < 2) return null;
  const fourPIndex = matches.findIndex(h => h === '4P');
  return { headers: matches, fourPIndex: fourPIndex !== -1 ? fourPIndex : 1 };
}

// Check if a line is a portion header row
function isPortionHeader(line: string): boolean {
  const matches = line.match(/\dP/g);
  return !!matches && matches.length >= 2 && line.replace(/\dP/g, '').trim() === '';
}

// Check if a line is a section header
function isSectionHeader(line: string, sections: string[]): boolean {
  const lower = line.toLowerCase();
  return sections.some(s => lower.includes(s)) && line.length < 40;
}

/**
 * Parse HelloFresh OCR text and return ingredient lines formatted for the
 * existing parser: "qty unit name" per line. Pantry items get "1 pcs name".
 */
export function parseHelloFreshRecipe(text: string): string {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  if (lines.length === 0) return '';

  // Find section boundaries
  let ingStart = -1, pantryStart = -1, nutritionStart = -1;
  for (let i = 0; i < lines.length; i++) {
    const lower = lines[i].toLowerCase();
    if (ingStart === -1 && lower.includes(SECTION_ING)) ingStart = i;
    if (pantryStart === -1 && SECTION_PANTRY.some(s => lower.includes(s))) pantryStart = i;
    if (nutritionStart === -1 && lower.includes(SECTION_NUTRITION)) nutritionStart = i;
  }
  if (ingStart === -1) return '';

  const ingEnd = pantryStart !== -1 ? pantryStart : (nutritionStart !== -1 ? nutritionStart : lines.length);
  const pantryEnd = nutritionStart !== -1 ? nutritionStart : lines.length;

  // Detect column layout from the portion header row
  let fourPIndex = 1; // default: 2nd column (2P, 4P layout)
  for (let i = ingStart + 1; i < Math.min(ingStart + 6, ingEnd); i++) {
    const cols = detectColumns(lines[i]);
    if (cols) { fourPIndex = cols.fourPIndex; break; }
  }

  const result: string[] = [];

  // Parse regular ingredients
  for (let i = ingStart + 1; i < ingEnd; i++) {
    const line = lines[i];
    if (isPortionHeader(line)) continue;
    if (isSectionHeader(line, [...SECTION_PANTRY, SECTION_NUTRITION])) break;

    // Clean allergen numbers first
    const cleaned = cleanAllergenNumbers(line);
    const split = splitNameAndQuantities(cleaned);
    if (!split) continue;

    const { name: rawName, quantities } = split;
    if (quantities.length === 0) continue;

    const { name, unit } = extractUnit(rawName);
    if (!name) continue;

    // Pick the 4P quantity
    const qty = quantities[Math.min(fourPIndex, quantities.length - 1)];
    const unitStr = unit || 'pcs';
    result.push(`${qty} ${unitStr} ${name}`);
  }

  // Parse pantry items
  if (pantryStart !== -1) {
    for (let i = pantryStart + 1; i < pantryEnd; i++) {
      const line = lines[i];
      if (isPortionHeader(line)) continue;
      if (isSectionHeader(line, [SECTION_NUTRITION, SECTION_ALLERGENS])) break;

      // Pantry items may be a comma-separated list or table rows
      const cleaned = cleanAllergenNumbers(line);
      // If it has quantities, it's a table row — extract just the name
      const split = splitNameAndQuantities(cleaned);
      let names: string[] = [];
      if (split) {
        const { name: rawName } = split;
        const { name } = extractUnit(rawName);
        if (name) names = [name];
      } else {
        // Comma-separated list like "Salt, peppar, olivolja"
        names = cleaned.split(',').map(n => n.trim()).filter(n => n.length > 0 && n.length < 40);
      }
      for (const n of names) {
        result.push(`1 pcs ${n}`);
      }
    }
  }

  return result.join('\n');
}
