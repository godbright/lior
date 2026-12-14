import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const kit = fileURLToPath(new URL("../starter-kit", import.meta.url));
let repo: string;

const git = (...args: string[]) =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd: repo, encoding: "utf8" });
const write = (path: string, text: string) => writeFileSync(join(repo, path), text);
const read = (path: string) => readFileSync(join(repo, path), "utf8");
const setUp = () => execFileSync("node", [join(kit, "setup.mjs")], { cwd: repo, encoding: "utf8" });
const hook = (name: string, input: object = {}) =>
  execFileSync("bash", [join(kit, "hooks/run.sh"), name], {
    cwd: repo,
    encoding: "utf8",
    input: JSON.stringify({ session_id: "s1", ...input }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: repo, LIOR_RECORD: "1" },
  });
const commit = () => { git("add", "-A"); git("commit", "-qm", "x"); };

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), "lior-plugin-"));
  git("init", "-q");
  write("app.js", "1\n");
  commit();
});
afterEach(() => rmSync(repo, { recursive: true, force: true }));

describe("/lior:setup", { timeout: 30_000 }, () => {
  it("adds the template and declares the plugin, once", () => {
    expect(setUp()).toContain("Lior is set up");
    expect(read("docs/ai/TEMPLATE.md")).toContain("session_id:");
    expect(JSON.parse(read(".claude/settings.json"))).toMatchObject({
      enabledPlugins: { "lior@lior": true },
      extraKnownMarketplaces: { lior: { source: { source: "github", repo: "godbright/lior" } } },
    });
    expect(setUp()).toContain("already set up");
  });

  it("keeps the settings and template a repo already has", () => {
    mkdirSync(join(repo, ".claude"));
    mkdirSync(join(repo, "docs/ai"), { recursive: true });
    write(".claude/settings.json", '{"permissions":{"allow":["Bash(ls)"]},"enabledPlugins":{"other@x":true}}');
    write("docs/ai/TEMPLATE.md", "ours");
    setUp();
    const settings = JSON.parse(read(".claude/settings.json"));
    expect(settings.permissions).toEqual({ allow: ["Bash(ls)"] });
    expect(settings.enabledPlugins).toEqual({ "other@x": true, "lior@lior": true });
    expect(read("docs/ai/TEMPLATE.md")).toBe("ours");
  });

  it("changes nothing when the settings cannot be read", () => {
    mkdirSync(join(repo, ".claude"));
    write(".claude/settings.json", "{ not json");
    expect(setUp()).toContain("Nothing changed");
    expect(read(".claude/settings.json")).toBe("{ not json");
    expect(existsSync(join(repo, "docs/ai"))).toBe(false);
  });
});

describe("plugin hooks", { timeout: 30_000 }, () => {
  const ready = () => { setUp(); commit(); };

  it("leave a repo that was not set up alone", () => {
    expect(hook("start")).toBe("");
    write("app.js", "2\n");
    expect(hook("stop")).toBe("");
    expect(existsSync(join(repo, ".git/lior"))).toBe(false);
  });

  it("give the session the rule and its id", () => {
    ready();
    const out = hook("start");
    expect(out).toContain("## Session docs (required)");
    expect(out).toContain("Lior session id: s1.");
  });

  it("do not repeat a rule that CLAUDE.md already has", () => {
    ready();
    write("CLAUDE.md", "## Session docs (required)\n");
    expect(hook("start")).not.toContain("## Session docs");
  });

  it("ask for a doc after a change, and accept it", () => {
    ready();
    hook("start");
    write("app.js", "2\n");
    expect(JSON.parse(hook("stop"))).toMatchObject({ decision: "block" });
    write("docs/ai/sessions/a.md", "---\nsession_id: s1\n---\n");
    expect(hook("stop")).toBe("");
  });

  it("do not judge a session they did not see start", () => {
    ready();
    write("app.js", "2\n");
    expect(hook("stop")).toBe("");
  });

  it("record what was edited", () => {
    ready();
    hook("record", { hook_event_name: "PostToolUse", tool_name: "Edit", tool_input: { file_path: join(repo, "app.js") } });
    expect(read(".git/lior/s1.jsonl")).toContain('"file":"app.js"');
  });

  it("stand down where the repo has its own copy of the hooks", () => {
    ready();
    cpSync(join(kit, "dot-claude/hooks"), join(repo, ".claude/hooks"), { recursive: true });
    expect(hook("start")).toBe("");
  });
});
