---
paths:
  - "src/lib/world/**"
  - "src/routes/cafe/**"
---
# World (the walkable café)

- Logic (`layout`, `nav`, `guest`, `stick`, `camera`, `tap`, `quality`, `daylight`, `look`, `animals/`) never
  imports three.js (`architecture.spec.ts`); only `cafe/`, `figures.ts`, `preview.ts` and the glue `world.ts` draw.
- A guest's look is names from fixed lists (`look.ts`); anything read from storage or, later, the room goes through
  `parseLook`. A new stored shape gets a new `v` and a migration.
- `layout.ts` is the one source of where furniture and seats stand; `cafe/scene.ts` places pieces from it and still
  draws the study's `rnd()` calls in the same order, so the seeded jitter elsewhere stays the same.
- `world.ts` and `preview.ts` are imported only lazily (`Cafe.svelte`, `Picker.svelte`); `npm run build` fails if
  they, their imports and the animal worker pass 250 KB gzip (`scripts/world-size.mjs`, ADR 0007).
- Every action in the canvas also exists in the 2D list of places (`Cafe.svelte`); e2e tests use the list, never
  WebGL frame rates or pixels.
- The world is built only into the sandbox and previews (`src/lib/sandbox.ts`, ADR 0008): gate anything that leads
  into it with `__EVERROOM_WORLD__`; the e2e checks build with `EVERROOM_WORLD=1`.
