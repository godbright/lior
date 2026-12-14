---
title: Test parsing a doc with Windows line endings
date: 2026-12-14T13:59
summary: The parser's handling of CRLF docs is now covered by a test.
goal: Add a test for a doc with Windows line endings.
feature: Session docs
author: godbright
type: chore
status: done
tags: [parser, tests]
areas: [packages]
files: [packages/schema/test/parse.test.ts]
branch: main
session_id: adb8c508-7ef9-47c8-bbd5-ca0a215d4b89
---

## What changed
Added one test that parses a doc with CRLF line endings and checks the fields, the sections and that there are no warnings.

## Why
The parser accepts CRLF, but no test covered it, so a change could break docs written on Windows unnoticed.

## Decisions made
The source is built with `\n` and converted to CRLF, which keeps the test readable and independent of git's line ending settings.

## Files touched
See `files` above.

## How to verify
`nvm use && pnpm test && pnpm typecheck`. Both passed (24 tests).

## Open questions
None
