# The world

What the 3D world does. Decided with the owner in `/grill-with-docs` (roadmap item 6); words from `GLOSSARY.md`;
why in ADR 0004 (engine), 0005 (rooms in real time) and 0007 (realistic light and materials).

## Arriving
- While the world is being built it is only in the sandbox (ADR 0008), not on everroom.se.
- The website is the front door. Its one accent is *Step inside*; only then does the world load. Without WebGL, on a
  slow phone or by choice, the guest gets the 2D view instead.
- The guest steps out of the forest into a small town (ADR 0009): along Skogsgatan to a cobbled square, where the
  café stands on the north side, the lamp lit and the orchid in the window. *Step inside* on the home page leads
  there, to `/town`.
- Inside, the fox host stands by the counter: a few written lines (from `messages/`, no AI, no chat) to welcome and
  point at a free chair. Real hosts are guests.
- Day and night follow the guest's own clock: day from 07:00 until 18:00, the lamp-lit evening the rest of the time.

## The town (roadmap 7e)
- A Swedish small town round a cobbled square (about 24 × 18 m) with a stone fountain, benches and four lindens.
  Three short streets leave it: Skogsgatan west to the forest's edge (where guests arrive), Storgatan east and
  Kyrkogatan south, each closed by a house at its end. About 70 × 35 m to walk in at first; `townplan.ts` is where
  everything stands.
- Houses of two or three storeys in plaster or painted boards (ochre, falu red, pale yellow, sage, pale blue), tiled
  or slate gable roofs, white window frames with cross bars, doors with a step, pavements of pale slabs along every
  front. Street lamps of black iron, birches along the streets, the spruces of the forest. All of it built in code
  (`src/lib/world/town/`), no model or image files.
- **The café is one of the doors.** Walking up to its door goes in (to `/cafe`); inside, walking back out through
  the door, or *Step out onto the square*, comes out on its steps. The other houses are closed for now.
- **Moving and sitting** work as in the café: the stick, tapping where to go, arrow keys, the camera behind. Tapping a
  bench sits the guest down; benches join no talk, like armchairs. The camera keeps clear of houses, lamp posts and
  tree trunks so it never hides the guest.
- **Day and evening** by the guest's clock, as in the café: by day a blue sky, sun and shadows, windows dark; in the
  evening a deep blue sky with the last light in the west, lit windows, lamps that glow and pool light on the
  cobbles (the four nearest are real lights).
- **The 2D view** has the same actions: the benches by place, sit and stand, and *Go into the café*.
- **In pieces:** the town and the café are separate pages; each loads only its own drawing. The world's code counts
  both places, the picker and the animal worker together against the budget (`scripts/world-size.mjs`).

## The first café (roadmap item 7)
- Alone: no other guests yet. The guest (the animal it chose, see Guests) arrives just inside the door; the welcome
  is written beside the view, not spoken.
- Places: the seven café tables, the counter (three stools), the sofa corner (the Chesterfield and the oxblood sofa
  round the coffee table), the window sofa, and three armchairs (two velvet by the rug, one leather by the window)
  that belong to no table. The counter's back is closed to guests until the apron (item 12).
- An on-screen stick in the lower left walks the guest the way it is dragged, as fast as it is pushed, for as long
  as it is held; its directions are as the camera saw them when it was grabbed.
- Tapping a chair walks the guest to its side and sits it down; tapping anywhere else walks towards it, around the
  furniture. Tapping elsewhere while seated stands up first. Arrow keys walk and turn; the guest slides along
  furniture. Standing up leaves the guest beside the chair.
- Picture quality (Auto, Low, Medium, High) is a choice under the list of places.

## Moving
- Tap where to go and the guest walks there; tap a chair to sit down. A calm camera from above and behind follows,
  like a dollhouse. One thumb is enough.
- Keyboard: arrow keys move, Tab steps through chairs and doors, Enter sits down or stands up.
- Reduced motion: no camera sway, no idle animation; the guest moves in short steps.

## Guests
- A guest is an animal (fox, badger, hare, owl, …) with a scarf in a chosen colour. No ranks, badges or things to earn.
- **Choosing (roadmap 7d):** the first time a guest steps inside, it picks an animal (fox, badger or hare so far) and
  one of six scarves (moss, orchid, lamplight, wood, linen, fjord) and sees itself turning on a round of café floor;
  drag turns it. *Step inside* keeps the choice. Inside, *Change animal* (lower right, by the right thumb) opens the
  same picker in a dialog; *Done* dresses the guest where it stands, *Cancel* or Escape leaves it as it was. Native
  radio buttons, so keyboard and screen readers get the real thing; the preview is described in words.
- **What is kept:** only `{ v: 1, animal, scarf }` under `everroom.look` in the browser's local storage, said in the
  picker. Names from fixed lists, never colours or free text, so the same record can later live on the account
  (roadmap 9) and be sent to others in a room (roadmap 8), where every client reads it through one check
  (`parseLook`) and draws the scarf in its own palette. Where storage is closed (private mode) the guest still
  chooses and is told it will not be remembered.
- **How the animals are made:** soft bodies from signed distance shapes meshed with surface nets
  (`src/lib/world/animals/`, skill `pbr-character-lab`), painted fur with baked occlusion, sheen, glossy eyes. They
  are meshed in the guest's browser, in a worker, once per visit (about 0.3–0.5 s each on a laptop); about 40,000
  triangles for one's own guest, close up. Others in a room will need a coarser mesh (roadmap 8).
- A guest's name shows only to those at the same table; elsewhere others see the animal.
- Anyone can walk in, look around and make gestures without an account. Talking needs an account: a name and a
  sign-in link by email, 18 and over (its own ADR when talk is built).

## Places in the world
- **The town** is where guests walk outdoors: streets, a square, benches. **Cafés** are the larger, livelier houses
  in it; **cabins** are small houses in the forest beyond its edge with one room for at most six guests, open to
  anyone. Private cabins for friends come later, with their own safety decision.

## Rooms, tables and seats
- A café holds one or more rooms. A room holds about twelve guests; when it is full, another copy of the same room
  opens, so nobody is turned away.
- A table has two to six chairs. Sitting down joins the table's talk; standing up leaves it.
- Armchairs in the corners belong to no table: sitting there joins no talk and nobody can speak to you there.
- Behind the counter hang two aprons. Any guest can put one on and be the café's barista: serve a cup to someone (a
  gesture, no account needed) and talk with people (an account, as for all talk). Put it down any time.

## Games
- Games are played at a table, never alone with a screen (belief 6). Seated, the cards lie in 2D over the table, big
  enough to read and tap on a phone.
- The first game is Spanish skitgubbe, two to five players; then other common card games one at a time (for example
  vändtia and finns i sjön). Rules are pure logic, written test first; the game is decided in the room object, so
  nobody sees another hand or cheats.
- Patience is played at a café table where others can sit down, watch and give a tip.
- Pinball stands in a café: one player at a time, others watch and queue. The machine shows only today's best score,
  with no name. No list of people's scores anywhere (belief 4).
- Folk games' rules are free to use; names, art and texts are always our own.

## Talking
- At a table: text talk with the guests at that table. In the whole room: gestures only (wave, raise a cup, nod).
- No voice and no private messages between strangers in the first version.
- Talk is not stored; the latest twenty lines of a table stay in memory for reports and go when the table is empty.

## Safety from day one
- **Block**: hides the other guest completely, both ways; they are not told.
- **Report**: from a guest's animal or a line of talk; the latest lines go with it. Stored 90 days, read only by hosts.
- **Hosts**: named by the owner at first; can mute a guest, move a guest out of a room and suspend an account.
- Plainly abusive words are filtered by a word list (no AI).
- With no host in, a guest reported by three different accounts is muted for a day until a host reviews it. The
  owner gets a calm daily summary, no push.

## The 2D view
- Every action in the world also exists without 3D: a list of cafés, rooms and tables, who sits where, free chairs,
  sit down, talk, gestures, block and report. It is what screen readers and axe check.

## Phone budget
- The world's code at most about 250 KB compressed; 60 fps on a mid-range phone (ADR 0007), quality stepping down by
  itself; Auto, Low, Medium and High. Sound off until the guest turns it on.
