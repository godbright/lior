#!/usr/bin/env bash
# Block Claude from stopping when this session changed code but has no session doc.
input=$(cat)
# Already continuing because of this hook: let it stop.
printf '%s' "$input" | grep -q '"stop_hook_active"[[:space:]]*:[[:space:]]*true' && exit 0
cd "$CLAUDE_PROJECT_DIR" 2>/dev/null || exit 0
root=$(git rev-parse --show-toplevel 2>/dev/null) || exit 0
. "$(dirname "${BASH_SOURCE[0]}")/snapshot.sh"
cd "$root" || exit 0
sid=$(session_id "$input")
[ -n "$sid" ] || exit 0

start=$(cat "$(git rev-parse --git-path lior)/$sid" 2>/dev/null)
# The plugin only judges sessions it saw start.
[ -n "$start" ] || [ -z "$LIOR_NEEDS_SNAPSHOT" ] || exit 0
# No snapshot (hook added mid-session): compare with the last commit.
[ -n "$start" ] || start=$(git rev-parse --verify -q 'HEAD^{tree}' || git hash-object -t tree /dev/null)
now=$(snapshot) || exit 0

git diff-tree -r --quiet "$start" "$now" -- . ':(exclude)docs/ai' && exit 0
grep -qsE "^session_id:[[:space:]]*[\"']?${sid}[\"']?[[:space:]]*$" docs/ai/sessions/*.md && exit 0

printf '{"decision":"block","reason":"Code changed but this session has no session doc. Create docs/ai/sessions/YYYY-MM-DD-HHMM-<slug>.md from docs/ai/TEMPLATE.md with session_id: %s (short form if the change is small), then stop."}\n' "$sid"
exit 0
