---
name: pool-request
description: Get a PR checked before merge - by Everroom's verification pool, or in this session when no pool is open. Use when a PR is ready or got new commits, or the owner says "verifiera" or "verifiera via supervisor".
---

# Get a PR checked

Nothing runs on GitHub (ADR 0013). A PR is checked in a cloud session and the receipt lands in its description.

1. Push. The branch needs an open PR to `main`.
2. Look for the pool: `send_message` with `session_name` `Everroom supervisor` and no `session_id` (it sends nothing and
   lists the sessions with that title).
   - **There is one:** send it `everroom-verify request pr=<n> from=<your id>` (your id: `get_session` without an id).
     End the turn; the answer wakes you. Never poll.
   - **There is none:** `node scripts/verify.mjs run <n>` here, with `run_in_background: true` and `timeout: 3600000`.
     Don't start a pool; the owner does that with "starta supervisor".
3. The verdict: `pass`, the receipt is in the PR. `fail`, fix what the lines name, push, ask again. `conflict`, merge
   `origin/main` into the branch, push, ask again. `error`, the check could not run: run it here.

A receipt holds for one commit merged with one state of main (`node scripts/verify.mjs check <n>`). When main has moved,
ask for a new check only when the owner wants the PR merged, not to keep up.

**Merge:** when the owner has said yes, `node scripts/verify.mjs merge <n> --owner-said-yes`. It refuses without a
receipt that holds. If it is only because main has moved, check again and merge: the same yes holds as long as the PR's
commit is the same.
