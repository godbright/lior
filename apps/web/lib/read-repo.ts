import { lstat, readdir, readFile, realpath } from "node:fs/promises";
import { join, sep } from "node:path";
import type { PageRow, SessionRow } from "./db-schema.ts";
import { docRow, MAX_DOC_BYTES, SESSIONS_DIR } from "./doc-row.ts";
import { isLibraryPath, MAX_PAGE_BYTES, MAX_PAGES, pageRow } from "./page-row.ts";
import { usesPlugin } from "./plugin.ts";

/** A file's text, only if it is a regular file that really lives inside the repo. */
async function inside(root: string, path: string): Promise<string | undefined> {
  try {
    const real = await realpath(join(root, path));
    if (!real.startsWith(root + sep)) return undefined;
    const info = await lstat(real);
    return info.isFile() && info.size <= MAX_DOC_BYTES ? await readFile(real, "utf8") : undefined;
  } catch {
    return undefined;
  }
}

/** The README and docs/, never following a link: it could lead outside the repo. */
async function library(root: string, repoId: number): Promise<PageRow[]> {
  const found: string[] = [];
  const walk = async (folder: string) => {
    const entries = await readdir(join(root, folder), { withFileTypes: true }).catch(() => []);
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const path = folder ? `${folder}/${entry.name}` : entry.name;
      if (entry.isFile() && isLibraryPath(path)) found.push(path);
      else if (entry.isDirectory() && !entry.name.startsWith(".") && entry.name !== "node_modules" && (folder || entry.name === "docs")) {
        await walk(path);
      }
    }
  };
  await walk("");
  const rows: PageRow[] = [];
  for (const path of found.slice(0, MAX_PAGES)) {
    const file = join(root, path);
    const info = await lstat(file);
    if (info.size <= MAX_PAGE_BYTES) rows.push(pageRow(repoId, path, await readFile(file, "utf8"), null, info.mtime.toISOString()));
  }
  return rows;
}

/** Reads one checked-out repo. Problems are reported, not thrown. */
export async function readRepo(root: string, repoId: number, repo: string) {
  const rows: SessionRow[] = [];
  const problems: string[] = [];
  const realRoot = await realpath(root); // throws if the repo itself is missing

  const plugin = usesPlugin(await inside(realRoot, ".claude/settings.json"));
  const hasHook = plugin || (await inside(realRoot, ".claude/hooks/require-session-doc.sh")) !== undefined;
  const hasRule = plugin || ((await inside(realRoot, "CLAUDE.md"))?.includes("## Session docs") ?? false);
  const found = { rows, problems, hasHook, hasRule, pages: await library(realRoot, repoId) };

  let folder: string;
  try {
    folder = await realpath(join(realRoot, SESSIONS_DIR));
  } catch {
    return found;
  }
  // A repo must not be able to point us at files outside itself.
  if (!folder.startsWith(realRoot + sep)) {
    problems.push(`${repo}: ${SESSIONS_DIR} points outside the repo`);
    return found;
  }

  for (const file of (await readdir(folder)).filter((f) => f.endsWith(".md")).sort()) {
    const path = join(folder, file);
    const info = await lstat(path);
    if (!info.isFile() || info.size > MAX_DOC_BYTES) {
      problems.push(`${repo}/${file}: skipped (not a regular file under 1 MB)`);
      continue;
    }
    const result = docRow(repoId, repo, file, await readFile(path, "utf8"), null);
    if (result.row) rows.push(result.row);
    problems.push(...result.problems);
  }
  return found;
}
