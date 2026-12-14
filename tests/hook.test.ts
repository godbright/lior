import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const kit = fileURLToPath(new URL("../starter-kit/dot-claude", import.meta.url));
let repo: string;

const git = (...args: string[]) =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd: repo, encoding: "utf8" });
const write = (path: string, content: string) => writeFileSync(join(repo, path), content);
const commit = () => { git("add", "-A"); git("commit", "-qm", "x"); };

function run(script: string, input: object) {
  return execFileSync(join(repo, ".claude/hooks", script), {
    cwd: repo,
    encoding: "utf8",
    input: JSON.stringify(input),
    env: { ...process.env, CLAUDE_PROJECT_DIR: repo },
  });
}
const start = (id = "s1") => run("session-start.sh", { session_id: id });
const stop = (id = "s1", active = false) => run("require-session-doc.sh", { session_id: id, stop_hook_active: active });
const sessionDoc = (name: string, id: string) =>
  write(`docs/ai/sessions/${name}.md`, `---\nsession_id: ${id}\n---\n`);

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), "lior-hook-"));
  git("init", "-q");
  cpSync(kit, join(repo, ".claude"), { recursive: true });
  mkdirSync(join(repo, "docs/ai/sessions"), { recursive: true });
  write("app.js", "1\n");
  commit();
});
afterEach(() => rmSync(repo, { recursive: true, force: true }));

// Each test builds a git repo and runs real hooks, which can pass 5s on a busy machine.
describe("session hooks", { timeout: 30_000 }, () => {
  it("tells Claude the session id", () => {
    expect(start("abc-123")).toContain("Lior session id: abc-123.");
  });

  it("allows a session that changed nothing, even in a dirty tree", () => {
    write("app.js", "edited before the session\n");
    start();
    expect(stop()).toBe("");
  });

  it.each([
    ["an edit", () => write("app.js", "2\n")],
    ["a new file with a space", () => write("new file.js", "1\n")],
    ["a deletion", () => rmSync(join(repo, "app.js"))],
    ["a committed edit", () => { write("app.js", "2\n"); commit(); }],
    ["a further edit to a dirty file", () => write("app.js", "3\n")],
  ])("blocks after %s", (name, change) => {
    if (name === "a further edit to a dirty file") write("app.js", "2\n");
    start();
    change();
    expect(JSON.parse(stop())).toMatchObject({ decision: "block" });
  });

  it("is satisfied by this session's doc, not another's", () => {
    start("s1");
    sessionDoc("one", "s1");
    start("s2");
    write("app.js", "2\n");
    expect(stop("s2")).toContain("session_id: s2");
    sessionDoc("two", "s2");
    expect(stop("s2")).toBe("");
  });

  it("does not loop", () => {
    start();
    write("app.js", "2\n");
    expect(stop("s1", true)).toBe("");
  });

  it("falls back to the last commit without a snapshot", () => {
    write("app.js", "2\n");
    expect(stop()).toContain("block");
  });

  it("leaves the git index alone", () => {
    start();
    write("new.js", "1\n");
    stop();
    expect(git("diff", "--cached", "--name-only")).toBe("");
  });
});

it("this repo runs the same hooks it ships", () => {
  const installed = fileURLToPath(new URL("../.claude", import.meta.url));
  execFileSync("diff", ["-r", "-x", "settings.local.json", kit, installed]);
});
