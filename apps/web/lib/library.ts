import { and, eq, inArray } from "drizzle-orm";
import { db } from "./db.ts";
import { pages, repos } from "./db-schema.ts";

// Every query takes the repos the viewer may see as its first argument.
const visible = (allowed: number[]) => inArray(pages.repoId, allowed);

export async function libraryFiles(allowed: number[], repoId: number) {
  return db()
    .select({ path: pages.path, title: pages.title })
    .from(pages)
    .where(and(visible(allowed), eq(pages.repoId, repoId)))
    .orderBy(pages.path);
}

export async function libraryPage(allowed: number[], repoId: number, path: string) {
  const [row] = await db()
    .select({ repoId: pages.repoId, repo: repos.name, path: pages.path, title: pages.title, body: pages.body })
    .from(pages)
    .innerJoin(repos, eq(repos.id, pages.repoId))
    .where(and(visible(allowed), eq(pages.repoId, repoId), eq(pages.path, path)));
  return row;
}
