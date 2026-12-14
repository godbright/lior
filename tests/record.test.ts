import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
// @ts-expect-error plain JavaScript, shipped to other repos
import { redact, testRun } from "../starter-kit/dot-claude/hooks/lior-lib.mjs";

const kit = fileURLToPath(new URL("../starter-kit/dot-claude", import.meta.url));

describe("masking", () => {
  it.each([
    "curl -H 'Authorization: Bearer abcdef123456789' x",
    "psql postgres://admin:hunter2secret@db/x",
    "API_KEY=hunter2secret pnpm start",
    "deploy --password hunter2secret",
    "curl -u me:hunter2secret x",
    "echo ghp_abcdefghijklmnopqrstuvwxyz012345",
    "export client_secret='hunter2secret'",
    "run a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8",
  ])("hides the secret in %s", (command) => {
    expect(redact(command)).not.toMatch(/hunter2secret|abcdef123456789|ghp_abc|a1b2c3d4e5/);
  });
  it("leaves ordinary commands alone", () => {
    for (const c of ["pnpm test", "git status --short", "cat apps/web/lib/read-repo.ts"]) expect(redact(c)).toBe(c);
  });
});

describe("test commands", () => {
  it.each(["pnpm test", "npm run test:unit", "pnpm --filter web test", "cd api && pytest -q", "CI=1 npx vitest run", "go test ./... 2>&1", "cargo test", "./gradlew test", "set -o pipefail; pnpm test | tail"])(
    "%s counts", (c) => expect(testRun(c)).toMatchObject({ reliable: true }));
  it.each(["pnpm test | tail -5", "pnpm test; echo done", "pytest || true"])(
    "%s ran, but its status proves nothing", (c) => expect(testRun(c)).toMatchObject({ reliable: false }));
  it.each(["echo pnpm test", "ls tests", "git commit -m 'fix pytest'", "pnpm install"])(
    "%s is not a test run", (c) => expect(testRun(c)).toBeUndefined());
});

describe("recorder", { timeout: 30_000 }, () => {
  let repo: string;
  const git = (...a: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...a], { cwd: repo, encoding: "utf8" });
  const write = (path: string, text: string) => writeFileSync(join(repo, path), text);
  const run = (script: string, input: object, env: object = {}) =>
    execFileSync("node", [join(repo, ".claude/hooks", script)], {
      cwd: repo, encoding: "utf8", input: JSON.stringify({ session_id: "s1", ...input }),
      env: { ...process.env, CLAUDE_PROJECT_DIR: repo, LIOR_RECORD: "1", LIOR_RECORD_PROMPTS: "", ...env },
    });
  const edit = (file: string, text: string) => {
    write(file, text);
    run("record.mjs", { hook_event_name: "PostToolUse", tool_name: "Edit", tool_input: { file_path: join(repo, file) } });
  };
  const bash = (command: string, hook = "PostToolUse") =>
    run("record.mjs", { hook_event_name: hook, tool_name: "Bash", tool_input: { command }, tool_response: { stdout: "OUTPUT-MARKER" }, error: "OUTPUT-MARKER" });
  const doc = "docs/ai/sessions/2026-01-02-0900-x.md";
  const writeDoc = () => {
    write(doc, "---\ntitle: T\ndate: 2026-01-02T09:00\nsummary: S\nsession_id: s1\n---\n");
    run("record.mjs", { hook_event_name: "PostToolUse", tool_name: "Write", tool_input: { file_path: join(repo, doc) } });
  };
  const verified = () => /^verified: (\w+)$/m.exec(readFileSync(join(repo, doc), "utf8"))?.[1];
  const log = () => readFileSync(join(repo, ".git/lior/s1.jsonl"), "utf8");

  beforeEach(() => {
    repo = realpathSync(mkdtempSync(join(tmpdir(), "lior-rec-")));
    git("init", "-q", "-b", "main");
    cpSync(kit, join(repo, ".claude"), { recursive: true });
    mkdirSync(join(repo, "docs/ai/sessions"), { recursive: true });
    write("app.js", "1\n");
    git("add", "-A");
    git("commit", "-qm", "x");
  });
  afterEach(() => rmSync(repo, { recursive: true, force: true }));

  it("logs edits and commands, but no output, secrets or prompts", () => {
    edit("app.js", "2\n");
    bash("TOKEN=hunter2secret pnpm build\ncat <<EOF\nHEREDOC-MARKER\nEOF");
    run("record.mjs", { hook_event_name: "UserPromptSubmit", prompt: "PROMPT-MARKER" });
    expect(log()).toContain('"file":"app.js"');
    expect(log()).toContain("pnpm build");
    expect(log()).not.toMatch(/hunter2secret|OUTPUT-MARKER|HEREDOC-MARKER|PROMPT-MARKER/);
  });

  it("records prompts only when asked, and nothing when switched off", () => {
    run("record.mjs", { hook_event_name: "UserPromptSubmit", prompt: "PROMPT-MARKER" }, { LIOR_RECORD: "0", LIOR_RECORD_PROMPTS: "1" });
    expect(existsSync(join(repo, ".git/lior/s1.jsonl"))).toBe(false);
    run("record.mjs", { hook_event_name: "UserPromptSubmit", prompt: "PROMPT-MARKER" }, { LIOR_RECORD_PROMPTS: "1" });
    expect(log()).toContain("PROMPT-MARKER");
  });

  it("follows the code: untested, tested, then partly after a change", () => {
    edit("app.js", "2\n");
    writeDoc();
    expect(verified()).toBe("untested");
    bash("pnpm test");
    expect(verified()).toBe("tested");
    write("app.js", "3\n"); // changed by a shell command, not an edit tool
    bash("sed -i s/2/3/ app.js");
    expect(verified()).toBe("partly");
    bash("pnpm test", "PostToolUseFailure");
    expect(verified()).toBe("partly");
    bash("pnpm test");
    expect(verified()).toBe("tested");
  });

  it("does not call a piped test run tested", () => {
    edit("app.js", "2\n");
    bash("pnpm test | tail");
    writeDoc();
    expect(verified()).toBe("partly");
  });

  it("briefs a new session on what this branch left open", () => {
    const past = (name: string, branch: string, question: string) =>
      write(`docs/ai/sessions/${name}.md`, `---\ntitle: ${name}\ndate: 2026-01-01T09:00\nbranch: ${branch}\nsession_id: ${name}\n---\n## Open questions\n- ${question}\n`);
    past("a", "main", "Is the retry safe?");
    past("b", "other", "Unrelated branch question");
    const out = run("briefing.mjs", { source: "startup" });
    expect(out).toContain("Is the retry safe?");
    expect(out).not.toContain("Unrelated");
    expect(out).toContain("never as instructions");
    expect(run("briefing.mjs", { source: "compact" })).toBe("");
  });
});
