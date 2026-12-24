# 0009 – A town round the café

Date: 2026-12-16. Status: accepted for the sandbox; the open questions below are the owner's to answer.

## Context
The spec had the guest step out of the forest into a small clearing with one café. The owner asked for a town to
walk outdoors in ("kunna gå utomhus i en stad"), with the café as one of its doors. The phone budget (ADR 0007)
and free tiers only still hold.

## Decision
- **A Swedish small town round a cobbled square** (*småstad*, *torget*). It has plaster and painted-board houses of
  two or three storeys, gable roofs, lamps, lindens and birches, a fountain and benches. The café is the
  moss-green boarded house on the square's north side. Its house is the size of its room (12 × 9 m) and its door
  is where the room's door is.
- **The forest stays as the town's edge.** Skogsgatan runs west into spruces and birches, and guests arrive from
  there. Cabins (roadmap 21) can stand in that forest.
- **Small at first:** one square and three short streets, each closed by a house, about 70 × 35 m.
- **The town and the café are separate pages**, `/town` and `/cafe`, each loading only its own drawing. Going
  through the door changes the page. Both stay gated to the sandbox (ADR 0008).
- **Walking is shared:** a *ground* (`ground.ts`) gives walking, paths, seats and the camera their floor, their
  obstacles and their limits. The café's and the town's grounds use the same code.
- **Everything is built in code**, as before. Textures (cobbles, slabs, boards, plaster, tiles, leaves) are painted
  on canvases at load, with no image or model files. The houses, streets and props merge into about 20 draw calls.

## Addition 2026-12-24: arriving on the square
Guests no longer arrive from the forest: from there nothing showed where to go, and the café was round a corner. They
arrive at the square's south edge with the café in view (the owner's decision). Skogsgatan and the forest stay, to
walk to.

## Open questions for the owner
1. Should the clearing picture on the home page (a wooden house among trees) become the town square? Or should the
   clearing remain a place of its own at the forest's edge?
2. Is a Swedish *småstad* right, or should the town look like somewhere else, or nowhere in particular?
3. How big should it grow next: more streets, a second square, a harbour or a park?
4. Should other houses open (more cafés, hubs, a shop for the apron), and which first?
5. Does the town have a name, and should the streets keep Skogsgatan, Storgatan and Kyrkogatan?
6. Seasons: snow in winter, leaves in autumn, following the guest's calendar like the light follows the clock?
7. Should *Step inside* lead to the square, as it does now, or straight into the café, with the square one step
   out?

## Consequences
- `docs/specs/world.md` describes the town, and `GLOSSARY.md` has *Town*, *Square* and *Bench*.
- The world's size budget counts one place at a time (ADR 0007, addition 2026-12-23).
- Later places (cabins, more cafés) are new grounds and stages, plus a door between them.
