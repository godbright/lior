import Link from "next/link";
import { notFound } from "next/navigation";
import { SECTIONS, splitSections } from "@lior/schema";
import { Badges } from "@/components/badges";
import { CheckButton } from "@/components/check-button";
import { Markdown } from "@/components/markdown";
import { Verified } from "@/components/verified";
import { requireViewer } from "@/lib/access";
import { askEnabled } from "@/lib/ai/providers";
import { isUrl, longDate, prLabel, sessionHref, timeOf } from "@/lib/format";
import { session } from "@/lib/queries";
import { reviewOf } from "@/lib/reviews";

export const dynamic = "force-dynamic";

export default async function SessionPage({ params }: { params: Promise<{ repo: string; file: string }> }) {
  const { repo, file } = await params;
  const { repoIds } = await requireViewer();
  const id = Number(repo);
  const found = Number.isSafeInteger(id) ? await session(repoIds, id, decodeURIComponent(file)) : undefined;
  if (!found) notFound();
  const { row, earlier } = found;
  const review = await reviewOf(repoIds, row.repoId, row.file);
  const sections = splitSections(row.body);
  const featureName = row.feature?.trim() || row.files.find((f) => f.indexOf("/") > 0)?.split("/")[0] || "Unsorted";
  const main = SECTIONS.filter((name) => name !== "Open questions" && sections[name]);
  const info = [
    ["Goal", row.goal],
    ["Author", row.author],
    ["Branch", row.branch],
    ["Commit", row.commit],
    ["Session", row.sessionId?.slice(0, 8)],
  ].filter(([, value]) => value);

  return (
    <>
      <Link href="/" className="text-link">← Docs</Link>
      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
        <Badges row={row} />
        <Verified value={row.verified} />
        <span>{longDate(row.date)}{timeOf(row.date) !== "00:00" && `, ${timeOf(row.date)}`}</span>
        {row.feature && <span>Feature: {row.feature}</span>}
      </div>
      <h1 className="mt-2 text-3xl font-bold">{row.title}</h1>
      <p className="text-lg text-muted">{row.summary}</p>
      {askEnabled() && (
        <Link href={`/ask?session=${encodeURIComponent(`${row.repoId}/${row.file}`)}`} className="mt-2 inline-block font-semibold text-link">
          Ask about this change →
        </Link>
      )}

      {(info.length > 0 || row.pr) && (
        <dl className="card my-6 flex flex-wrap gap-x-10 gap-y-3">
          {info.map(([label, value]) => (
            <div key={label}>
              <dt className="label">{label}</dt>
              <dd className="break-all">{value}</dd>
            </div>
          ))}
          {row.pr && (
            <div>
              <dt className="label">Pull request</dt>
              <dd>{isUrl(row.pr) ? <a href={row.pr} className="text-link underline">{prLabel(row.pr)}</a> : prLabel(row.pr)}</dd>
            </div>
          )}
        </dl>
      )}

      {(row.verified === "partly" || row.verified === "untested") && (
        <div className="my-4 flex flex-wrap items-center gap-3 text-sm">
          <span className="text-muted">{review ? `Checked by ${review.reviewer}` : "No test run is known to have passed on the final code."}</span>
          <CheckButton repoId={row.repoId} file={row.file} checked={!!review} />
        </div>
      )}

      <div className="mt-6 grid gap-8 md:grid-cols-[1fr_18rem]">
        <article className="min-w-0 space-y-6">
          {main.map((name) => (
            <section key={name}>
              <h2 className="mb-2 text-lg font-semibold">{name}</h2>
              <Markdown>{sections[name]!}</Markdown>
            </section>
          ))}
          {/* Short docs and unexpected headings still show what they say. */}
          {main.length === 0 && (row.body.trim() ? <Markdown>{row.body}</Markdown> : <p className="text-muted">Small change: no further notes.</p>)}
          <Link href={`/features?f=${encodeURIComponent(featureName.toLowerCase())}`} className="card block hover:bg-subtle">
            <div className="label">Feature map →</div>
            Everything in {featureName}
          </Link>
          {earlier && (
            <Link href={sessionHref(earlier)} className="card block hover:bg-subtle">
              <div className="label">← Earlier in {row.repo}</div>
              {earlier.title}
            </Link>
          )}
        </article>

        <aside className="min-w-0 space-y-4">
          {row.openQuestions > 0 && (
            <div className="card bg-subtle">
              <div className="label mb-2">Open questions ({row.openQuestions})</div>
              <Markdown>{sections["Open questions"]!}</Markdown>
            </div>
          )}
          {row.files.length > 0 && (
            <div className="card">
              <div className="label mb-2">Files touched ({row.files.length})</div>
              <ul className="space-y-1 font-mono text-[13px] break-all">
                {row.files.map((path, i) => <li key={i}>{path}</li>)}
              </ul>
            </div>
          )}
          {row.tags.length > 0 && (
            <div className="card">
              <div className="label mb-2">Tags</div>
              <div className="flex flex-wrap gap-2 font-mono text-sm">
                {row.tags.map((tag) => <Link key={tag} href={`/search?tag=${encodeURIComponent(tag)}`} className="text-link">#{tag}</Link>)}
              </div>
            </div>
          )}
          <p className="text-sm break-all text-muted">Source: <code className="font-mono">{row.repo}/docs/ai/sessions/{row.file}</code></p>
        </aside>
      </div>
    </>
  );
}
