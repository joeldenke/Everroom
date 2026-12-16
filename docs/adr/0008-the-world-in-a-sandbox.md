# 0008 – The world lives in a sandbox while it is built

Date: 2026-12-16. Status: accepted (the owner's call).

## Context
Roadmap item 7 put the walkable café on everroom.se, linked from the home page. The owner does not want the world
on the public site while it is being built, but wants to try each step on the phone.

## Decision
- **One codebase, two builds.** `src/lib/sandbox.ts` decides whether a build includes the world (`/cafe`, `/en/cafe`
  and *Step inside* on the home page). It is off by default; on in branch previews, which Workers Builds marks with
  `CLOUDFLARE_PREVIEW_BUILD=true` (ADR 0003), and when `EVERROOM_WORLD=1` asks for it (the end-to-end checks);
  `EVERROOM_WORLD=0` turns it off anywhere. Vite replaces `__EVERROOM_WORLD__` at build time, so production carries
  no link to the world, does not prerender `/cafe`, and answers it with 404.
- **The sandbox** is the branch `sandbox`, kept equal to `main` (fast-forwarded by skill `ship` after each merge).
  Its Worker Preview has a fixed address, `https://sandbox-everroom.spiroomaster.workers.dev`, free and served with
  `X-Robots-Tag: noindex`. World items are shown to the owner there, and its home page steps straight into the
  café (`opensInWorld`). Every PR's own preview has the world too, but keeps its home page.
- World work still merges into `main` (gated off), so there is one history and no long-lived fork to reconcile.

## Consequences
- `scripts/check-q.sh` builds both: its build step as production (world off, the size budget still checked), its
  end-to-end step as the sandbox (world on, all world tests).
- Until the world opens, the live home page has no *Step inside*; the café in the clearing (roadmap 7c) is the
  home page's picture of it.
- Opening the world to everyone is one change: turn the default on in `sandbox.ts`, with the owner's yes.
- The world's JavaScript chunk is still emitted in production (the route exists), but nothing loads it.
