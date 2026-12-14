import { and, desc, eq, getTableColumns, inArray, sql, type SQL } from "drizzle-orm";
import { db } from "./db.ts";
import { repos, sessions } from "./db-schema.ts";

export const FEATURE_LIMIT = 200;

// The names a session belongs under: its feature, else the top folders of its files.
const names = sql`
  case
    when nullif(btrim(${sessions.feature}), '') is not null then array[btrim(${sessions.feature})]
    else coalesce(
      nullif(array(select distinct split_part(path, '/', 1) from unnest(${sessions.files}) as path where path like '%_/%'), '{}'),
      array['Unsorted'])
  end`;

const visible = (allowed: number[], repo?: string): SQL | undefined =>
  and(inArray(sessions.repoId, allowed), repo ? eq(repos.name, repo) : undefined);

/** Every feature with its session count. Capitals do not make two features. */
export async function featureList(allowed: number[], repo?: string) {
  const result = await db().execute<{ key: string; name: string; n: number }>(sql`
    select lower(label) as key, min(label) as name, count(*)::int as n
    from ${sessions} inner join ${repos} on ${repos.id} = ${sessions.repoId}, unnest(${names}) as label
    where ${visible(allowed, repo)}
    group by lower(label)
    order by lower(label) = 'unsorted', n desc, key
    limit 100`);
  return result.rows;
}

export async function featureSessions(allowed: number[], key: string, repo?: string) {
  const { haystack: _, ...stored } = getTableColumns(sessions);
  return db()
    .select({ ...stored, repo: repos.name })
    .from(sessions)
    .innerJoin(repos, eq(repos.id, sessions.repoId))
    .where(and(visible(allowed, repo), sql`exists (select 1 from unnest(${names}) as label where lower(label) = ${key})`))
    .orderBy(desc(sessions.date))
    .limit(FEATURE_LIMIT);
}
