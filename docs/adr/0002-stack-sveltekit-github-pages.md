# 0002 – SvelteKit, prerendered to GitHub Pages

Date: 2026-12-14. Status: accepted (the owner chose SvelteKit and GitHub Pages).

## Context
The website comes first; rooms in real time come later. The owner works only from a phone, so every change must be
checked in a cloud session and be visible on the phone without a local server.

## Decision
- **SvelteKit** (Svelte 5, TypeScript strict) with `@sveltejs/adapter-static`: every page is prerendered to plain
  files. `404.html` is the fallback page.
- **GitHub Pages** hosts the site, deployed by `.github/workflows/pages.yml` on every push to `main`. The site is
  served under the base path `/Everroom` (`BASE_PATH` from `actions/configure-pages`); dev, preview and tests serve
  from the root. Paths are absolute (`paths.relative: false`) and every page is a folder (`trailingSlash: 'always'`),
  because Pages serves `en/index.html`, not `en.html`.
- **Paraglide** for Swedish (base locale, `/`) and English (`/en/`). Its URL patterns include the base path; the
  defaults expect the locale first and break under `/Everroom` once the page hydrates. `src/routes/pages.e2e.ts`
  tests the site under the base path.
- **Checks:** Prettier, ESLint (`strictTypeChecked`), `svelte-check --fail-on-warnings`, Vitest (unit tests in Node,
  component tests in Chromium), Playwright end to end on a small phone with axe (WCAG 2.2 AA). `scripts/check-q.sh`
  runs them all.

## Consequences
- No server code: no form endpoints, accounts or rooms on Pages. Those need a backend, decided in its own ADR when a
  roadmap item needs one (rooms in real time, for example on Cloudflare Workers with Durable Objects); the site then
  calls it from the browser.
- A custom domain later sets `BASE_PATH` to empty (Pages reports it); the Paraglide patterns follow by themselves.
- Deploys need GitHub Pages enabled with source "GitHub Actions" in the repository's settings.
