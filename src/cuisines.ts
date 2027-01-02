export interface CuisineLabel {
  name: string;
  color: string;
  lightColor?: string;
  darkColor?: string;
  ink: string;
  icon: string;
}

function cuisineIcon(paths: string): string {
  return '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>';
}

export const CUISINE_LABELS: CuisineLabel[] = [
  { name: 'Mexican', color: '#F5C518', lightColor: '#8A6500', ink: '#1F2A22', icon: cuisineIcon('<path d="M19 43V10a5 5 0 0 1 10 0v33"/><path d="M19 29h-4a6 6 0 0 1-6-6v-5a3 3 0 0 1 6 0v5h4M29 34h4a6 6 0 0 0 6-6v-7a3 3 0 0 0-6 0v7h-4M10 43h28M24 12v3M24 22v3M24 32v3"/>') },
  { name: 'Asian', color: '#C62828', darkColor: '#FF5252', ink: '#FFFFFF', icon: cuisineIcon('<path d="M24 3v6M17 9h14v4H17zM17 35h14v4H17zM24 39v6M20 45l4-4 4 4"/><path d="M17 13C5 17 5 31 17 35M31 13c12 4 12 18 0 22M20 13c-5 6-5 16 0 22M28 13c5 6 5 16 0 22M24 13v22"/>') },
  { name: 'Greek', color: '#1F66A8', darkColor: '#64B5F6', ink: '#FFFFFF', icon: cuisineIcon('<path d="M5 17 24 6l19 11zM7 22h34M11 22v15M19.5 22v15M28.5 22v15M37 22v15M7 37h34M4 43h40"/>') },
  { name: 'Italian', color: '#2F7A45', darkColor: '#66BB6A', ink: '#FFFFFF', icon: cuisineIcon('<path d="M5 41V12c7-4 16-5 24-3v8h7v6l7 2v16M3 41h42M5 21c7-3 16-3 24-2M5 31c11-3 27-3 38 0"/><path d="M10 41v-4a2 2 0 0 1 4 0v4M22 41v-4a2 2 0 0 1 4 0v4M34 41v-4a2 2 0 0 1 4 0v4M11 27v-1M19 26v-1M27 26v-1M35 27v-1M11 16v-1M19 15v-1"/>') },
  { name: 'Western', color: '#6B3FA0', darkColor: '#C77DFF', ink: '#FFFFFF', icon: cuisineIcon('<path d="M17 44V13l7-10 7 10v31M13 44h22M17 25h14M22 32v7M26 32v7"/><circle cx="24" cy="18" r="4"/><path d="M24 16v2h2"/>') },
];

/** The filter window's extra option: recipes that have no cuisine label at all. */
export const CUISINE_NONE = '(none)';
export const CUISINE_NONE_LABEL: CuisineLabel = { name: CUISINE_NONE, color: '#79827B', darkColor: '#AAB4AC', ink: '#FFFFFF', icon: cuisineIcon('<circle cx="24" cy="24" r="16"/><path d="M12.8 35.2 35.2 12.8"/>') };

/** Whether a recipe passes a cuisine filter: no selection lets everything through; otherwise a matching label, or the
 *  '(none)' option for a recipe without any label, keeps it visible. Selections within the attribute combine as OR. */
export function cuisineMatches(labels: string[] | undefined, selected: string[]): boolean {
  if (!selected.length) return true;
  const have = recipeCuisineLabels(labels);
  if (have.some(function (l) { return selected.indexOf(l.name) > -1; })) return true;
  return have.length === 0 && selected.indexOf(CUISINE_NONE) > -1;
}

export function cuisineLabel(name: string): CuisineLabel | undefined {
  const wanted = name.trim().toLowerCase();
  return CUISINE_LABELS.find((label) => label.name.toLowerCase() === wanted);
}

export function recipeCuisineLabels(labels?: string[]): CuisineLabel[] {
  const label = cuisineLabel((labels || [])[0] || '');
  return label ? [label] : [];
}

export function selectedCuisineLabels(select?: HTMLSelectElement | null): string[] {
  if (!select || !select.value) return [];
  return [select.value];
}

export function setCuisineLabels(select: HTMLSelectElement | null | undefined, labels?: string[]): void {
  if (!select) return;
  const label = labels && labels[0] ? cuisineLabel(labels[0]) : undefined;
  select.value = label ? label.name : '';
}

export function clearCuisineLabels(select?: HTMLSelectElement | null): void {
  setCuisineLabels(select, []);
}

export function sameCuisineLabels(a?: string[], b?: string[]): boolean {
  const normalize = (labels?: string[]) => (labels && labels[0] ? labels[0].trim().toLowerCase() : '');
  return normalize(a) === normalize(b);
}
