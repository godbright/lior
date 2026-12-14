---
title: Add the session doc parser and fix the hooks
date: 2026-12-14T13:56
summary: Lior has a tested doc parser, per-session hooks, and now uses the starter kit on itself.
goal: Finish milestone 1 and settle the stack before building the app.
feature: Session docs
author: godbright
type: feature
status: partial
tags: [hooks, parser, stack]
areas: [packages, starter-kit, docs, tests]
files: [packages/schema/src/index.ts, packages/schema/test/parse.test.ts, starter-kit/dot-claude/hooks/require-session-doc.sh, starter-kit/dot-claude/hooks/session-start.sh, starter-kit/dot-claude/hooks/snapshot.sh, starter-kit/dot-claude/settings.json, tests/hook.test.ts, docs/04-tech-stack.md, design/theme/tokens.css, .claude/settings.json, CLAUDE.md]
branch: main
session_id: 4e329193-6f46-49b2-9dbf-bc649911f829
---

## What changed
- New parser for session docs in `packages/schema`.
- A SessionStart hook snapshots the working tree and gives Claude its session id; the Stop hook checks for that session's doc.
- Stack changed to a self-hosted Next.js app with Postgres, open source under Apache-2.0, with the Graphite theme.
- The starter kit is installed in this repo.

## Why
The first hook let one session's doc satisfy another, and Claude was never given the session id it was told to use.

## Decisions made
- No job queue, so an idle serverless database can sleep.
- YAML is read with every value as a string; no front matter library that can run code.
- The hook compares git trees, so committed changes count too.

## Files touched
See `files` above.

## How to verify
`nvm use && pnpm test && pnpm typecheck`. Then start a new Claude Code session here, change some code, and check that it writes a doc.

## Open questions
- The hooks have not been tried in a real Claude Code session.
- Pulling or switching branches mid-session counts as a change.
