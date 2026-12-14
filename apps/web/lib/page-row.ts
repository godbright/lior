// The library: a repo's other Markdown, shown next to the session docs.
import type { PageRow } from "./db-schema.ts";

export const MAX_PAGE_BYTES = 256 * 1024;
export const MAX_PAGES = 300; // per repo

/** The README, and Markdown under docs/ that is not a session doc or the empty template. */
export function isLibraryPath(path: string): boolean {
  if (/^readme\.md$/i.test(path)) return true;
  if (!/^docs\/.+\.(md|markdown)$/i.test(path)) return false;
  if (path.startsWith("docs/ai/sessions/") || path === "docs/ai/TEMPLATE.md") return false;
  // Vendored and hidden folders are not the project's own writing.
  return !path.split("/").some((part) => part === "node_modules" || part.startsWith("."));
}

const FRONT_MATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

export function pageRow(repoId: number, path: string, source: string, blobSha: string | null, date: string): PageRow {
  // Postgres text cannot hold NUL.
  const text = source.replaceAll("\0", "").replace(/^﻿/, "");
  const front = FRONT_MATTER.exec(text);
  const body = front ? text.slice(front[0].length) : text;
  const named = front && /^title:[ \t]*(.+)$/m.exec(front[1]!)?.[1]?.trim().replace(/^(["'])(.*)\1$/, "$2");
  // A "# line" inside a code block is a comment, not a heading.
  const heading = /^#[ \t]+(.+)$/m.exec(body.replace(/^```[\s\S]*?^```/gm, ""))?.[1];
  const title = (named || heading || path.split("/").pop()!).replace(/[*`_]|!?\[([^\]]*)\]\([^)]*\)/g, "$1").trim();
  // Stored like session dates: a time of day with no zone, here UTC.
  return { repoId, path, blobSha, title: title.slice(0, 200) || path, date: date.slice(0, 19), body };
}
