# 0004 – Plain three.js for the world

Date: 2026-12-15. Status: accepted (the owner, in `/grill-with-docs` for roadmap item 6).

## Context
Everroom becomes a 3D world in the browser (roadmap milestone 2), played on a phone and built from a phone: there is
no desktop editor and no modelling tool in the loop. The fox host on the home page already uses `three` 0.187.0
(pinned). Caralune, the owner's other project, uses plain three.js from a phone and taught a few things: keep
movement and camera as pure logic outside three.js, cap the pixel ratio, have quality levels. It also shows what to
avoid: a heavy post-processing chain, model files, a phone budget never measured on a phone, and no reduced motion.

## Decision
- **Plain three.js**, pinned (today 0.187.0), loaded only when a guest taps *Step inside* on the website, inside one
  Svelte component that owns the canvas and disposes everything when it goes.
- Not Threlte (one more dependency and a second way to write scenes), not Babylon.js or PlayCanvas (heavier, and an
  editor-centred workflow).
- Movement, camera, seating and presence state are pure TypeScript in `src/lib/`, tested with Vitest without WebGL;
  three.js only draws them.
- Everything is built in code from simple shapes (skill `character-3d`); no model files, no image models.
- No post-processing passes. Pixel ratio capped (2 at most, lower on the low quality level), quality steps down by
  itself when the frame rate drops, motion off under `prefers-reduced-motion`.
- Budget (sharpened by ADR 0007: 60 fps, about 150k triangles, one real light): the world's code at most about 250 KB compressed, a steady 30 fps on a mid-range phone; both checked in
  `scripts/check-q.sh` (size) and on a real phone by the owner (frame rate).

## Consequences
- The canvas is invisible to axe and screen readers, so every action in the world also exists in a plain 2D view
  (`docs/specs/world.md`).
- If WebGPU or another engine is needed later, only the drawing layer changes; the pure logic stays.
