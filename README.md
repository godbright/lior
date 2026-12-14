# Lior
An open source, self-hosted platform that keeps developers in context of what their AI coding agents did: session docs written at the source, a timeline of session docs and each repo's own docs, search, a feature map and ask-the-docs.

Open this folder in Claude Code (`cd ~/codes/lior && claude`). CLAUDE.md loads automatically and points to everything else.

Stack and build plan: [docs/04-tech-stack.md](docs/04-tech-stack.md). Licence: [Apache-2.0](LICENSE).

## Install
Needs Docker.

```
echo "LIOR_SECRET=$(openssl rand -hex 32)" > .env
docker compose up -d
docker compose logs app          # shows the setup code
```

Open http://localhost:3000/setup and follow the steps to connect GitHub. If port 3000 is taken, set `LIOR_PORT` and `LIOR_URL` in `.env` (for development, `pnpm dev --port 3005` with a matching `LIOR_URL`). Set `LIOR_URL` in `.env` if people reach Lior at another address; with a public `https` address, pushes show up within moments.

To disconnect GitHub and set up again: `docker compose exec db psql -U lior -c "delete from app_config"`, then restart.

## Ask the docs
Add an API key for Anthropic, OpenAI, Google Gemini or OpenRouter in Settings, then open Ask the docs. Your question and the matching session docs are sent to that vendor. Shared keys, a local model such as Ollama, and turning it off are covered in [docs/07-ask-the-docs.md](docs/07-ask-the-docs.md).

## Develop
Needs Node 24, pnpm and Docker.

```
pnpm install
cp apps/web/.env.example apps/web/.env.local   # set LIOR_SECRET
pnpm db:up
pnpm dev                                       # http://localhost:3000
pnpm test && pnpm typecheck
```

To try it without GitHub, set `LIOR_LOCAL_MODE=1` and `LIOR_LOCAL_REPOS`. That mode has no sign-in, so keep it on your own computer.
