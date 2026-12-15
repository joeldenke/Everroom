# The world

What the 3D world does. Decided with the owner in `/grill-with-docs` (roadmap item 6); words from `GLOSSARY.md`;
why in ADR 0004 (engine), 0005 (rooms in real time) and 0006 (art direction).

## Arriving
- The website is the front door. Its one accent is *Step inside*; only then does the world load. Without WebGL, on a
  slow phone or by choice, the guest gets the 2D view instead.
- The guest steps out of the forest onto a path in a small clearing. One café stands there at first, the lamp lit and
  the orchid in the window; more cafés come later along the path.
- Inside, the fox host stands by the counter: a few written lines (from `messages/`, no AI, no chat) to welcome and
  point at a free chair. Real hosts are guests.
- Day and night follow the guest's own clock.

## Moving
- Tap where to go and the guest walks there; tap a chair to sit down. A calm camera from above and behind follows,
  like a dollhouse. One thumb is enough.
- Keyboard: arrow keys move, Tab steps through chairs and doors, Enter sits down or stands up.
- Reduced motion: no camera sway, no idle animation; the guest moves in short steps.

## Guests
- A guest is an animal (fox, badger, hare, owl, …) with a scarf in a chosen colour. No ranks, badges or things to earn.
- A guest's name shows only to those at the same table; elsewhere others see the animal.
- Anyone can walk in, look around and make gestures without an account. Talking needs an account: a name and a
  sign-in link by email, 18 and over (its own ADR when talk is built).

## Rooms and tables
- A café holds one or more rooms. A room holds about twelve guests; when it is full, another copy of the same room
  opens, so nobody is turned away.
- A table has two to six chairs. Sitting down joins the table's talk; standing up leaves it.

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
- The world's code at most about 250 KB compressed; a steady 30 fps on a mid-range phone, quality stepping down by
  itself. Sound off until the guest turns it on.
