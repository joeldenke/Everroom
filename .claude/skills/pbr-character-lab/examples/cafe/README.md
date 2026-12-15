# Café – PBR study

The look study behind ADR 0007: a full-size Everroom café (about 12 × 9 × 3.6 m) built entirely in code with
Filament's material model on three.js. No model files, no image files.

- **Room and furniture** (`src/room.js`, `src/furniture.js`, `src/bar.js`, `src/decor.js`): American oak floor,
  wainscot and coffered ceiling, velvet curtains with pleats and tie-backs, sofas and armchairs, bentwood chairs,
  the coffee bar with marble top, brass foot rail, lever espresso machine, grinder and back bar, paintings made in
  code, plants and the orchid in the window. Shared helpers in `src/kit.js`.
- **Materials** (`src/materials.js`): Filament's lit and cloth models; grain for wood, leather and plaster.
- **Light** (`src/scene.js`, `src/main.js`): lanterns, sconces and window light baked per vertex at load with
  occlusion; one real light plus the environment at runtime; evening and day presets; shadows rendered once.
- **Performance:** about 150k triangles, adaptive pixel ratio (Auto/Låg/Medel/Hög), render on demand. 673 KB,
  173 KB with gzip. 60 fps on the owner's phone (v2); the first version (ten real lights, 583k triangles) was far too
  slow.

## Build

```sh
D=/tmp/lab/cafe; mkdir -p $D && cp -r .claude/skills/pbr-character-lab/examples/cafe/. $D && cd $D
npm i
node build.mjs                 # dist/everroom-cafe.html
./shots.sh                     # headless shots (SwiftShader) into shots/
node bench.mjs                 # ms per frame, draw calls, triangles at the start view
```

Published as https://claude.ai/artifact/LpSd5BGYhZ6RtKu8YnXYcf.

Open issues: velvet armchairs a little bulky with weak sheen, the evening strongly amber, a heavy oak ceiling by day,
the mirror and metal reflections captured from one point, the orchid small in the window view.
