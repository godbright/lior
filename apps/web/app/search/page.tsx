import Link from "next/link";
import { FilterRail } from "@/components/filter-rail";
import { SessionCard } from "@/components/session-card";
import { requireViewer } from "@/lib/access";
import { filterHref, readParams, type SearchParams } from "@/lib/filter-params";
import { countMatches, facets, timeline } from "@/lib/queries";
import { searchTerms } from "@/lib/search";
import { FileRow } from "@/components/file-row";

export const dynamic = "force-dynamic";

export default async function Search({ searchParams }: { searchParams: SearchParams }) {
  const { filters, page } = readParams(await searchParams);
  const { repoIds, problem } = await requireViewer();
  const terms = searchTerms(filters.q);
  const [{ rows, hasMore }, total, options] = await Promise.all([
    timeline(repoIds, filters, page),
    countMatches(repoIds, filters),
    facets(repoIds, filters),
  ]);
  const docs = `${total} doc${total === 1 ? "" : "s"}`;

  return (
    <div className="grid gap-8 md:grid-cols-[14rem_1fr]">
      <FilterRail path="/search" filters={filters} options={options} />
      <main className="min-w-0 space-y-4">
        <div>
          <h1 className="text-3xl font-bold break-words">
            {filters.q ? `${docs} ${total === 1 ? "matches" : "match"} “${filters.q}”` : docs}
          </h1>
          <p className="text-muted">
            Searched session docs and repo files you can see: titles, text, tags and file paths.
            {filters.tag && ` Filter: #${filters.tag}.`}
          </p>
        </div>
        {problem && <p className="card text-warning">{problem}</p>}
        {rows.map((row) => row.kind === "session"
          ? <SessionCard key={`${row.repoId}/${row.file}`} row={row} terms={terms} showDay />
          : <FileRow key={`${row.repoId}:${row.path}`} file={row} terms={terms} showDay />)}
        {(page > 1 || hasMore) && (
          <div className="flex justify-between">
            {page > 1 ? <Link href={filterHref("/search", filters, page - 1)} className="text-link">← Newer</Link> : <span />}
            {hasMore && <Link href={filterHref("/search", filters, page + 1)} className="text-link">Older →</Link>}
          </div>
        )}
        <div className="card text-sm text-muted">
          <p className="font-semibold text-heading">Search tips</p>
          <p>Type a path such as <code className="font-mono">api/billing</code> to find every doc that mentions it.</p>
          <p>Every word must appear. Put &quot;quotes&quot; around words that belong together.</p>
          <p>Press <code className="font-mono">/</code> to search and <code className="font-mono">Esc</code> to clear.</p>
        </div>
      </main>
    </div>
  );
}
