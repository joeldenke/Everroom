# Review instructions

Failure here means a person is harmed by meeting others on Everroom (a room, chat or voice without reporting,
blocking or moderation), more is stored or sent about a person than the privacy text says, or a broken page reaches
everroom.se (every merge to `main` deploys). Those are always Important.

- A claim about behaviour needs a file and a line as evidence.
- If a bug is part of a pattern, say so, so every case gets fixed.
- When a page or component changes, check it on a small phone first: keyboard reachable, 44 px touch targets, AA
  contrast, a label on every icon.
- When text changes, check that it comes from `messages/` in both English and Swedish, never hardcoded.
- When `vite.config.ts` (the CSP) or `_headers` changes, check that nothing is loosened without a reason in the PR.
- A new dependency must be pinned and justified in the PR description.
- Skip `package-lock.json`, generated code (`src/lib/paraglide`) and anything `scripts/check-q.sh` already checks
  (format, lint, types, tests, axe).
- Style and naming are a Nit. Report five of those at most.
