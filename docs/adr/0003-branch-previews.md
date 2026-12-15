# 0003 – A Worker Preview for every branch

Date: 2026-12-15. Status: accepted (the owner asked for working branch builds).

## Context
Workers Builds turned on Worker Previews for branches other than `main`, with its default command
`npx wrangler preview`. That command needs a Wrangler configuration file with a `previews` block, which Everroom
does not have (`.claude/rules/web.md`), so every branch build failed.

## Decision
Branch builds deploy a Worker Preview with `cf`, the same way production deploys:

- Build: `npm run build` with the build variable `CLOUDFLARE_PREVIEW_BUILD=true`, which makes
  `@sveltejs/adapter-cloudflare` mark its Build Output as a preview build.
- Deploy: `npx cf previews deploy --prebuilt`.
- Set in Workers Builds' Previews base configuration (copied to each new branch's Preview), not in the repository.

Each branch gets `https://<branch-slug>-everroom.<account>.workers.dev`, served with `X-Robots-Tag: noindex`.
Production (`main` → everroom.se) is unchanged.

## Consequences
- The owner can open a PR's branch on the phone before merging. Preview URLs are public, like the site.
- Previews do not inherit production settings; when the site gets bindings or secrets, add them to the Previews base
  configuration too.
