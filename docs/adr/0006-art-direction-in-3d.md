# 0006 – Art direction in 3D: a drawing given depth

Date: 2026-12-15. Status: superseded by ADR 0007 (realistic light and materials), the same day.

## Context
`docs/brand.md` asks for old-fashioned, cosy and rooted in nature: warm wood, paper, lamplight, plants, thin ink
lines, one warm light source, no neon, gradients or glassy tech. The world is built from a phone, in code, and must
run on a mid-range phone. Options were soft shading with ink outlines, flat-shaded low poly, or painted textures.

## Decision
- **Soft, matte shading with thin ink outlines**: the drawn pictures of `docs/brand.md` given depth. Outlines come
  from back-faced shells (no post-processing, ADR 0004). Low poly counts, rounded shapes like worn wood.
- **Only the brand palette**: linen, bark, moss, wood, orchid (one accent per view: the open door, a free chair),
  lamplight. No textures beyond flat colour and vertex colour; no image files.
- **One warm light**: greenhouse daylight by day, the lamp and the window after sunset. Day and night follow the
  guest's own clock; night is the same room after sunset, not a dark theme.
- **The orchid stands in the window** of every café, the mark's bloom given depth.
- **Guests are animals** built in code (fox, badger, hare, owl, …), each with a scarf in a chosen colour; no ranks,
  badges or things to earn. The fox host (`src/lib/fox/`) is the reference for proportions and finish.
- **Motion is slow and small**: steam, a flickering lamp, a leaf. Off under reduced motion. Sound is off until the
  guest turns it on (rain on the window, the kettle, a fire); no music that pulls attention.

## Consequences
- Every new object is drawn in code with skill `character-3d` in this palette, and reviewed against this ADR.
- The fox on the home page gets the ink outline when the café is built (roadmap item 7).
