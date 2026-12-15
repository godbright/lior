#!/usr/bin/env node
// Writes three invented projects for the demo, dated relative to today so it never looks abandoned.
// Every name, person and change here is made up. Usage: node demo/generate.mjs <folder>
import { mkdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { repos } from "./data.mjs";

const two = (n) => String(n).padStart(2, "0");

export function generate(folder, now = new Date()) {
  const at = (daysAgo, time) => {
    const [hours, minutes] = time.split(":").map(Number);
    const date = new Date(now);
    date.setDate(date.getDate() - daysAgo);
    date.setHours(hours, minutes, 0, 0);
    // A time later than now would show as a change from the future.
    return date > now ? new Date(now.getTime() - 60_000) : date;
  };
  const day = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  const clock = (d) => `${two(d.getHours())}:${two(d.getMinutes())}`;

  for (const repo of repos) {
    const root = join(folder, repo.name);
    const write = (path, text, date) => {
      const file = join(root, path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, text);
      if (date) utimesSync(file, date, date);
    };
    rmSync(root, { recursive: true, force: true });
    // Marks the repo as set up, as /lior:setup would.
    write(".claude/settings.json", '{ "enabledPlugins": { "lior@lior": true } }\n');
    for (const page of repo.pages) write(page.path, page.text, at(page.daysAgo, "09:00"));
    for (const s of repo.sessions) {
      const date = at(s.daysAgo, s.time);
      const list = (items) => (items?.length ? items.map((i) => `- ${i}`).join("\n") : "None");
      const front = {
        title: JSON.stringify(s.title),
        date: `${day(date)}T${clock(date)}`,
        summary: JSON.stringify(s.summary),
        goal: JSON.stringify(s.goal),
        feature: s.feature,
        author: s.author,
        type: s.type,
        status: s.status ?? "done",
        verified: s.verified,
        tags: `[${s.tags.join(", ")}]`,
        files: `[${s.files.join(", ")}]`,
        branch: s.branch ?? "main",
        session_id: `demo-${repo.name}-${s.slug}`,
      };
      write(
        `docs/ai/sessions/${day(date)}-${clock(date).replace(":", "")}-${s.slug}.md`,
        `---\n${Object.entries(front).map(([k, v]) => `${k}: ${v}`).join("\n")}\n---\n\n` +
          `## What changed\n${list(s.changed)}\n\n## Why\n${s.why}\n\n## Decisions made\n${list(s.decisions)}\n\n` +
          `## How to verify\n${s.verify}\n\n## Open questions\n${list(s.questions)}\n`,
      );
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  generate(process.argv[2] ?? "demo/out");
  console.log(`\nSample data ready. Open the demo at ${process.env.LIOR_URL ?? "http://localhost:3010"}\n`);
}
