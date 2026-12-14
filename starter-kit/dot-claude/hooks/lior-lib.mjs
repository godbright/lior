// Shared by Lior's Node hooks. No dependencies.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// --- Masking. Best effort: it catches common shapes of secrets, not every one. ---

const RULES = [
  [/-----BEGIN[\s\S]*?(-----END[^-]*-----|$)/g, "***"],
  [/\b(gh[pousr]_|github_pat_|sk-|xox[abprs]-|AKIA|AIza)[A-Za-z0-9_\-]{8,}/g, "***"],
  [/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "***"],
  [/\b(bearer|basic|token)(\s+)[A-Za-z0-9._~+/=-]{8,}/gi, "$1$2***"],
  [/\b([a-z][a-z0-9+.-]*:\/\/)[^\s/@'"]+@/gi, "$1***@"],
  // NAME=value for environment variables, and anything that sounds secret.
  [/\b([A-Z][A-Z0-9_]{2,}|[\w-]*(?:secret|token|passw|pwd|api[-_]?key)[\w-]*)=("[^"]*"|'[^']*'|[^\s;&|]+)/gi, "$1=***"],
  [/(--?(?:password|passwd|token|secret|api-?key|client-secret)[= ])("[^"]*"|'[^']*'|\S+)/gi, "$1***"],
  [/(\s(?:-u|--user)\s+['"]?[^\s:'"]+:)[^\s'"]+/g, "$1***"],
  [/\b(?=[A-Za-z0-9+_=]*\d)(?=[A-Za-z0-9+_=]*[A-Za-z])[A-Za-z0-9+_=]{32,}/g, "***"],
];

export const redact = (text) => RULES.reduce((out, [pattern, to]) => out.replace(pattern, to), String(text));

// --- Test commands. ---

const TEST = new RegExp(
  "^(?:(?:npm|pnpm|yarn|bun)(?:\\s+(?:--filter|-F|-C|--prefix|--workspace|-w)(?:[= ]\\S+)?|\\s+-r)*\\s+(?:run\\s+|exec\\s+)?(?:test(?:[:\\w-]*)|vitest|jest|playwright\\s+test)" +
    "|(?:npx\\s+|pnpm\\s+dlx\\s+)?(?:vitest|jest|mocha|ava|playwright\\s+test|cypress\\s+run)" +
    "|(?:python3?\\s+-m\\s+)?(?:pytest|unittest)|(?:poetry|uv)\\s+run\\s+pytest" +
    "|(?:go|cargo|dotnet|mix|swift|flutter|deno|mvn|make|rails|\\./gradlew|gradle)\\s+(?:[\\w:-]*test|verify)" +
    "|node\\s+--test|(?:bundle\\s+exec\\s+)?rspec|(?:vendor/bin/)?phpunit)(?=\\s|$)",
);

/**
 * Whether a command runs tests, and whether its exit status speaks for them.
 * Returns undefined when it runs no tests.
 */
export function testRun(command) {
  // [segment, separator, segment, separator, ...]
  const parts = String(command).split(/(&&|\|\||;|(?<![>|])\|(?!\|)|\n)/);
  for (let i = 0; i < parts.length; i += 2) {
    const segment = parts[i].trim().replace(/^(?:\(\s*)?(?:[A-Za-z_]\w*=\S*\s+)*(?:time\s+)?/, "");
    if (!TEST.test(segment)) continue;
    // Anything but `&&` afterwards can turn a failure into success.
    const after = parts.slice(i + 1).filter((_, j) => j % 2 === 0 && parts[i + 2 + j]?.trim());
    const pipefail = /set\s+-\w*o\s+pipefail|set\s+-o\s+pipefail/.test(command);
    const reliable = after.every((sep) => sep === "&&" || (sep === "|" && pipefail));
    return { line: segment, reliable };
  }
  return undefined;
}

// --- Git and the log. ---

export const git = (cwd, args, env) =>
  execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], env: { ...process.env, ...env } }).trim();

/** A tree id for the working tree as it is now, without touching the real index. */
export function snapshot(root) {
  const dir = mkdtempSync(join(tmpdir(), "lior-"));
  try {
    const index = resolve(root, git(root, ["rev-parse", "--git-path", "index"]));
    const copy = join(dir, "index");
    if (existsSync(index)) {
      // Keeping the timestamp lets git spot files edited just after indexing.
      const { atime, mtime } = statSync(index);
      copyFileSync(index, copy);
      utimesSync(copy, atime, mtime);
    }
    git(root, ["add", "-A"], { GIT_INDEX_FILE: copy });
    return git(root, ["write-tree"], { GIT_INDEX_FILE: copy });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export const sameCode = (root, a, b) => {
  try {
    git(root, ["diff-tree", "-r", "--quiet", a, b, "--", ".", ":(exclude)docs/ai"]);
    return true;
  } catch {
    return false;
  }
};

/** `.git/lior`, which can never be committed. */
export const stateDir = (root) => resolve(root, git(root, ["rev-parse", "--git-path", "lior"]));
export const safeId = (value) => (/^[A-Za-z0-9_-]+$/.test(value ?? "") ? value : undefined);

export function readLog(path) {
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8").split("\n").flatMap((line) => {
    try {
      return line ? [JSON.parse(line)] : [];
    } catch {
      return [];
    }
  });
}

/**
 * tested: a test run passed on exactly this code. partly: tests ran, but that
 * cannot be said. untested: no test command ran.
 */
export function verification(events, isCurrentCode) {
  const tests = events.filter((e) => e.test);
  if (!tests.length) return "untested";
  const latest = tests.findLast((e) => e.tree && isCurrentCode(e.tree));
  return latest?.ok === true ? "tested" : "partly";
}

export function sessionDocs(root) {
  const folder = join(root, "docs/ai/sessions");
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((f) => f.endsWith(".md"))
    .map((f) => join(folder, f))
    .filter((path) => statSync(path).isFile() && statSync(path).size < 1024 * 1024)
    .map((path) => {
      const text = readFileSync(path, "utf8");
      const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? "";
      const field = (name) => new RegExp(`^${name}:[ \\t]*["']?(.*?)["']?[ \\t]*\\r?$`, "m").exec(front)?.[1] ?? "";
      return { path, text, field };
    });
}
