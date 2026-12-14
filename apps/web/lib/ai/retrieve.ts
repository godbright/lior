import { and, desc, eq, inArray, like, sql, type SQL } from "drizzle-orm";
import { db } from "../db.ts";
import { repos, sessions } from "../db-schema.ts";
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
  file: string;
  title: string;
  date: string;
  author: string | null;
  feature: string | null;
  verified: string | null;
  summary: string;
  files: string[];
  body: string;
}

const columns = {
  repoId: sessions.repoId, repo: repos.name, file: sessions.file, title: sessions.title, date: sessions.date,
  author: sessions.author, feature: sessions.feature, verified: sessions.verified, summary: sessions.summary,
  files: sessions.files, body: sessions.body,
};

/**
 * The docs to answer from: those the question names, topped up with the newest.
 * Like every query, `allowed` bounds what can come back.
 */
export async function retrieve(
  allowed: number[],
  question: string,
  options: { repo?: string; pinned?: { repoId: number; file: string } } = {},
): Promise<Source[]> {
  const scope = and(inArray(sessions.repoId, allowed), options.repo ? eq(repos.name, options.repo) : undefined);
  const select = (where: SQL | undefined) =>
    db().select(columns).from(sessions).innerJoin(repos, eq(repos.id, sessions.repoId)).where(and(scope, where));

  const scores: SQL[] = questionTerms(question).map((term) => {
    const pattern = likePattern(term);
    return sql`(case when lower(${sessions.title}) like ${pattern} then 3 when ${like(sessions.haystack, pattern)} then 1 else 0 end)`;
  });
  // Questions about a state rather than a subject.
  if (/\b(open|unfinished|left|todo|unanswered|unresolved)\b/i.test(question)) {
    scores.push(sql`(case when ${sessions.openQuestions} > 0 then 2 else 0 end)`);
  }
  if (/\b(untested|unverified|tested|verified)\b/i.test(question)) {
    scores.push(sql`(case when ${sessions.verified} in ('partly', 'untested') then 2 else 0 end)`);
  }

  const score = scores.length ? sql`(${sql.join(scores, sql` + `)})` : undefined;
  const [pinned, matching, newest] = await Promise.all([
    options.pinned
      ? select(and(eq(sessions.repoId, options.pinned.repoId), eq(sessions.file, options.pinned.file)))
      : [],
    score ? select(sql`${score} > 0`).orderBy(desc(score), desc(sessions.date)).limit(MAX_DOCS) : [],
    select(undefined).orderBy(desc(sessions.date), sessions.repoId, sessions.file).limit(MAX_DOCS),
  ]);

  const seen = new Set<string>();
  return [...pinned, ...matching, ...newest]
    .filter((doc) => !seen.has(`${doc.repoId}/${doc.file}`) && !!seen.add(`${doc.repoId}/${doc.file}`))
    .slice(0, MAX_DOCS);
}
