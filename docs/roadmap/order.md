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
7a. ~~**The world in a sandbox**~~ – done (ADR 0008): off on everroom.se, on in previews; the sandbox is
    https://sandbox-everroom.spiroomaster.workers.dev, kept equal to `main` by skill `ship`.
7b. ~~**Walk with a thumb stick**~~ – done: drag the stick in the lower left; the sandbox opens straight in the
    café.
7c. ~~**The café in the clearing**~~ – done: a picture on the home page of the house at dusk with the glasshouse and
    lanterns, built in code (`src/lib/world/clearing/`), rendered by `npm run render:clearing` and committed as WebP
    (addition to ADR 0007).
7d. **Choose your character** – the guest picks an animal (fox, badger, hare) and a scarf colour, sees it turning,
    changes it from inside; kept in the browser in a shape that can move to the account and the room. Still to come:
    the owl and more animals, blinking and a mouth that moves, a coarser mesh for others in a room.
7e. **Walk outdoors in a town** – a first small town round a square (ADR 0009, `docs/specs/world.md`): streets,
    façades, lamps, trees, benches to sit on, the café as a door in and out, day and evening, in pieces under the
    budget. Open questions for the owner are in ADR 0009.
7f. ~~**The wooden town, in the picture's realism**~~ – done: an old Swedish wooden town like Eksjö in style (the
    owner's direction, 2026-12-22): low wooden houses, the stream with its bridge and the café terrace, pictures of
    the square and the stream (`npm run render:town`, `docs/art/`), and in the walkable town the pictures' climbing
    roses, flower boxes, café sign and setts in arcs.
7g. **Good news on the square** – *started:* the placard and the notice board with five made-up examples
    (`docs/specs/world.md`), for the owner to feel whether it belongs. Left, once the owner says yes and starting with
    `/grill-with-docs` and an ADR: a daily job that fetches from open Swedish sources, the owner picking five on the
    phone (no AI), sources named and linked, their terms checked, and what English guests read.

**Together, talking and playing (decided by the owner 2026-12-22):** `docs/specs/world.md` (*Together in a room*, *Coffee*,
*The host's dialogue*, *Talking*, *Games*, *Free-tier budget*), ADR 0010 (talk), 0011 (game framework), 0012 (billiards
and pinball physics, still proposed). The room comes before accounts, in the sandbox only (ADR 0008), so that two
phones can try it early: until accounts and table talk are there, guests have gestures and kind phrases, never free
text. The world does not open to everyone before item 13.

The size budget counts one place at a time (café about 249 of 250 KB, town about 237, games hall about 230); what loads later has 30 KB per
part (ADR 0007).

8. ~~**Together in a room**~~ – done: the café and the town as rooms in the site's own Worker (ADR 0005, addition;
   `src/rooms/`, `src/lib/rooms/`), presence as intentions, others with a coarser mesh, gestures and kind phrases,
   block and report with the owner's page `/reports`, the 2D view, reconnecting, the calm *resting* message. The owner
   sets the secret `EVERROOM_DESK_PASSWORD` on the sandbox to open `/reports`.
9. ~~**Coffee**~~ – done: order at the counter, carry the cup to a seat, sip, raise it. Also arms that wave, greetings in
   the picture with one tap to answer, and *Invite*, a link into the same room.
10. **The host's dialogue** – the fox host greets, answers a few fixed choices, takes the coffee order and points out
    a free table. Written lines from `messages/`, no AI.
11. ~~**The game table**~~ – done: the shared game framework in the room (ADR 0011, `src/lib/rooms/tables.ts`,
    `src/lib/games/`): proposing, players and watchers, turns, leaving, held chairs, *One more?*, the 2D game layer,
    and vändtia as the first game (the owner's choice, 2026-12-25).
    Then the cards on the 3D table: open cards, backs, stock and pile, the camera above them, and the rules on a card
    of their own. Left for later: dragging a card to the pile, and guests at other tables seeing a game under way.
11b. **The puzzle table** – a big jigsaw that stays out in the café for days: any guest lays a few pieces and walks on,
    and the next one continues. A finished puzzle's picture hangs on the café wall. No names on who laid what.
11c. **Conversation cards** – a deck of kind questions at a table (*Which food reminds you of childhood?*), drawn one at
    a time, to help shy guests begin. Written cards from `messages/`, no AI. Answers in free text come with item 13.
11d. **Fishing by the stream** – sit on the terrace or the quay beside someone and wait for a bite. Every fish goes back;
    nothing is counted or collected.
11e. **The games hall** – (the owner's wish, 2026-12-25) a house of its own beside the café, an old fairground in
    looks (spec, *The games hall*). ~~Shuffleboard for two to four, alone as practice~~ – done, with the hall itself.
    ~~Air hockey for two, live~~ – done (ADR 0013). Next, one game per PR, each starting with `/grill-with-docs`: bowling. Billiards (20) and pinball (22) come here too.
11f. **One framework for tables and boards** – vändtia (`rooms/tables.ts`) and the shuffleboard (`games/table.ts`) were
    built side by side and each has its own proposal, turns and stored row. Make the shuffleboard a game of ADR 0011's
    framework before the next game (air hockey already is one; the owner chose it first).
12. **Accounts** – a name and a passkey, 18 and over (declared), its own ADR (what is kept, what happens when the key is
    lost); hosts named by the owner on their accounts (mute, move out, suspend); the privacy text says what is stored.
13. **Table talk** – free text at a table (ADR 0010): the talk strip, bubbles over animals, the phone keyboard, the word
    list, pace limits, report from a line, the three-reports mute and the owner's daily summary.
13a. **The drawing cloth** – a paper tablecloth that everyone at the table draws on at once, also as a guessing game. Free
    drawing counts as talk: it needs an account, and report, block and hosts apply from its first version.
14. **Patience at the table** – one open hand, others watching and pointing at a card as a tip.
15. **The race game** – the first board game, of the Ludo family, two to four, with dice from the room; board and
    pieces in 3D on the table.
16. **The apron** – a guest can be the café's barista.
17. **Dam** – checkers for two (variant chosen in the item).
18. **Spanish skitgubbe** – the second card game, two to five (vändtia came first, with item 11).
19. **Finns i sjön** – the third card game.
20. **The billiard table** – in the games hall, eight-ball family for two, aiming on a phone, the shot decided
    in the room and replayed everywhere (ADR 0012).
21. **The cabin** – a small house in the forest for at most six.
21a. **The campfire** – by the cabin: put wood on the fire, grill sausages and look at the stars together.
22. **Pinball** – one machine in the games hall by a high table, a queue, physics on the player's phone with the room
    checking the score, today's best with no name (ADR 0012).
23. **Chess** – for two, no clock, no computer opponent.
24. **Backgammon** – for two, no doubling cube.
25. **The workbench** – guests make small things together in code at a workbench table, live in the room. Starts
    with `/grill-with-docs` and its own ADR. Direction so far: code touches only that table's objects, through a small
    Everroom API (no network, page or other guests' data); it runs in a sandbox (e.g. QuickJS in WebAssembly) in the
    room's Durable Object with CPU, memory and step limits that fit the free tier; what a script says or shows counts
    as talk, so report, block and hosts apply, and a host can stop any script; blocks or templates first, since typing
    code on a phone is hard.

26. **Playing music together** – a piano and a few simple instruments in the café whose notes always fit together, so
    beginners sound good too. Quiet by default, and each guest can turn it off.
27. **The garden** – a shared garden or greenhouse where guests water each other's plants. Nothing withers while someone
    is away.
28. **Seasons and holidays** – the town follows the year: snow and lights in December, Lucia, the midsummer pole, the
    crayfish party, and a snowman built together on the square. Nothing to collect.
29. **The flea market** – on the square, guests give away a scarf or a cup to someone. No money and nothing rare.
30. **Quiz night** – the fox host reads written questions from `messages/` and the whole table answers as one team. No
    table is ranked against another.

## Later
Places and hubs on a map, private cabins for friends, friends who find each other again (both saying yes, no
counts), voice (only with its own ADR on safety without recording, and cost; ADR 0010), billiards for four, more card
and board games, events at real places.
