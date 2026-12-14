import Link from "next/link";
import { FileRow } from "@/components/file-row";
import { FilterRail } from "@/components/filter-rail";
import { SessionCard } from "@/components/session-card";
import { SyncButton } from "@/components/sync-button";
import { requireViewer } from "@/lib/access";
import { filterHref, readParams, type SearchParams } from "@/lib/filter-params";
import { dayLabel, dayOf } from "@/lib/format";
import { facets, stats, timeline } from "@/lib/queries";
import { syncNow } from "./actions";

export const dynamic = "force-dynamic";

export default async function Timeline({ searchParams }: { searchParams: SearchParams }) {
  const { filters, page } = readParams(await searchParams);
  delete filters.q; // searching has its own page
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
          <h1 className="text-3xl font-bold">Docs</h1>
          <p className="text-muted">What Claude Code did, and your repos&apos; own docs, newest first.</p>
        </div>
        <form action={syncNow}>
          <SyncButton />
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
        <FilterRail path="/" filters={filters} options={options} />

        <main className="min-w-0 space-y-6">
          {rows.length === 0 && (
            <p className="card text-muted">
              {filtered ? "Nothing matches these filters." : "No docs yet. See Settings, then press Sync now."}
            </p>
          )}
          {[...days].map(([day, entries]) => (
            <section key={day} aria-label={dayLabel(day)}>
              <h2 className="label mb-2">{dayLabel(day)}</h2>
              <div className="space-y-3">
                {entries.map((row) => row.kind === "session"
                  ? <SessionCard key={`${row.repoId}/${row.file}`} row={row} />
                  : <FileRow key={`${row.repoId}:${row.path}`} file={row} />)}
              </div>
            </section>
          ))}
          <div className="flex justify-between">
            {page > 1 ? <Link href={filterHref("/", filters, page - 1)} className="text-link">← Newer</Link> : <span />}
            {hasMore && <Link href={filterHref("/", filters, page + 1)} className="text-link">Older →</Link>}
          </div>
        </main>
      </div>
    </>
  );
}
