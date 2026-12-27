// Normalises a data-layer response to a plain array.
// list(sort, limit) returns an array, filter(query, options) returns a page.
export function asItems(result) {
  if (Array.isArray(result)) return result;
  if (result && Array.isArray(result.items)) return result.items;
  return [];
}

// Loads every page of a filtered query, following the cursor until the end.
export async function fetchAllPages(fetcher, query = {}, options = {}) {
  const limit = options.limit || 500;
  const items = [];
  let cursor = null;
  let guard = 0;

  do {
    const page = await fetcher(query, { ...options, limit, ...(cursor ? { cursor } : {}) });
    if (Array.isArray(page)) {
      items.push(...page);
      break;
    }
    items.push(...(page?.items || []));
    cursor = page?.has_more ? page.next_cursor : null;
    guard += 1;
  } while (cursor && guard < 60);

  return items;
}