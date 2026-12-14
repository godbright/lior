# Lior: project context

Read this first. It hands over everything decided so far in a claude.ai project thread (14 Dec 2026), so you can continue the work locally without asking again. The project is named **Lior** (earlier docs call it "AI docs platform").

## The problem
Developers use Claude Code locally. Claude writes good documentation, but it is scattered across repos, and developers lose track of what their AI implemented, why, and what is still open. We are building a platform that keeps them in context.

## Where things stand
- **Phase:** stack and build plan agreed; milestones 1 (parser, hooks) and 2 (timeline and session pages in `apps/web`) are done. Milestone 3 (GitHub App, sign-in, access filtering; `docs/05-github-and-sign-in.md`) is done and works against real GitHub. Milestones 4 (search) and 5 (context loop, `docs/06-context-loop.md`) are done, as are milestones 6 (feature map) and 7 (ask the docs, `docs/07-ask-the-docs.md`). The Docs page lists session docs together with each repo's README and `docs/` Markdown (`docs/08-library.md`). The starter kit is also a Claude Code plugin (`docs/09-plugin.md`). The planned milestones are all built; agree the next piece before building it. Run the app with `pnpm db:up && pnpm dev`. Run `pnpm test` and `pnpm typecheck` (Node 24).
- **Owner:** Julius. Rule from Julius: do not start building a new piece until its design details are agreed. Propose first, then build.
- Read these, in order:
  1. `docs/01-design.md`: the agreed design (template, folder convention, CLAUDE.md rule, Stop hook, portal screens, decisions).
  2. `docs/02-ideas.md`: deeper ideation on the "lost context" problem, with a recommendation.
  3. `docs/03-screens.md`: the six designed screens and their content.
  4. `docs/04-tech-stack.md`: the current stack and build plan. It overrides `01-design.md` where they differ.
- Screen layout and copy (colours and fonts come from `design/theme/tokens.css`): `design/screens/*.dc.html`, also live at https://claude.ai/artifact/JTLDVVnMREtTowKrQeCnhh. These files are Claude Design markup (`<x-dc>`, `<sc-for>`, `{{holes}}`); read them for layout, copy and colours, do not serve them as-is.
- `prototype-draft/index.html`: an early, working single-file prototype (timeline, doc view, search, filters) in an older red/white style. Useful for its parsing and filtering logic; restyle before reuse.
- `starter-kit/`: the files a repo needs (the `.claude` files sit in `starter-kit/dot-claude/`, since remote tools cannot write `.claude` folders; rename it to `.claude` when copying into a repo) to produce docs (template, CLAUDE.md rule, Stop hook, /session-doc command). The hooks have automated tests (`tests/hook.test.ts`) and worked in a real session in this repo.

## Decisions already made
| Topic | Decision |
| --- | --- |
| Grain | One doc per Claude Code session; the portal groups sessions by PR |
| Storage | Docs committed to each repo under `docs/ai/sessions/YYYY-MM-DD-HHMM-<slug>.md` |
| Template body | What changed, Why, Decisions made, How to verify, Open questions (small changes: front matter only); YAML front matter incl. `goal`, `feature`, `files`, `pr`, `session_id` |
| Enforcement | CLAUDE.md rule a SessionStart hook that records the starting state and gives Claude its session id, and a Stop hook that blocks ending a turn while this session changed code and has no doc (`stop_hook_active` prevents loops) |
| Portal | Self-hosted Next.js app with Postgres; docs stay in GitHub and are copied for search |
| Screens | Recent changes (timeline), Session doc, Search and filters, Feature map, Ask the docs, Settings (was "Repos and setup") |
| Build order | Milestones in `docs/04-tech-stack.md` |
| Project | Side project, open source under Apache-2.0 |
| Theme | Based on roova.africa: white, navy headings, lime fills, Nunito; light and dark switch (`design/theme/tokens.css`) |

## The context loop (from docs/02-ideas.md)
1. Session flight recorder: hooks log prompts, files edited, commands and test results per session; docs are generated from that log, not only self-reported.
2. "Where was I?" briefing: a SessionStart hook injects the last sessions' open questions and unfinished work into context and prints a 5-line digest.
3. Unverified changes queue: mark each change tested / partly / untested; a review inbox lists untested AI changes.
Built; see `docs/06-context-loop.md` for how it works.

## Guesses still unconfirmed
- `npx ai-docs init` / `ai-docs serve` are placeholder command names.
- All sample data in the screens and prototype is invented (repos billing-api, web-app, auth-service; developers Amara, Tobi, Lena).

## Links
- Design doc: https://claude.ai/artifact/ScXmHgSRGy2hYRq6xnJsDj
- Ideas doc: https://claude.ai/artifact/JQvdMkYYUK23mCmS9TvXRK
- Screen designs: https://claude.ai/artifact/JTLDVVnMREtTowKrQeCnhh
- Claude Code hooks reference: https://code.claude.com/docs/en/hooks

## Session docs (required)
When you change code in this repo, keep a session doc in docs/ai/sessions/.
- Copy docs/ai/TEMPLATE.md to docs/ai/sessions/YYYY-MM-DD-HHMM-<slug>.md on your first code change.
- Set `session_id` to the Lior session id given at session start. If a doc with that id exists, update it instead of creating a new one.
- Small change (under about 20 lines, with no decision and no open question): write the short form, which is only `title`, `date`, `summary`, `type`, `author`, `files` and `session_id`, with no body.
- Otherwise fill every heading; write "None" rather than deleting one. Keep it under 60 lines. If a short doc's session grows, expand it.
- Write for a developer who was not in this session: what changed, why, decisions made, how to verify, open questions.
- Do not write `verified`: Lior's hook sets it from the test runs it saw.
- Run tests as their own command, not piped or followed by `;` or `||`, so the result can be recorded.
- List every file you touched in the `files` front matter, and set `feature` to the feature or module.
