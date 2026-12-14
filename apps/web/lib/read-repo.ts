import { lstat, readdir, readFile, realpath } from "node:fs/promises";
import { join, sep } from "node:path";
import type { SessionRow } from "./db-schema.ts";
import { docRow, MAX_DOC_BYTES, SESSIONS_DIR } from "./doc-row.ts";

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

/** Reads one checked-out repo. Problems are reported, not thrown. */
export async function readRepo(root: string, repoId: number, repo: string) {
  const rows: SessionRow[] = [];
  const problems: string[] = [];
  const realRoot = await realpath(root); // throws if the repo itself is missing

  const hasHook = (await inside(realRoot, ".claude/hooks/require-session-doc.sh")) !== undefined;
  const hasRule = (await inside(realRoot, "CLAUDE.md"))?.includes("## Session docs") ?? false;
  const found = { rows, problems, hasHook, hasRule };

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
