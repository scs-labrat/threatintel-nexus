// Normalises a data-layer response to a plain array.
// list(sort, limit) returns an array, filter(query, options) returns a page.
export function asItems(result) {
  if (Array.isArray(result)) return result;
  if (result && Array.isArray(result.items)) return result.items;
  return [];
}