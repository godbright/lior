import { parseSessionDoc } from "@lior/schema";
import type { SessionRow } from "./db-schema.ts";

export const SESSIONS_DIR = "docs/ai/sessions";
export const MAX_DOC_BYTES = 1024 * 1024;

export function countOpenQuestions(section: string | undefined): number {
  const text = section?.trim() ?? "";
  if (!text || /^none\.?$/i.test(text)) return 0;
  const bullets = text.split("\n").filter((line) => /^(?:[-*+]|\d+\.)\s+/.test(line));
  return bullets.length || 1;
}

/** Turns the text of one session doc into a database row, or says why it cannot. */
export function docRow(repoId: number, repo: string, file: string, source: string, blobSha: string | null) {
  const result = parseSessionDoc(`${SESSIONS_DIR}/${file}`, source);
  if (!result.ok) return { problems: [`${repo}/${file}: ${result.errors.join(", ")}`] };
  const { doc } = result;
  // Postgres text cannot hold NUL; one bad doc must not stop the sync.
  const clean = (value: string) => value.replaceAll("\0", "");
  const optional = (value: string | undefined) => (value === undefined ? null : clean(value));
  const row: SessionRow = {
    repoId,
    file,
    blobSha,
    title: clean(doc.title),
    date: doc.date,
    summary: clean(doc.summary),
    goal: optional(doc.goal),
    feature: optional(doc.feature),
    author: optional(doc.author),
    type: doc.type ?? null,
    status: doc.status ?? null,
    verified: doc.verified ?? null,
    tags: [...new Set((doc.tags ?? []).map(clean))],
    files: (doc.files ?? []).map(clean),
    openQuestions: countOpenQuestions(doc.sections["Open questions"]),
    branch: optional(doc.branch),
    commit: optional(doc.commit),
    pr: optional(doc.pr),
    sessionId: optional(doc.session_id),
    body: clean(doc.body),
  };
  return { row, problems: result.warnings.map((w) => `${repo}/${file}: ${w}`) };
}
