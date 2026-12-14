# Starter kit: copy into a repo
1. Copy `docs/ai/` into the repo root, and copy `dot-claude/` in as `.claude/` (merge `.claude/settings.json` if one exists).
2. Append `claude-md-rule.md` to the repo's CLAUDE.md.
3. Commit. Every developer's Claude Code now writes a session doc, and the Stop hook enforces it.
4. Start a new Claude Code session so the hooks load. Needs `git` and `bash` (on Windows, Git Bash).
