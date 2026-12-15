---
name: pbr-character-lab
description: Build a character entirely in code as a physically based lab page - an SMPL-style parametric body (joints, shape betas, joint regressor, linear blend skinning), signed distance fields meshed with surface nets, baked AO and skin weights, Filament's lit model on three.js (reflectance, clear coat, sheen, subsurface, anisotropy, physical camera and light units) and spring bones - packed into one HTML Artifact. Use when asked for a PBR, SMPL, Filament or "physically rendered" character, a toy or realistic 3D character test, or for mesh, skinning and 3D-rendering concepts. Not for a simple stylised mascot of a few shapes like the fox host (character-3d).
---

# PBR character lab

Ported from Caralune (`.claude/skills/pbr-character-lab` and `lab/vela` at 2581387; Caralune also has the smaller
`lab/pip`). `character-3d` is the simpler sibling for the fox host and other mascots made of a few shapes; this skill
is for a parametric, skinned, physically rendered character (an avatar test, a host with expressions and lip-sync).
The worked examples are `examples/vela/` and `examples/cafe/` (a full-size café: oak, velvet, a lever
espresso machine, lanterns; baked per-vertex light and adaptive quality, 60 fps on a phone, ADR 0007) (a fantasy mage with ARKit expressions and Swedish lip-sync). A lab is a test
page, not part of the site: never put it in `src/`. Work in a scratch folder outside the repo (the repo's tsconfig
breaks rolldown's resolution inside it):

```sh
D=/tmp/lab/<name>; mkdir -p $D && cp -r .claude/skills/pbr-character-lab/examples/vela/. $D && cd $D
npm init -y && npm i three@0.187.0 rolldown \
  playwright@$(node -p "require('$(npm root -g)/playwright/package.json').version")  # matches preinstalled Chromium
node build-data.mjs && node build.mjs && node shot.mjs "?view=face&noblink=1&expr=happy" happy
```

Start a new character by replacing `rig.js`'s joints and `body.js`'s shapes; `sdf.js`, `nets.js`, `materials.js` and
`face.js` carry over. When a lab is worth keeping, copy its sources back under `examples/<name>/` (no `dist/`, data
blobs or `shots/`). The site's own rules still hold for anything that ships: texts in `messages/`, `docs/brand.md`'s
palette, axe-clean pages. Concepts, equations and sources:
`references/concepts.md` (Filament, SMPL/STAR, skinning, implicit surfaces, mesh processing, rendering extras, motion,
phone performance, pitfalls); read only the section you need.

## Pipeline (one file each)
1. **Rig** (`rig.js`): SMPL's 24 joints plus spring chains (cape, hair, scarf tails, sprout). `baseJoints()` is the
   mean shape; `jointsFor(beta)` moves joints analytically per shape coefficient; `radialFor` widens bones.
   Big heads: design the head at 1:1 and draw it `HEAD_SCALE` larger about the head joint (`toHeadWorld`); wrap every
   head SDF with `scaled()`, map head prims' bounding spheres, and scale mesh bounds, props and colliders the same way.
2. **Shapes** (`body.js`): SDF primitives (`sphere`, `cone`, `ellipsoid`, `box`, `tube` from béziers) joined with
   `smin`/`smax`; register each primitive to its bone with `P(bone, prim)` so skin weights can find it. Clothes are
   shells (`|d| - t`) of an inflated body, cut by planes. Colour with a per-vertex function (blush, lips).
3. **Mesh** (`gen.js`): narrow-band surface nets per part with its own cell size (face finer than boots); cull inner
   shells hidden under clothes; per-bone distance weights, Laplacian-smoothed, top 4, normalised; shape blend shapes
   per beta from bone-segment mapping; a joint regressor (vertex rings) so joints follow the shape; AO baked from an
   SDF grid into a vertex attribute. Thin cloth (scarf tails, capes) is built as an explicit strip or flattened tube
   with real thickness, not an SDF.
4. **Pack** (`build-data.mjs`): generate in Node at build time, quantise and delta-encode, gzip, base64 into the HTML.
   Decode with `atob`/`Uint8Array.fromBase64` and `DecompressionStream`, never `fetch('data:')` (Artifact CSP).
5. **Render** (`main.js` + vela's `materials.js`): `filament({...})` maps Filament parameters onto
   `MeshPhysicalMaterial` (reflectance → ior via f0 = 0.16·r²), injects Filament's subsurface wrap term and specular
   occlusion from the baked AO. Physical camera (EV100, exposure = 1/(1.2·2^EV100)), sun in lux, sky in nits,
   pre-exposed; Neutral tone mapping; PMREM environment from a procedural sky with softboxes.
   Velvet and other fabrics use Filament's **cloth** model (`cloth: { subsurfaceColor }`): no specular lobe
   (`specularIntensity = 0`), three's Charlie + Neubelt sheen, diffuse wrapped (w = 0.5) and tinted by the subsurface
   colour. Surface detail without UVs: `grain: { kind: 'wood' | 'leather' | 'pores', depth, scale, color, rough }`
   samples noise at the bind-space `position` (stable under skinning) and bends the normal with screen-space
   derivatives; `depth` is metres of relief, so keep it around 1e-4 to 6e-4. Light presets (golden hour, day, studio)
   set sun lux, colour temperature (Kelvin), sky nits and the camera together; the Filament tab in the lab exposes
   every lit and cloth parameter per material for live tuning.
6. **Expressions** (`examples/vela/src/face.js`): Apple ARKit's 52 blendshapes as deformation fields in the head's design
   space (jaw rotation about a hinge, lip bands either side of the mouth seam, gaussian pads for corners, cheeks,
   brows and nose), turned into morph targets in the page; only the `face` part of the head (split off at build time)
   and the lashes carry them. The lips are a real cut: triangles crossing the seam go, the cut vertices snap onto it,
   and a back-faced mouth bag (its near wall is culled where it pokes out), teeth and a tongue sit behind. Eyes close
   by squashing the eyeball towards its lower edge while the lash line travels the same distance (`LID_TRAVEL`).
   Lip sync: the 15 Oculus visemes are ARKit mixes; Swedish text → visemes by grapheme rules, eased in and out,
   resynced on `speechSynthesis` word boundaries. Stills: `?expr=happy`, `?viseme=aa`, `&noblink=1`.
7. **Motion**: poses as axis-angle per joint, squash and stretch on the root, VRM-style verlet spring bones with
   sphere colliders on a fixed step (scale colliders with the head).
7. **Build and check**: `node build-data.mjs && node build.mjs && node shot.mjs "?view=face" face` (SwiftShader).
   Always render fresh shots with explicit names before a review; stale PNGs fool the reviewer.

## Review loop
Never look at renders yourself (CLAUDE.md): send them to the owner and hand them to an art-director subagent with the
list of last round's problems, asking fixed / better / still bad for each. Typical first-round faults: head too small
for the intended proportion, eyes clipped by cheeks (push eye centres forward), props floating off surfaces, thin
cloth as paper slabs, clothes clipping at the armholes, transmission lenses that read as holes (use an opaque glossy
lens), a dull background.

## Pitfalls learnt in the labs
- three r187: `PCFSoftShadowMap` is gone (PCF + `radius`); `iridescenceThicknessRange` became
  `iridescenceThicknessMinimum/Maximum`; anisotropy needs a `tangent` attribute (hair: cross(normal, strand)).
- Surface nets winding: check one quad's normal against the SDF gradient; flip the quad order if inverted.
- Bounding-sphere culling in unions (`U`, `lowerBound`) is what makes generation take seconds, not minutes.
- Extra joints' index checks: `i >= 0 && i < NS`, or rest poses silently break.
- `examples/` is outside ESLint and Prettier (`.claude/` is ignored); keep it plain modern JS anyway.
- SMPL data itself is non-commercial: the labs only borrow its joint layout and the idea of betas, never its data.

## Expressions: how to extend
- A new ARKit-style shape: add a field to `fields()` in `face.js` returning a design-space delta per vertex (or
  `null`); use the helpers (`lipU`/`lipL` either side of the seam, `corner`, `skin`, `brow`, `jawW`, `lid`) and keep
  every field zero outside `inFaceRegion`, or the face/head split shows a seam. Parts: `face`, `lashes`, `bag`,
  `teethUpper`, `teethLower`, `tongue`; teeth and tongue follow only the jaw.
- A preset or viseme is just an ARKit mix (`EXPRESSIONS`, `VISEMES`).
- Eyes are not morphs: the page squashes the eyeball between the build-time rims (`rimTop`/`rimBot`, where the
  eyeball leaves the face) and moves the upper lash line the same distance (`LID_CLOSE`).
- Debug: `?debug=1` puts `window.velaDebug` (expr weights, meshes, eyes) on the page for Playwright probes; render
  stills with `?view=face&noblink=1&expr=<preset>` or `&viseme=<v>`, always as fresh, named shots.
- Open issues: the blink and the happy squint (lash gap `LASH_GAP`) still need a review round; eyeWide hardly widens
  the eye; the aa mouth is boxy at the corners; lower teeth barely show.

## Show and save
Publish `dist/<name>.html` as an Artifact (publish_files), send the owner the link and the shots (never read them
yourself). To keep a lab, copy its sources into `examples/<name>/`, run `scripts/check-q.sh` and open a PR (merge only
when the owner asks).
