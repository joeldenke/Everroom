---
name: ship
description: Take a change in Everroom from branch to merged - check, docs, PR, merge to main, deploy to Cloudflare, tick the roadmap. Use when a roadmap item or fix is done, or the owner says "skeppa", "merga" or "lägg ut".
---

Run these in order. Stop and tell the owner if a step fails; never skip one to get through.

1. **Branch.** Work is on a branch cut from the latest `origin/main`. Never commit to `main`.
2. **Check.** `scripts/check-q.sh quick`, and the end-to-end tests the change touches. All green, or fix and rerun. If the look changed, send the screenshots to the
   owner with SendUserFile and attach them to the PR.
3. **Docs.** Tick the item in `docs/roadmap/order.md`; update the spec section whose behaviour changed; new terms go
   in `GLOSSARY.md`; a hard-to-reverse decision gets an ADR in `docs/adr/`.
4. **Commit and push** the branch. Commit message: what and why, English.
5. **PR** to `main` via `gh api repos/joeldenke/everroom/pulls`. Title: what a visitor notices, short. Body: what
   changed, why, new dependencies with a reason, and a *Verification* section with what the check ran and what was
   not tested (always "not tested on a real phone" until the owner has tried it).
6. **The full check** on the PR: skill `pool-request`. It leaves a receipt in the description.
7. **Merge** only when the owner has said yes: `node scripts/verify.mjs merge <pr> --owner-said-yes`. It squashes, and
   refuses without a receipt that holds.
8. **Deploy.** The merge starts Workers Builds on Cloudflare (`npm run build`, `npx cf deploy --prebuilt`; ADR 0002).
   Follow it through the API (the token is a network secret for `api.cloudflare.com`):
   `GET /accounts/<account>/builds/workers/<worker tag>/builds`. When it has succeeded, open
   https://everroom.se with Playwright on a phone viewport, then give the owner the link.
   Then bring the sandbox up to `main`: `git push origin origin/main:refs/heads/sandbox` (fast-forward only; ADR
   0008). Its preview, https://sandbox-everroom.spiroomaster.workers.dev, is where world items are shown.
9. **Report** to the owner in Swedish, briefly: what to look at, the link, what was not tested. Then take the next
   roadmap item.
