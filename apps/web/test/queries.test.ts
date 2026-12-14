import { resolve } from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "../lib/db.ts";
import { repos, sessions } from "../lib/db-schema.ts";
import { facets, repoStatus, session, stats, timeline } from "../lib/queries.ts";

// Runs against the development database server, in its own database. Skipped without one.
const server = process.env.LIOR_TEST_SERVER ?? "postgres://lior:lior@127.0.0.1:5433";
const admin = new pg.Client({ connectionString: `${server}/lior`, connectionTimeoutMillis: 2000 });
const available = await admin.connect().then(() => true, () => false);

describe.skipIf(!available)("access filtering", () => {
  beforeAll(async () => {
    await admin.query("drop database if exists lior_test with (force)");
    await admin.query("create database lior_test");
    process.env.DATABASE_URL = `${server}/lior_test`;
    await migrate(db(), { migrationsFolder: resolve(import.meta.dirname, "../drizzle") });
    await db().insert(repos).values([{ id: 1, name: "o/open" }, { id: 2, name: "o/secret" }]);
    const doc = (repoId: number, who: string) => ({
      repoId, file: "a.md", title: `${who} title`, date: new Date().toISOString().slice(0, 19), summary: "s",
      author: who, type: "fix", status: "done", tags: [`${who}-tag`], files: ["x"], openQuestions: 1, body: "b",
    });
    await db().insert(sessions).values([doc(1, "open"), doc(2, "secret")]);
  }, 60_000);
  afterAll(async () => {
    await (globalThis as unknown as { liorPool?: pg.Pool }).liorPool?.end();
    await admin.query("drop database if exists lior_test with (force)");
    await admin.end();
  });

  it("never returns anything from a repo outside the allowed list", async () => {
    const results = [
      await timeline([1], {}, 1),
      await timeline([1], { repo: "o/secret" }, 1),
      await timeline([1], { tag: "secret-tag" }, 1),
      await facets([1]),
      await repoStatus([1]),
      await session([1], 2, "a.md"),
    ];
    expect(JSON.stringify(results)).not.toContain("secret");
    expect(await stats([1])).toMatchObject({ sessions: 1, open: 1, repos: 1, files: 1 });
    expect((await timeline([1], {}, 1)).rows).toHaveLength(1);
  });

  it("returns nothing for someone with no repos", async () => {
    expect((await timeline([], {}, 1)).rows).toEqual([]);
    expect(await stats([])).toMatchObject({ sessions: 0, open: 0, repos: 0, files: 0 });
    expect(await repoStatus([])).toEqual([]);
    expect(await session([], 1, "a.md")).toBeUndefined();
  });
});
