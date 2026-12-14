# Claude Code plugin

Setting up a repo without copying files. Agreed and built.

## For a developer
```
/plugin marketplace add godbright/lior    # once per computer
/plugin install lior@lior                 # once per computer
/lior:setup                               # once per repo
```

## How it fits together
- `.claude-plugin/marketplace.json` makes this repo the marketplace; `starter-kit/` is the plugin, so the plugin and the copy method run the same scripts.
- `starter-kit/hooks/run.sh` is the entry point. It does nothing unless the repo has `docs/ai/TEMPLATE.md`, and stands aside where the repo has its own copy of the hooks.
- The rule is printed into the session at start instead of being added to CLAUDE.md.
- `/lior:setup` adds `docs/ai/` and declares the plugin in `.claude/settings.json`. It changes nothing if that file is not valid JSON.
- Lior counts a repo that declares `lior@lior` as set up.
- A session with no starting snapshot (installed or set up mid-session) is not asked for a doc.

## Decisions
- A plugin, not an `npx` installer: nothing to publish to npm and no files to merge by hand.
- No version in `plugin.json`, so each commit is a new version while the project is young.
- Copying the files stays for teams: with a plugin, each teammate has to install it.

## Try a local change
`claude --plugin-dir ./starter-kit` loads the plugin for one session. `claude plugin validate .` checks the manifests.
