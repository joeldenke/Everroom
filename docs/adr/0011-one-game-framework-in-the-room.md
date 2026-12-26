# 0011 – One game framework, decided in the room object

Date: 2026-12-16. Status: accepted (the owner, 2026-12-22). Builds on ADR 0005 ("games are decided in the room object").

## Context
Everroom will have many games at its tables: card games (skitgubbe first, then vändtia and finns i sjön), patience
with watchers, board games (a race game with dice, dam, chess, backgammon), billiards and pinball. Each game needs
the same things: chairs that become players, guests who watch, turns, guests who leave or lose their connection
mid-game, hidden hands nobody else may see, and dice and decks nobody can predict. The room object hibernates when
it is quiet and then forgets its memory (ADR 0010). The free tier allows 100,000 rows written a day across all
rooms.

## Decision
- **One framework, many rules.** Every game is a pure module in `src/lib/games/<game>/` that implements one
  interface:
  - `setup(players, rng)` – the first state;
  - `legal(state, seat, move)` – whether a move is allowed;
  - `apply(state, seat, move, rng)` – the next state and the events to show;
  - `view(state, seat | 'watcher')` – what one seat, or a watcher, may see;
  - `leave(state, seat)` – what happens to a seat that goes;
  - `outcome(state)` – the result once the game is over.

  Rules are written test first and know nothing of sockets, three.js or Svelte. The client uses the same module to
  show which moves are legal and to draw a view. Only the room's answer counts.
- **The room object runs the table.** It owns the deck, the dice and the hands. It checks every move with `legal`,
  applies it, and sends each guest only `view` for their seat. A watcher gets the watcher's view, which never shows a
  hidden hand (except in patience, where the one hand lies open).
- **Randomness stays in the room.** A seeded generator (seed from `crypto.getRandomValues`) lives in the game state.
  Its seed is never sent, so no client can work out the deck or the next die.
- **One row per running game.** After each move the table's state is written as one row in the room object's SQLite
  storage, so a game survives hibernation and eviction. The row is deleted when the game ends or the table empties.
  Hands are kept only as long as the game runs. Results and scores between games are never kept: no tallies, no
  rankings (belief 4).
- **Full views, not diffs.** After a move every guest at the table gets its whole view plus the move's events for
  animation, each under about 2 KB of JSON. A guest who reconnects gets the same message. Nothing has to be
  patched together.
- **No timers in memory.** Seat holds and turn reminders use the object's single storage alarm (the next deadline
  across all tables). `setTimeout` and `setInterval` would keep the object awake and billed.
- **The table lifecycle is shared.** A table is *open*, then a game is *proposed*, then it is *playing*, then it is
  *over*. Joining, watching, a seat held for a lost connection, sitting a quiet player out and *One more?* work the
  same in every game (spec, *Games*).
- **One protocol module** (`src/lib/rooms/protocol.ts`, versioned) is shared by the client and the room. Each game
  adds only its own `move` and `view` types.

- **Addition 2026-12-25, first built** with shuffleboard in the games hall: `src/lib/games/game.ts` (the rules' interface),
  `table.ts` (the shared lifecycle) and `Room` (the tables, one stored row `table:<id>` per game). Nothing in
  shuffleboard is hidden or random, so `view` and `rng` come with the first card game, and the end of a game is a state
  of the rules instead of `outcome`. A table with one fixed game has no game box.

## Considered options
- *Clients run the game and the room relays moves*: cheaper to write, but every client would hold every hand and
  could cheat. Ruled out by ADR 0005.
- *A separate Durable Object per table*: cleaner isolation, but each table costs its own connections and requests,
  and talk, blocks and presence would have to be shared between two objects. A room of about twelve guests has at
  most a few tables, so one object holds them all.
- *Keeping game state in memory only*: zero rows written, but a quiet table (everyone thinking) can hibernate and
  lose the game.

## Consequences
- Adding a game is one rules module, its tests, its view component and its texts. The room changes only to register
  it.
- Writes grow with moves, not with guests. About 250 moves an hour at a busy table means the free tier carries about
  400 table-hours of play a day (spec, *Free-tier budget*).
- The privacy text says plainly that a running game (its cards and pieces) is kept while it is played and deleted
  when it ends.

## Addition, 2026-12-25 (roadmap 11)
- Vändtia became the first game instead of skitgubbe, by the owner's choice.
- There is no seed in the state. The room draws from `crypto` when it shuffles or rolls, and the shuffled deck lies in
  the stored state, so nothing has to be drawn again after a sleep.
- Players are known by the guests' numbers in the room, not by a separate seat number: a guest who comes back within
  two minutes has the same number.
- A game says whom it waits for (`waiting`), so that several can be waited for at once (swapping cards). Each game also
  reads its own moves, views and events from the other side (`parseMove`, `parseView`, `parseEvent`).
- A row is stored from the proposal on. When the game is over the cards are dropped from it at once, and only the order
  the players went out in stays until the table empties.
- A new version of the site restarts the rooms, and a running game is then lost.

## Addition, 2026-12-26 (air hockey, ADR 0013)
- A game may have moves that only the room makes; its `parseMove` refuses them from guests.
- A game may say what a lost connection does at once (`away`), and its outcome may carry the match's `points`.
