# 0013 – Pull requests are checked in cloud sessions, not on GitHub

Date: 2026-12-26. Status: accepted by the owner.

## Context
A GitHub Actions workflow ran `scripts/check-q.sh` on every pull request. The owner wants nothing to run on GitHub. The
3D end-to-end tests were also slow there (8–16 minutes, some timing out). `main` has no branch rules, and every
merge to it is deployed, so something else has to stand between an unchecked PR and everroom.se.

## Decision
- **The workflow is gone.** Cloudflare's Workers Builds stays: it deploys, and runs at Cloudflare.
- **`scripts/verify.mjs run <pr>` is the check.** It merges the PR with the latest `main` in a worktree of its own, runs
  `npm ci` and the whole `scripts/check-q.sh` there, and puts a receipt in the PR's description. It runs in any session,
  so a PR can be checked when no pool is open. It checks only branches of this repository, never a fork's.
- **A receipt holds for exactly what was checked:** the PR's commit, and the files that came out of the merge with `main`.
  A new commit, or a `main` that has moved, needs a new check. A PR that changes the check itself says so in its receipt.
- **One way into `main`:** `scripts/verify.mjs merge`, which refuses without a receipt that holds. The bash guard denies
  the other ways. Only the owner decides to merge.
- **A pool does the work:** a supervisor session on Sonnet holds the queue and starts at most two verifiers when there
  are PRs to check, archived when the queue is empty (skills `supervisor`, `verifier`, `pool-request`).

## Considered options
- *Every session checks its own PR*, no pool: simplest, and still what happens when no pool is open. But each work
  session is then busy with it, and several sessions check at once.
- *Two verifiers always warm*: a quicker first answer, for more of the owner's usage.
- *The pool merges what is green by itself*: every merge is live at once, so the owner decides.
- *Checking several PRs together, and code review in the pool*: not worth their rules at Everroom's pace.

## Consequences
- The receipt is text in a description that anyone with write access can edit, and the guard catches slips, not someone
  going around it. Only branch rules on GitHub could stop that, and they would need a check that runs there.
- PRs merged after each other are checked again one by one, since each merge moves `main`.
- Checks use the owner's Claude usage instead of GitHub's minutes.
