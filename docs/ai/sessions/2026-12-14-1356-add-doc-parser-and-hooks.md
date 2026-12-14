---
title: Build the doc parser, hooks, portal, GitHub sign-in, search, context loop and feature map
date: 2026-12-14T13:56
summary: Lior reads session docs from GitHub and shows each signed-in person only the repos they can read.
goal: Finish milestones 1 to 6.
feature: Session docs
author: godbright
type: feature
status: done
tags: [hooks, parser, stack]
areas: [apps, packages, starter-kit, docs, tests]
files: [packages/schema/src/index.ts, packages/schema/test/parse.test.ts, starter-kit/dot-claude/hooks/require-session-doc.sh, starter-kit/dot-claude/hooks/session-start.sh, starter-kit/dot-claude/hooks/snapshot.sh, starter-kit/dot-claude/settings.json, tests/hook.test.ts, docs/04-tech-stack.md, design/theme/tokens.css, .claude/settings.json, CLAUDE.md, compose.yaml, apps/web/app/page.tsx, "apps/web/app/sessions/[repo]/[file]/page.tsx", apps/web/lib/sync.ts, apps/web/lib/queries.ts, apps/web/lib/read-repo.ts, apps/web/lib/db-schema.ts, apps/web/app/layout.tsx, apps/web/components/logo.tsx, apps/web/components/theme-toggle.tsx, apps/web/app/icon.svg]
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

## Why
The first hook let one session's doc satisfy another, and Claude was never given the session id it was told to use.

## Decisions made
- No job queue, so an idle serverless database can sleep.
- YAML is read with every value as a string; no front matter library that can run code.
- The hook compares git trees, so committed changes count too.
- Access fails closed: if GitHub cannot confirm it, nothing is shown.
- Sync replaces a repo's rows in one transaction and keeps the old copy if the repo cannot be read.
- Doc content is untrusted: no raw HTML, no images, no symlinks out of the repo.

## How to verify
`nvm use && pnpm test && pnpm typecheck`, then `pnpm db:up && pnpm dev` and open http://localhost:3000.

## Open questions
- Pulling or switching branches mid-session counts as a change to the hook.
