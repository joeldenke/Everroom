# Name and domain

The name is Everroom (ADR 0001).

| What | Where |
|---|---|
| Domain | **everroom.se**, registered at Inleed (bought 2026-12-14) |
| DNS | Cloudflare, zone everroom.se (active 2026-12-15); nameservers `cartman.ns.cloudflare.com`, `fay.ns.cloudflare.com` |
| Site | Worker `everroom` with custom domains everroom.se and www.everroom.se (set in the dashboard, ADR 0002) |
| Also served at | https://everroom.spiroomaster.workers.dev |

**One address.** https://everroom.se is the canonical address: every page names it in `<link rel="canonical">`
with `hreflang` alternates (`src/lib/site.ts`), since www and workers.dev serve the same pages.

## Zone settings (Cloudflare)
- Always Use HTTPS: on. Minimum TLS: 1.2. SSL: Full. HSTS comes from `_headers`.
- Still open, in the dashboard (the session's token has no access to rules): a Redirect Rule (Rules → Redirect
  Rules → template "Redirect from WWW to root") so www.everroom.se goes to everroom.se with a 301, and, if wanted,
  Email Routing (e.g. hej@everroom.se to the owner's inbox).

Open: search the name in the Swedish (PRV) and EU (EUIPO) trademark registers for classes 41 and 42.
