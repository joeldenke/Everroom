---
paths:
  - "src/rooms/**"
  - "src/lib/rooms/**"
  - "src/lib/games/**"
  - "src/routes/reports/**"
  - "cloudflare.config.ts"
  - "scripts/rooms-worker.mjs"
---
# Rooms (guests together, ADR 0005)

- `src/lib/rooms/` is shared and pure (`protocol`, `signs` (what the picture needs of it, without the games' rules), `room`, `desk`, `connection`, `identity`), test first. `src/rooms/`
  is only Cloudflare's side, with its own `tsconfig.json` (Workers' globals clash with the browser's).
- Everything from the other side goes through `parseGuestSays` / `parseRoomSays`. No message carries free text. A
  changed message shape gets a new `PROTOCOL`.
- A game (ADR 0011, 0012) is a pure module in `src/lib/games/<game>/` behind `Rules`; sockets, Svelte and three.js stay
  out. Physics: only `+ − × ÷` and `sqrt`, integers in; a changed constant changes the recorded shot on purpose.
- A running game is one stored row (`table:<id>`), read back as it was stored; a changed shape gets a new
  key or a migration.
- A guest's fingerprint (`tag`) leaves the room only in `blocked`, to the guest who blocked. Never put it, or the key,
  in another message or a URL.
- Hiding goes both ways and every message to others goes through `#seenBy`; never loop over all members to send. The
  one exception is a table's game (`#atTables`): only the guests at that table get it, each its own view.
- `POST /rooms/cafe` (looking in from the square) carries the onlooker's key and blocks in the body, so hiding holds
  there too; it must never wake an alarm or store anything.
- A room object forgets its memory when it sleeps: what must survive is in the connection's attachment (16 KB at most)
  or under `held:` for two minutes, or under `table:` while a game lasts (`Room.unsaved`). No
  `setTimeout` or `setInterval` there, only the alarm (free tier).
- A game (`src/lib/games/<game>/rules.ts`, ADR 0011) is pure: hidden cards leave it only through `view`, and its events
  carry nothing hidden. A new game is registered in `rooms/tables.ts`; a changed state shape must still read stored rows.
- Air hockey (ADR 0013): `live` messages go through `referee.ts` before anyone else sees them; the flight is in memory
  only. Goals and drops are the room's own moves: `parseMove` must keep refusing them from guests.
- Reach the objects with `ctx.exports`, never a named binding: a binding would point a preview at the live rooms.
- `/rooms/*` is served in front of the site by `scripts/rooms-worker.mjs`; `vite dev` has no rooms, `vite preview` has.
- Cloudflare does not check the origin of a WebSocket: `worker.ts` does.
- A secret is never declared in `cloudflare.config.ts` (`EVERROOM_E2E_DESK_PASSWORD` is the e2e checks' own).
