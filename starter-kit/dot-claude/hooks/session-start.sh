#!/usr/bin/env bash
# Remember what the code looked like when the session began, and tell Claude its session id.
input=$(cat)
cd "$CLAUDE_PROJECT_DIR" 2>/dev/null || exit 0
root=$(git rev-parse --show-toplevel 2>/dev/null) || exit 0
. "$(dirname "${BASH_SOURCE[0]}")/snapshot.sh"
cd "$root" || exit 0
sid=$(session_id "$input")
[ -n "$sid" ] || exit 0
state=$(git rev-parse --git-path lior)
mkdir -p "$state"
# A resumed or compacted session keeps its first snapshot.
[ -s "$state/$sid" ] || snapshot > "$state/$sid"
echo "Lior session id: $sid. Use it as session_id in this session's doc in docs/ai/sessions/."
exit 0
