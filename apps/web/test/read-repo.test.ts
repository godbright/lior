import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { countOpenQuestions } from "../lib/doc-row.ts";
import { readRepo } from "../lib/read-repo.ts";

let root: string;
const doc = "---\ntitle: T\ndate: 2026-12-14T09:30\nsummary: S\ntags: [a, a]\n---\n## Open questions\n- one\n- two\n";
const put = (name: string, content: string) => writeFileSync(join(root, "docs/ai/sessions", name), content);

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "lior-repo-"));
  mkdirSync(join(root, "docs/ai/sessions"), { recursive: true });
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("readRepo", () => {
  it("returns good docs and reports bad ones", async () => {
    put("good.md", doc);
    put("bad.md", "no front matter");
    const { rows, problems } = await readRepo(root, -1, "r");
    expect(rows).toMatchObject([{ repoId: -1, file: "good.md", tags: ["a"], openQuestions: 2 }]);
    expect(problems).toEqual(["r/bad.md: missing front matter"]);
  });

  it("does not follow links out of the repo", async () => {
    const outside = join(root, "..", `${root.split("/").pop()}-secret.md`);
    writeFileSync(outside, doc);
    symlinkSync(outside, join(root, "docs/ai/sessions/link.md"));
    const { rows, problems } = await readRepo(root, -1, "r");
    rmSync(outside);
    expect(rows).toEqual([]);
    expect(problems).toHaveLength(1);
  });

  it("is empty for a repo without docs, and throws for a missing repo", async () => {
    rmSync(join(root, "docs"), { recursive: true });
    expect(await readRepo(root, -1, "r")).toMatchObject({ rows: [], problems: [], hasHook: false, hasRule: false });
    await expect(readRepo(join(root, "nope"), -1, "r")).rejects.toThrow();
  });
});

describe("countOpenQuestions", () => {
  it.each([[undefined, 0], ["None", 0], ["none.", 0], ["Is this safe?", 1], ["1. a\n2. b\n   detail", 2]])(
    "%j -> %i",
    (section, expected) => expect(countOpenQuestions(section)).toBe(expected),
  );
});
