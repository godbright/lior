import Link from "next/link";
import { Verified } from "@/components/verified";
import { requireViewer } from "@/lib/access";
import { summarise } from "@/lib/feature-summary";
import { FEATURE_LIMIT, featureList, featureSessions } from "@/lib/features";
import type { SearchParams } from "@/lib/filter-params";
import { dayLabel, prLabel, sessionHref, shortDay } from "@/lib/format";

export const dynamic = "force-dynamic";

const SHOWN = 20;

function href(f: string, repo?: string) {
  const query = new URLSearchParams(repo ? { f, repo } : { f });
  return `/features?${query}`;
}

const list = (items: string[]) =>
  items.length > 3 ? `${items.slice(0, 3).join(", ")} and ${items.length - 3} more` : items.join(" and ");

export default async function Features({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const text = (key: string) => (typeof params[key] === "string" ? (params[key] as string).replaceAll("\0", "").slice(0, 200) : "");
  const repo = text("repo") || undefined;
  const { repoIds, problem } = await requireViewer();
  const features = await featureList(repoIds, repo);
  const chosen = features.find((f) => f.key === text("f").toLowerCase()) ?? features[0];
  const rows = chosen ? await featureSessions(repoIds, chosen.key, repo) : [];
  const { decisions, questions, landed } = summarise(rows);
  const authors = [...new Set(rows.flatMap((r) => (r.author ? [r.author] : [])))];
  const most = landed[0]?.changes ?? 1;

  // Long lists start short; the rest is one click away, with no script needed.
  const points = (items: typeof decisions, first: number) => {
    const item = (entry: (typeof decisions)[number], i: number) => (
      <li key={i} className="break-words">
        {entry.text.replace(/\*\*|`/g, "")}
        <Link href={sessionHref(entry.from)} className="ml-2 text-xs whitespace-nowrap text-link" title={entry.from.title}>
          {shortDay(entry.from.date)}
        </Link>
      </li>
    );
    const rest = items.slice(first, SHOWN);
    return (
      <>
        <ul className="list-disc space-y-2 pl-5">{items.slice(0, first).map(item)}</ul>
        {rest.length > 0 && (
          <details className="group mt-2">
            <summary className="cursor-pointer text-sm font-semibold text-link group-open:mb-2">
              <span className="group-open:hidden">Show {rest.length} more</span>
              <span className="hidden group-open:inline">Show fewer</span>
            </summary>
            <ul className="list-disc space-y-2 pl-5">{rest.map(item)}</ul>
          </details>
        )}
        {items.length > SHOWN && <p className="mt-2 text-sm text-muted">{items.length - SHOWN} more are in the session docs.</p>}
      </>
    );
  };
  const repoNames = [...new Set(rows.map((r) => r.repo))];
  const stats = [
    [chosen?.n ?? 0, chosen?.n === 1 ? "session" : "sessions"],
    [decisions.length, decisions.length === 1 ? "decision" : "decisions"],
    [questions.length, questions.length === 1 ? "open question" : "open questions"],
    [repoNames.length, repoNames.length === 1 ? "repo" : "repos"],
  ];

  return (
    <>
      <h1 className="text-3xl font-bold">Feature map</h1>
      <p className="text-muted">
        What was built, feature by feature.
        {repo && <> Showing {repo} only. <Link href="/features" className="text-link underline">All repos</Link></>}
      </p>
      {problem && <p className="card mt-4 text-warning">{problem}</p>}
      {!chosen ? (
        <p className="card mt-6 text-muted">No session docs yet.</p>
      ) : (
        <div className="mt-6 grid gap-6 md:grid-cols-[13rem_minmax(0,1fr)] md:items-start">
          {/* A sideways strip on a phone, so a long list does not bury the content. */}
          <nav aria-label="Features" className="flex min-w-0 gap-1 overflow-x-auto pb-1 md:sticky md:top-4 md:max-h-[calc(100vh-2rem)] md:flex-col md:overflow-y-auto md:pb-0">
            {features.map((f) => (
              <Link
                key={f.key}
                href={href(f.key, repo)}
                aria-current={f.key === chosen.key ? "true" : undefined}
                className={`flex shrink-0 justify-between gap-3 rounded-control px-3 py-1.5 text-sm font-medium ${f.key === chosen.key ? "bg-accent text-on-accent" : "text-muted hover:bg-subtle"}`}
              >
                <span className="max-w-48 truncate">{f.name}</span>
                <span className="opacity-70">{f.n}</span>
              </Link>
            ))}
          </nav>

          <main className="min-w-0 space-y-5">
            <header className="card">
              <h2 className="text-2xl font-bold break-words">{chosen.name}</h2>
              <p className="text-sm text-muted">
                {rows.length > 0 && `Since ${dayLabel(rows.at(-1)!.date)}, in ${list(repoNames)}`}
                {authors.length > 0 && `, by ${list(authors)}`}.
                {chosen.n > FEATURE_LIMIT && ` Only the latest ${FEATURE_LIMIT} sessions are summarised.`}
              </p>
              <dl className="mt-3 flex flex-wrap gap-x-10 gap-y-2">
                {stats.map(([value, label]) => (
                  <div key={label} className="flex items-baseline gap-1.5">
                    <dd className="text-2xl font-bold text-heading">{value}</dd>
                    <dt className="text-sm text-muted">{label}</dt>
                  </div>
                ))}
              </dl>
            </header>

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
              <div className="min-w-0 space-y-5">
                <section>
                  <h3 className="label mb-2">What was implemented</h3>
                  <ul className="card divide-y divide-border py-1">
                    {rows.map((row) => (
                      <li key={`${row.repoId}/${row.file}`}>
                        <Link href={sessionHref(row)} className="group block py-3">
                          <div className="flex flex-wrap items-center gap-x-3 text-xs text-muted">
                            <span>{dayLabel(row.date)}</span>
                            {row.type && <span className="badge">{row.type}</span>}
                            <Verified value={row.verified} />
                            {repoNames.length > 1 && <span>{row.repo}</span>}
                            {row.pr && <span>{prLabel(row.pr)}</span>}
                          </div>
                          <div className="mt-1 font-semibold text-heading group-hover:text-link">{row.title}</div>
                          <p className="text-sm text-muted">{row.summary}</p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
                {decisions.length > 0 && (
                  <section>
                    <h3 className="label mb-2">Decisions made</h3>
                    <div className="card">{points(decisions, 5)}</div>
                  </section>
                )}
              </div>

              <aside className="min-w-0 space-y-5">
                <section>
                  <h3 className="label mb-2">Open questions</h3>
                  <div className={`card text-sm ${questions.length ? "border-accent!" : ""}`}>
                    {questions.length ? points(questions, 4) : <p className="text-muted">None recorded.</p>}
                  </div>
                </section>
                {landed.length > 0 && (
                  <section>
                    <h3 className="label mb-2">Where the changes landed</h3>
                    <ul className="card space-y-3">
                      {landed.map(({ folder, changes }) => (
                        <li key={folder} title={`${folder}: ${changes} ${changes === 1 ? "change" : "changes"}`}>
                          <div className="flex justify-between gap-2 text-xs">
                            <code className="min-w-0 font-mono break-all">{folder}</code>
                            <span className="text-muted">{changes}</span>
                          </div>
                          <div aria-hidden="true" className="mt-1 h-1.5 rounded-full bg-subtle">
                            <div className="h-1.5 rounded-full bg-accent" style={{ width: `${(changes / most) * 100}%` }} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </aside>
            </div>
          </main>
        </div>
      )}
    </>
  );
}
