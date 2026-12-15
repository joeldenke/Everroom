---
name: character-3d
description: Builds a stylised 3D character in code (three.js, simple shapes, no model files, no image models) as a page the owner can turn on a phone. Use when asked to draw, model or try a 3D character, mascot or creature, or to change the fox host.
---

# 3D character in code

A character built from spheres, capsules, cones and tori in one HTML page, lit by one warm lamp, idling, and
published as an Artifact. `examples/fox.html` is the reference: read it first and start from a copy, keeping its
helpers (`add`, `painted`, `arm`), light rig and render loop. The quality comes from the proportions, the look loop
and the fault list below, not from clever geometry.

## Order of work
1. **Write the character down first**, in five lines: who it is (from `docs/brand.md`), three things it wears or
   holds, its palette (brand colours plus at most two fur or skin colours), its idle and one action.
2. **Block the body** from the feet up, in metres, facing +Z, feet on y = 0. Then head, face, ears, then clothes
   and props, then the room, then motion. Look after each of those stages (step 4), not only at the end.
3. **Publish** with the artifact tools; the page loads three.js through the import map exactly as in the example.
4. **Look loop, never skipped:** in a scratch folder run `npm i three`, then
   `node <skill>/scripts/shot.cjs page.html '#wave'`, shrink with `python3 scripts/ai_image.py`, and read the
   picture. Go down the fault list, fix, render again. Two clean rounds before publishing. Say plainly that a
   phone has not been tried.

## Proportions (chibi: about 2.3 heads tall)
| Part | Shape | Size and place (fox, 1.5 m with ears) |
|---|---|---|
| Legs | capsule r 0.085, length 0.2 | x ±0.13, y 0.22; short, a quarter of the height at most |
| Feet | sphere scaled 0.105 × 0.07 × 0.17 | pushed 0.06 forward so the toes show |
| Torso | sphere scaled 0.33 × 0.40 × 0.29 | centre y 0.64; a hem torus hides the join to the legs |
| Head | sphere scaled 0.33 × 0.285 × 0.30 | centre y 1.2; as wide as the torso, a little flat |
| Eyes | sphere scaled 0.04 × 0.05 × 0.03 | x ±0.125, just above the head's middle, wide apart; white glint up left |
| Muzzle | two small ellipsoids, a nose ball, a half torus smile | low on the face, sticking out 0.1 |
| Ears | cone r 0.115 h 0.32, flattened z 0.6 | leaning 0.3 rad outward; inner cone and a dark tip |
| Arms | capsule r 0.072, length 0.24, a paw ball | hung from a shoulder pivot group at y 0.9, x ±0.3 |

Big head, big wide-set eyes, tiny hands and feet, no neck. Every part overlaps its neighbour by a third so there
are no gaps from any angle. Use 48 or more segments on spheres; never flat shading.

## Craft rules
- **Pivots:** anything that moves (head, each arm, tail, each ear) is a `Group` at its joint with the mesh offset
  inside it. Animate the group's rotation only.
- **Two-colour fur** is one sphere with vertex colours (`painted`): a function of the unit-sphere point returns
  below 0 for fur and above 0 for the second colour, blended over ±0.03. The fox mask is cream below the eye line
  with an orange wedge down the nose; a wavy edge (`sin` of the angle) makes a tail tip look like fur.
- **Materials:** `MeshStandardMaterial`, roughness 0.8 to 0.95 for fur and cloth, 0.25 for eyes, 0.5 for glazed
  things. Colours from the brand palette; nothing metallic, no textures.
- **Light:** one warm `PointLight` (lamplight, casting soft shadows) up and to one side in front, a
  `HemisphereLight` so the shadow side is not black, a cool `DirectionalLight` from behind for the rim, a weak
  warm fill from the front. ACES tone mapping, night background with fog.
- **Stage:** a round floor, one rug or ring under the feet, the light's own lamp, and behind the character the
  moss wall shaped like the mark's arch with the night window. The orchid always stands on its sill
  (`docs/brand.md`): keep the example's `bloom3d`, whose petals are the mark's own curves extruded and leaned.
  Nothing else competes.
- **Colour under the lamp:** warm light turns orchid pink into coral. Shift the base colour toward violet and add a
  little emissive in the true brand colour (see `petalMat`), then check the hue in a render.
- **Camera views:** a button may glide the camera to a detail (`views`); place it so the character's ears and tail
  are not between the camera and the detail, and wait for the glide to finish before judging the screenshot.
- **Motion:** slow sines at different speeds on different parts (breath 1.7, head 0.5 to 0.9, tail 1.3), a blink
  every few seconds, one rare ear twitch, one action on a button that eases in and out. All of it off under
  `prefers-reduced-motion`.
- **Page:** drag to turn (`OrbitControls`, no pan, polar angle stopped above the floor, slow auto-rotate until
  touched), a title, one button of at least 48 px, fov widened in portrait.

## Fault list (check every render)
- A held prop is tilted because its parent arm is rotated: pose the arm, then `fox.updateMatrixWorld(true)`,
  `torso.attach(prop)` and set the prop upright.
- Speckled or striped surfaces where two shapes share a surface (ear and ear tip): make the outer one clearly
  larger.
- The lamp or its shade cuts into the frame or the title: raise it out of view and raise the intensity.
- A face in full shadow: turn the lamp toward the front or raise the hemisphere light.
- Floating feet, a gap at neck or hip, limbs that leave the body in the action pose.
- Eyes too small, too close or too high read as an adult or as uncanny; move them down and apart.
- Console errors in the script's output: fix before looking at anything else.

## Not this skill
A character that ships in the product (the 3D world on the roadmap) needs a spec and the usual design step first;
this skill makes the look test and the starting shapes.
