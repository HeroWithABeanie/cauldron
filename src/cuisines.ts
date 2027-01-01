export interface CuisineLabel {
  name: string;
  color: string;
  ink: string;
  icon: string;
}

function cuisineIcon(paths: string): string {
  return '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>';
}

export const CUISINE_LABELS: CuisineLabel[] = [
  { name: 'Mexican', color: '#F5C518', ink: '#1F2A22', icon: cuisineIcon('<path d="M19 43V10a5 5 0 0 1 10 0v33"/><path d="M19 29h-4a6 6 0 0 1-6-6v-5a3 3 0 0 1 6 0v5h4M29 34h4a6 6 0 0 0 6-6v-7a3 3 0 0 0-6 0v7h-4M10 43h28M24 12v3M24 22v3M24 32v3"/>') },
  { name: 'Asian', color: '#C62828', ink: '#FFFFFF', icon: cuisineIcon('<path d="M24 3v6M17 9h14v4H17zM17 35h14v4H17zM24 39v6M20 45l4-4 4 4"/><path d="M17 13C5 17 5 31 17 35M31 13c12 4 12 18 0 22M20 13c-5 6-5 16 0 22M28 13c5 6 5 16 0 22M24 13v22"/>') },
  { name: 'Greek', color: '#1F66A8', ink: '#FFFFFF', icon: cuisineIcon('<path d="M5 17 24 6l19 11zM7 22h34M11 22v15M19.5 22v15M28.5 22v15M37 22v15M7 37h34M4 43h40"/>') },
  { name: 'Italian', color: '#2F7A45', ink: '#FFFFFF', icon: cuisineIcon('<path d="M5 41V12c7-4 16-5 24-3v8h7v6l7 2v16M3 41h42M5 21c7-3 16-3 24-2M5 31c11-3 27-3 38 0"/><path d="M10 41v-4a2 2 0 0 1 4 0v4M22 41v-4a2 2 0 0 1 4 0v4M34 41v-4a2 2 0 0 1 4 0v4M11 27v-1M19 26v-1M27 26v-1M35 27v-1M11 16v-1M19 15v-1"/>') },
  { name: 'Western', color: '#6B3FA0', ink: '#FFFFFF', icon: cuisineIcon('<path d="M24 13v5M6 26l18-8 18 8zM7 31q4-4 8.500 0t8.500 0t8.500 0t8.500 0M8 35h32M7 39h34v3a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z"/>') },
];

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
