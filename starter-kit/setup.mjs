#!/usr/bin/env node
// Switches Lior on for the repo in the current folder (/lior:setup). Safe to run again.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const kit = dirname(fileURLToPath(import.meta.url));

function setUp() {
  let root;
  try {
    root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "Nothing changed: this folder is not a git repository. Run `git init` first.";
  }
  if (existsSync(join(root, ".claude/hooks/require-session-doc.sh"))) {
    return "Nothing changed: this repo already has its own copy of Lior's hooks, so it is set up.";
  }

  // Read the settings before writing anything: a file we cannot parse must stay as it is.
  const path = join(root, ".claude/settings.json");
  const before = existsSync(path) ? readFileSync(path, "utf8") : "";
  let settings;
  try {
    settings = before.trim() ? JSON.parse(before) : {};
  } catch {
    return "Nothing changed: .claude/settings.json is not valid JSON. Fix it, then run /lior:setup again.";
  }

  const done = [];
  mkdirSync(join(root, "docs/ai/sessions"), { recursive: true });
  for (const name of ["TEMPLATE.md", "README.md"]) {
    const target = join(root, "docs/ai", name);
    if (existsSync(target)) continue;
    copyFileSync(join(kit, "docs/ai", name), target);
    done.push(`added docs/ai/${name}`);
  }

  // So that teammates are told the repo uses the plugin.
  settings.extraKnownMarketplaces = { ...settings.extraKnownMarketplaces, lior: { source: { source: "github", repo: "godbright/lior" } } };
  settings.enabledPlugins = { ...settings.enabledPlugins, "lior@lior": true };
  const after = `${JSON.stringify(settings, null, 2)}\n`;
  if (after !== before) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, after);
    done.push("declared the Lior plugin in .claude/settings.json");
  }

  if (!done.length) return "This repo is already set up for Lior.";
  return [
    `Lior is set up: ${done.join(", ")}.`,
    "Next: commit these files, then start a new Claude Code session so the hooks take effect.",
    "Teammates install the plugin once: claude plugin marketplace add godbright/lior && claude plugin install lior@lior --scope project",
  ].join("\n");
}

console.log(setUp());
