import { lstat, readdir, readFile, realpath } from "node:fs/promises";
import { join, sep } from "node:path";
import { parseSessionDoc, type SessionDoc } from "@lior/schema";
import type { SessionRow } from "./db-schema.ts";

const SESSIONS = "docs/ai/sessions";
const MAX_BYTES = 1024 * 1024;

export function countOpenQuestions(section: string | undefined): number {
  const text = section?.trim() ?? "";
  if (!text || /^none\.?$/i.test(text)) return 0;
  const bullets = text.split("\n").filter((line) => /^(?:[-*+]|\d+\.)\s+/.test(line));
  return bullets.length || 1;
}

function toRow(repo: string, file: string, doc: SessionDoc): SessionRow {
  // Postgres text cannot hold NUL; one bad doc must not stop the sync.
  const clean = (value: string) => value.replaceAll("\0", "");
  const optional = (value: string | undefined) => (value === undefined ? null : clean(value));
  return {
    repo,
    file,
    title: clean(doc.title),
    date: doc.date,
    summary: clean(doc.summary),
    goal: optional(doc.goal),
    feature: optional(doc.feature),
    author: optional(doc.author),
    type: doc.type ?? null,
    status: doc.status ?? null,
    tags: [...new Set((doc.tags ?? []).map(clean))],
    files: (doc.files ?? []).map(clean),
    openQuestions: countOpenQuestions(doc.sections["Open questions"]),
    branch: optional(doc.branch),
    commit: optional(doc.commit),
    pr: optional(doc.pr),
    sessionId: optional(doc.session_id),
    body: clean(doc.body),
  };
}

/** Reads every session doc of one checked-out repo. Problems are reported, not thrown. */
export async function readRepo(root: string, repo: string) {
  const rows: SessionRow[] = [];
  const problems: string[] = [];
  const realRoot = await realpath(root); // throws if the repo itself is missing

  let folder: string;
  try {
    folder = await realpath(join(realRoot, SESSIONS));
  } catch {
    return { rows, problems };
  }
  // A repo must not be able to point us at files outside itself.
  if (!folder.startsWith(realRoot + sep)) {
    return { rows, problems: [`${repo}: ${SESSIONS} points outside the repo`] };
  }

  for (const file of (await readdir(folder)).filter((f) => f.endsWith(".md")).sort()) {
    const path = join(folder, file);
    const info = await lstat(path);
    if (!info.isFile() || info.size > MAX_BYTES) {
      problems.push(`${repo}/${file}: skipped (not a regular file under 1 MB)`);
      continue;
    }
    const result = parseSessionDoc(`${SESSIONS}/${file}`, await readFile(path, "utf8"));
    if (result.ok) {
      rows.push(toRow(repo, file, result.doc));
      problems.push(...result.warnings.map((w) => `${repo}/${file}: ${w}`));
    } else {
      problems.push(`${repo}/${file}: ${result.errors.join(", ")}`);
    }
  }
  return { rows, problems };
}
