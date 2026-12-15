# Vela – PBR lab

A look-dev experiment outside the game: a character built entirely in code and rendered with physically based
materials. It does **not** follow the art bible (the game is toon-shaded, no PBR realism) and nothing in `src/`
uses it.

- **Body (SMPL-style):** the 24 SMPL joints, shape coefficients β as linear blend shapes (`deriveShape` in
  `src/gen.js`), joints regressed from the shaped mesh, linear blend skinning on the GPU, spring chains for the cape
  and ponytail.
- **Geometry:** signed distance fields (`src/body.js`, `src/sdf.js`) → narrow-band surface nets (`src/nets.js`) →
  skin weights, baked AO; packed at build time into a gzip blob.
- **Materials (Filament's lit model):** `src/materials.js` maps base colour, metallic, roughness, reflectance,
  clear coat, sheen, anisotropy, iridescence and transmission onto `MeshPhysicalMaterial`, and adds Filament's
  subsurface term and specular occlusion. Lights are in lux and cd/m², pre-exposed from aperture, shutter and ISO.
- **Expressions (ARKit):** `src/face.js` holds all 52 ARKit blendshapes as deformation fields, eight expression
  presets, the 15 visemes and a Swedish text → viseme timeline; the Uttryck tab plays lip sync (with the browser's
  Swedish voice when there is one). Stills: `?view=face&expr=happy&noblink=1`, `?view=face&viseme=aa`.

## Build

```sh
cd /tmp/lab/vela  # a copy of examples/vela, see SKILL.md
node build-data.mjs   # ~10 s: SDF → meshes → data.json + data.bin.gz
node build.mjs        # bundles three.js and the data into dist/vela.html (~6 MB)
node shot.mjs "?view=face" face   # optional: headless screenshot to shots/face.png
```

Published as https://claude.ai/artifact/Q74QfvUPNkAE4aZL8J1gxZ. Query options: `view=full|face|back|staff`,
`pose=idle|hero|walk|wave|A|T`, `mode=baseColor|roughness|metallic|normal|ao|weights`, `betas=0,0,1,…`.
