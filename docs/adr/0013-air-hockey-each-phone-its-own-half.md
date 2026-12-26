# 0013 – Air hockey: each phone decides its own half, the room is referee

Date: 2026-12-26. Status: accepted (the owner's answers in the session's design questions). Builds on ADR 0005 and 0011.

## Context
Air hockey is played by two at the same time, each on their own phone. A turn-based answer from the room (ADR 0011)
would make every hit wait for a round trip, often 60–200 ms, and a mallet that hits late is no game. Nothing in the
free tier or the rooms' rules allows a room to simulate a puck: no timers run there, and every incoming message costs
1/20 of a request.

## Decision
- **One simulation** (`src/lib/games/airhockey/rink.ts`), made of arithmetic and `sqrt` only (ADR 0012), run by both
  players' phones and by those who watch.
- **Each phone decides its own half:** its mallet, its hits and whether the puck went into its own goal. A hit is felt at
  once. The other half is shown slightly later, by the measured round trip, and what differs is blended in.
- **The room is referee** (`referee.ts`). It takes hits in the order they come, passes on only possible ones (the right
  half, a possible speed, the right rally), counts the goals and gives the puck to whoever let the goal in. If a
  player does not report a goal within 1.5 s of the puck going in, the room calls it; a puck left lying for 10 s goes to
  the other player.
- **Goals and drops are the room's own moves** in ADR 0011's rules: a guest cannot send them. The table's row is written
  then, not for each hit. The puck's flight lives in the room's memory only.
- **A lost connection stops the puck.** The place is held for two minutes, as in every game; the one left may wait or end.

## Considered options
- *The room simulates everything*: fair, but it needs a timer many times a second, and every hit would be felt late.
- *One phone simulates for both*: simple, but only that player's hits are instant, and the match falls with its line.
- *Phone to phone (WebRTC)*: quicker, but it shows the guests each other's network addresses and needs a relay.

## Consequences
- A changed app could still cheat within what is possible: a perfect mallet, or a hit claimed that was nearly missed.
  The room stops only the impossible. Nothing is won or kept, so there is little to cheat for.
- On a slow line the puck may be seen to overshoot in the other half before it turns.
- It is the dearest game: about 1,800–2,900 requests per table and hour of play (estimated, not measured). A day's
  100,000 requests carry some 35–55 table-hours if nothing else happened. Nothing is sent while practising alone.
