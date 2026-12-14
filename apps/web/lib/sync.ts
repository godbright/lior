import { createHash } from "node:crypto";
import { basename, resolve } from "node:path";
import { eq, notInArray } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { isLocalMode, loadApp } from "./app-config.ts";
import { db } from "./db.ts";
import { pages, repos, sessions } from "./db-schema.ts";
import type { AppCredentials } from "./github.ts";
import { readRepo } from "./read-repo.ts";
import { removeRepos, syncInstalled, syncOne, type RepoRef } from "./sync-github.ts";

export async function migrateDatabase() {
  await migrate(db(), { migrationsFolder: resolve(process.cwd(), "drizzle") });
}

export function localRepos() {
  const paths = (process.env.LIOR_LOCAL_REPOS ?? "").split(",").map((p) => p.trim()).filter(Boolean);
  return paths.map((path) => {
    const name = basename(resolve(path));
    const id = -createHash("sha256").update(name).digest().readUIntBE(0, 6) - 1;
    return { root: resolve(path), name, id };
  });
}

async function syncLocal() {
  const configured = localRepos();
  const ids = configured.map((r) => r.id);
  if (new Set(ids).size !== ids.length) throw new Error("two configured repos share a folder name");

  const problems: string[] = [];
  for (const { root, name, id } of configured) {
    try {
      const found = await readRepo(root, id, name);
      problems.push(...found.problems);
      const info = { name, hasRule: found.hasRule, hasHook: found.hasHook, syncedAt: new Date() };
      await db().transaction(async (tx) => {
        await tx.insert(repos).values({ id, ...info }).onConflictDoUpdate({ target: repos.id, set: info });
        await tx.delete(sessions).where(eq(sessions.repoId, id));
        for (let i = 0; i < found.rows.length; i += 500) await tx.insert(sessions).values(found.rows.slice(i, i + 500));
        await tx.delete(pages).where(eq(pages.repoId, id));
        for (let i = 0; i < found.pages.length; i += 100) await tx.insert(pages).values(found.pages.slice(i, i + 100));
      });
    } catch (error) {
      problems.push(`${name}: ${(error as Error).message}`);
    }
  }
  await db().delete(repos).where(ids.length ? notInArray(repos.id, ids) : undefined);
  return problems;
}

// Syncs run one at a time, so a webhook and the schedule cannot overlap.
const globals = globalThis as unknown as { liorQueue?: Promise<unknown> };

function queued(work: () => Promise<string[]>): Promise<string[]> {
  const run = (globals.liorQueue ?? Promise.resolve()).then(work).then((problems) => {
    for (const problem of problems) console.warn("sync:", problem);
    return problems;
  });
  globals.liorQueue = run.catch((error) => console.error("sync failed:", (error as Error).message));
  return run;
}

export const syncAll = () =>
  queued(async () => {
    if (await isLocalMode()) return syncLocal();
    const app = await loadApp();
    return app ? syncInstalled(app) : [];
  });

export const syncPushed = (app: AppCredentials, repo: RepoRef) => queued(() => syncOne(app, repo));
export const forgetRepos = (ids: number[]) => queued(async () => (await removeRepos(ids), []));
