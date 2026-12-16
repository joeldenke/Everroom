# Roadmap

What gets built next, in order. Take the first item that is not done; each item is one PR.

**Free first (owner's decision, 2026-12-15):** until the owner says otherwise, everything runs on free tiers
(Cloudflare Workers Free: Workers, SQLite-backed Durable Objects, static assets, R2's free allowance). No paid plan,
product or add-on (e.g. Workers for Platforms); an item that would need one is redesigned or asks the owner first.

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
   room a Durable Object) and 0006 (art direction in 3D, superseded the same day by 0007: realistic light and
   materials, from the café study in `.claude/skills/pbr-character-lab/examples/cafe/`).
7. ~~**One café to walk in**~~ – done: `/cafe` (`src/lib/world/`), the café study walkable alone on a phone: tap to
   walk and sit, arrow keys, the fox host at the counter, day and evening by the clock, the 2D list of places.
7a. **The world in a sandbox** – the owner's call (2026-12-16): the world is not on everroom.se while it is being
    built. `main` loses `/cafe` and *Step inside*; a `sandbox` branch keeps them and gets a fixed Workers Preview
    address (free, `noindex`, ADR 0003), where world items are shown from now on. Its own ADR: how the two builds
    differ, how `sandbox` follows `main`, and what *Step inside* becomes on the live home page.
7b. **Walk with a thumb stick** – an on-screen stick in a corner: drag and the guest keeps walking that way, as in a
    game; tap to walk and tap a chair stay. Logic test first in `guest.ts`; shown in the sandbox.
7c. **The café in the clearing** – on the home page, a still picture of the café from a distance: an old-fashioned
    house in the forest clearing, warm light on the façade, a beautiful glasshouse in the garden and lanterns along
    the path. Built in code with the world's physically based light (ADR 0007), rendered in the cloud at build time
    and saved as an image, so the home page loads no 3D code. Needs an addition to ADR 0007, which today says "no
    image files" (made from code is the point, not the file).
8. **Together in a room** – presence in real time (ADR 0005), gestures, block, report and hosts, the 2D view.
9. **Accounts and table talk** – a name and a sign-in link, 18 and over (its own ADR), text talk at a table.
10. **The card table** – Spanish skitgubbe for two to five, decided in the room object.
11. **Patience at the table** – with others watching and giving a tip.
12. **The apron** – a guest can be the café's barista.
13. **The cabin** – a small house in the forest for at most six.
14. **Pinball** – one machine in the café, others watching, no names on scores.
15. **The workbench** – guests make small things together in code at a workbench table, live in the room. Starts
    with `/grill-with-docs` and its own ADR. Direction so far: code touches only that table's objects, through a small
    Everroom API (no network, page or other guests' data); it runs in a sandbox (e.g. QuickJS in WebAssembly) in the
    room's Durable Object with CPU, memory and step limits that fit the free tier; what a script says or shows counts
    as talk, so report, block and hosts apply, and a host can stop any script; blocks or templates first, since typing
    code on a phone is hard.

## Later
Places and hubs on a map, private cabins for friends, voice, more card and board games, events at real places.
