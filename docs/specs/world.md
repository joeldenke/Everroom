# The world

What the 3D world does. Decided with the owner in `/grill-with-docs` (roadmap item 6); talking and games
designed 2026-12-16 and decided by the owner 2026-12-22 (billiards and pinball still proposed); words from `GLOSSARY.md`;
why in ADR 0004 (engine), 0005 (rooms in real time), 0007 (realistic light and materials), 0010 (talk), 0011
(games) and 0012 (billiards and pinball physics).

## Arriving
- While the world is being built it is only in the sandbox (ADR 0008), not on everroom.se.
- The website is the front door. Its one accent is *Step inside*; only then does the world load. Without WebGL, on a
  slow phone or by choice, the guest gets the 2D view instead.
- The guest arrives at the south edge of the cobbled square of a small town (ADR 0009), turned so that the café's lit
  sign and door and the fountain are both in the first view, also on a phone. *Step inside* on the home page leads
  there, to `/town`.
- *Into the café* in the action sheet walks the guest to the café's door and in.
- Inside, the fox host stands by the counter: a few written lines (from `messages/`, no AI, no chat) to welcome and
  point at a free chair. Real hosts are guests.
- Day and night follow the guest's own clock: day from 07:00 until 18:00, the lamp-lit evening the rest of the time.

## The town (roadmap 7e)
- A Swedish small town round a cobbled square (about 24 × 18 m) with a stone fountain, benches and four lindens.
  Three short streets leave it: Skogsgatan west to the forest's edge, Storgatan east and
  Kyrkogatan south. The first two are closed by a house; Kyrkogatan comes out at the stream. About 70 × 45 m to walk
  in; `townplan.ts` is where everything stands.
- **The stream** (*ån*) runs east–west past Kyrkogatan's end, six metres wide between granite quays with iron rails
  and wooden houses on both sides. An arched stone bridge, level with the quays, is the only way over. The café's
  **terrace** stands on posts over the water: three tables (two, four and three chairs) with candles under strings of
  lamps. A terrace table is a table like the café's, so its chairs join its talk (roadmap 13). Two benches across the
  water look at it. The water mirrors the town once the guest is on Kyrkogatan or the quays.
- An old wooden town: houses of two storeys in painted boards (falu red, ochre, pale yellow, sage, pale blue), a few
  plastered, tiled or slate gable roofs, white window frames with cross bars, doors with a step, pavements of pale
  slabs along every front, and grey granite setts laid in arcs. A climbing rose on a white trellis arches over the
  door of every falu red house, most upper windows have a flower box, and the café has a wrought-iron sign with a
  brass cup and no words, and a lit sign with a cup over its door. Street lamps of black iron, birches along the streets, the spruces of the forest. All of
  it built in code
  (`src/lib/world/town/`), no model or image files.
- **The café is one of the doors.** Walking up to its door goes in (to `/cafe`); inside, walking back out through
  the door, or *Step out onto the square*, comes out on its steps. **The games hall** next door (east of it) works the
  same way: an old fairground's front with a striped awning, rows of bulbs, show windows behind red curtains and a
  carousel's round sign over red double doors. The other houses are closed for now.
- **Finding the way:** signs with a name float over the roofs of the café, the games hall, the terrace and the forest, seen from afar
  and past houses; one hides when the guest is near. *Map* in the picture opens a paper map of the town, drawn
  from `townplan.ts` (roofs, streets with their names, trees, the stream), with the guest as an arrow. Tapping a sign, or a place on the map or in its list, walks there.
- **On the square:** strings of small lamps along its west and east sides, tubs of flowers, water falling in the
  fountain and lanterns by the café's door; in the evening every light has
  a soft glow round it.
- **Looking in:** the café's shop windows and the pane in its door are frosted glass, by day and in the
  evening. Behind them stands the café's room in simple shapes (`town/inside.ts`), its furniture where it is inside
  (`layout.ts`), with the fox host at the counter and **the guests who are really there**, walking and sitting: shapes
  and colours, no details. From the square within 16 m, the page asks the café every ten seconds who is in the copy a
  newcomer would step into. Blocks hold through the glass, both ways. Without the 3D view the page says how many are inside, and the
  privacy line in the action sheet says that the café can be seen into.
- **Good news on the square (roadmap 7g):** a placard in an iron stand by the café's door carries the day's first
  story, and a notice board on the square the other four, with a lamp under its little roof. Both are seen on arrival.
  Tapping either walks the guest up to it and opens the reader: five stories, then the end, never a feed. The map
  and the 2D view lead there too. The owner picks the five at `/newsdesk` (the
  password of `/reports`): up to 25 suggestions from the sources (`src/lib/news/sources.ts`), read once a day and sifted by
  fixed words (`sieve.ts`), each with the words that caught it; a headline and an optional line can be written, and one
  goes on the placard. Every paper and the reader name the source, and the reader links to it. They hang until the owner
  changes them, dated in the reader. Until something hangs, or when it cannot be fetched, made-up examples from the town
  itself hang there, and every one of them says so. In English the stories stay in Swedish, and the reader says so. The look is our own, never a real newspaper's.
- **Moving and sitting** work as in the café: the stick, tapping where to go, arrow keys, the camera behind. Tapping a
  bench sits the guest down; benches join no talk, like armchairs. The camera keeps clear of houses, lamp posts and
  tree trunks so it never hides the guest. It stays well back (about 5 m in town, 3 m in the café): by a wall it
  swings round and rises rather than closing in.
- **Day and evening** by the guest's clock, as in the café: by day a blue sky, sun and shadows, homes' windows dark; in the
  evening a deep blue sky with the last light in the west, lit windows, lamps that glow and pool light on the
  cobbles (the four nearest are real lights, and the café's door while the guest is on the square). The café's
  windows are the brightest in town; other houses' are dimmer.
- **The 2D view** has the same actions: the benches and terrace tables by place, sit and stand, and *Go into the café*
  and *the games hall*.
- **In pieces:** the town and the café are separate pages; each loads only its own drawing. The world's code counts
  both places, the picker and the animal worker together against the budget (`scripts/world-size.mjs`).

## The first café (roadmap item 7)
- Alone: no other guests yet. The guest (the animal it chose, see Guests) arrives just inside the door; the welcome
  is written beside the view, not spoken.
- Places: the seven café tables, the counter (three stools), the sofa corner (the Chesterfield and the oxblood sofa
  round the coffee table), the window sofa, and three armchairs (two velvet by the rug, one leather by the window)
  that belong to no table. The counter's back is closed to guests until the apron (roadmap 16).
- An on-screen stick in the lower left walks the guest the way it is dragged, as fast as it is pushed, for as long
  as it is held; its directions are as the camera saw them when it was grabbed.
- Tapping a chair walks the guest to its side and sits it down; tapping anywhere else walks towards it, around the
  furniture. Tapping elsewhere while seated stands up first. Arrow keys walk and turn; the guest slides along
  furniture. Standing up leaves the guest beside the chair.
- Picture quality (Auto, Low, Medium, High) is a choice in the action sheet, under *More*.

## The games hall (roadmap 11a, decided with the owner 2026-12-25)
- A house of its own next to the café, at `/hall`: one room of 12 × 9 m that holds twelve guests, for games played
  standing. Loud in colour and light, never in tone.
- **Look:** an old-fashioned fairground. Painted wood in red, cream and green, a tent of striped cloth for a ceiling,
  rows of warm bulbs, mirrors in gilded frames, a carousel's canopy over the board, a high striker and a shelf of
  prizes (for the eye only). No neon, no machines that flash for attention.
- **Places:** the shuffleboard with four places to play and two stools to watch from, the air hockey table with a place
  at each end and two stools, two high tables with three stools
  each, and two velvet benches under the mirrors that belong to no table.
- `hallplan.ts` is where everything stands, `hall/` draws it, and it has the café's budget of its own.
- To come, one game at a time: bowling, and billiards and pinball, which the owner moved here from the
  café.

## The action sheet
- The picture fills the screen and nothing lies below it. It has the stick, *Map* and one main button, *Do something*.
- *Do something* opens a sheet from the bottom with every choice as a large tile, the place still in sight above:
  gestures (and kind phrases at a table), the place's main thing first (*Have a coffee*, *Into the café*), sit down
  (seated: stand up or change seat), in the town *Good news*, invite, guests, the way out, change animal and *More* (how to walk, picture quality, leave Everroom).
  At a game: propose, join, start, one more, shoot with sliders and leave the board (*Shuffleboard*, *Air hockey*).
  Seats, guests, shooting with sliders and *More* are pages of the same sheet, with a way back. The first page fits a small phone unscrolled.
- A choice closes the sheet, so the guest sees it happen. So do Escape and a tap beside it.
- *Map* is in the café too: choosing a place there leads out through the door and on to it.
- The sheet is also the 2D view: without 3D, the words for what happens take the picture's place and the buttons stay.

## Moving
- Tap where to go and the guest walks there; tap a chair to sit down. A calm camera from above and behind follows,
  like a dollhouse. One thumb is enough.
- **Turning the camera:** drag across the picture to look round the guest, up or down to look from lower or higher. The
  camera stays there while the guest stands or sits, and comes home behind it as it walks. With one thumb on the stick
  and another finger on the picture, ahead is where the camera looks. The action sheet has buttons that turn it too (*More*).
- **A game** at the guest's table lies over the lower part of the picture while it is proposed and played. Proposing one
  and the rules are in the action sheet, whose button moves to the top meanwhile.
- Walking is brisker in the town (2.6 m/s) than in the café (1.6 m/s): `pace` on each ground, for others too.
- Keyboard: arrow keys move, Tab steps through chairs and doors, Enter sits down or stands up.
- Reduced motion: no camera sway, no idle animation; the guest moves in short steps.

## Guests
- A guest is an animal (fox, badger, hare, owl, …) with a scarf in a chosen colour. No ranks, badges or things to earn.
- **Choosing (roadmap 7d):** the first time a guest steps inside, it picks an animal (fox, badger or hare so far) and
  one of six scarves (moss, orchid, lamplight, wood, linen, fjord) and sees itself turning on a round of café floor;
  drag turns it. *Step inside* keeps the choice. Inside, *Change animal* (lower right, by the right thumb) opens the
  same picker in a dialog; *Done* dresses the guest where it stands, *Cancel* or Escape leaves it as it was. Native
  radio buttons, so keyboard and screen readers get the real thing; the preview is described in words.
- **What is kept:** `{ v: 1, animal, scarf }` under `everroom.look` in the browser's local storage, said in the
  picker. For the rooms also a random number (`everroom.key`) and the blocked guests (`everroom.blocked`), and which
  games' rules have been offered (`everroom.rules`). Names from fixed lists, never colours or free text, so the same record can later live on the account
  (roadmap 12) and be sent to others in a room (roadmap 8), where every client reads it through one check
  (`parseLook`) and draws the scarf in its own palette. Where storage is closed (private mode) the guest still
  chooses and is told it will not be remembered.
- **How the animals are made:** soft bodies from signed distance shapes meshed with surface nets
  (`src/lib/world/animals/`, skill `pbr-character-lab`), painted fur with baked occlusion, sheen, glossy eyes. They
  are meshed in the guest's browser, in a worker, once per visit (about 0.3–0.5 s each on a laptop); about 40,000
  triangles for one's own guest, close up, and about 7,000 for the others in a room.
- A guest's name shows only to those at the same table; elsewhere others see the animal.
- Anyone can walk in, look around and make gestures without an account. Talking needs an account: a name and a
  passkey, 18 and over (its own ADR when talk is built).

## Places in the world
- **The town** is where guests walk outdoors: streets, a square, benches. **Cafés** are the larger, livelier houses
  in it; **cabins** are small houses in the forest beyond its edge with one room for at most six guests, open to
  anyone. Private cabins for friends come later, with their own safety decision.

## Rooms, tables and seats
- A café holds one or more rooms. A room holds about twelve guests; when it is full, another copy of the same room
  opens, so nobody is turned away. The square is a room too (a larger one, about twenty-four guests), with copies the
  same way.
- A table has two to six chairs. Sitting down joins the table's talk; standing up leaves it.
- Armchairs in the corners belong to no table: sitting there joins no talk and nobody can speak to you there.
- Some tables are played standing, all of them in the games hall. The shuffleboard has four places to play and two
  stools. The air hockey table has a place at each end and two stools. A billiard table has two cue places and stools along the wall. A pinball machine
  stands by a high table with stools. The cue places, the machine and the stools are that table's chairs, so they
  join its talk like any chair.
- Behind the counter hang two aprons. Any guest can put one on and be the café's barista: serve a cup to someone (a
  gesture, no account needed) and talk with people (an account, as for all talk). Put it down any time.

## Together in a room (roadmap 8)
- **Presence in real time** (ADR 0005): guests see each other walk, sit, stand and make gestures. The room is told
  *intentions*, not a stream of positions: where a guest was tapped to walk, a chair to sit on, and, while the stick
  is held, its direction when it changes (at most four times a second). Every client walks the others there with the
  same pure walking code, so a room stays smooth without a message per frame.
- Others are drawn with a coarser mesh than one's own guest (about a sixth of the triangles). Their look arrives
  through `parseLook`, as for one's own.
- **Meeting:** a guest gets the first copy of the room with a place free, so two guests at the same time meet. The café
  holds twelve and the square twenty-four, in at most eight copies each. A page loaded again within the two minutes a
  place is held goes back to the same copy, also when it is otherwise full: the tab remembers it (`everroom.left`).
- **Chairs:** the room gives a chair to whoever asks first; the other is told it is taken and stays standing.
- **Who is who:** without names, a guest is its look in words (*A hare in a fjord blue scarf*). The page lists the
  guests here and where they sit. Tapping a guest, in 3D or in the list, opens *Block* and *Report*.
- **Another tab:** the same guest in a second tab takes over; the first tab says so and offers to come back.
- **Seen in the picture:** when a guest comes in, waves or raises a cup, a line at the top of the picture says so for
  nine seconds with one tap to answer (*Wave back*). Arriving, it says who is already here, or offers an invitation.
  It only repeats what the live region and the action sheet have.
- **Invite** shares a link to the very copy the guest is in (`/cafe?room=2`), with the phone's own sheet or by copying
  it. Whoever opens it comes to that copy while it has a place, otherwise to another. The link says nothing about who
  sent it, and needs no account.
- A guest who loses the connection fades out after a few seconds; coming back within two minutes puts them back where
  they were (in their chair, with their hand of cards). A phone that goes silent counts as lost within about two
  minutes, and the place is kept from then.
- When a room or the whole free tier is full for the day, the world says so calmly (*The café is resting; the
  website is open*), and the 2D view and the website still work.

## Coffee (roadmap 9)
- A guest orders at the counter, carries the cup to a seat and drinks: a sip now and then, and the cup can be raised
  to someone. The cup stands on the table while the guest plays. It costs nothing, and nothing is counted or earned.
- *Have a coffee* walks the guest to the counter beside the fox host, who hands it a cup (from a stool there, at once).
  The guest holds it in a paw, sets it on the table when it sits at one or on the counter, and sips by itself.
  *Raise your cup* is a gesture for a guest with a cup. The cup can be put down, and stays in the café when the guest
  walks out.
- No account is needed, and everything can be done from the 2D view too.

## The host's dialogue (roadmap 10)
- Walking up to the fox host, or choosing it in the 2D view, opens a dialogue: a short line and two to four fixed
  answers as buttons. The host greets, takes the coffee order, points out a free table and says how things work.
- Every line is written in `messages/`, in both languages; no AI, no free text, and nothing said is kept. It is a
  small tree of data with pure logic, so other hosts can get their own. It never holds the guest: Escape or walking
  away ends it.

## Talking (roadmap 13, ADR 0010; gestures and kind phrases from roadmap 8)
- **Where:** text talk only at a table, with the guests at that table. Everywhere else (the rest of the room, the
  square, benches, armchairs) only gestures. No voice and no private messages between strangers, and no friend list
  in the first version (open question in the PR that made this).
- **Who:** talking needs an account (a name, a sign-in, 18 and over; its own ADR in roadmap 12). Without an account a
  guest at a table can still play, make gestures and use the kind phrases. The table shows a quiet *Sign in to talk*
  where the input would be.
- **A line** is at most 200 characters, plain text, no links (a line with a web address is not sent), no images. One
  line a second, at most five in ten seconds. The same line twice in a row is not sent.
- **Kind phrases:** *Hi*, *Your turn*, *Well played*, *One more?*, *Thanks for the game*, *I have to go, bye*. A fixed
  list in `messages/`, sent as keys and shown in each guest's own language, with or without an account. The counter
  and the window sofa are not tables. Gestures and phrases share talk's pace: one a second, five in ten seconds.
- **Gestures**, for anyone, anywhere in a room: wave, nod, raise a cup (from roadmap 9), clap, and *thinking* (a paw to the chin,
  handy during a game). No laughing gesture (it can mock). Pointing exists only inside a game (patience, billiards),
  where it points at something.
- **In 3D:** a line appears in a paper speech bubble over its writer's animal, for the guests at that table only. It
  stays three seconds plus a little per character (at most eight), one bubble per guest, and a new line replaces the
  old. Guests elsewhere in the room see a small wordless bubble (three dots): someone is talking, not what. A
  gesture plays a short animation and shows its vector icon over the animal for two seconds. Under reduced motion,
  bubbles appear and fade without rising, and gestures show only the icon.
- **The talk strip:** seated, the stick gives way to a talk strip along the bottom. Closed, it shows the latest line.
  Open, it shows the table's latest lines with names and the input. The strip is the real record; bubbles only
  mirror it. Each line has a menu: *Report* and *Block*.
- **On a phone keyboard:** the input has a label, `enterkeyhint="send"`, a 44 px *Send* button and a character count
  near the limit. While the keyboard is open the strip rides above it (`visualViewport`), the 3D view keeps its size
  and its camera holds still, and Escape or *Done* closes it. Kind phrases sit as a row of chips above the input.
- **Kept:** nothing is stored. Each seated guest's connection carries the latest twenty lines that guest saw, for a
  report, and they go when the guest stands up or leaves (ADR 0010).

## Games (ADR 0011)
- Games are played at a table, never alone with a screen (belief 6). Rules are pure logic, written test first. The
  game is decided in the room object, so nobody sees another hand or cheats. Folk games' rules are free to use;
  names, art and texts are always our own (a card deck drawn in code, our own boards and pieces).
- **Players and watchers:** in a game, a guest is a *player* (in a chair, in the game) or a *watcher* (in a chair at
  the table but not in the game). Watchers see what the table shows openly, never a hidden hand. Guests standing
  nearby see only the 3D table.
- **Starting:** a seated guest suggests a game from the panel under the picture, also while alone at the table. The
  others at the table see who suggests what and can join. The one who suggested it starts it once enough players have
  joined; if they leave, the next one in may. Anyone who sits down later watches and can join the next round.
- **Turns:** no clocks by default. After a minute on someone's turn their hand pulses gently. After three minutes the
  others may choose *Let them sit out*, and the quiet player becomes a watcher.
- **Leaving:** standing up leaves the game. Each game decides what happens to the seat (in a card game the hand leaves
  play; on a board the pieces leave the board). A game goes on while it has enough players; otherwise it ends with
  no winner.
- **Lost connection:** the chair and the hand are held for two minutes. Coming back gets the whole view again.
  After that, the guest leaves as if they stood up.
- **Over:** the end says who went out first, or who is left holding cards, kindly. *One more?* suggests the same
  game again with the same players already in, so that watchers can join before it starts. Nothing is kept between games: no wins counted, no lists, no ranking (belief 4).
- **Blocking at a table:** a table where someone sits whom you blocked, or who blocked you, shows its chairs as taken.
  You cannot sit there, and they cannot sit at yours. If you block someone at your own table, you stand up and see
  them no more; they are not told why.
- **How a game shows:** in 3D the cards lie on the table itself (`world/cards.ts`, places in `world/cardplaces.ts`):
  each player's hidden and open cards in front of their chair, the stock and the pile in the middle, clear of the
  lantern and the cups. A laid card slides from its player to the pile. The camera looks down on the table from the
  guest's own side, the table in the upper part of the picture; dragging still turns it, and the guest's own animal is
  not drawn meanwhile. Only the players at the table see their game; others do not see the cards yet.
- Over the lower part of the picture lie the own hand as buttons (each at least 44 px wide), whose turn it is, and in
  short words what lies on the table, for screen readers in full. Without 3D the same layer draws every card itself. Tap
  a card, then *Lay*. The stick, taps on the floor and the arrow keys rest meanwhile, so that nobody walks away from a
  game by mistake.
- **The rules** are on a card of their own, in the action sheet at a table and on the suggestion of a game. The first time a game begins the guest is
  asked whether to see them; the browser remembers under `everroom.rules` which games it has asked about.

### Card games
- **Vändtia** first, two to five players; then **Spanish skitgubbe** and **finns i sjön** (two to five), one PR each.
  Our own deck: four suits drawn in code in the brand's palette, big indices for a small phone.
- **Vändtia's rules here** (`src/lib/games/vandtia/`; they vary from home to home):
  - One deck. Each player gets three cards face down, three face up on them and three in the hand. Before the first
    turn everyone may swap between the hand and the open cards. The lowest card in a hand, twos and tens aside, begins.
  - Lay one or more cards of the same rank, as high as the pile's top card or higher. A two goes on anything. A ten goes
    on anything and turns the pile away, and so do four of a kind on top; the same player then goes on.
  - The hand is filled up to three while the stock lasts. Then come the open cards, and last the hidden ones, blind.
  - Only when nothing fits: take the pile, or chance the stock's top card; if that does not fit, take both.
  - Whoever gets rid of all cards is out, and the game goes on until one is left.
- **Patience** at a café table: the one playing has an open hand that everyone at the table sees. Watchers give a tip
  by pointing at a card (the player sees it glow), with or without an account, and with words if they have one.

### Board games
- First a **race game with dice** of the Ludo family (the Swedish *fia*; *Fia med knuff* is a brand and not ours),
  two to four players. Dice from the room, pieces knock each other home, and luck lets a first-timer beat a regular
  (belief 4). Its name is our own (open question in the PR).
- Then **dam** (checkers, 8 × 8, captures compulsory; the variant decided in its item), **chess** (no clock, no
  computer opponent; rules checked against known move counts) and **backgammon** (no doubling cube; it is a betting
  device).
- Boards and pieces stand in 3D on the table, and the 2D layer over it is where a phone taps.

### Shuffleboard (ADR 0012)
- The games hall's first game: a long board of polished wood, shot from one end. Two or three guests play each for
  themselves (red, white, blue); four play two against two, partners standing diagonally. Others at the table watch.
- **A match** is three rounds. Each side has four pucks a round and they shoot in turn; the side that starts moves on
  each round. A round's points are what lies on the board at its end: one, two or three by the field a puck's middle
  has reached. A puck over the edge or short of the line is taken away. Points add up; most wins, and a tie is a
  tie. This is simpler than table shuffleboard's own rules, where only the leader's pucks count.
- **Starting:** one guest at the board proposes a match, the others there see *Join* in the picture and in the action
  sheet, and the one who proposed starts it when two to four are in. *One more* plays again with the same players.
- **Alone, or while nobody plays,** a guest at the board practises freely: four pucks, then a clean board, no points.
  Only the guest sees its own practice.
- **Shooting on a phone:** the camera is over the players' end, so the whole board runs up the screen. Drag back
  anywhere in the picture and let go, like a sling: longer is harder, to the side turns it, and an arrow shows the way.
  Letting go near where the drag began takes it back. A tap beside the puck moves it sideways. Keyboard: left and
  right aim, with Shift they move the puck, up and down set the power, Enter shoots.
- *Shoot with sliders* in the action sheet does the same with three sliders, and lists the pucks in words. It is the 2D
  view's way to play.
- The room decides the shot, and every phone replays it. The others see the shot, not the aiming. How it stands is written at
  the top of the picture, with nothing to press.
- Under reduced motion a shot shows where the pucks end, without the glide.
- How a match ended is shown as long as one of its players is at the board; the next guest finds it free.
- A player who leaves the board leaves the game. It goes on while two sides are left, otherwise it ends with no winner.
  Three minutes on one turn lets the others *let them sit out*.

### Air hockey (ADR 0013)
- For two, live, each on their own phone. The table stands in the games hall with a place at each end; two stools let
  others watch.
- **A match** goes to seven goals, with no clock. Whoever let the goal in gets the puck. Then *One more*; nothing is
  saved.
- **Playing:** the camera is above the table, one's own goal nearest. Drag anywhere: the mallet follows, slightly ahead
  of the finger so that it is seen. With a mouse or the arrow keys on a computer. The mallet stays in its own half.
- One's own hits are felt at once; the other half is seen slightly later. A puck that lies still for ten seconds goes to the
  other player.
- **Lost connection:** the puck stops and the place is held for two minutes. The one left can wait or end the match. If
  someone leaves, the match ends with no winner.
- **Alone, or while nobody plays,** a player practises against a wall across the middle, without points, seen only by
  themselves. There is no computer opponent.
- **The 2D view** shows a flat table from above, played with finger or keys. Goals, the score and who has the puck are
  read out. Playing needs sight: a puck this quick cannot be told in words, and Everroom says so instead of pretending.

### Billiards (ADR 0012)
- A billiard table in the games hall, two players, played standing at the cue places. Rules of the eight-ball
  family, simplified, under our own name for the table (*biljard*).
- **Aiming on a phone:** the view goes top-down. Dragging anywhere turns the cue round the cue ball (finer the further
  from the ball). A power slider sits by the right thumb, with a *Shoot* button. A short guide line runs to the first
  ball it meets. Keyboard: arrows aim (Shift for fine), up and down set power, Enter shoots.
- The shot is decided by the room and replayed identically by every client (ADR 0012). Watchers see the cue turn
  while the player aims (at most two updates a second) and the shot as it runs. A watcher can point at a ball as a
  tip.

### Pinball (ADR 0012)
- One machine in the games hall, by a high table. One player at a time. Others at the table watch and join the queue; a
  game is three balls, and with someone waiting, the next in the queue plays after that.
- **Playing on a phone:** the machine fills the screen in portrait. Tapping the left or right half works the flippers,
  and pulling down on the plunger launches the ball. Keyboard: left and right arrows (or Shift keys), Space for the
  plunger. Under reduced motion there is no shake. The physics runs on the player's phone; watchers see the same
  ball a second later.
- The machine shows only today's best score (reset at midnight, Swedish time), with no name, once the room has
  replayed and confirmed it. There is no list of people's scores anywhere (belief 4).
- Pinball needs quick eyes and thumbs. The 2D view gives the queue, *Watch*, *Join the queue* and the score as text,
  but it does not make pinball playable with a screen reader.

## Safety from day one
- **Block**: hides the other guest completely, both ways; they are not told. At a table, see *Games*. The blocker's
  browser remembers it, lists whom it has blocked and can undo it. It holds until either guest clears the browser.
- **Report**: from a guest's animal or a line of talk; the latest lines that the reporter saw go with it. Stored 90
  days, read only by hosts.
- **Hosts**: named by the owner at first, on their accounts; can mute a guest, move a guest out of a room and
  suspend an account. A host's mute covers talk, kind phrases and gestures.
- Plainly abusive words are filtered by a word list (no AI), one list per language in the repo, matched on whole
  words after folding case, accents and digits used as letters. Names pass the same list.
- Until accounts exist (roadmap 12) there are no hosts: the room has no free text, and the owner alone reads reports.
  Such a report has a reason from a fixed list, the time, the room, both guests' looks and marks (the start of their
  fingerprints) and the reported guest's latest signs. Reporting also blocks. The owner reads reports at `/reports`
  in the sandbox, with the password in the secret `EVERROOM_DESK_PASSWORD` (ADR 0005).
- With no host in, a guest reported by three different accounts is muted for a day until a host reviews it. The
  owner gets a calm daily summary, no push.

## The 2D view
- Every action in the world also exists without 3D: a list of cafés, rooms and tables, who sits where, free chairs,
  sit down, talk, kind phrases, gestures, the game layer, block and report. Air hockey is there too but needs sight
  (*Air hockey*). It is what screen readers and axe check.
  Talk, gestures and others' moves at the table are read out in a polite live region.

## Free-tier budget
Everything stays within Cloudflare's free tier (roadmap, *Free first*). The daily limits that matter (checked
2026-12-16): 100,000 Durable Object requests (a connection is one; incoming WebSocket messages count 1/20 each;
outgoing are free), 13,000 GB-s of duration (billed only while handlers run, since hibernation), 100,000 SQLite rows
written.

| Who or what, per hour | Incoming messages | Requests |
| --- | --- | --- |
| A guest walking, sitting, gesturing, talking | about 900 | about 45 |
| A card or board table (moves, not guests) | about 250 | about 13, plus 250 rows written |
| The shuffleboard | about 150 shots | about 8, plus 150 rows written |
| The air hockey table, while two play (estimated) | about 36,000–58,000 | about 1,800–2,900, plus a row per goal |
| A billiard table | about 60 shots plus aiming | about 10 |
| A guest near the café's windows on the square, looking in | 0 | about 360, and as many to the Worker |
| A pinball machine while played | about 7,200 | about 360 |

- Estimates: requests are the limit that binds, at about 2,000 guest-hours a day (about eighty guests round the
  clock). Duration, at about 2 ms per message, stays far under its limit. Rows written
  carry about 400 table-hours of play a day.
- Every message stays under about 2 KB of JSON, except the snapshot a guest gets on joining (under 16 KB).
- A heartbeat uses the room's automatic WebSocket reply, which does not wake the object. No `setTimeout` or
  `setInterval` runs in a room object; deadlines use its storage alarm (ADR 0011).

## Phone budget
- The world's code at most about 250 KB compressed for stepping into one place, and 30 KB for each part that loads
  later (ADR 0007); 60 fps on a mid-range phone (ADR 0007), quality stepping down by
  itself; Auto, Low, Medium and High. Sound off until the guest turns it on. Each game's view loads only when its
  game starts, and its size counts against the budget.
