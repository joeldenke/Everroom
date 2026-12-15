# 0002 – SvelteKit on Cloudflare Workers

Date: 2026-12-14. Status: accepted (the owner chose SvelteKit and Cloudflare).

## Context
The website comes first; rooms in real time come later. The owner works only from a phone, so every change must be
checked in a cloud session and be visible on the phone without a local server. GitHub Pages was tried first and
dropped the same day: it serves the site under `/Everroom` (which broke Paraglide's locale URLs), sets no security
headers and has no preview per pull request.

## Decision
- **SvelteKit** (Svelte 5, TypeScript strict) with `@sveltejs/adapter-cloudflare`: a Cloudflare Worker with static
  assets. Pages are prerendered (`prerender = true` in `+layout.ts`) and served as assets; the Worker renders the rest
  (the 404 page now, server routes and rooms later). The site is served from the root.
- **Deploy** with Workers Builds (Cloudflare's Git integration on the Worker `everroom`): every push to `main` runs
  `npm run build`, then `npx cf deploy --prebuilt` (the adapter writes Build Output v1 in `.cloudflare/output/v1`;
  `cf` cannot build SvelteKit itself yet). The site is at https://everroom.spiroomaster.workers.dev. A cloud session
  cannot deploy itself: its proxy puts the API token on every request to `api.cloudflare.com`, which replaces the
  short-lived token that the asset upload uses. The session's token (a network secret, never in the repository) is
  for reading builds and changing settings.
- **Security:** SvelteKit's `csp` (hashes for prerendered pages, nonces for rendered ones; only our own scripts and
  styles, plus the hash of the route announcer's style attribute) and `_headers` (nosniff, referrer policy, permissions
  policy, frame denial, HSTS, immutable caching of `/_app/immutable/`).
- **Paraglide** for Swedish (base locale, `/`) and English (`/en/`).
- **Checks:** Prettier, ESLint (`strictTypeChecked`), `svelte-check --fail-on-warnings`, Vitest (unit tests in Node,
  component tests in Chromium), Playwright end to end on a small phone against the built Worker in `workerd`
  (`vite preview`), with axe (WCAG 2.2 AA), the CSP (no console errors) and the headers. `scripts/check-q.sh` runs all.

## Consequences
- Rooms in real time can live in the same Worker later (Durable Objects; SvelteKit's adapter cannot export their
  classes yet, so they may need a second Worker), decided in their own ADR.
- The custom domains everroom.se and www.everroom.se are set on the Worker in the dashboard (`docs/domain.md`); the
  code only names https://everroom.se as the canonical address.
