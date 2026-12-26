#!/usr/bin/env bash
# Stop hook: in a cloud session Claude may only end its turn when `scripts/check-q.sh quick` (lint, tests, build;
# the slow end-to-end tests are left to the PR's check, `scripts/verify.mjs`) passes on what changed. Exit 0 lets Claude
# stop, exit 2 sends it back with the errors on stderr; any other exit counts as a broken hook, so failures are turned into 2.
# After three failed tries in a row it lets Claude stop with a notice, so a check that can never pass doesn't keep a
# session busy: that is why a PR still needs a green check before merge.
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0
cd "${CLAUDE_PROJECT_DIR:-$(dirname "$0")/../..}" || exit 2
[ -x scripts/check-q.sh ] || exit 0
mkdir -p .cache
pass=.cache/on-stop.pass
tries=.cache/on-stop.tries
log=.cache/on-stop.log

# Nothing of our own on the branch: nothing to check.
if [ -z "$(git status --porcelain)" ] && [ -z "$(git rev-list origin/main..HEAD 2>/dev/null)" ]; then
  exit 0
fi
# Same code as the last time the checks passed: no need to run them again.
state=$({ git rev-parse HEAD; git status --porcelain; git diff HEAD; git ls-files -o --exclude-standard -z \
  | xargs -0 -r cat; } 2>/dev/null | sha1sum | cut -c1-16)
if [ -f "$pass" ] && [ "$(cat "$pass")" = "$state" ]; then
  exit 0
fi

if scripts/check-q.sh quick > "$log" 2>&1 < /dev/null; then
  echo "$state" > "$pass"
  rm -f "$tries"
  exit 0
fi

echo try >> "$tries"
if [ "$(wc -l < "$tries")" -gt 3 ]; then
  rm -f "$tries"
  echo '{"systemMessage": "scripts/check-q.sh quick is still failing after three tries"}'
  exit 0
fi

echo "scripts/check-q.sh quick failed:" >&2
tail -n 80 "$log" | tail -c 8000 >&2
echo "If a check is wrong or you can't reach something, don't work around it. Say what's blocking you." >&2
echo "Checks failed"
exit 2
