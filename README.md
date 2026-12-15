# Lior

Know what your AI coding agent did, why, and what is still open.

Claude Code writes good notes about its work, but they end up scattered across repos, or lost when the session ends. Lior has each session write a short doc into the repo it changed, then shows all of them in one place. It is open source and self-hosted: your docs stay in your GitHub, and Lior keeps a copy on your own server.

![Lior's docs timeline, a session doc, the feature map, the list to verify and search](docs/images/demo.gif)

## Try the demo
Three invented projects, with no GitHub, sign-in or keys. You need Docker.

```
git clone https://github.com/godbright/lior.git && cd lior
docker compose -f compose.demo.yaml up
```

The first run builds the app, which takes a few minutes. Then open http://localhost:3010. It has its own database and listens on your computer only. Remove it with `docker compose -f compose.demo.yaml down -v`. If port 3010 is taken, put `LIOR_DEMO_PORT=3011` before the command.

**Status:** early. Everything listed below is built and works, but there are no versioned releases yet. Read [Limitations](#limitations) before relying on it.

## Features
| Page | What it does |
| --- | --- |
| Docs | A timeline of session docs together with each repo's `README.md` and `docs/` Markdown, filtered by repo, type, status, author and tag |
| Search | Full-text search across the same docs, files and tags (press `/`) |
| Feature map | What was built per feature: sessions, decisions, open questions and where the changes landed |
| To verify | AI changes marked untested or partly tested, waiting for someone to check them |
| Ask the docs | A chat that answers from your docs and links its sources, using the AI vendor you choose |
| Settings | Which repos are set up, AI keys and the GitHub connection |

## How it works
```
Claude Code session ──> docs/ai/sessions/*.md ──> GitHub ──> Lior ──> your browser
   (plugin hooks)          (committed with the code)        (copy in Postgres)
```
1. You [set up a repo](#set-up-a-repo) with the Claude Code plugin: a few hooks and a rule for Claude.
2. When a session changes code, Claude writes a doc with what changed, why, the decisions, how to verify and the open questions. A Stop hook blocks the session from ending without one.
3. You commit the doc with the code. Lior reads it from the repo's default branch.
4. The next session in that repo starts with a short note of what earlier sessions left open.

The Markdown in git is the source of truth. You can read it without Lior, and remove Lior without losing it.

## Install
You need Docker with Compose, and a GitHub account. To read an organisation's repos you must be an owner of that organisation.

```
git clone https://github.com/godbright/lior.git
cd lior
echo "LIOR_SECRET=$(openssl rand -hex 32)" > .env
docker compose up -d
docker compose logs app          # shows the setup code
```

Keep `.env` safe: `LIOR_SECRET` encrypts the GitHub App key, sign-in tokens and AI keys.

Set `LIOR_URL` in `.env` **before** connecting GitHub if you will use any address other than `http://localhost:3000`.

### Connect GitHub
1. Open `/setup` (http://localhost:3000/setup) and enter the setup code from the log.
2. Choose your personal account or an organisation. Lior asks GitHub to create a GitHub App for you, with **read-only** access to contents and metadata.
3. Choose which repos to install it on.
4. Sign in with GitHub.

The app is private to the account that owns it, so one install reads one account or organisation.

### Put it on a server
The app listens on `127.0.0.1` only. To let others reach it, run a reverse proxy with HTTPS (Caddy, nginx, Traefik) on the same machine and set `LIOR_URL` to the public address.

With a public `https` address at setup time, GitHub sends Lior a webhook on each push, so new docs appear within moments. Otherwise Lior re-syncs every hour and when you press **Sync now**.

## Set up a repo
You need `git`, `bash` (Git Bash on Windows), `node` 18 or later and Claude Code 2.x. You do not need the Lior server for this: docs are written and the next session is briefed without it.

### As a plugin
In Claude Code, once per computer:

```
/plugin marketplace add godbright/lior
/plugin install lior@lior
```

Then in each repo you want session docs from:

```
/lior:setup
```

Commit what it added (`docs/ai/` and a line in `.claude/settings.json`), then start a new session. The plugin does nothing in repos that were not set up. CLAUDE.md is not edited.

**Teammates** must install the plugin too, once per clone: `claude plugin marketplace add godbright/lior && claude plugin install lior@lior --scope project`. Until they do, no doc is required of them.

### Copied into the repo (for teams)
If everyone who pulls the repo should get the hooks with nothing to install, commit them instead. From the repo's root, with `LIOR` set to where you cloned Lior:

```
LIOR=~/lior
mkdir -p docs .claude
cp -R "$LIOR/starter-kit/docs/ai" docs/
cp -R "$LIOR/starter-kit/dot-claude/." .claude/
cat "$LIOR/starter-kit/claude-md-rule.md" >> CLAUDE.md
```

If the repo already has `.claude/settings.json`, don't let the copy replace it: merge the `hooks` section into yours by hand. Commit, then start a new session. Where a repo has these copies, the plugin stands aside.

Either way, Settings > Repos in Lior shows which repos are ready, and `/session-doc` (`/lior:session-doc` with the plugin) writes or updates the current session's doc on demand.

### What gets recorded
The hooks keep a log per session in `.git/lior/` on the developer's own computer: files edited and commands run, never command output. Likely secrets are masked. The log is never committed and is deleted after 30 days. It is used to mark a change as tested, partly tested or untested from the test runs it saw.

| Variable (on the developer's machine) | Effect |
| --- | --- |
| `LIOR_RECORD=0` | Turns the recorder off |
| `LIOR_RECORD_PROMPTS=1` | Also records prompts |

## Ask the docs
Add an API key for Anthropic, OpenAI, Google Gemini or OpenRouter in Settings, then open Ask the docs. Each question sends your question, recent turns of the chat and up to 8 matching docs to that vendor, and the vendor bills your key.

Shared keys for the whole team, a local model such as Ollama, and turning the feature off are set with the variables below. Details: [docs/07-ask-the-docs.md](docs/07-ask-the-docs.md).

## Configuration
Put these in `.env` next to `compose.yaml`, then run `docker compose up -d`.

| Variable | Default | Meaning |
| --- | --- | --- |
| `LIOR_SECRET` | none, required | At least 32 characters; encrypts stored keys and tokens |
| `LIOR_URL` | `http://localhost:3000` | The address people open Lior at |
| `LIOR_PORT` | `3000` | Port on this machine |
| `LIOR_SYNC_MINUTES` | `60` | How often to re-sync; `0` turns it off |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY` | none | A key shared by everyone who signs in |
| `LIOR_AI_BASE_URL` | none | Your own server that speaks OpenAI's format. From inside Docker, the host machine is usually `host.docker.internal`, not `localhost` |
| `LIOR_AI_NAME`, `LIOR_AI_API_KEY` | none | Name and key for that server |
| `LIOR_ASK` | `1` | `0` turns Ask the docs off |

## Privacy and security
- GitHub access is read only. Lior never writes to your repos.
- Anyone can reach the sign-in page, but each person sees only repos that the app is installed on **and** that they can already read on GitHub. Access is cached for 5 minutes. If GitHub cannot confirm it, nothing is shown.
- From your repos, Lior copies only session docs, the root `README.md` and Markdown under `docs/`. It does not copy your code.
- The GitHub App key, sign-in tokens and AI keys are encrypted in the database. Webhooks are verified by signature. Setup needs a one-time code from the server log.
- Nothing is sent to an AI vendor unless someone uses Ask the docs.
- Secret masking in the recorder is best effort. Review session docs before committing, as you would code.
- The bundled database uses a fixed password and listens on `127.0.0.1:5433` only. Do not expose that port.

To report a security problem, open an issue asking for a private contact, without including the details.

## Update and back up
```
git pull
docker compose up -d --build
```
Database changes are applied when the app starts.

Docs can always be synced again from GitHub. What exists only in Lior's database is review marks, the GitHub connection, sign-ins and AI keys. To back it up:

```
docker compose exec -T db pg_dump -U lior lior > lior-backup.sql
```

Keep your `.env` with the backup: without the same `LIOR_SECRET`, the stored keys cannot be read.

## Troubleshooting
| Problem | What to do |
| --- | --- |
| Lost the setup code | `docker compose logs app` shows it until GitHub is connected |
| A doc is missing | Check it is on the default branch, then press **Sync now** |
| A repo is missing | Check the GitHub App is installed on it and that you can read it on GitHub |
| No docs are written | Check the hooks were committed and start a new session; Claude Code 1.x does not run them |
| The plugin seems to do nothing | Run `/lior:setup` in the repo, commit, and start a new session |
| Port 3000 is taken | Set `LIOR_PORT` and `LIOR_URL` in `.env` |
| Connect GitHub again (new address or secret) | `docker compose exec db psql -U lior -c "delete from app_config"`, then `docker compose restart app` and open `/setup` |

## Limitations
- Only the default branch is read, so a doc appears once its branch is merged.
- Session docs come from Claude Code. Other agents can follow the same file format, but there are no hooks for them yet.
- Per repo, at most 300 README and `docs/` files are copied, up to 256 KB each.
- Open questions are not closed automatically.
- Test runs that are piped or chained may count as partly tested.
- Ask the docs matches by words, not meaning, and nothing checks its citations. It has only been tested against stand-in vendors, not real ones.
- Images and raw HTML in docs are not shown.

## Develop
Needs Node 24, pnpm and Docker.

```
pnpm install
cp apps/web/.env.example apps/web/.env.local   # set LIOR_SECRET
pnpm db:up
pnpm dev                                       # http://localhost:3000
pnpm test
pnpm typecheck
```

The database must be up for the tests that use it. After pulling a change that adds a migration, restart `pnpm dev`, because migrations run at startup.

To try Lior without GitHub, set `LIOR_LOCAL_MODE=1` and `LIOR_LOCAL_REPOS` (comma-separated folder paths) in `apps/web/.env.local`. That mode has no sign-in, so keep it on your own computer.

| Path | What is in it |
| --- | --- |
| `apps/web/` | The portal: Next.js, Drizzle and Postgres, Better Auth, Tailwind |
| `packages/schema/` | The session doc parser |
| `starter-kit/` | The plugin: what a repo needs to produce docs |
| `demo/` | Invented data for the demo |
| `tests/` | Parser and hook tests (app tests are in `apps/web/test/`) |
| `docs/` | Design notes; start with [04-tech-stack.md](docs/04-tech-stack.md) |

## Contributing
Issues and pull requests are welcome. For anything larger than a fix, open an issue first so the design can be agreed before you build. Run `pnpm test` and `pnpm typecheck`, and include the session doc if Claude Code wrote the change.

## Licence
[Apache-2.0](LICENSE).
