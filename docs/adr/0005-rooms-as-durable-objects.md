# 0005 – Each room is a Durable Object

Date: 2026-12-15. Status: accepted (the owner, in `/grill-with-docs` for roadmap item 6);
changed by the addition of 2026-12-23 below (one Worker, not two). Built when guests first
share a room; roadmap item 7 is a café walked in alone.

## Context
Guests in a room see each other move, sit down, make gestures and talk at their table, in real time. A room holds
about twelve guests; when full, another copy opens. Everroom runs on Cloudflare Workers (ADR 0002). The SvelteKit
adapter (`@sveltejs/adapter-cloudflare` 10.0.1, checked 2026-12-15) has no way to export a Durable Object class from
the site's Worker.

## Decision
- **One Durable Object per copy of a room.** It holds who is there, where they stand or sit, and each table's last
  lines of talk, in memory only. Guests connect over a WebSocket using the hibernation API, so a quiet room costs
  almost nothing.
- The room objects live in **a second, small Worker** beside the site (`everroom-rooms`), bound to the site's Worker;
  the site never holds room state.
- **Nothing about movement is stored.** Positions exist only while a guest is in the room. Table talk is not stored:
  only the latest twenty lines stay in memory so they can go with a report, and they are gone when the table is
  empty. A report is stored for 90 days, read only by hosts.
- Blocking is enforced in the room object: a blocked guest's movement, gestures and lines are never sent to the
  guest who blocked them, and the other way round.
- **Games are decided in the room object**: it holds the deck and each hand, deals and checks every move, and sends
  each guest only what they may see.
- The protocol and the rules (capacity, who sees whom, mute, move out) are pure TypeScript shared by the client and
  the room object, tested with Vitest.

## Consequences
- Two Workers to deploy; the rooms Worker gets its own deploy step when it is first built.
- Accounts (needed to talk, 18 and over) get their own ADR when talk is built.
- If the adapter learns to export Durable Objects, the rooms may move into the site's Worker; the protocol stays.

## Addition 2026-12-23: the rooms live in the site's own Worker (the owner, roadmap item 8)
**Why.** A Worker Preview can only reach another Worker's *deployed* version, never its preview. With a second Worker
the sandbox and every PR would have shared one live set of rooms. A Durable Object class in the site's own Worker,
reached through `ctx.exports`, gets its own namespace in each preview, without any setting.

**How.** The adapter still cannot export the classes. `cloudflare.config.ts` declares them, and
`scripts/rooms-worker.mjs` puts `src/rooms/worker.ts` in front of the site's entry after `vite build`. Both do so only
in builds with the world (ADR 0008), so everroom.se has no rooms. There is no second deploy step. The build fails if
the adapter stops writing `bundle/index.js`.

**A guest without an account.** The browser keeps a random number, so a block still holds the next day. The room keeps
only its fingerprint (SHA-256, 128 bits), and never sends it to anyone but a guest who has just blocked that guest.
Others know a guest by a number that means something only in that room, for that visit.

**What is stored.**
- A guest's state lives in its connection. When the connection breaks, the state (its place, its fingerprint, whom it
  has blocked, its last ten signs) is stored for at most two minutes, so the chair can be kept. That is the one
  exception to *nothing about movement is stored*.
- A report has no talk to carry yet. It keeps the reason, the time, the room, both guests' looks and fingerprints and
  the reported guest's last ten signs, for 90 days, in one object (`DeskObject`).

**Reading reports.** The owner reads them at `/reports` in the sandbox, with a password kept as the Cloudflare secret
`EVERROOM_DESK_PASSWORD`. Without the secret the page stays closed. Twenty wrong tries in an hour close it for the hour.

## Addition 2026-12-25: seen through the café's windows (the owner)
The owner wants the square to show who is really in the café, through frosted glass. A guest on the square does not
join the café's room: its page asks (`POST /rooms/cafe`) every ten seconds while it is near the windows, and gets the
same few facts the guests inside get about each other (a number for the visit, look, move). A second connection would
have cost fewer requests but taken a place in the room, or needed onlookers as a new kind of member. The question
carries the onlooker's key and blocks, in the body, so nobody blocked is seen either way. Nothing is stored.
