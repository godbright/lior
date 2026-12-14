import { FILTERS, type Filters } from "./queries.ts";

export type SearchParams = Promise<Record<string, string | string[]>>;

/** Reads filters and the page number from the address. */
export function readParams(params: Record<string, string | string[]>) {
  const filters: Filters = {};
  for (const key of [...FILTERS, "q"] as const) {
    const value = params[key];
    if (typeof value === "string" && value.trim()) filters[key] = value.replaceAll("\0", "").slice(0, 200);
  }
  const page = Math.min(Math.max(Math.trunc(Number(params.page)) || 1, 1), 10_000);
  return { filters, page };
}

export function filterHref(path: string, filters: Filters, page = 1) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) query.set(key, value);
  if (page > 1) query.set("page", String(page));
  return query.size ? `${path}?${query}` : path;
}
