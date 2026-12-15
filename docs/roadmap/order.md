# Roadmap

What gets built next, in order. Take the first item that is not done; each item is one PR.

## Milestone 1: the website

1. **Concept** – *partly done:* beliefs (`docs/beliefs.md`), brand (`docs/brand.md`) and a draft glossary. Left:
   `/grill-with-docs` on what a room, table, host, café and hub are (`GLOSSARY.md`).
2. ~~**Stack and hosting**~~ – done: SvelteKit on Cloudflare Workers (ADR 0002), `scripts/check-q.sh` green.
3. **Look** – *started:* palette, type and shapes in `docs/brand.md`, brand board `docs/brand-board.html`, hero picture
   `docs/art/hero.svg`. Left:
   a design direction with `impeccable` (palette, type, shapes), deployed for the owner to see.
4. **Home page** – what Everroom is, Swedish and English, a waitlist or contact without trackers (in the Worker;
   what is stored and where, in an ADR).
5. **Privacy and terms** – plain texts that match what the site stores.

## Milestone 2: the 3D world

The owner's direction (2026-12-15): Everroom is a 3D place in the browser where people walk around, settle into
cosy cafés and hang out together. The website (milestone 1) is its front door.

6. ~~**The world, designed**~~ – done: `docs/specs/world.md`, `GLOSSARY.md`, ADR 0004 (plain three.js), 0005 (each
   room a Durable Object) and 0006 (art direction in 3D).
7. **One café to walk in** – a single 3D café, alone, on a phone: walk, sit down, the lamp lit. Shown to the owner
   as a preview.

## Later
Accounts, cafés and hubs on a map, rooms where people hang out (a backend, see ADR 0002), board games in rooms,
events at real places.
