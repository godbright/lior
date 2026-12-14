# Shared by the two hooks. Prints a git tree id for the current working tree
# (committed, uncommitted and untracked files), without touching the real index.
snapshot() {
  local dir index
  dir=$(mktemp -d) || return 1
  index=$(git rev-parse --git-path index)
  # -p keeps the timestamp git uses to spot files edited just after indexing.
  [ -f "$index" ] && cp -p "$index" "$dir/index"
  GIT_INDEX_FILE="$dir/index" git add -A >/dev/null 2>&1 &&
    GIT_INDEX_FILE="$dir/index" git write-tree
  local status=$?
  rm -rf "$dir"
  return $status
}

# Reads session_id from the hook input, keeping only safe characters.
session_id() {
  printf '%s' "$1" | sed -n 's/.*"session_id"[[:space:]]*:[[:space:]]*"\([A-Za-z0-9_-]*\)".*/\1/p'
}
