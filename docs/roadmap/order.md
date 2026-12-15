# Roadmap

What gets built next, in order. Take the first item that is not done; each item is one PR.

## Milestone 1: the website

1. **Concept** – *partly done:* beliefs (`docs/beliefs.md`), brand (`docs/brand.md`) and a draft glossary. Left:
   `/grill-with-docs` on what a room, table, host, café and hub are (`GLOSSARY.md`).
2. ~~**Stack and hosting**~~ – done: SvelteKit on Cloudflare Workers (ADR 0002), `scripts/check-q.sh` green.
3. ~~**Look**~~ – done: palette, type (self-hosted Cormorant Garamond and Literata) and the drawn café in an arched
   window on the home page, day and night (`src/lib/styles/global.css`, `src/lib/CafeScene.svelte`).
4. **Home page** – what Everroom is, Swedish and English, a waitlist or contact without trackers (in the Worker;
   what is stored and where, in an ADR).
5. **Privacy and terms** – plain texts that match what the site stores.

## Later
Accounts, cafés and hubs on a map, rooms where people hang out (a backend, see ADR 0002), board games in rooms,
events at real places.
