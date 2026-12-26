#!/usr/bin/env bash
# Quiet check: runs lint, test, build and e2e (each only if package.json defines it), keeps the full log in
# .cache/check.log and prints one line per step, or the failing step's errors. `scripts/check-q.sh quick` leaves out
# the end-to-end tests (what the Stop hook runs; scripts/verify.mjs runs them all on every PR).
set -uo pipefail
cd "$(dirname "$0")/.."
if [ ! -f package.json ]; then
  echo "check: no package.json yet. Nothing to check."
  exit 0
fi
mkdir -p .cache
log=.cache/check.log
: > "$log"
steps="lint test build e2e"
[ "${1:-}" = quick ] && steps="lint test build"
for step in $steps; do
  if ! node -e "process.exit(require('./package.json').scripts?.['$step'] ? 0 : 1)"; then
    echo "- $step (not defined)"
    continue
  fi
  step_log=.cache/check-$step.log
  start=$SECONDS
  npm run --silent "$step" > "$step_log" 2>&1
  status=$?
  cat "$step_log" >> "$log"
  if [ $status -ne 0 ]; then
    echo "✘ $step failed ($((SECONDS - start)) s). Errors (full log: $log):"
    grep -E -i -B2 -A6 'error|fail|✘|×|expected|received|timeout' "$step_log" | grep -v -x -e '--' | head -60
    exit $status
  fi
  summary=$(grep -E '^ *(Tests|Test Files) |[0-9]+ (passed|failed|skipped|flaky)|✓ built in' "$step_log" | sed 's/^ *//' | tr '\n' ' ')
  echo "✔ $step ($((SECONDS - start)) s) $summary"
done
