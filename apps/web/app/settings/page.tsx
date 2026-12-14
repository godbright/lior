import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { CopyButton } from "@/components/copy-button";
import { SyncButton } from "@/components/sync-button";
import { requireViewer } from "@/lib/access";
import { isLocalMode, loadApp } from "@/lib/app-config";
import { env } from "@/lib/env";
import { isPublicUrl } from "@/lib/manifest";
import { repoStatus } from "@/lib/queries";
import { localRepos } from "@/lib/sync";
import { signOut, syncNow } from "../actions";

export const dynamic = "force-dynamic";

const yesNo = (value: boolean) =>
  value ? <span className="text-success">Yes</span> : <span className="text-danger">Missing</span>;

export default async function Settings() {
  const viewer = await requireViewer();
  const local = await isLocalMode();
  const app = local ? undefined : await loadApp();
  const [status, template] = await Promise.all([
    repoStatus(viewer.repoIds),
    readFile(resolve(process.cwd(), "../../starter-kit/docs/ai/TEMPLATE.md"), "utf8").catch(() => ""),
  ]);

  return (
    <main className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Settings</h1>
          <p className="text-muted">The GitHub connection, the repos you can see, and how to add one.</p>
        </div>
        <form action={syncNow}>
          <SyncButton />
        </form>
      </div>
      {viewer.problem && <p className="card text-warning">{viewer.problem}</p>}

      <section className="card space-y-2">
        <h2 className="text-lg font-semibold">GitHub connection</h2>
        {app ? (
          <>
            <p>
              Connected through <a href={app.htmlUrl} className="text-link underline">{app.name}</a>, owned by {app.owner}.
            </p>
            <p>
              <a href={`https://github.com/apps/${app.slug}/installations/new`} className="text-link underline">
                Choose which repos Lior can read
              </a>
            </p>
            <p className="text-sm text-muted">
              {isPublicUrl(env.url) && app.webhookSecret ? "Pushes update Lior within moments." : "GitHub cannot notify this address of pushes."}{" "}
              {env.syncMinutes ? `Lior also re-syncs every ${env.syncMinutes} minutes.` : "Scheduled re-sync is off."}
            </p>
            {viewer.user && (
              <form action={signOut} className="text-sm">
                Signed in as {viewer.user.name}.{" "}
                <button className="cursor-pointer text-link underline">Sign out</button>
              </form>
            )}
          </>
        ) : (
          <>
            <p>Local folder mode: Lior reads folders on this computer and has no sign-in.</p>
            <ul className="font-mono text-sm break-all">
              {localRepos().map((r) => <li key={r.id}>{r.root}</li>)}
            </ul>
            <p className="text-sm text-muted">
              To connect GitHub, remove <code className="font-mono">LIOR_LOCAL_MODE</code>, set <code className="font-mono">LIOR_SECRET</code> and restart.
            </p>
          </>
        )}
      </section>

      <section className="card overflow-x-auto">
        <h2 className="mb-2 text-lg font-semibold">Your repos</h2>
        {status.length === 0 ? (
          <p className="text-muted">No repos yet. Install the app on a repo you can read, then press Sync now.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="label">
                {["Repo", "CLAUDE.md rule", "Hook", "Docs, last 7 days", "All docs", "Last synced"].map((h) => (
                  <th key={h} className="py-2 pr-4">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {status.map((repo) => (
                <tr key={repo.id} className="border-t border-border">
                  <td className="py-2 pr-4 font-semibold">{repo.name}</td>
                  <td className="pr-4">{yesNo(repo.hasRule)}</td>
                  <td className="pr-4">{yesNo(repo.hasHook)}</td>
                  <td className="pr-4">{repo.recent}</td>
                  <td className="pr-4">{repo.docs}</td>
                  <td className="pr-4 whitespace-nowrap">{repo.syncedAt.toISOString().slice(0, 16).replace("T", " ")} UTC</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="card space-y-2">
        <h2 className="text-lg font-semibold">Add a repo in three steps</h2>
        <ol className="list-decimal space-y-1 pl-5">
          <li>From Lior&apos;s <code className="font-mono text-sm">starter-kit/</code>, copy <code className="font-mono text-sm">docs/ai/</code> into the repo, and <code className="font-mono text-sm">dot-claude/</code> as <code className="font-mono text-sm">.claude/</code>.</li>
          <li>Add <code className="font-mono text-sm">claude-md-rule.md</code> to the repo&apos;s CLAUDE.md, then commit and push.</li>
          <li>{local ? <>Add the folder to <code className="font-mono text-sm">LIOR_LOCAL_REPOS</code> and restart.</> : "Give the GitHub App access to the repo, then press Sync now."}</li>
        </ol>
      </section>

      {template && (
        <section className="card">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Session doc template</h2>
            <CopyButton text={template} />
          </div>
          <pre className="overflow-x-auto rounded-control bg-subtle p-3 font-mono text-[13px]">{template}</pre>
        </section>
      )}
    </main>
  );
}
