import { resolve } from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { eq, sql } from "drizzle-orm";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { keyFor, removeKey, saveKey, vendorStatus } from "../lib/ai/keys.ts";
import { retrieve } from "../lib/ai/retrieve.ts";
import { db } from "../lib/db.ts";
import { pages, repos, sessions } from "../lib/db-schema.ts";
import { libraryFiles, libraryPage } from "../lib/library.ts";
import { featureList, featureSessions } from "../lib/features.ts";
import { reviewOf, reviewQueue, setChecked } from "../lib/reviews.ts";
import { countMatches, facets, repoStatus, session, stats, timeline } from "../lib/queries.ts";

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
      author: who, type: "fix", status: "done", tags: [`${who}-tag`], files: ["src/pay/x.ts"], openQuestions: 1, body: "b",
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

  it("searches text, tags and paths, only in allowed repos", async () => {
    const find = async (q: string, allowed = [1, 2]) => (await timeline(allowed, { q }, 1)).rows.map((r) => (r.kind === "session" ? r.author : r.title));
    expect(await find("OPEN title")).toEqual(["open"]); // every word, any case
    expect(await find("secret-tag")).toEqual(["secret"]);
    expect((await find("src/pay")).sort()).toEqual(["open", "secret"]);
    expect(await find("src/pay", [1])).toEqual(["open"]);
    expect(await find("secret", [1])).toEqual([]);
    expect(await countMatches([1], { q: "secret" })).toBe(0);
    expect(await find("title nothing-here")).toEqual([]);
    expect(await find("%")).toEqual([]); // wildcards are taken literally
    expect(JSON.stringify(await facets([1], { q: "title" }))).not.toContain("secret");
  });

  it("queues untested sessions until checked, and reopens them when the doc changes", async () => {
    await db().update(sessions).set({ verified: "untested" });
    const names = async (allowed: number[]) => (await reviewQueue(allowed)).waiting.map((r) => r.author).sort();
    expect(await names([1])).toEqual(["open"]);
    await setChecked([1], 2, "a.md", "intruder", true); // not their repo
    expect(await names([1, 2])).toEqual(["open", "secret"]);
    await setChecked([1], 1, "a.md", "lena", true);
    expect(await names([1])).toEqual([]);
    expect(await reviewOf([1], 1, "a.md")).toMatchObject({ reviewer: "lena" });
    expect(await reviewOf([2], 1, "a.md")).toBeUndefined();
    await db().update(sessions).set({ body: "changed" });
    expect(await names([1])).toEqual(["open"]);
    await db().update(sessions).set({ verified: "tested" });
    expect(await names([1, 2])).toEqual([]);
  });

  it("gives a model only docs from allowed repos", async () => {
    const who = async (...args: Parameters<typeof retrieve>) => (await retrieve(...args)).map((d) => d.repoId);
    expect(await who([1], "secret title")).toEqual([1]); // nothing matches in repo 1: its newest
    expect(await who([1], "anything", { pinned: { kind: "session", repoId: 2, file: "a.md" } })).toEqual([1]);
    expect(await who([1, 2], "anything", { repo: "o/open" })).toEqual([1]);
    expect((await who([1, 2], "what did secret do?"))[0]).toBe(2); // the match comes first
    expect((await who([1, 2], "what is still open?")).sort()).toEqual([1, 2]);
    expect(await who([], "title")).toEqual([]);
  });

  it("lists, searches and answers from repo files only in allowed repos", async () => {
    const page = (repoId: number, who: string) => ({ repoId, path: "docs/a.md", title: `${who} guide`, date: "2020-01-02 10:00:00", body: `${who} zebra notes` });
    await db().insert(pages).values([page(1, "open"), page(2, "secret")]);
    const titles = async (allowed: number[], filters = {}) => (await timeline(allowed, filters, 1)).rows.map((r) => r.title);
    const results = [
      await libraryFiles([1], 2), await libraryPage([1], 2, "docs/a.md"), await titles([1]),
      await titles([1], { q: "zebra" }), await titles([1], { repo: "o/secret" }), await facets([1]),
      await retrieve([1], "zebra secret"), await retrieve([1], "x", { pinned: { kind: "library", repoId: 2, file: "docs/a.md" } }),
    ];
    expect(JSON.stringify(results)).not.toContain("secret");
    // One list, newest first: today's session, then the older file.
    expect(await titles([1])).toEqual(["open title", "open guide"]);
    expect(await titles([1, 2], { q: "zebra" })).toEqual(["open guide", "secret guide"]);
    expect(await titles([1, 2], { q: "zebra", repo: "o/secret" })).toEqual(["secret guide"]);
    expect(await titles([1], { type: "fix" })).toEqual(["open title"]); // files have no type
    expect(await countMatches([1], {})).toBe(2);
    expect((await facets([1])).repo).toEqual([{ value: "o/open", n: 2 }]);
    expect((await retrieve([1, 2], "zebra"))[0]).toMatchObject({ kind: "library", file: "docs/a.md" });
    expect((await retrieve([1], "x", { pinned: { kind: "library", repoId: 1, file: "docs/a.md" } }))[0]).toMatchObject({ kind: "library" });
  });

  it("keeps each person's AI key to themselves, encrypted", async () => {
    process.env.LIOR_SECRET = "x".repeat(32);
    delete process.env.OPENAI_API_KEY;
    await saveKey("ann", "openai", "sk-ann-1234");
    expect((await keyFor("ann", "openai"))?.key).toBe("sk-ann-1234");
    expect(await keyFor("bob", "openai")).toBeUndefined();
    expect(await keyFor("ann", "nonsense")).toBeUndefined();
    const status = await vendorStatus("ann");
    expect(status.find((v) => v.id === "openai")?.hint).toBe("1234");
    expect(JSON.stringify(status)).not.toContain("sk-ann");
    const stored = await db().execute(sql`select * from ai_keys`);
    expect(JSON.stringify(stored.rows)).not.toContain("sk-ann");
    await removeKey("ann", "openai");
    expect(await keyFor("ann", "openai")).toBeUndefined();
  });

  it("groups by feature, else by top folder, only in allowed repos", async () => {
    await db().update(sessions).set({ feature: "Billing" }).where(eq(sessions.repoId, 2));
    expect(await featureList([1, 2])).toEqual([
      { key: "billing", name: "Billing", n: 1 },
      { key: "src", name: "src", n: 1 },
    ]);
    expect(await featureList([1])).toEqual([{ key: "src", name: "src", n: 1 }]);
    expect(await featureList([])).toEqual([]);
    expect(await featureList([1, 2], "o/open")).toHaveLength(1);
    expect((await featureSessions([1, 2], "billing")).map((r) => r.repo)).toEqual(["o/secret"]);
    expect(await featureSessions([1], "billing")).toEqual([]);
    await db().update(sessions).set({ feature: null, files: ["README.md"] });
    expect(await featureList([1])).toEqual([{ key: "unsorted", name: "Unsorted", n: 1 }]);
    await db().update(sessions).set({ files: ["src/pay/x.ts"] });
  });

  it("returns nothing for someone with no repos", async () => {
    expect((await timeline([], {}, 1)).rows).toEqual([]);
    expect(await stats([])).toMatchObject({ sessions: 0, open: 0, repos: 0, files: 0 });
    expect(await repoStatus([])).toEqual([]);
    expect(await session([], 1, "a.md")).toBeUndefined();
  });
});
