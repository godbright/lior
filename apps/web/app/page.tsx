import Link from "next/link";
import { Badges } from "@/components/badges";
import { requireViewer } from "@/lib/access";
import { dayLabel, dayOf, isUrl, prLabel, sessionHref, timeOf } from "@/lib/format";
import { facets, FILTERS, stats, timeline, type Filters } from "@/lib/queries";
import { syncNow } from "./actions";

export const dynamic = "force-dynamic";

const TITLES = { repo: "Repo", type: "Type", status: "Status", author: "Author", tag: "Tags" };

function href(filters: Filters, page = 1) {
  const query = new URLSearchParams(filters as Record<string, string>);
  if (page > 1) query.set("page", String(page));
  return query.size ? `/?${query}` : "/";
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export default async function Timeline({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const params = await searchParams;
  const filters: Filters = {};
  for (const key of FILTERS) {
    const value = params[key];
    if (typeof value === "string" && value) filters[key] = value.replaceAll("\0", "");
  }
  const page = Math.min(Math.max(Math.trunc(Number(params.page)) || 1, 1), 10_000);
  const { repoIds, problem } = await requireViewer();
  const [{ rows, hasMore }, totals, options] = await Promise.all([
    timeline(repoIds, filters, page),
    stats(repoIds),
    facets(repoIds),
  ]);
  const days = new Map<string, typeof rows>();
  for (const row of rows) days.set(dayOf(row.date), [...(days.get(dayOf(row.date)) ?? []), row]);
  const filtered = Object.keys(filters).length > 0;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Recent changes</h1>
          <p className="text-muted">What Claude Code did across your repos, one entry per session, newest first.</p>
        </div>
        <form action={syncNow}>
          <button className="button">Sync now</button>
        </form>
      </div>

      {problem && <p className="card mt-4 text-warning">{problem}</p>}

      <dl className="card my-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        {[
          [totals.sessions, "sessions in the last 7 days"],
          [totals.files, "files touched in the last 7 days"],
          [totals.open, "open follow-ups"],
          [totals.repos, "repos reporting"],
        ].map(([value, label]) => (
          <div key={label}>
            <dd className="text-2xl font-semibold">{value}</dd>
            <dt className="text-sm text-muted">{label}</dt>
          </div>
        ))}
      </dl>

      <div className="grid gap-8 md:grid-cols-[14rem_1fr]">
        <aside aria-label="Filters" className="space-y-5">
          {filtered && <Link href="/" className="block text-link underline">Clear filters</Link>}
          {FILTERS.map((key) => options[key].length > 0 && (
            <div key={key}>
              <div className="label mb-1.5">{TITLES[key]}</div>
              <div className="-ml-3 flex flex-wrap gap-1">
                {options[key].map(({ value, n }) => {
                  const active = filters[key] === value;
                  return (
                    <Link
                      key={value}
                      href={href({ ...filters, [key]: active ? undefined : value } as Filters)}
                      aria-current={active ? "true" : undefined}
                      className={`rounded-control px-3 py-1.5 text-sm font-medium ${active ? "bg-accent text-on-accent" : "text-muted hover:bg-subtle"}`}
                    >
                      {value} <span className="opacity-70">{n}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </aside>

        <main className="min-w-0 space-y-6">
          {rows.length === 0 && (
            <p className="card text-muted">
              {filtered ? "No sessions match these filters." : "No session docs yet. See Settings, then press Sync now."}
            </p>
          )}
          {[...days].map(([day, entries]) => (
            <section key={day} aria-label={dayLabel(day)}>
              <h2 className="label mb-2">{dayLabel(day)}</h2>
              <div className="space-y-3">
                {entries.map((row) => (
                  <article key={`${row.repoId}/${row.file}`} className="card relative hover:bg-subtle">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                      <Badges row={row} />
                      {timeOf(row.date) !== "00:00" && <span>{timeOf(row.date)}</span>}
                      {row.author && <span>{row.author}</span>}
                      <span>{plural(row.files.length, "file")}</span>
                      {row.openQuestions > 0 && <span className="text-warning">{row.openQuestions} open</span>}
                    </div>
                    <h3 className="mt-1.5 text-lg font-semibold">
                      {/* The stretched link makes the whole card clickable. */}
                      <Link href={sessionHref(row)} className="after:absolute after:inset-0">{row.title}</Link>
                    </h3>
                    {row.goal && <p className="text-sm text-muted">Goal: {row.goal}</p>}
                    <p>{row.summary}</p>
                    <div className="mt-2 flex flex-wrap gap-2 text-sm">
                      {row.tags.map((tag) => <span key={tag} className="font-mono text-muted">#{tag}</span>)}
                      {row.pr && (
                        <span className="relative ml-auto">
                          {isUrl(row.pr) ? <a href={row.pr} className="text-link underline">{prLabel(row.pr)}</a> : prLabel(row.pr)}
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
          <div className="flex justify-between">
            {page > 1 ? <Link href={href(filters, page - 1)} className="text-link">← Newer</Link> : <span />}
            {hasMore && <Link href={href(filters, page + 1)} className="text-link">Older →</Link>}
          </div>
        </main>
      </div>
    </>
  );
}
