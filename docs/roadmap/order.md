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

6. **The world, designed** – `/grill-with-docs` with the owner before any code: what a guest sees first, how they
   move on a phone, what a café and a room are in 3D (`GLOSSARY.md`), how many people share a space, how guests
   meet and talk, and how safety works there from day one (*Safe by default*: reporting, blocking, hosts), and the
   owner's idea of shared planting (2026-12-15): guests plant and tend plants together and help each other's grow,
   very calm and harmonious, with the seasons and never as a chore (beliefs 5–7). Ends in
   ADRs: the 3D engine (three.js, as in Caralune, is the first candidate) and real-time presence (Cloudflare
   Durable Objects, ADR 0002), and the art direction in 3D (`docs/brand.md`: old-fashioned, cosy, rooted in
   nature).
7. **One café to walk in** – a single 3D café, alone, on a phone: walk, sit down, the lamp lit. Shown to the owner
   as a preview.

## Later
Accounts, cafés and hubs on a map, rooms where people hang out (a backend, see ADR 0002), shared planting (item 6),
board games in rooms, events at real places.
