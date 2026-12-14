# Lior
An open source, self-hosted platform that keeps developers in context of what their AI coding agents did: session docs written at the source, a timeline, search, a feature map and ask-the-docs.

Open this folder in Claude Code (`cd ~/codes/lior && claude`). CLAUDE.md loads automatically and points to everything else.

Stack and build plan: [docs/04-tech-stack.md](docs/04-tech-stack.md). Licence: [Apache-2.0](LICENSE).

## Run it locally
Needs Node 24, pnpm and Docker. There is no sign-in yet, so run it only on your own machine.

```
pnpm install
cp apps/web/.env.example apps/web/.env.local   # set LIOR_LOCAL_REPOS
pnpm db:up
pnpm dev                                       # http://localhost:3000
```
