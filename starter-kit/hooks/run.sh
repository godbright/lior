#!/usr/bin/env bash
# Entry point for the plugin's hooks: run.sh start|stop|record.
# They do nothing unless the repo was set up for Lior (/lior:setup).
project=${CLAUDE_PROJECT_DIR:-$PWD}
root=$(git -C "$project" rev-parse --show-toplevel 2>/dev/null) || exit 0
[ -f "$root/docs/ai/TEMPLATE.md" ] || exit 0
# A repo with its own copy of the hooks runs those, so nothing happens twice.
[ -f "$project/.claude/hooks/require-session-doc.sh" ] && exit 0
kit=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
hooks=$kit/dot-claude/hooks
case $1 in
  start)
    # The rule goes into the session instead of the repo's CLAUDE.md.
    grep -qs '^## Session docs' "$root/CLAUDE.md" || cat "$kit/claude-md-rule.md"
    exec bash "$hooks/session-start.sh"
    ;;
  stop)
    # Installed or set up mid-session: with no starting snapshot, do not guess what changed.
    LIOR_NEEDS_SNAPSHOT=1 exec bash "$hooks/require-session-doc.sh"
    ;;
  record)
    command -v node >/dev/null 2>&1 && exec node "$hooks/record.mjs"
    ;;
esac
exit 0
