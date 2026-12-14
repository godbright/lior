import { and, arrayContains, count, countDistinct, desc, eq, getTableColumns, gte, inArray, like, lt, sql, sum, type SQL } from "drizzle-orm";
import { db } from "./db.ts";
import { pages, repos, sessions, type SessionRow } from "./db-schema.ts";
import { likePattern, searchTerms } from "./search.ts";

// Every query takes the repos the viewer may see as its first argument.
const visible = (allowed: number[]) => inArray(sessions.repoId, allowed);
const { haystack: _, ...stored } = getTableColumns(sessions);
const columns = { ...stored, repo: repos.name };
export type SessionView = SessionRow & { repo: string };

export const FILTERS = ["repo", "type", "status", "author", "tag"] as const;
export type Filters = Partial<Record<(typeof FILTERS)[number] | "q", string>>;
export const PAGE_SIZE = 50;

function where(allowed: number[], f: Filters): SQL | undefined {
  return and(
    visible(allowed),
    f.repo ? eq(repos.name, f.repo) : undefined,
    f.type ? eq(sessions.type, f.type) : undefined,
    f.status ? eq(sessions.status, f.status) : undefined,
    f.author ? eq(sessions.author, f.author) : undefined,
    f.tag ? arrayContains(sessions.tags, [f.tag]) : undefined,
    // Every term must appear somewhere in the doc.
    ...searchTerms(f.q).map((term) => like(sessions.haystack, likePattern(term))),
  );
}

const select = () => db().select(columns).from(sessions).innerJoin(repos, eq(repos.id, sessions.repoId));

// Repo files have a repo, a date and text; none of the rest.
const sessionOnly = (f: Filters) => !!(f.type || f.status || f.author || f.tag);

function whereFiles(allowed: number[], f: Filters): SQL | undefined {
  return and(
    inArray(pages.repoId, allowed),
    sessionOnly(f) ? sql`false` : undefined,
    f.repo ? eq(repos.name, f.repo) : undefined,
    ...searchTerms(f.q).map((term) => like(pages.haystack, likePattern(term))),
  );
}

export interface FileView {
  repoId: number;
  repo: string;
  path: string;
  title: string;
  date: string;
  body: string;
}
export type Item = ({ kind: "session" } & SessionView) | ({ kind: "file" } & FileView);

/** Sessions and repo files in one list, newest first. */
export async function timeline(allowed: number[], filters: Filters, page: number) {
  const upTo = page * PAGE_SIZE + 1;
  const [written, files] = await Promise.all([
    select().where(where(allowed, filters)).orderBy(desc(sessions.date), repos.name, sessions.file).limit(upTo),
    db()
      .select({ repoId: pages.repoId, repo: repos.name, path: pages.path, title: pages.title, date: pages.date, body: pages.body })
      .from(pages)
      .innerJoin(repos, eq(repos.id, pages.repoId))
      .where(whereFiles(allowed, filters))
      .orderBy(desc(pages.date), repos.name, pages.path)
      .limit(upTo),
  ]);
  const all: Item[] = [
    ...written.map((row) => ({ kind: "session" as const, ...row })),
    ...files.map((row) => ({ kind: "file" as const, ...row })),
  ];
  // Both are "YYYY-MM-DD HH:MM:SS". The sort keeps each query's order within a moment.
  all.sort((a, b) => b.date.localeCompare(a.date));
  const start = (page - 1) * PAGE_SIZE;
  return { rows: all.slice(start, start + PAGE_SIZE), hasMore: all.length > start + PAGE_SIZE };
}

export async function countMatches(allowed: number[], filters: Filters) {
  const [[written], [files]] = await Promise.all([
    db().select({ n: count() }).from(sessions).innerJoin(repos, eq(repos.id, sessions.repoId)).where(where(allowed, filters)),
    db().select({ n: count() }).from(pages).innerJoin(repos, eq(repos.id, pages.repoId)).where(whereFiles(allowed, filters)),
  ]);
  return (written?.n ?? 0) + (files?.n ?? 0);
}

export async function stats(allowed: number[]) {
  const weekAgo = sql`now()::timestamp - interval '7 days'`;
  const [[recent], [totals], touched] = await Promise.all([
    db().select({ sessions: count() }).from(sessions).where(and(visible(allowed), gte(sessions.date, weekAgo))),
    db().select({ open: sum(sessions.openQuestions), repos: countDistinct(sessions.repoId) }).from(sessions).where(visible(allowed)),
    db().execute<{ files: string }>(
      sql`select count(distinct (${sessions.repoId}, path)) as files from ${sessions}, unnest(${sessions.files}) as path where ${visible(allowed)} and ${sessions.date} >= ${weekAgo}`,
    ),
  ]);
  return {
    sessions: recent?.sessions ?? 0,
    files: Number(touched.rows[0]?.files ?? 0),
    open: Number(totals?.open ?? 0),
    repos: totals?.repos ?? 0,
  };
}

/** Filter counts, over the sessions that match `filters`. */
export async function facets(allowed: number[], filters: Filters = {}) {
  const by = async (column: typeof sessions.type | typeof sessions.status | typeof sessions.author) => {
    const rows = await db()
      .select({ value: column, n: count() })
      .from(sessions)
      .innerJoin(repos, eq(repos.id, sessions.repoId))
      .where(where(allowed, filters))
      .groupBy(column)
      .orderBy(desc(count()), column)
      .limit(12);
    return rows.filter((r): r is { value: string; n: number } => r.value !== null);
  };
  const tags = await db().execute<{ value: string; n: string }>(
    sql`select tag as value, count(*) as n from ${sessions} inner join ${repos} on ${repos.id} = ${sessions.repoId}, unnest(${sessions.tags}) as tag where ${where(allowed, filters)} group by tag order by n desc, tag limit 12`,
  );
  const [type, status, author, written, files] = await Promise.all([
    by(sessions.type), by(sessions.status), by(sessions.author),
    db().select({ value: repos.name, n: count() }).from(sessions)
      .innerJoin(repos, eq(repos.id, sessions.repoId)).where(where(allowed, filters)).groupBy(repos.name),
    db().select({ value: repos.name, n: count() }).from(pages)
      .innerJoin(repos, eq(repos.id, pages.repoId)).where(whereFiles(allowed, filters)).groupBy(repos.name),
  ]);
  // Every repo with something to show: a repo that cannot be picked cannot be read.
  const perRepo = new Map<string, number>();
  for (const { value, n } of [...written, ...files]) perRepo.set(value, (perRepo.get(value) ?? 0) + n);
  const repo = [...perRepo].map(([value, n]) => ({ value, n })).sort((a, b) => b.n - a.n || a.value.localeCompare(b.value));
  return { repo, type, status, author, tag: tags.rows.map((r) => ({ value: r.value, n: Number(r.n) })) };
}

export async function session(allowed: number[], repoId: number, file: string) {
  if (!allowed.includes(repoId)) return undefined;
  const [row] = await select().where(and(eq(sessions.repoId, repoId), eq(sessions.file, file)));
  if (!row) return undefined;
  const [earlier] = await select()
    .where(and(eq(sessions.repoId, repoId), lt(sessions.date, row.date)))
    .orderBy(desc(sessions.date))
    .limit(1);
  return { row, earlier };
}

/** The repos the viewer may see, for the settings screen. */
export async function repoStatus(allowed: number[]) {
  return db()
    .select({
      ...getTableColumns(repos),
      docs: count(sessions.file),
      pages: sql<number>`(select count(*) from ${pages} where ${pages.repoId} = ${repos.id})`.mapWith(Number),
      recent: sql<number>`count(${sessions.file}) filter (where ${sessions.date} >= now()::timestamp - interval '7 days')`.mapWith(Number),
    })
    .from(repos)
    .leftJoin(sessions, eq(sessions.repoId, repos.id))
    .where(inArray(repos.id, allowed))
    .groupBy(repos.id)
    .orderBy(repos.name);
}
