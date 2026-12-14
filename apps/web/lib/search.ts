/** Words of a query; "quoted text" stays together. Lower-cased to match the stored text. */
export function searchTerms(query: string | undefined): string[] {
  const found = (query ?? "").slice(0, 200).replaceAll("\0", "").matchAll(/"([^"]+)"|([^\s"]+)/g);
  const terms = [...found].map((m) => (m[1] ?? m[2]!).trim().toLowerCase()).map((t) => t.replace(/^#(?=.)/, ""));
  return [...new Set(terms.filter(Boolean))].slice(0, 8);
}

/** A LIKE pattern that matches the term literally. */
export const likePattern = (term: string) => `%${term.replace(/[\\%_]/g, "\\$&")}%`;

/** Splits text into pieces, marking those that match a term. */
export function highlight(text: string, terms: string[]): { text: string; match: boolean }[] {
  if (!terms.length) return [{ text, match: false }];
  const escaped = [...terms].sort((a, b) => b.length - a.length).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return text
    .split(new RegExp(`(${escaped.join("|")})`, "i"))
    .map((piece, i) => ({ text: piece, match: i % 2 === 1 }))
    .filter((piece) => piece.text);
}

/**
 * For a term the card does not already show (title, summary, goal, tags, paths),
 * the stretch of the doc body around it.
 */
export function excerpt(shown: string[], body: string, terms: string[]): string | undefined {
  const visible = shown.join("\n").toLowerCase();
  const hidden = terms.find((t) => !visible.includes(t));
  if (!hidden) return undefined;
  const flat = body.replace(/^##\s+/gm, "").replace(/\s+/g, " ");
  const at = flat.toLowerCase().indexOf(hidden);
  if (at < 0) return undefined;
  const start = Math.max(0, at - 60);
  const end = Math.min(flat.length, at + hidden.length + 90);
  return `${start ? "…" : ""}${flat.slice(start, end).trim()}${end < flat.length ? "…" : ""}`;
}
