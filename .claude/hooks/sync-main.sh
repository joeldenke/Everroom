#!/usr/bin/env bash
# SessionStart: put the session on the latest origin/main so no session starts on stale code.
# - Branch with no commits of its own (not ahead of origin/main) and clean tree: move it to origin/main.
# - Branch with commits of its own (pushed or not): merge origin/main into it (abort on conflict and say so).
#   Never reset a branch that is ahead: a resumed session's unpushed commits would be lost.
# - Dirty tree: touch nothing, only warn.
set -u
cd "${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel)}" || exit 0
branch=$(git rev-parse --abbrev-ref HEAD)
if ! git fetch -q origin main 2>/dev/null; then
  echo "sync-main: could not fetch origin/main; check you are on the latest main before working."
  exit 0
fi
if [ -n "$(git status --porcelain)" ]; then
  echo "sync-main: uncommitted changes on $branch; did not sync. Merge origin/main before working."
  exit 0
fi
if [ "$branch" = "main" ]; then
  git merge -q --ff-only FETCH_HEAD && echo "sync-main: main is at $(git log --oneline -1)"
  exit 0
fi
if [ -n "$(git rev-list FETCH_HEAD..HEAD)" ]; then
  if git merge -q --no-edit FETCH_HEAD >/dev/null 2>&1; then
    echo "sync-main: merged latest origin/main into $branch ($(git log --oneline -1 FETCH_HEAD))."
  else
    git merge --abort
    echo "sync-main: origin/main conflicts with $branch; resolve by merging origin/main before working."
  fi
else
  git reset -q --hard FETCH_HEAD
  echo "sync-main: $branch now starts from latest origin/main ($(git log --oneline -1))."
fi
