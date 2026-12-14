#!/usr/bin/env bash
# Remember what the code looked like when the session began, tell Claude its session id,
# and brief it on what earlier sessions left open.
input=$(cat)
cd "$CLAUDE_PROJECT_DIR" 2>/dev/null || exit 0
root=$(git rev-parse --show-toplevel 2>/dev/null) || exit 0
self=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/session-start.sh
. "$(dirname "$self")/snapshot.sh"
cd "$root" || exit 0
sid=$(session_id "$input")
[ -n "$sid" ] || exit 0
state=$(git rev-parse --git-path lior)
mkdir -p "$state"
# A resumed or compacted session keeps its first snapshot.
[ -s "$state/$sid" ] || snapshot > "$state/$sid"
echo "Lior session id: $sid. Use it as session_id in this session's doc in docs/ai/sessions/."
if command -v node >/dev/null 2>&1; then
  echo "What this session did is logged in $state/$sid.jsonl; base the doc's files and How to verify on it."
  printf '%s' "$input" | node "$(dirname "$self")/briefing.mjs"
fi
exit 0
