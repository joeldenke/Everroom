# 0012 – Physics for billiards and pinball: one deterministic simulation, replayed

Date: 2026-12-16. Status: proposed (a design pass without the owner; accepted when the owner answers the open
questions in its PR). Builds on ADR 0011.

## Context
Billiards and pinball are games of moving balls, not turns of cards. Watchers must see the same shot or the same ball
as the player, on phones over slow networks. Nobody should be able to cheat. Streaming ball positions to watchers
would cost an incoming message many times a second, which the free tier cannot carry: ten a second is 1,800
requests an hour for one machine. The room object runs in V8, and guests' phones run Safari, Chrome or Firefox.
`Math.sin`, `Math.cos`, `Math.exp` and `Math.pow` may round differently from one engine to another. `+`, `−`, `×`,
`÷` and `Math.sqrt` are rounded exactly the same in every engine (IEEE 754).

## Decision
- **One pure simulation per game** (`src/lib/games/billiards/`, `src/lib/games/pinball/`), on a flat 2D plane with a
  fixed step of 1/240 s. It uses only `+ − × ÷` and `Math.sqrt`. No trigonometry, `exp` or `pow` runs inside a step,
  and no time is read from a clock. Directions are integer vectors, normalised with `sqrt`. Angles drawn on screen
  are for the eye only. Given the same start and the same inputs, the simulation ends bit for bit the same in the
  room and in every browser. A test runs a recorded game and compares its final state against a committed
  fingerprint, so a change that breaks determinism fails the check.
- **Billiards: the room simulates, everyone replays.** The shooter sends one message per shot (direction, power,
  spin, as integers). The room checks that it is their turn, simulates the shot until the balls rest (at most 20 s of
  table time, a few milliseconds of CPU), applies the rules and stores the new layout (ADR 0011). It then sends every
  guest at the table the shot and the resting layout. Each client replays the same shot from the same layout and
  animates it. The layout from the room is the truth: if a client's replay ends anywhere else, it puts the balls
  there.
- **Pinball: the player's phone simulates, the room checks.** Flippers must answer a thumb at once, so the player's
  own phone runs the game. Twice a second it sends the room its inputs (flipper down or up, plunger), marked with
  their step numbers, and the ball's state as a checkpoint. Watchers replay those inputs about a second behind, so
  their ball moves smoothly and exactly as the player's did. When the game ends, the room replays the whole input
  log from the game's seed before today's best score may change. A log that does not replay to the same score simply
  does not count. Nobody is told off.

- **Addition 2026-12-25, shuffleboard** (accepted by the owner with the games hall): the first game built this way
  (`src/lib/games/shuffleboard/board.ts`). It follows the billiards rule: one message per shot in integers, the room
  simulates, everyone replays. A recorded round is kept as an inline snapshot, and a test allows only `min`, `round` and
  `sqrt` from `Math`. The shooter's own phone starts the glide at once, before the room answers; if the room says no, the
  puck goes back. Billiards and pinball move to the games hall and stay proposed.

## Considered options
- *A physics engine library* (Rapier, Box2D, Matter.js): far more than two tables of balls need, hundreds of KB
  against the world's 250 KB budget, and not deterministic across engines without its WebAssembly build.
- *The room simulates pinball live*: a round trip on every flipper press makes pinball unplayable on a phone network.
- *Trusting the pinball client's score*: cheap, but a made-up number would sit on the machine for everyone. The
  replay check costs a few tens of milliseconds of CPU once per game.

## Consequences
- A billiards shot costs one incoming message. A pinball game costs about two a second while it runs (about 360
  requests an hour per machine), and watchers cost nothing.
- Both simulations are pure modules tested in Node without WebGL. Drawing them is the world's job (ADR 0004).
- Spin and table shapes stay within what the integer-input, exactly rounded rule allows. A feature that needs
  `sin` inside a step uses a committed lookup table instead.
