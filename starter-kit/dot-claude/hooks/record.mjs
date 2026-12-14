#!/usr/bin/env node
// Flight recorder: notes files edited and commands run, and keeps `verified` in
// the session doc up to date. Stays on this computer. LIOR_RECORD=0 turns it off.
import { appendFileSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { git, readLog, redact, safeId, sameCode, sessionDocs, snapshot, stateDir, testRun, verification } from "./lior-lib.mjs";

const EDITORS = new Set(["Edit", "Write", "MultiEdit", "NotebookEdit"]);

function toEvent(input, root) {
  const { hook_event_name: hook, tool_name: tool, tool_input: args = {} } = input;
  if (hook === "UserPromptSubmit") {
    // Prompts are only recorded when a developer asks for it.
    return process.env.LIOR_RECORD_PROMPTS === "1" ? { e: "prompt", text: redact(input.prompt ?? "").slice(0, 500) } : undefined;
  }
  if (hook !== "PostToolUse" && hook !== "PostToolUseFailure") return undefined;
  const ok = hook === "PostToolUse";

  if (EDITORS.has(tool)) {
    const path = args.file_path ?? args.notebook_path;
    if (!ok || !path) return undefined;
    // Resolve links so that the same folder is not seen as two places.
    let full = resolve(root, path);
    try { full = join(realpathSync(dirname(full)), basename(full)); } catch {}
    const file = relative(root, full);
    return file.startsWith("..") || file.startsWith("docs/ai/") ? undefined : { e: "edit", file };
  }
  if (tool !== "Bash" || !args.command) return undefined;

  const run = testRun(args.command);
  const first = args.command.trim().split("\n")[0];
  const event = { e: "run", cmd: redact(run && !first.includes(run.line) ? `${first} … ${run.line}` : first).slice(0, 300), ok };
  // A background command has not finished, so it says nothing about the tests.
  if (run && !args.run_in_background) {
    event.test = true;
    event.ok = ok ? (run.reliable ? true : null) : false;
    event.tree = snapshot(root);
  }
  return event;
}

/** Writes the value into this session's doc, only when it changed. */
function refreshDoc(root, sid, log) {
  const doc = sessionDocs(root).find((d) => d.field("session_id") === sid);
  if (!doc) return;
  let now;
  const value = verification(readLog(log), (tree) => sameCode(root, tree, (now ??= snapshot(root))));
  if (doc.field("verified") === value) return;
  const updated = /^verified:.*$/m.test(doc.text)
    ? doc.text.replace(/^verified:.*$/m, `verified: ${value}`)
    : doc.text.replace(/^(session_id:.*)$/m, `$1\nverified: ${value}`);
  writeFileSync(doc.path, updated);
}

try {
  if (process.env.LIOR_RECORD !== "0") {
    const input = JSON.parse(readFileSync(0, "utf8"));
    const sid = safeId(input.session_id);
    const root = git(process.env.CLAUDE_PROJECT_DIR || input.cwd, ["rev-parse", "--show-toplevel"]);
    if (sid) {
      const folder = stateDir(root);
      mkdirSync(folder, { recursive: true, mode: 0o700 });
      const log = join(folder, `${sid}.jsonl`);
      const event = toEvent(input, root);
      if (event) appendFileSync(log, `${JSON.stringify({ t: new Date().toISOString(), ...event })}\n`, { mode: 0o600 });
      refreshDoc(root, sid, log);
    }
  }
} catch {
  // Recording must never get in the way of the session.
}
