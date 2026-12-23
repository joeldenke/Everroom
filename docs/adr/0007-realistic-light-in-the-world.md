# 0007 – Realistic light and materials in the world

Date: 2026-12-15. Status: accepted (the owner, after seeing the café study). Supersedes ADR 0006; sharpens the budget
in ADR 0004.

## Context
ADR 0006 chose a drawn look (matte shading, ink outlines). The owner then asked for a realistic café: velvet curtains,
cosy sofas, old American oak, lanterns, an old-fashioned coffee bar with a lever machine, at full size. A study built
in code with Filament's material model on three.js (`.claude/skills/pbr-character-lab/examples/cafe/`) looked right
to the owner; its first version ran far too slowly on a phone (ten lights on physical materials, 583k triangles).
After baking, the second version runs at 60 fps on the owner's phone.

## Decision
- **Physically based, as realistic as we can draw in code**: Filament's lit model mapped onto three.js
  (`materials.js` in skill `pbr-character-lab`): base colour, roughness, metallic, reflectance; clear coat where a
  surface is lacquered or polished; Filament's cloth model for velvet; wood, leather and plaster grain made in code,
  without textures. Physical camera and light units, Neutral tone mapping, an environment light.
- **Still no model files and no image files**: every object is built in code. No image models.
- **Light is baked**: lanterns, sconces and window light are computed per vertex once at load, with occlusion against
  the large furniture; at runtime one real light (the centre lantern at night, the sun by day) and the environment.
  Shadows render once per light preset. Day and night each have their own baked set and follow the guest's clock.
- **Physical materials only where they show** (velvet, curtains, marble); standard materials elsewhere. No
  transmission, no post-processing passes.
- **Quality adapts**: Auto starts at pixel ratio 1.5 on touch screens and steps between 0.75 and 2 by measured frame
  time; Low, Medium and High can be chosen. Grain runs only on the higher levels. A still camera renders on demand.
- **Budget** (replaces ADR 0004's numbers): about 150k triangles in view, one real light, the world's code at most
  about 250 KB compressed (the study is 173 KB with gzip), 60 fps on a mid-range phone.
- **Brand still holds**: old-fashioned, cosy, rooted in nature; warm wood, velvet, brass, lamplight and plants; the
  orchid in the window; no neon, glassy tech or logos.

## Consequences
- ADR 0006 is superseded; the fox host on the home page stays as it is until it is redrawn for the world.
- Guests (animals) will be drawn with skill `pbr-character-lab` rather than `character-3d` to sit in this light.
- Each new room is measured on a real phone before it ships; a new light, a big prop or more triangles has to fit the
  budget.
- Open from the study: velvet armchairs a little bulky, evening light strongly amber, a heavy oak ceiling by day,
  reflections captured from one point, the orchid small in the window view.

## Addition (2026-12-16): pictures rendered from code
The home page shows the café in the clearing as a still picture (roadmap 7c), so it loads no 3D code. The scene is
built in code like the world (`src/lib/world/clearing/`, the same materials), rendered once in headless Chromium by
`npm run render:clearing`, and the WebP files it writes to `static/clearing/` are committed. *No image files* still
means no images as inputs: nothing drawn by hand, photographed or made by an image model. A rendered picture is an
output, and the code that makes it is its source; change the code and render again in the same PR. The phone budget
above does not apply to such a render (it runs once, offline), only its file sizes do.

## Addition (2026-12-22): all pictures in this style
The owner rejected a flat drawn picture of the town: every picture of Everroom, also on the website, is the world in
realistic 3D. The studio of the clearing's picture (sky, materials, exposure, bloom) is shared
(`src/lib/world/clearing/studio.ts`), so new pictures match it. `docs/brand.md` (*Look*) holds the rule.

## Addition 2026-12-23: the budget counts one place at a time (the owner, roadmap item 8)
The 250 KB is what a guest loads to step into one place: the shared code, the character picker, the animal worker and
that place's own drawing. The town and the café are each measured (they used to be added together). What loads later,
when it is used (the room, the other guests, a game), has 30 KB per part. `scripts/world-size.mjs` checks both and
finds new lazy parts by itself.
