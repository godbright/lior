import { and, eq, inArray, notInArray } from "drizzle-orm";
import { db } from "./db.ts";
import { pages, repos, sessions, type PageRow, type SessionRow } from "./db-schema.ts";
import { docRow, MAX_DOC_BYTES } from "./doc-row.ts";
import * as github from "./github.ts";
import { isLibraryPath, MAX_PAGE_BYTES, MAX_PAGES, pageRow } from "./page-row.ts";
import { usesPlugin } from "./plugin.ts";

interface TreeEntry { path: string; mode: string; type: string; sha: string; size?: number }
export type RepoRef = github.Repository & { installationId: number };

// What was last synced, so an unchanged install never touches the database.
interface Synced { pushed: Map<number, string>; ids?: string }
const globals = globalThis as unknown as { liorSynced?: Synced };
const memory = (): Synced => (globals.liorSynced ??= { pushed: new Map<number, string>() });
// Changes when anything is pushed, or the repo or its default branch is renamed.
// The number goes up when Lior starts copying something new, so running servers look again.
const pushKey = (repo: RepoRef) => repo.pushed_at && `3 ${repo.pushed_at} ${repo.default_branch} ${repo.full_name}`;
const PARALLEL = 6; // enough to be quick, few enough to stay inside GitHub's limits

async function inParallel<T>(items: T[], work: (item: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) await work(item);
  }));
}

const isRegularFile = (e: TreeEntry) => e.type === "blob" && e.mode !== "120000" && (e.size ?? 0) <= MAX_DOC_BYTES;

async function headSha(repo: RepoRef, token: string): Promise<string | undefined> {
  try {
    const commit = await github.get<{ sha: string }>(
      `/repos/${repo.full_name}/commits/${encodeURIComponent(repo.default_branch)}`, token,
    );
    return commit.sha;
  } catch (error) {
    if (error instanceof github.GitHubError && error.status === 409) return undefined; // empty repo
    throw error;
  }
}

/** Copies one repo's session docs and library at `sha`, downloading only files that changed. */
async function copyRepo(repo: RepoRef, token: string, sha: string | undefined) {
  const base = `/repos/${repo.full_name}/git`;
  const tree = async (id: string | undefined) =>
    id ? (await github.get<{ tree: TreeEntry[] }>(`${base}/trees/${id}`, token)).tree : [];
  const blob = async (id: string) =>
    Buffer.from((await github.get<{ content: string }>(`${base}/blobs/${id}`, token)).content, "base64").toString("utf8");
  const folder = async (from: TreeEntry[], name: string) => tree(from.find((e) => e.type === "tree" && e.path === name)?.sha);

  const root = await tree(sha); // GitHub accepts a commit id here
  const docsFolder = root.find((e) => e.type === "tree" && e.path === "docs")?.sha;
  const [sessionFiles, claudeFolder, underDocs] = await Promise.all([
    tree(docsFolder).then((docs) => folder(docs, "ai")).then((ai) => folder(ai, "sessions")),
    folder(root, ".claude"),
    // Everything below docs/ in one call. GitHub cuts off only very large folders.
    docsFolder
      ? github.get<{ tree: TreeEntry[] }>(`${base}/trees/${docsFolder}?recursive=1`, token).then((r) => r.tree)
      : [],
  ]);
  const docs = sessionFiles.filter((e) => e.path.endsWith(".md") && isRegularFile(e));
  const claude = root.find((e) => e.path === "CLAUDE.md" && isRegularFile(e));
  const hooks = await folder(claudeFolder, "hooks");
  const settings = claudeFolder.find((e) => e.path === "settings.json" && isRegularFile(e));
  const plugin = settings ? usesPlugin(await blob(settings.sha)) : false;

  const known = new Map(
    (await db().select({ file: sessions.file, sha: sessions.blobSha }).from(sessions).where(eq(sessions.repoId, repo.id)))
      .map((r) => [r.file, r.sha]),
  );
  const changed = docs.filter((e) => known.get(e.path) !== e.sha);
  const rows: SessionRow[] = [];
  const problems: string[] = [];
  for (const entry of changed) {
    const result = docRow(repo.id, repo.full_name, entry.path, await blob(entry.sha), entry.sha);
    if (result.row) rows.push(result.row);
    problems.push(...result.problems);
  }
  const unchanged = docs.filter((e) => known.get(e.path) === e.sha).map((e) => e.path);

  const library = [...root, ...underDocs.map((e) => ({ ...e, path: `docs/${e.path}` }))]
    .filter((e) => isRegularFile(e) && (e.size ?? 0) <= MAX_PAGE_BYTES && isLibraryPath(e.path))
    .slice(0, MAX_PAGES);
  const stored = new Map(
    (await db().select({ path: pages.path, sha: pages.blobSha }).from(pages).where(eq(pages.repoId, repo.id)))
      .map((r) => [r.path, r.sha]),
  );
  // Git trees carry no dates: ask for the last commit of each file that changed.
  const changedOn = async (path: string) => {
    const [last] = await github.get<{ commit: { committer: { date: string } } }[]>(
      `/repos/${repo.full_name}/commits?sha=${sha}&path=${encodeURIComponent(path)}&per_page=1`, token,
    );
    return last?.commit.committer.date ?? new Date().toISOString();
  };
  const pageRows: PageRow[] = [];
  for (const entry of library.filter((e) => stored.get(e.path) !== e.sha)) {
    pageRows.push(pageRow(repo.id, entry.path, await blob(entry.sha), entry.sha, await changedOn(entry.path)));
  }
  const samePages = library.filter((e) => stored.get(e.path) === e.sha).map((e) => e.path);

  const info = {
    name: repo.full_name,
    installationId: repo.installationId,
    defaultBranch: repo.default_branch,
    lastSha: sha ?? null,
    pushedAt: repo.pushed_at ?? null,
    hasRule: plugin || (claude ? (await blob(claude.sha)).includes("## Session docs") : false),
    hasHook: plugin || hooks.some((e) => e.path === "require-session-doc.sh"),
    syncedAt: new Date(),
  };
  await db().transaction(async (tx) => {
    await tx.insert(repos).values({ id: repo.id, ...info }).onConflictDoUpdate({ target: repos.id, set: info });
    await tx.delete(sessions).where(and(eq(sessions.repoId, repo.id), unchanged.length ? notInArray(sessions.file, unchanged) : undefined));
    for (let i = 0; i < rows.length; i += 500) await tx.insert(sessions).values(rows.slice(i, i + 500));
    await tx.delete(pages).where(and(eq(pages.repoId, repo.id), samePages.length ? notInArray(pages.path, samePages) : undefined));
    for (let i = 0; i < pageRows.length; i += 100) await tx.insert(pages).values(pageRows.slice(i, i + 100));
  });
  return problems;
}

async function syncRepo(repo: RepoRef, token: string, stored?: typeof repos.$inferSelect): Promise<string[]> {
  const sha = await headSha(repo, token);
  const same = stored && stored.lastSha === (sha ?? null) && stored.name === repo.full_name;
  let problems: string[] = [];
  if (!same) problems = await copyRepo(repo, token, sha);
  else if (repo.pushed_at) await db().update(repos).set({ pushedAt: repo.pushed_at }).where(eq(repos.id, repo.id));
  const key = pushKey(repo);
  if (key) memory().pushed.set(repo.id, key);
  return problems;
}

/** One repo, after a verified webhook. */
export async function syncOne(app: github.AppCredentials, repo: RepoRef) {
  const [stored] = await db().select().from(repos).where(eq(repos.id, repo.id));
  return syncRepo(repo, await github.installationToken(app, repo.installationId), stored);
}

/** Every installed repo. Repos that are no longer installed lose their copy. */
export async function syncInstalled(app: github.AppCredentials) {
  const problems: string[] = [];
  const found: number[] = [];
  let complete = true;

  for (const installation of await github.listInstallations(app)) {
    if (installation.suspended_at) continue;
    try {
      const token = await github.installationToken(app, installation.id);
      const listed = await github.installationRepos(token);
      found.push(...listed.map((r) => r.id));
      // Only repos with something new pushed are looked at.
      const changed = listed
        .map((r) => ({ ...r, installationId: installation.id }))
        .filter((r) => !pushKey(r) || memory().pushed.get(r.id) !== pushKey(r));
      if (!changed.length) continue;
      const stored = new Map(
        (await db().select().from(repos).where(inArray(repos.id, changed.map((r) => r.id)))).map((r) => [r.id, r]),
      );
      await inParallel(changed, async (repo) => {
        const known = stored.get(repo.id);
        // After a restart the database remembers what was already looked at.
        if (known && repo.pushed_at && known.pushedAt === repo.pushed_at && known.name === repo.full_name && known.defaultBranch === repo.default_branch) {
          memory().pushed.set(repo.id, pushKey(repo)!);
          return;
        }
        try {
          problems.push(...(await syncRepo(repo, token, known)));
        } catch (error) {
          // Keep the last good copy when a repo cannot be read.
          problems.push(`${repo.full_name}: ${(error as Error).message}`);
        }
      });
    } catch (error) {
      complete = false;
      problems.push(`installation ${installation.id}: ${(error as Error).message}`);
    }
  }

  // Only delete when the whole list is known, and only when it differs from last time.
  const ids = [...found].sort().join();
  if (complete && ids !== memory().ids) {
    await db().delete(repos).where(found.length ? notInArray(repos.id, found) : undefined);
    for (const id of memory().pushed.keys()) if (!found.includes(id)) memory().pushed.delete(id);
    memory().ids = ids;
  }
  return problems;
}

/** Forget a repo at once, when GitHub says it was removed. */
export async function removeRepos(ids: number[]) {
  if (!ids.length) return;
  await db().delete(repos).where(inArray(repos.id, ids));
  for (const id of ids) memory().pushed.delete(id);
  memory().ids = undefined;
}
