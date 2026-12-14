import { basename, resolve } from "node:path";
import { eq, notInArray } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { db } from "./db.ts";
import { sessions } from "./db-schema.ts";
import { readRepo } from "./read-repo.ts";

export function configuredRepos() {
  const paths = (process.env.LIOR_LOCAL_REPOS ?? "").split(",").map((p) => p.trim()).filter(Boolean);
  return paths.map((p) => ({ root: resolve(p), name: basename(resolve(p)) }));
}

export async function migrateDatabase() {
  await migrate(db(), { migrationsFolder: resolve(process.cwd(), "drizzle") });
}

/** Replaces the database copy with what is in the configured folders now. */
export async function syncAll() {
  const repos = configuredRepos();
  const names = repos.map((r) => r.name);
  if (new Set(names).size !== names.length) throw new Error("two configured repos share a folder name");

  const problems: string[] = [];
  for (const { root, name } of repos) {
    try {
      const result = await readRepo(root, name);
      problems.push(...result.problems);
      await db().transaction(async (tx) => {
        await tx.delete(sessions).where(eq(sessions.repo, name));
        for (let i = 0; i < result.rows.length; i += 500) {
          await tx.insert(sessions).values(result.rows.slice(i, i + 500));
        }
      });
    } catch (error) {
      // Keep the last good copy when a repo cannot be read.
      problems.push(`${name}: ${(error as Error).message}`);
    }
  }
  if (names.length) await db().delete(sessions).where(notInArray(sessions.repo, names));
  for (const problem of problems) console.warn("sync:", problem);
  return problems;
}
