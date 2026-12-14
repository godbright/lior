import Link from "next/link";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { AiSettings } from "@/components/ai-settings";
import { CopyButton } from "@/components/copy-button";
import { RepoList } from "@/components/repo-list";
import { SyncButton } from "@/components/sync-button";
import { requireViewer, type Viewer } from "@/lib/access";
import { canSaveKeys, ownerOf, vendorStatus } from "@/lib/ai/keys";
import { askEnabled } from "@/lib/ai/providers";
import { isLocalMode, loadApp } from "@/lib/app-config";
import { env } from "@/lib/env";
import { shortDay, timeOf } from "@/lib/format";
import { isPublicUrl } from "@/lib/manifest";
import { repoStatus } from "@/lib/queries";
import { localRepos } from "@/lib/sync";
import { signOut, syncNow } from "../actions";

export const dynamic = "force-dynamic";

const TABS = [
  { id: "repos", label: "Repos" },
  { id: "ai", label: "Ask the docs" },
  { id: "github", label: "GitHub" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export default async function Settings({ searchParams }: { searchParams: Promise<{ tab?: string; key?: string; vendor?: string }> }) {
  const params = await searchParams;
  const viewer = await requireViewer();
  const local = await isLocalMode();
  const tabs = TABS.filter((t) => t.id !== "ai" || askEnabled()).map((t) => (t.id === "github" && local ? { ...t, label: "Connection" } : t));
  const tab: Tab = tabs.find((t) => t.id === params.tab)?.id ?? "repos";

  return (
    <main className="space-y-6">
      <h1 className="text-3xl font-bold">Settings</h1>
      <div className="grid items-start gap-6 md:grid-cols-[12rem_minmax(0,1fr)]">
        <nav aria-label="Settings" className="flex gap-1 overflow-x-auto md:sticky md:top-6 md:flex-col">
          {tabs.map((t) => (
            <Link
              key={t.id}
              href={`/settings?tab=${t.id}`}
              aria-current={t.id === tab ? "page" : undefined}
              className={`rounded-control px-3 py-2 font-semibold whitespace-nowrap ${t.id === tab ? "bg-subtle text-heading" : "text-muted hover:bg-subtle"}`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <div className="min-w-0 space-y-6">
          {viewer.problem && <p className="card text-warning">{viewer.problem}</p>}
          {tab === "repos" && <Repos viewer={viewer} local={local} />}
          {tab === "ai" && (
            <AiSettings vendors={await vendorStatus(ownerOf(viewer))} canSave={canSaveKeys()} result={params.key} vendor={params.vendor} />
          )}
          {tab === "github" && <Connection viewer={viewer} />}
        </div>
      </div>
    </main>
  );
}

function Heading({ title, about, children }: { title: string; about: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-xl font-bold">{title}</h2>
        <p className="text-sm text-muted">{about}</p>
      </div>
      {children}
    </div>
  );
}

async function Repos({ viewer, local }: { viewer: Viewer; local: boolean }) {
  const [status, template] = await Promise.all([
    repoStatus(viewer.repoIds),
    readFile(resolve(process.cwd(), "../../starter-kit/docs/ai/TEMPLATE.md"), "utf8").catch(() => ""),
  ]);
  const repos = status.map((r) => {
    const synced = r.syncedAt.toISOString();
    return {
      id: r.id, name: r.name, docs: r.docs, pages: r.pages, recent: r.recent, hasRule: r.hasRule, hasHook: r.hasHook,
      synced: `${shortDay(synced.slice(0, 19))}, ${timeOf(synced)} UTC`,
    };
  });
  const documented = repos.filter((r) => r.docs > 0).length;

  return (
    <>
      <Heading title="Repos" about={`${documented} of ${repos.length} repos ${documented === 1 ? "has" : "have"} session docs.`}>
        <form action={syncNow}>
          <SyncButton />
        </form>
      </Heading>

      {repos.length === 0 ? (
        <p className="card text-muted">No repos yet. Install the app on a repo you can read, then press Sync now.</p>
      ) : (
        <RepoList repos={repos} />
      )}

      <section className="card space-y-3">
        <h3 className="text-lg font-semibold">Set up a repo</h3>
        <ol className="space-y-3">
          {[
            <>From Lior&apos;s <Code>starter-kit/</Code>, copy <Code>docs/ai/</Code> into the repo, and <Code>dot-claude/</Code> as <Code>.claude/</Code>.</>,
            <>Add <Code>claude-md-rule.md</Code> to the repo&apos;s CLAUDE.md, then commit and push.</>,
            local ? <>Add the folder to <Code>LIOR_LOCAL_REPOS</Code> and restart.</> : <>Give the GitHub App access to the repo, then press Sync now.</>,
          ].map((step, i) => (
            <li key={i} className="flex gap-3">
              <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-on-accent">{i + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        {template && (
          <details className="border-t border-border pt-3">
            <summary className="cursor-pointer font-semibold text-link">Session doc template</summary>
            <div className="mt-3 flex justify-end"><CopyButton text={template} /></div>
            <pre className="mt-2 overflow-x-auto rounded-control bg-subtle p-3 font-mono text-[13px]">{template}</pre>
          </details>
        )}
      </section>
    </>
  );
}

const Code = ({ children }: { children: React.ReactNode }) => <code className="rounded bg-subtle px-1 font-mono text-sm break-words">{children}</code>;

async function Connection({ viewer }: { viewer: Viewer }) {
  const app = (await isLocalMode()) ? undefined : await loadApp();
  if (!app) {
    return (
      <>
        <Heading title="Local folder mode" about="Lior reads folders on this computer and has no sign-in." />
        <section className="card space-y-3">
          <ul className="font-mono text-sm break-all">
            {localRepos().map((r) => <li key={r.id}>{r.root}</li>)}
          </ul>
          <p className="text-sm text-muted">
            To connect GitHub, remove <Code>LIOR_LOCAL_MODE</Code>, set <Code>LIOR_SECRET</Code> and restart.
          </p>
        </section>
      </>
    );
  }
  const pushes = isPublicUrl(env.url) && !!app.webhookSecret;
  const facts = [
    ["GitHub App", <a key="app" href={app.htmlUrl} className="text-link underline">{app.name}</a>],
    ["Owner", app.owner],
    ["Updates on push", pushes ? "Within moments" : "Not available: GitHub cannot reach this address"],
    ["Scheduled re-sync", env.syncMinutes ? `Every ${env.syncMinutes} minutes` : "Off"],
  ] as const;

  return (
    <>
      <Heading title="GitHub" about="How Lior reads your repos.">
        <a href={`https://github.com/apps/${app.slug}/installations/new`} className="button">Choose repos</a>
      </Heading>
      <dl className="card divide-y divide-border py-1">
        {facts.map(([label, value]) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-6 py-3">
            <dt className="text-muted">{label}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {viewer.user && (
        <form action={signOut} className="card flex flex-wrap items-center justify-between gap-3">
          <span>Signed in as <strong>{viewer.user.name}</strong></span>
          <button className="cursor-pointer rounded-control border border-border px-3 py-1.5 font-semibold hover:bg-subtle">Sign out</button>
        </form>
      )}
    </>
  );
}
