# Lior for your repo
This folder is the Claude Code plugin. Install it, then switch it on in a repo:

```
/plugin marketplace add godbright/lior
/plugin install lior@lior
/lior:setup
```

## Or copy the files into the repo
Teammates then get the hooks by pulling, with nothing to install.

1. Copy `docs/ai/` into the repo root, and copy `dot-claude/` in as `.claude/` (merge `.claude/settings.json` if one exists).
2. Append `claude-md-rule.md` to the repo's CLAUDE.md.
3. Commit. Every developer's Claude Code now writes a session doc, and the Stop hook enforces it.
4. Start a new Claude Code session so the hooks load. Needs `git` and `bash` (on Windows, Git Bash). The recorder and briefing also need `node` 18 or later; without it, docs are still written and enforced.

The recorder keeps a log per session in `.git/lior/`: files edited and commands run, with likely secrets masked, never their output. It is never committed and is deleted after 30 days. `LIOR_RECORD=0` turns it off; `LIOR_RECORD_PROMPTS=1` also records prompts.
