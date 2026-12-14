import { and, desc, eq, inArray, like, sql, type SQL } from "drizzle-orm";
import { db } from "../db.ts";
import { pages, repos, sessions } from "../db-schema.ts";
import { likePattern } from "../search.ts";

export const MAX_DOCS = 8;

// Words that say nothing about which doc is meant.
const COMMON = new Set(
  "the a an and or but of in on at to for from with by is are was were be been being do does did done has have had can could should would will what which who whom why how when where this that these those it its we our you your they them their there about into over under any all some more most new last next week month day today yesterday recently lately change changed changes make made add added use used using code work worked still not yet me my tell show list ai claude agent session sessions doc docs".split(" "),
);

/** The words of a question worth looking up, with common endings cut so "limits" finds "limiting". */
export function questionTerms(question: string): string[] {
  const words = question.toLowerCase().slice(0, 1000).match(/[\p{L}\p{N}_./-]+/gu) ?? [];
  const terms = words
    .map((w) => w.replace(/^[./-]+|[./-]+$/g, ""))
    .filter((w) => w.length > 1 && !COMMON.has(w))
    // Names of files and code are left whole.
    .map((w) => (w.length > 4 && !/[./_-]/.test(w) ? w.replace(/(ings?|ed|es|s)$/, "") : w));
  return [...new Set(terms)].slice(0, 12);
}

export interface Source {
  repoId: number;
  repo: string;
  /** A session doc's file name, or a library file's path. */
  file: string;
  kind: "session" | "library";
  title: string;
  body: string;
  date?: string;
  author?: string | null;
  feature?: string | null;
  verified?: string | null;
  summary?: string;
  files?: string[];
}

const sessionColumns = {
  repoId: sessions.repoId, repo: repos.name, file: sessions.file, title: sessions.title, date: sessions.date,
  author: sessions.author, feature: sessions.feature, verified: sessions.verified, summary: sessions.summary,
  files: sessions.files, body: sessions.body,
};
const pageColumns = { repoId: pages.repoId, repo: repos.name, file: pages.path, title: pages.title, body: pages.body };

// A word in the title counts for more than one in the text.
const termScore = (term: string, title: typeof sessions.title | typeof pages.title, text: typeof sessions.haystack | typeof pages.haystack) => {
  const pattern = likePattern(term);
  return sql`(case when lower(${title}) like ${pattern} then 3 when ${like(text, pattern)} then 1 else 0 end)`;
};
const total = (parts: SQL[]) => (parts.length ? sql<number>`(${sql.join(parts, sql` + `)})`.mapWith(Number) : undefined);

export interface Pinned {
  kind: Source["kind"];
  repoId: number;
  file: string;
}

/**
 * The docs to answer from: those the question names, from session docs and library files,
 * topped up with the newest sessions and then READMEs.
 * Like every query, `allowed` bounds what can come back.
 */
export async function retrieve(
  allowed: number[],
  question: string,
  options: { repo?: string; pinned?: Pinned } = {},
): Promise<Source[]> {
  const inRepo = options.repo ? eq(repos.name, options.repo) : undefined;
  const fromSessions = (where: SQL | undefined, score: SQL<number> = sql<number>`0`) =>
    db().select({ ...sessionColumns, score: score.as("score") }).from(sessions)
      .innerJoin(repos, eq(repos.id, sessions.repoId))
      .where(and(inArray(sessions.repoId, allowed), inRepo, where));
  const fromLibrary = (where: SQL | undefined, score: SQL<number> = sql<number>`0`) =>
    db().select({ ...pageColumns, score: score.as("score") }).from(pages)
      .innerJoin(repos, eq(repos.id, pages.repoId))
      .where(and(inArray(pages.repoId, allowed), inRepo, where));

  const terms = questionTerms(question);
  const forSessions = terms.map((t) => termScore(t, sessions.title, sessions.haystack));
  // Questions about a state rather than a subject.
  if (/\b(open|unfinished|left|todo|unanswered|unresolved)\b/i.test(question)) {
    forSessions.push(sql`(case when ${sessions.openQuestions} > 0 then 2 else 0 end)`);
  }
  if (/\b(untested|unverified|tested|verified)\b/i.test(question)) {
    forSessions.push(sql`(case when ${sessions.verified} in ('partly', 'untested') then 2 else 0 end)`);
  }
  const sessionScore = total(forSessions);
  const libraryScore = total(terms.map((t) => termScore(t, pages.title, pages.haystack)));
  const { pinned } = options;

  const [chosen, sessionMatches, libraryMatches, newest, readmes] = await Promise.all([
    !pinned ? []
      : pinned.kind === "session"
        ? fromSessions(and(eq(sessions.repoId, pinned.repoId), eq(sessions.file, pinned.file)))
        : fromLibrary(and(eq(pages.repoId, pinned.repoId), eq(pages.path, pinned.file))),
    sessionScore ? fromSessions(sql`${sessionScore} > 0`, sessionScore).orderBy(desc(sessionScore), desc(sessions.date)).limit(MAX_DOCS) : [],
    libraryScore ? fromLibrary(sql`${libraryScore} > 0`, libraryScore).orderBy(desc(libraryScore), pages.repoId, pages.path).limit(MAX_DOCS) : [],
    fromSessions(undefined).orderBy(desc(sessions.date), sessions.repoId, sessions.file).limit(MAX_DOCS),
    fromLibrary(sql`lower(${pages.path}) = 'readme.md'`).orderBy(pages.repoId).limit(MAX_DOCS),
  ]);

  const kind = <T>(k: Source["kind"], rows: T[]) => rows.map((row) => ({ ...row, kind: k }));
  // Best matches first, whichever kind; a session wins a tie, since it says why.
  const matches = [...kind("session", sessionMatches), ...kind("library", libraryMatches)].sort((a, b) => b.score - a.score);
  const found = [
    ...kind(pinned?.kind ?? "session", chosen),
    ...matches,
    ...kind("session", newest),
    ...kind("library", readmes),
  ];

  const seen = new Set<string>();
  return found
    .filter((doc) => {
      const id = `${doc.kind}:${doc.repoId}/${doc.file}`;
      return !seen.has(id) && !!seen.add(id);
    })
    .slice(0, MAX_DOCS)
    .map(({ score: _, ...doc }) => doc as Source);
}
