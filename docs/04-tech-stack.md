# Tech stack and build plan

Dec 14, 2026. Lior is an open source (Apache-2.0), self-hosted side project. This replaces the "custom static site built in CI" plan in `01-design.md`.

## Principles
- Docs in each repo on GitHub are the source of truth. The database holds a searchable copy.
- One command installs it: `docker compose up` (app + Postgres). No required outside services, no telemetry.
- One process until there is a measured reason for more: no Redis, no separate API, no vector database.

## Stack
| Area | Choice | Note |
| --- | --- | --- |
| Runtime | Node 24 LTS, TypeScript, pnpm workspaces | |
| App | Next.js 16 (App Router), React 19, `output: standalone` | UI and API in one codebase |
| UI | Tailwind CSS 4, shadcn/ui components | Theme in `design/theme/tokens.css` |
| Database | PostgreSQL, Drizzle ORM and migrations | Migrations run on start, so upgrades are one step |
| Search | Substring match over one generated column, indexed with `pg_trgm` | Finds parts of identifiers and paths; newest first. pgvector only if Ask needs it |
| Sign-in | Better Auth with GitHub login | |
| GitHub | GitHub App, set up with the manifest flow; plain `fetch`, no SDK | Read-only: contents and metadata |
| Sync | Push webhook handled directly, scheduled re-sync, "Sync now" button; no job queue | Re-sync covers missed webhooks and installs GitHub cannot reach |
| Parsing | `yaml` + Zod | No front matter library that can execute code |
| Markdown | `react-markdown`, raw HTML off | Doc content is untrusted |
| Tests | Vitest; Playwright for the main screens | |
| Ask the docs | `@anthropic-ai/sdk` for Claude, `openai` for OpenAI, Gemini, OpenRouter and your own server; off until a key is added | See `07-ask-the-docs.md` |
| Hooks | Bash now; Node scripts for the flight recorder | |

## Idle database
Serverless Postgres such as Neon bills while awake, so an idle install must not query it.
- No polling job queue.
- The scheduled re-sync asks GitHub first, keeps the last synced commit in memory, and touches the database only when something changed.
- Health checks do not query the database.

## Layout
    apps/web/         Next.js app (screens, API, sync worker)
    packages/schema/  doc format: Zod schema and parser, shared with future CLI
    starter-kit/      files a repo needs to produce docs

## Access and privacy
- Every query, including search and Ask, is filtered to the repos the signed-in user can read on GitHub.
- Access lists are cached for minutes, not days.
- Everything copied from git can be deleted and re-synced. Portal-only data (review ticks) needs backups.
- Removing a repo or uninstalling the App deletes its copied docs.

## Theme: based on roova.africa
White, plenty of space, navy headings, dark green links, and lime `#7BDD14` for fills only (buttons and the selected filter, with black text). Nunito for text, JetBrains Mono for code and paths (both open font licences). Light and dark follow the system setting, with a switch in the header. Tokens: `design/theme/tokens.css`; preview: `design/theme/preview.html`. The screen designs still define layout and copy; their colours and fonts are not used.

## Build plan
| # | Milestone | Done when |
| --- | --- | --- |
| 1 | Doc format and starter kit (done) | Parser has tests; hook works in a real repo |
| 2 | Timeline and session doc, read from a local folder (done) | Both screens render real docs from Postgres |
| 3 | GitHub App, sign-in, access filtering (done) | A user sees only their repos; required before any shared install |
| 4 | Search and filters (done) | Matches text, tags and paths |
| 5 | Context loop (done) | See `06-context-loop.md` |
| 6 | Feature map (done) | |
| 7 | Ask the docs (done) | Cites a source for each claim, or says it has none |

## Milestone 1 details
- `packages/schema`: parse a session doc; require `title`, `date`, `summary`; report bad docs without failing the sync.
- Fix two gaps in the first hook (done; a SessionStart hook now snapshots the working tree):
  - Any uncommitted session doc satisfies it, so a second session can finish without writing its own.
  - The rule matches docs by `session_id`, but Claude is not given that id. The hook receives it and should pass it on and check for it.

## Still open
- Is logging prompts and commands acceptable? (milestone 5)
- Terminal, editor or browser first? (milestone 5)
