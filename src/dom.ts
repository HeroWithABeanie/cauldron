// Looks up an element of index.html by its id. Unlike document.getElementById it never returns null: a missing id is a
// mistake in index.html or in the code, so it fails at once with the id in the message. T says which kind of element it is.
export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error('Missing element #' + id);
  return el as T;
}
