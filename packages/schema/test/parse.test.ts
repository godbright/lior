import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSessionDoc, SECTIONS } from "../src/index.ts";

const doc = (front: string, body = "") => `---\n${front}\n---\n${body}`;
const minimal = "title: T\ndate: 2026-12-14T09:30\nsummary: S";
const parse = (source: string) => parseSessionDoc("a.md", source);

function parsed(source: string) {
  const result = parse(source);
  if (!result.ok) throw new Error(result.errors.join(", "));
  return result;
}

describe("parseSessionDoc", () => {
  it("reads fields and sections", () => {
    const { doc: d, warnings } = parsed(
      doc(
        `${minimal}\ntype: feature\ntags: [a, b]\npr: 412\ncommit: 1234e56`,
        "\n## What changed\nAdded export.\n\n## Why\nNone\n",
      ),
    );
    expect(d).toMatchObject({ title: "T", type: "feature", tags: ["a", "b"], pr: "412", commit: "1234e56" });
    expect(d.sections).toEqual({ "What changed": "Added export.", Why: "None" });
    expect(warnings).toEqual([]);
  });

  it("reads a doc with Windows line endings", () => {
    const source = doc(
      `${minimal}\ntags: [a, b]`,
      "\n## What changed\nAdded export.\nAdded import.\n\n## Why\nNone\n",
    ).replaceAll("\n", "\r\n");
    const { doc: d, warnings } = parsed(source);
    expect(d).toMatchObject({ title: "T", date: "2026-12-14T09:30", summary: "S", tags: ["a", "b"] });
    expect(d.sections).toEqual({ "What changed": "Added export.\nAdded import.", Why: "None" });
    expect(warnings).toEqual([]);
  });

  it("ignores headings inside code fences", () => {
    const { doc: d } = parsed(doc(minimal, "## Why\n```md\n## Open questions\n```\n"));
    expect(Object.keys(d.sections)).toEqual(["Why"]);
  });

  it.each(["title", "date", "summary"])("rejects a doc without %s", (field) => {
    const front = minimal.split("\n").filter((l) => !l.startsWith(field)).join("\n");
    expect(parse(doc(front))).toMatchObject({ ok: false, errors: [`${field} is missing or invalid`] });
  });

  it("drops a bad optional field with a warning", () => {
    const { doc: d, warnings } = parsed(doc(`${minimal}\nstatus: maybe`));
    expect(d.status).toBeUndefined();
    expect(warnings).toEqual(["status is invalid and was ignored"]);
  });

  it.each([
    ["no front matter", "# hi"],
    ["broken YAML", doc("title: [")],
    ["a list as front matter", doc("- a")],
    ["an oversized file", doc(minimal, "x".repeat(1024 * 1024))],
  ])("rejects %s without throwing", (_, source) => {
    expect(parse(source).ok).toBe(false);
  });

  it("matches the headings of the starter kit template", () => {
    const template = readFileSync(new URL("../../../starter-kit/docs/ai/TEMPLATE.md", import.meta.url), "utf8");
    const filled = template
      .replace("title:", "title: T")
      .replace("date: YYYY-MM-DDTHH:MM", "date: 2026-12-14T09:30");
    expect(Object.keys(parsed(filled).doc.sections)).toEqual([...SECTIONS]);
  });
});
