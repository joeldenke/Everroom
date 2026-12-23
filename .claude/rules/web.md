---
paths:
  - "src/**"
  - "messages/**"
  - "vite.config.ts"
  - "playwright.config.ts"
---
# Web (SvelteKit on Cloudflare Workers)

- Pages are prerendered (`export const prerender = true` in `+layout.ts`); server code (`+server.ts`, form actions)
  runs in the Worker and needs a reason in the PR: no `fs`, Node APIs only where Workers have them (ADR 0002).
- Links: `resolve()` from `$app/paths`. Language links go through `LanguageSwitch` (Paraglide's `localizeHref`).
- Text: `messages/sv.json` and `messages/en.json`, the same keys in both; read with `m.<key>()`.
- A new page gets an end-to-end test with axe and is added to the CSP test (see `src/routes/home.e2e.ts`).
- CSP: no inline `style=""` or `<script>`, no third-party origins. If SvelteKit itself needs one (like the route
  announcer), allow exactly its hash in `vite.config.ts` with a comment, never `unsafe-inline`.
- Svelte 5 runes only (`$state`, `$derived`, `$props`); check new components with `svelte-code-writer`'s autofixer.
- Playwright uses the preinstalled Chromium: `@playwright/test` stays pinned to 1.63.0 (the same as Caralune); bump
  only together with the browser.
- `cloudflare.config.ts` is the Worker's configuration; its rooms are only in builds with the world (rule file `rooms`).
- Cloudflare: the `cf` CLI (skill `cloudflare:cf-cli`), never a Wrangler configuration file. `cf` cannot build
  SvelteKit yet: Workers Builds runs `npm run build`, then `npx cf deploy --prebuilt`; other branches get a Worker
  Preview (`npx cf previews deploy --prebuilt`, ADR 0003). Never deploy from a session (ADR 0002 says why).
