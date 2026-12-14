/**
 * Where a relative link inside a Markdown file points, as a path from the repo's root.
 * Undefined if it leaves the repo or is not a path at all.
 */
export function resolveLink(from: string, href: string): string | undefined {
  if (!href || /^[a-z][a-z0-9+.-]*:|^\/\/|^#/i.test(href)) return undefined;
  let target: string;
  try {
    target = decodeURIComponent(href.split(/[?#]/)[0]!);
  } catch {
    return undefined;
  }
  if (!target) return undefined;
  const parts = target.startsWith("/") ? [] : from.split("/").slice(0, -1);
  for (const part of target.split("/")) {
    if (!part || part === ".") continue;
    if (part !== "..") parts.push(part);
    else if (!parts.length) return undefined;
    else parts.pop();
  }
  return parts.join("/") || undefined;
}
