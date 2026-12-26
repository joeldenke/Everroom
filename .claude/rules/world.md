---
paths:
  - "src/lib/world/**"
  - "src/routes/cafe/**"
  - "src/routes/town/**"
  - "src/routes/hall/**"
---
# World (the town, the café and the games hall)

- Logic (`layout`, `townplan`, `hallplan`, `fronts`, `ground`, `nav`, `guest`, `stick`, `camera`, `cardcamera`, `cardplaces`, `tap`, `quality`, `daylight`,
  `look`, `coffee`, `animals/`) never imports three.js (`architecture.spec.ts`); only `cafe/`, `town/`, `hall/`, `figures.ts`,
  `others.ts`, `cards.ts`, `preview.ts` and the glue `world.ts` draw.
- Walking, paths, seats and the camera take a `Ground` (`ground.ts`); never reach for the café's `FOOTPRINTS` or
  `SEATS` directly. `townplan.ts` is the one source of where houses, lamps, trees, benches, the stream
  and the terrace stand, `fronts.ts` of each front's windows and roses (the pictures share `isRed`). The
  ground is flat: the guest always walks at y 0 (the bridge and the terrace too).
- A guest's look is names from fixed lists (`look.ts`); anything read from storage or, later, the room goes through
  `parseLook`. A new stored shape gets a new `v` and a migration.
- `layout.ts` is the one source of where furniture and seats stand; `cafe/scene.ts` places pieces from it and still
  draws the study's `rnd()` calls in the same order, so the seeded jitter elsewhere stays the same.
- `town/inside.ts` is the café seen through its shop windows: furniture from `layout.ts`, lamps and colours copied
  from `cafe/scene.ts` (importing it would break the town's budget); change both together.
  It is a scene of its own, drawn into a texture that the frosted panes show (`town/frost.ts`): put figures in the
  stage's `inside`, in the café's coordinates.
- The café is a KB or two from its budget: what only one place needs goes into that place's `stage.ts` or a lazy part.
- `world.ts` and `preview.ts` are imported only lazily (`Cafe.svelte`, `Picker.svelte`); `npm run build` fails if
  they, the animal worker and one place pass 250 KB gzip, or a part that loads later 30 KB (`scripts/world-size.mjs`,
  ADR 0007). The other guests (`others.ts`) load only once the room has answered.
- Pictures of the world (`clearing/`) are taken in `clearing/studio.ts`, the one source of their sky, materials,
  exposure and bloom; a new picture is a `Still`, never its own renderer. Compare its brightness with
  `static/clearing/` before showing it.
- Every choice lives in the action sheet (`ActionSheet.svelte`), the doors and seats included: never a new button over
  or under the picture; only a game under way at the guest's table lies over it (`GameTable.svelte`). It is the 2D view too; e2e tests use it (`alone.ts`: `choose`, `findSeat`), never WebGL frame rates or pixels. Walks in e2e start near their goal (software WebGL is slow). Tests of the world call `stayAlone`: every
  test running at once shares the rooms; guests meet only in `together.e2e.ts`.
- The world is built only into the sandbox and previews (`src/lib/sandbox.ts`, ADR 0008): gate anything that leads
  into it with `__EVERROOM_WORLD__`; the e2e checks build with `EVERROOM_WORLD=1`.
