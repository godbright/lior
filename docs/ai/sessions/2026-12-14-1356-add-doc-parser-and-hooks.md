---
title: Build the doc parser, hooks, portal, GitHub sign-in, search, context loop, feature map and ask-the-docs chat
date: 2026-12-14T13:56
summary: Lior reads session docs from GitHub and shows each signed-in person only the repos they can read.
goal: Finish milestones 1 to 7.
feature: Session docs
author: godbright
type: feature
status: done
tags: [hooks, parser, stack]
areas: [apps, packages, starter-kit, docs, tests]
files: [packages/schema/src/index.ts, packages/schema/test/parse.test.ts, starter-kit/dot-claude/hooks/require-session-doc.sh, starter-kit/dot-claude/hooks/session-start.sh, starter-kit/dot-claude/hooks/snapshot.sh, starter-kit/dot-claude/settings.json, tests/hook.test.ts, docs/04-tech-stack.md, design/theme/tokens.css, .claude/settings.json, CLAUDE.md, compose.yaml, apps/web/app/page.tsx, "apps/web/app/sessions/[repo]/[file]/page.tsx", apps/web/lib/sync.ts, apps/web/lib/queries.ts, apps/web/lib/read-repo.ts, apps/web/lib/db-schema.ts, apps/web/app/layout.tsx, apps/web/components/logo.tsx, apps/web/components/theme-toggle.tsx, apps/web/app/icon.svg, apps/web/app/ask/page.tsx, apps/web/app/api/ask/route.ts, apps/web/app/api/ask/models/route.ts, apps/web/app/actions.ts, apps/web/app/settings/page.tsx, apps/web/components/ask-chat.tsx, apps/web/components/answer.tsx, apps/web/components/ai-settings.tsx, apps/web/lib/ai/providers.ts, apps/web/lib/ai/keys.ts, apps/web/lib/ai/retrieve.ts, apps/web/lib/ai/prompt.ts, apps/web/lib/ai/rate-limit.ts, apps/web/lib/ai/same-origin.ts, apps/web/drizzle/0005_clumsy_blindfold.sql, apps/web/package.json, apps/web/test/ask.test.ts, apps/web/test/queries.test.ts, apps/web/.env.example, docs/07-ask-the-docs.md, README.md, apps/web/components/nav-links.tsx, apps/web/components/repo-list.tsx, apps/web/lib/page-row.ts, apps/web/lib/library.ts, apps/web/lib/links.ts, apps/web/lib/sync-github.ts, "apps/web/app/library/[repo]/[...path]/page.tsx", apps/web/app/search/page.tsx, apps/web/components/file-card.tsx, apps/web/components/timeline.tsx, apps/web/lib/gist.ts, apps/web/components/load-more.tsx, apps/web/components/filter-rail.tsx, apps/web/components/markdown.tsx, apps/web/drizzle/0006_supreme_northstar.sql, apps/web/drizzle/0007_parallel_archangel.sql, docs/08-library.md, CLAUDE.md, docs/images/feature-map.png, apps/web/app/signin/page.tsx, apps/web/components/github-button.tsx, .claude-plugin/marketplace.json, starter-kit/.claude-plugin/plugin.json, starter-kit/hooks/hooks.json, starter-kit/hooks/run.sh, starter-kit/setup.mjs, starter-kit/commands/setup.md, starter-kit/commands/session-doc.md, starter-kit/README.md, .claude/hooks/require-session-doc.sh, .gitattributes, apps/web/lib/plugin.ts, apps/web/lib/read-repo.ts, apps/web/test/read-repo.test.ts, tests/plugin.test.ts, docs/09-plugin.md, demo/generate.mjs, demo/data.mjs, compose.demo.yaml, Dockerfile, apps/web/test/demo.test.ts, docs/images/demo.gif]
branch: main
session_id: 4e329193-6f46-49b2-9dbf-bc649911f829
---

## What changed
- New parser for session docs in `packages/schema`.
- A SessionStart hook snapshots the working tree and gives Claude its session id; the Stop hook checks for that session's doc.
- Stack changed to a self-hosted Next.js app with Postgres, open source under Apache-2.0, with a theme based on roova.africa and a light and dark switch.
- The starter kit is installed in this repo.
- Small changes now get a short doc, and the "Files touched" body heading is gone.
- Light and dark switch in the header, a wordmark with antennae and a browser-tab icon.
- New Next.js app in `apps/web`: startup and on-demand sync from local folders, the timeline with filters, and the session page.
- GitHub App setup at `/setup`, GitHub sign-in, per-repo access filtering, webhooks, a Settings page and a Docker image.
- Search over text, tags and file paths, with highlights and filters.
- Context loop: hooks record edits and commands locally, brief new sessions, and mark docs tested or not; the portal has a Needs review screen.
- Sync no longer blocks startup or the Sync button, checks repos in parallel and skips ones with nothing newly pushed.
- A feature map screen: decisions, open questions, changed folders and sessions per feature.
- Ask the docs: a chat over session docs with Anthropic, OpenAI, Gemini, OpenRouter or your own server, using per-person or shared keys.
- Settings is split into Repos, Ask the docs and GitHub tabs; Ask the docs is laid out as a chat; the header marks the current page. "Recent changes" is now "Docs" and "Needs review" is "To verify".
- The Docs page now lists each repo's README and `docs/` Markdown with the session docs, dated by last commit, under one repo filter; search and Ask include them.
- Files and sessions share one card design, on a timeline with a dot at each date. The date and filters stay in view while scrolling, older docs load at the end, and labels sit on the right.
- README rewritten for people installing or contributing: setup, configuration, privacy, backups, troubleshooting and limits, with a screenshot.
- Simpler sign-in, centred under the normal header with no box, with a GitHub button (mark and waiting state).

- Lior is now a Claude Code plugin: `/plugin install lior@lior`, then `/lior:setup` in a repo (`docs/09-plugin.md`). Copying the files still works, for teams.
- A demo with invented data (`docker compose -f compose.demo.yaml up`) and a GIF of it at the top of the README.

## Why
The first hook let one session's doc satisfy another, and Claude was never given the session id it was told to use.

## Decisions made
- No job queue, so an idle serverless database can sleep.
- YAML is read with every value as a string; no front matter library that can run code.
- The hook compares git trees, so committed changes count too.
- Access fails closed: if GitHub cannot confirm it, nothing is shown.
- Sync replaces a repo's rows in one transaction and keeps the old copy if the repo cannot be read.
- Doc content is untrusted: no raw HTML, no images, no symlinks out of the repo.
- Ask uses two vendor SDKs and word matching, not a vector database; answers link only to their own sources.

## How to verify
`nvm use && pnpm test && pnpm typecheck`, then `pnpm db:up && pnpm dev` and open http://localhost:3000.

## Open questions
- Pulling or switching branches mid-session counts as a change to the hook.
- Ask has only been run against stand-in vendors; no real key has been tried.
