import { and, arrayContains, count, countDistinct, desc, eq, gte, lt, sql, sum, type SQL } from "drizzle-orm";
import { db } from "./db.ts";
import { sessions } from "./db-schema.ts";

export const FILTERS = ["repo", "type", "status", "author", "tag"] as const;
export type Filters = Partial<Record<(typeof FILTERS)[number], string>>;
export const PAGE_SIZE = 50;

function where(f: Filters): SQL | undefined {
  return and(
    f.repo ? eq(sessions.repo, f.repo) : undefined,
    f.type ? eq(sessions.type, f.type) : undefined,
    f.status ? eq(sessions.status, f.status) : undefined,
    f.author ? eq(sessions.author, f.author) : undefined,
    f.tag ? arrayContains(sessions.tags, [f.tag]) : undefined,
  );
}

export async function timeline(filters: Filters, page: number) {
  const rows = await db()
    .select()
    .from(sessions)
    .where(where(filters))
    .orderBy(desc(sessions.date), sessions.repo, sessions.file)
    .limit(PAGE_SIZE + 1)
    .offset((page - 1) * PAGE_SIZE);
  return { rows: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE };
}

export async function stats() {
  const weekAgo = sql`now()::timestamp - interval '7 days'`;
  const [[recent], [totals], touched] = await Promise.all([
    db().select({ sessions: count() }).from(sessions).where(gte(sessions.date, weekAgo)),
    db().select({ open: sum(sessions.openQuestions), repos: countDistinct(sessions.repo) }).from(sessions),
    db().execute<{ files: string }>(
      sql`select count(distinct (repo, path)) as files from ${sessions}, unnest(${sessions.files}) as path where ${sessions.date} >= ${weekAgo}`,
    ),
  ]);
  return {
    sessions: recent?.sessions ?? 0,
    files: Number(touched.rows[0]?.files ?? 0),
    open: Number(totals?.open ?? 0),
    repos: totals?.repos ?? 0,
  };
}

export async function facets() {
  const by = async (column: typeof sessions.repo | typeof sessions.type | typeof sessions.status | typeof sessions.author) => {
    const rows = await db()
      .select({ value: column, n: count() })
      .from(sessions)
      .groupBy(column)
      .orderBy(desc(count()), column)
      .limit(12);
    return rows.filter((r): r is { value: string; n: number } => r.value !== null);
  };
  const tags = await db().execute<{ value: string; n: string }>(
    sql`select tag as value, count(*) as n from ${sessions}, unnest(${sessions.tags}) as tag group by tag order by n desc, tag limit 12`,
  );
  const [repo, type, status, author] = await Promise.all([
    by(sessions.repo), by(sessions.type), by(sessions.status), by(sessions.author),
  ]);
  return { repo, type, status, author, tag: tags.rows.map((r) => ({ value: r.value, n: Number(r.n) })) };
}

export async function session(repo: string, file: string) {
  const [row] = await db()
    .select()
    .from(sessions)
    .where(and(eq(sessions.repo, repo), eq(sessions.file, file)));
  if (!row) return undefined;
  const [earlier] = await db()
    .select()
    .from(sessions)
    .where(and(eq(sessions.repo, repo), lt(sessions.date, row.date)))
    .orderBy(desc(sessions.date))
    .limit(1);
  return { row, earlier };
}
