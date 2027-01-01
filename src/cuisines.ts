export interface CuisineLabel {
  name: string;
  color: string;
  ink: string;
}

export const CUISINE_LABELS: CuisineLabel[] = [
  { name: 'Mexican', color: '#F5C518', ink: '#1F2A22' },
  { name: 'Asian', color: '#C62828', ink: '#FFFFFF' },
  { name: 'Greek', color: '#1F66A8', ink: '#FFFFFF' },
  { name: 'Italian', color: '#2F7A45', ink: '#FFFFFF' },
  { name: 'Western', color: '#6B3FA0', ink: '#FFFFFF' },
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
