---
paths:
  - "src/**"
  - "messages/**"
  - "vite.config.ts"
  - "playwright.config.ts"
---
# Web (SvelteKit on GitHub Pages)

- Every page is prerendered (`export const prerender = true` in `+layout.ts`); no `+server.ts`, form actions or
  server-only data: GitHub Pages has no server (ADR 0002).
- Links: `resolve()` from `$app/paths`, never a hand-written `/Everroom/...`. Language links go through
  `LanguageSwitch` (Paraglide's `localizeHref`, then `routeOf`).
- Text: `messages/sv.json` and `messages/en.json`, the same keys in both; read with `m.<key>()`.
- A new page gets an end-to-end test with axe (see `src/routes/home.e2e.ts`); anything that depends on the base
  path gets a case in `src/routes/pages.e2e.ts`.
- Svelte 5 runes only (`$state`, `$derived`, `$props`); check new components with `svelte-code-writer`'s autofixer.
- Playwright uses the preinstalled Chromium: `@playwright/test` stays pinned to 1.63.0 (the same as Caralune); bump
  only together with the browser.
