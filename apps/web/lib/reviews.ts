import { and, desc, eq, getTableColumns, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "./db.ts";
import { repos, reviews, sessions } from "./db-schema.ts";

// Changes to the doc or its verification give a new fingerprint, which reopens the review.
const fingerprint = sql<string>`md5(${sessions.haystack} || coalesce(${sessions.verified}, ''))`;
const current = and(eq(reviews.repoId, sessions.repoId), eq(reviews.file, sessions.file), eq(reviews.seen, fingerprint));
const notTested = inArray(sessions.verified, ["partly", "untested"]);

const { haystack: _, ...stored } = getTableColumns(sessions);
const columns = { ...stored, repo: repos.name, reviewer: reviews.reviewer, reviewedAt: reviews.reviewedAt };

const list = (allowed: number[], checked: boolean) =>
  db()
    .select(columns)
    .from(sessions)
    .innerJoin(repos, eq(repos.id, sessions.repoId))
    .leftJoin(reviews, current)
    .where(and(inArray(sessions.repoId, allowed), notTested, checked ? isNotNull(reviews.seen) : isNull(reviews.seen)))
    .orderBy(desc(sessions.date))
    .limit(checked ? 10 : 100);

/** Sessions not shown to be tested: those waiting, and the latest checked ones. */
export async function reviewQueue(allowed: number[]) {
  const [waiting, checked] = await Promise.all([list(allowed, false), list(allowed, true)]);
  return { waiting, checked };
}

export async function reviewOf(allowed: number[], repoId: number, file: string) {
  const [row] = await db()
    .select({ reviewer: reviews.reviewer, reviewedAt: reviews.reviewedAt })
    .from(sessions)
    .innerJoin(reviews, current)
    .where(and(inArray(sessions.repoId, allowed), eq(sessions.repoId, repoId), eq(sessions.file, file)));
  return row;
}

/** Records or undoes a check. Does nothing for a repo the person cannot see. */
export async function setChecked(allowed: number[], repoId: number, file: string, reviewer: string, checked: boolean) {
  if (!allowed.includes(repoId)) return;
  const key = and(eq(reviews.repoId, repoId), eq(reviews.file, file));
  if (!checked) return void (await db().delete(reviews).where(key));
  const [doc] = await db()
    .select({ seen: fingerprint })
    .from(sessions)
    .where(and(eq(sessions.repoId, repoId), eq(sessions.file, file)));
  if (!doc) return;
  const value = { seen: doc.seen, reviewer, reviewedAt: new Date() };
  await db().insert(reviews).values({ repoId, file, ...value }).onConflictDoUpdate({ target: [reviews.repoId, reviews.file], set: value });
}
