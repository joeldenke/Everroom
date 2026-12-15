# 0005 – Each room is a Durable Object

Date: 2026-12-15. Status: accepted (the owner, in `/grill-with-docs` for roadmap item 6). Built when guests first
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
