import { describe, expect, it } from "vitest";
import { entries, folderOf, summarise } from "../lib/feature-summary.ts";

describe("feature summary", () => {
  it("reads bullets, their continuation lines, and plain text", () => {
    expect(entries("- one\n  more\n2. two")).toEqual(["one more", "two"]);
    expect(entries("Just a sentence.")).toEqual(["Just a sentence."]);
    expect(entries("None")).toEqual([]);
    expect(entries(undefined)).toEqual([]);
  });
  it.each([
    ["api/billing/cycle.ts", "api/billing/"],
    ["a/b/c/d/e.ts", "a/b/c/"],
    ["jobs/renew.ts", "jobs/"],
    ["README.md", "README.md"],
  ])("puts %s under %s", (path, folder) => expect(folderOf(path)).toBe(folder));
  it("collects decisions and counts changes per folder", () => {
    const rows = [
      { body: "## Decisions made\n- A\n## Open questions\nNone", files: ["x/a.ts", "x/b.ts"] },
      { body: "## Open questions\n- Q", files: ["x/a.ts", "y/c.ts"] },
    ];
    const result = summarise(rows);
    expect(result.decisions.map((d) => d.text)).toEqual(["A"]);
    expect(result.questions).toEqual([{ text: "Q", from: rows[1] }]);
    expect(result.landed).toEqual([{ folder: "x/", changes: 3 }, { folder: "y/", changes: 1 }]);
  });
});
