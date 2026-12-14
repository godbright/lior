import { and, eq, inArray, notInArray } from "drizzle-orm";
import { db } from "./db.ts";
import { repos, sessions, type SessionRow } from "./db-schema.ts";
import { docRow, MAX_DOC_BYTES } from "./doc-row.ts";
import * as github from "./github.ts";

interface TreeEntry { path: string; mode: string; type: string; sha: string; size?: number }
export type RepoRef = github.Repository & { installationId: number };

// What was last synced, so an unchanged install never touches the database.
interface Synced { heads: Map<number, string>; ids?: string }
const globals = globalThis as unknown as { liorSynced?: Synced };
const memory = (): Synced => (globals.liorSynced ??= { heads: new Map<number, string>() });
const headKey = (repo: RepoRef, sha: string) => `${sha} ${repo.full_name}`;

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

/** Copies one repo's session docs at `sha`, downloading only files that changed. */
async function copyRepo(repo: RepoRef, token: string, sha: string | undefined) {
  const base = `/repos/${repo.full_name}/git`;
  const tree = async (id: string | undefined) =>
    id ? (await github.get<{ tree: TreeEntry[] }>(`${base}/trees/${id}`, token)).tree : [];
  const blob = async (id: string) =>
    Buffer.from((await github.get<{ content: string }>(`${base}/blobs/${id}`, token)).content, "base64").toString("utf8");
  const folder = async (from: TreeEntry[], name: string) => tree(from.find((e) => e.type === "tree" && e.path === name)?.sha);

  const root = sha ? await tree((await github.get<{ tree: { sha: string } }>(`${base}/commits/${sha}`, token)).tree.sha) : [];
  const docs = (await folder(await folder(await folder(root, "docs"), "ai"), "sessions"))
    .filter((e) => e.path.endsWith(".md") && isRegularFile(e));
  const hooks = await folder(await folder(root, ".claude"), "hooks");
  const claude = root.find((e) => e.path === "CLAUDE.md" && isRegularFile(e));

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

  const info = {
    name: repo.full_name,
    installationId: repo.installationId,
    defaultBranch: repo.default_branch,
    lastSha: sha ?? null,
    hasRule: claude ? (await blob(claude.sha)).includes("## Session docs") : false,
    hasHook: hooks.some((e) => e.path === "require-session-doc.sh"),
    syncedAt: new Date(),
  };
  await db().transaction(async (tx) => {
    await tx.insert(repos).values({ id: repo.id, ...info }).onConflictDoUpdate({ target: repos.id, set: info });
    await tx.delete(sessions).where(and(eq(sessions.repoId, repo.id), unchanged.length ? notInArray(sessions.file, unchanged) : undefined));
    for (let i = 0; i < rows.length; i += 500) await tx.insert(sessions).values(rows.slice(i, i + 500));
  });
  return problems;
}

async function syncRepo(repo: RepoRef, token: string): Promise<string[]> {
  const sha = await headSha(repo, token);
  const key = headKey(repo, sha ?? "empty");
  if (memory().heads.get(repo.id) === key) return [];
  const [stored] = await db().select().from(repos).where(eq(repos.id, repo.id));
  const same = stored && stored.lastSha === (sha ?? null) && stored.name === repo.full_name;
  const problems = same ? [] : await copyRepo(repo, token, sha);
  memory().heads.set(repo.id, key);
  return problems;
}

/** One repo, after a verified webhook. */
export async function syncOne(app: github.AppCredentials, repo: RepoRef) {
  return syncRepo(repo, await github.installationToken(app, repo.installationId));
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
      for (const repo of await github.installationRepos(token)) {
        found.push(repo.id);
        try {
          problems.push(...(await syncRepo({ ...repo, installationId: installation.id }, token)));
        } catch (error) {
          // Keep the last good copy when a repo cannot be read.
          problems.push(`${repo.full_name}: ${(error as Error).message}`);
        }
      }
    } catch (error) {
      complete = false;
      problems.push(`installation ${installation.id}: ${(error as Error).message}`);
    }
  }

  // Only delete when the whole list is known, and only when it differs from last time.
  const ids = [...found].sort().join();
  if (complete && ids !== memory().ids) {
    await db().delete(repos).where(found.length ? notInArray(repos.id, found) : undefined);
    for (const id of memory().heads.keys()) if (!found.includes(id)) memory().heads.delete(id);
    memory().ids = ids;
  }
  return problems;
}

/** Forget a repo at once, when GitHub says it was removed. */
export async function removeRepos(ids: number[]) {
  if (!ids.length) return;
  await db().delete(repos).where(inArray(repos.id, ids));
  for (const id of ids) memory().heads.delete(id);
  memory().ids = undefined;
}
