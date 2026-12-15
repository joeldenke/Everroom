# Research brief: procedural characters in three.js r187 (phones)

Scope: rendering, building, skinning and animating characters made in code, for a three.js r187 WebGL2 game on phones.
API facts marked (r187) were checked against `node_modules/three@0.187.0` and `meshoptimizer@1.3.0`.

---

## 1. Filament PBR: what three.js already does, and what to copy
Sources: https://google.github.io/filament/Filament.html (source: github.com/google/filament/blob/main/docs/Filament.md.html),
https://google.github.io/filament/main/materials.html

**Standard model** (Cook-Torrance specular + diffuse), with α = roughness² (perceptual roughness squared):
- D (GGX/Trowbridge-Reitz): `D = α² / (π · ((n·h)²(α²−1)+1)²)`. In fp16 use `1−(n·h)² = |n×h|²` (Filament listing).
- V (Smith height-correlated): `V = 0.5 / (NoL·sqrt(NoV²(1−α²)+α²) + NoV·sqrt(NoL²(1−α²)+α²))`.
  Fast form: `0.5 / mix(2·NoL·NoV, NoL+NoV, α)`.
- F (Schlick): `F = f0 + (f90−f0)(1−v·h)^5`, f90 = 1.
- Diffuse: Lambert `σ/π` (Filament's default, cheap). Burley/Disney:
  `fd = σ/π · F_S(NoL,f90)·F_S(NoV,f90)`, `f90 = 0.5 + 2·α·(LoH)²`. Burley's gain is small; Lambert on phones.
- `f_r = D·V·F` (V already contains the 1/(4·NoL·NoV)).

**Parametrisation (metallic workflow)**
- `diffuseColor = (1−metallic)·baseColor`; `f0 = 0.16·reflectance²·(1−metallic) + baseColor·metallic`.
- reflectance 0.5 → f0 = 0.04 (IOR 1.5, most dielectrics). Skin ≈ 0.35 (f0 ≈ 0.028); water 0.35; gems 0.7–1.
- Clamp perceptual roughness ≥ ~0.045 (fp16; Filament `MIN_PERCEPTUAL_ROUGHNESS`); three clamps internally too.
- Metallic should be 0 or 1; values between only at blended transitions (rust, dirt).

**Energy compensation (multiscattering)**: single-scatter GGX loses energy at high roughness. Kulla-Conty scaled lobe:
`energyCompensation = 1 + f0·(1/dfg.y − 1)`, `Fr *= energyCompensation` (dfg.y from the DFG LUT). three.js applies
Fdez-Agüera multiscattering (`computeMultiscattering`) to the environment (IBL) term only, not to punctual lights.

**Clear coat**: second isotropic GGX lobe, f0 = 0.04 (IOR 1.5), Kelemen visibility `V = 0.25/(LoH²)`,
`Fc = F_Schlick(0.04, 1, LoH)·clearCoat`; base attenuated: `color = (Fd + Fr·(1−Fc))·(1−Fc) + Fc·Dc·Vc`.
Base f0 should be recomputed for a coat-to-material interface (Filament does). Use: varnish, lacquered armour,
glossy eyes/shell, wet look. three: `MeshPhysicalMaterial.clearcoat`, `clearcoatRoughness`, `clearcoatNormalMap`.

**Anisotropy**: `at = max(α·(1+aniso), 0.001)`, `ab = max(α·(1−aniso), 0.001)`;
`D_aniso = 1/(π·at·ab) · 1/((t·h)²/at² + (b·h)²/ab² + (n·h)²)²` and a matching anisotropic height-correlated V.
Needs tangents. Use: brushed metal, hair cards, satin. three: `anisotropy` (0..1), `anisotropyRotation`,
`anisotropyMap` (RG = direction, B = strength); requires a `tangent` attribute or it derives from UV derivatives.

**Cloth / sheen (Charlie)**: Estevez-Kulla "Charlie" NDF
`D = (2 + 1/α)·sin(θh)^(1/α) / (2π)` (clamp sin²θh ≥ 2^-7 for fp16), Neubelt visibility
`V = 1/(4(NoL+NoV−NoL·NoV))`, no Fresnel; optional `subsurfaceColor` wrap diffuse. three: `sheen`, `sheenColor`,
`sheenRoughness` (uses `D_Charlie`, `V_Neubelt`, r187). Use: fur fluff, velvet, peach-fuzz on stylised skin (low sheen).

**Subsurface model (Filament `shadingModel: subsurface`)**: cheap wrap diffuse + forward scattering term:
`scatter = pow(saturate(dot(v,−l)), subsurfacePower)·(1−thickness)`, wrapped `NoL' = saturate((NoL + w)/(1+w)²)`
energy-conserving wrap; adds `subsurfaceColor·scatter`. Params `thickness`, `subsurfacePower`, `subsurfaceColor`.
Not in three; port via `onBeforeCompile` patching `RE_Direct` (see §6).

**Specular occlusion** (Lagarde, used by Filament):
`so = saturate(pow(NoV + ao, exp2(−16·roughness − 1)) − 1 + ao)`; multiply the specular IBL by `so`. three applies
`aoMap` to diffuse IBL and a similar term to specular (`computeSpecularOcclusion`) only when `aoMap` is set: for
procedural characters bake a vertex-AO or ao texture, otherwise armpits/mouth glow under an environment map.

**Physical camera**:
`EV100 = log2(N²/t · 100/S)`; from average luminance `EV100 = log2(L·S/K)` with K = 12.5;
`exposure = 1 / (1.2 · 2^EV100)` (L_max = 1.2·2^EV100 for saturation-based speed, q = 0.65); exposure compensation
`EV100' = EV100 − EC`. Typical EV100: bright sun 15, overcast 12, indoor 7–8, night 0 to −2.
In three: `renderer.toneMappingExposure = 1/(1.2·2^EV100)` (with ACES/AgX/Neutral tone mapping) if lights are in
physical units.

**Light units**: directional = illuminance lux (sun 100 000+ lx, overcast sky 1 000–20 000 lx); point/spot = luminous
power lumens (bulb ~800 lm) converted to intensity in candela `I = Φ/(4π)` (point) or `Φ/π` (spot, Filament's
decoupled option); area/emissive = luminance nits (cd/m²); `L_out = f(v,l)·E·NoL` for directional,
`f·I/d²·NoL` for punctual. three (since r155): PointLight/SpotLight `intensity` in candela, `.power` in lumens,
`decay = 2`; RectAreaLight in nits; DirectionalLight/Hemisphere/Ambient intensity treated as illuminance-like.
Mobile advice: keep artist-scale numbers (sun ≈ 2–5, exposure ≈ 1) unless you also pre-expose (below).

**Pre-exposure**: multiply light intensities by `exposure` on the CPU (in highp) before upload, so shader values stay
near 0..~10 and fit fp16 (max 65504, ~3 significant digits). Filament: `computePreExposedIntensity(intensity,exposure)`.
In three: scale `light.intensity`, `scene.environmentIntensity` and emissive by the exposure yourself, leave
`toneMappingExposure = 1`. Required if you ever put 100 000 lx in a mediump path or an RGBA16F target.

---

## 2. SMPL / SMPL-X / STAR (parametric bodies)
Source: https://smpl.is.tue.mpg.de/ , https://smpl-x.is.tue.mpg.de/ , https://star.is.tue.mpg.de/

- **SMPL** (Loper et al. 2015): 6 890 verts, 13 776 tris, 24 joints (23 + root), ≤4 weights/vertex.
  `T(β,θ) = T̄ + B_S(β) + B_P(θ)`; `B_S = Σ βₙ·Sₙ` (10 shape PCs, PCA of scans);
  `B_P = Σ (R_k(θ) − R_k(θ*))·P_k` over 23 joints × 9 rotation-matrix elements = 207 pose blend shapes (pose
  correctives, linear in rotation-matrix entries relative to rest).
  Joints: `J(β) = 𝒥·(T̄ + B_S(β))` (sparse joint regressor, joints follow the shape).
  Final: `M(β,θ) = LBS(T(β,θ), J(β), θ, 𝒲)`.
- **SMPL-X** (2019): 10 475 verts, 54 joints (body + jaw + eyes + MANO hands), FLAME face, 10–300 shape, 10
  expression comps, PCA hand pose. **STAR** (2020): same topology as SMPL, sparse/local pose correctives (each joint
  affects only learned regions, 20% params of SMPL), corrective depends on pose and β₂ (BMI); up to 300 shape comps.
- **Licence**: model files require registration and are free for non-commercial research only; commercial use needs a
  licence (Meshcapade). Never ship SMPL/SMPL-X/STAR data or derived meshes in a game. Copy the *idea* only.
- **For procedural characters**: build the same structure yourself: a rest mesh T̄, a few hand-authored shape
  deltas (height, girth, head size → morph targets or code), joints derived from mesh (centroid of tagged vertex
  loops = your own regressor), LBS, and a handful of pose correctives (elbow, knee, shoulder) driven by joint angle.

---

## 3. Skinning
Sources: https://www.cs.utah.edu/~ladislav/kavan07skinning/kavan07skinning.html (DQS),
https://www.cs.utah.edu/~ladislav/dionne13geodesic/dionne13geodesic.html , Baran & Popović "Pinocchio" (SIGGRAPH 2007).

- **LBS**: `v' = Σ wᵢ · Mᵢ · Bᵢ⁻¹ · v` (Mᵢ bone world, Bᵢ⁻¹ inverse bind). Artefacts: **candy wrapper** (twist 180°
  around bone axis collapses to a point), **volume loss/collapse** at elbows/knees/shoulders, and blending
  matrices is not a rigid transform.
- **Dual quaternion skinning (DQS)**: blend unit dual quats `q̂ = Σ wᵢ q̂ᵢ / ‖Σ wᵢ q̂ᵢ‖` (flip sign to the
  hemisphere of the first). Fixes candy wrapper and most volume loss, but **bulges** at bends and can't do scale.
  Hybrid (blend LBS/DQS per vertex) is common. three r187 has **no DQS**; implement by `onBeforeCompile` replacing
  `skinning_vertex` and uploading dual quats in a DataTexture (2 vec4 per bone). Usually not worth it on phones:
  extra twist bones (forearm, upper arm split 50/50) fix candy wrapper with plain LBS.
- **Corrective blend shapes**: morph target weighted by a joint angle (pose-space deformation), e.g.
  `w = smoothstep(60°,140°, elbowAngle)`. In three: `mesh.morphTargetInfluences[i] = w` each frame (morphs are
  applied before skinning, in bind space, which is what correctives need).
- **Weight generation in code**:
  - *Bone glow / envelope*: `w ∝ 1/dist(v, boneSegment)^k` (k≈2–4), keep top 4, normalise. Fast, leaks across gaps
    (arm weights on torso). Fine for simple stylised shapes built from known parts.
  - *Heat diffusion* (Pinocchio, Blender "automatic weights"): solve `(−Δ + H)·wᵢ = H·pᵢ`, Δ = cotangent Laplacian,
    H = diag of 1/d² to nearest visible bone, pᵢ = 1 if bone i is nearest. Needs a manifold mesh and sparse solver
    (offline/worker). Smooth and respects shape.
  - *Geodesic voxel binding* (Dionne & de Lasa 2013): voxelise the mesh, geodesic distance through solid voxels from
    each bone, `w ∝ (1/d)^falloff`. Robust on non-manifold, multi-part meshes; game-industry standard (Maya).
  - *Best for code-built characters*: you know which part each vertex came from. Weight by construction: rigid parts get
    weight 1 to their bone; blend only in a band around each joint (smoothstep along bone axis), then optionally
    smooth with a few Laplacian iterations. Always cap at 4 influences, renormalise, quantise to 8-bit.
- three: `SkinnedMesh`, `Skeleton(bones, boneInverses)`, `skinIndex`/`skinWeight` attributes (4 per vertex),
  `mesh.bind(skeleton)`; `normalizeSkinWeights()`. Bone matrices live in a float `boneTexture`.

---

## 4. Implicit surfaces → mesh
Sources: https://iquilezles.org/articles/distfunctions/ , https://iquilezles.org/articles/smin/ ,
https://0fps.net/2012/07/12/smooth-voxel-terrain-part-2/ , Ju et al. "Dual Contouring of Hermite Data" (2002).

- **SDF primitives** (iq): sphere `|p|−r`; capsule `|p − a − clamp(dot(p−a,b−a)/|b−a|²,0,1)(b−a)| − r`;
  round cone, ellipsoid (approx `k0·(k0−1)/k1`, not exact), rounded box `|max(q,0)| + min(max(q),0) − r`.
- **Smooth min** (blend limbs into torso): polynomial `h = max(k−|a−b|,0)/k; min(a,b) − h²·k/4`;
  cubic `h³·k/6`; exponential `−k·log2(2^(−a/k)+2^(−b/k))`. k in world units ≈ blend radius. Smooth union of
  colour: mix colours with the same h. Smooth subtraction `−smin(−a, b)` for eye sockets/mouth.
- **Marching cubes**: per cell, 8 corner signs → 256-case table → triangles; vertices on edges by linear
  interpolation. Simple, many slivers, chamfers sharp edges, ambiguous cases (use a fixed table, e.g. Lorensen +
  Lewiner). three has `examples/jsm/objects/MarchingCubes.js` (metaballs, CPU, fixed grid): good for prototypes,
  not for final meshes.
- **Surface nets** (naive): one vertex per sign-changing cell at the mean of edge crossings, quads per crossing edge.
  ~3× fewer triangles than MC, better shaped, smooth. **Default choice for organic characters.**
- **Dual contouring**: one vertex per cell solving a QEF from edge crossings + normals (Hermite data); keeps sharp
  edges/corners (armour, horns, teeth). Needs SDF gradients; clamp the vertex to its cell (or mass point bias) to
  avoid spikes; can produce non-manifold output.
- **Narrow band**: evaluate the SDF coarsely (e.g. 8³ blocks), skip blocks where |d| > block diagonal, refine only
  near the surface; or use bounding volumes per primitive so each sample evaluates only nearby primitives.
  Character at 128³ is 2 M samples; narrow band cuts to ~5–10%.
- Normals: SDF gradient by central/tetrahedral differences (4 evals: iq's tetrahedron trick), better than face normals.
- **Phones**: do it at load in a Web Worker (transfer typed arrays), cache by parameter hash in IndexedDB, then decimate
  (§5). Never mesh per frame. Alternative for silhouettes: build from lathe/tube/capsule geometry directly (cheaper,
  clean topology and UVs), use SDF only for blended junctions.

---

## 5. Mesh processing
Sources: Garland & Heckbert 1997 https://www.cs.cmu.edu/~garland/Papers/quadrics.pdf ,
https://github.com/zeux/meshoptimizer , http://www.mikktspace.com/ , https://github.com/jpcy/xatlas

- **Quadric error metrics**: per vertex Q = Σ planes `K_p = p·pᵀ` (p = [a,b,c,d]); edge cost `vᵀ(Q₁+Q₂)v` at the
  optimal v (solve 3×3) ; collapse cheapest edge from a heap, update. Add attribute (UV, normal) quadrics and border
  penalties to keep seams.
- **meshoptimizer** (npm `meshoptimizer`, v1.3 here; also vendored in three as `examples/jsm/libs/meshopt_*.module.js`):
  - `await MeshoptSimplifier.ready; const [idx, err] = MeshoptSimplifier.simplify(indices, positions, 3, targetIndexCount, targetError, ['LockBorder'])`
  - `simplifyWithAttributes(indices, pos, 3, attrs, stride, weights, vertexLock, target, error, flags)` keeps normals/UV;
    lock seam/joint vertices with `vertexLock`. `simplifySloppy` for far LODs; `getScale` converts error to world units.
  - Order: weld (`mergeVertices`) → simplify → `MeshoptEncoder.reorderMesh(indices, true, false)` (vertex cache +
    fetch order in the JS API; C++ has separate `optimizeVertexCache`/`optimizeOverdraw`/`optimizeVertexFetch`).
  - Quantisation: positions to 16-bit (KHR_mesh_quantization), normals oct-encoded 8-bit, UV 16-bit; `encodeFilterOct`,
    `encodeFilterQuat` (bone rotations), `encodeFilterExp`. gltfpack does all of it offline.
- three alternative: `SimplifyModifier` (Melax, slow, quality lower) — prefer meshoptimizer.
- **LOD**: `THREE.LOD` with `addLevel(mesh, distance, hysteresis)`; for skinned meshes all levels share one Skeleton.
  Typical: LOD0 8–15k tris (hero, close camera), LOD1 50%, LOD2 15%. Also lower bones (drop finger bones) at LOD2.
- **Normals**: `computeVertexNormals()` (area-weighted); split by angle with `toCreasedNormals(geom, creaseAngle)`
  (BufferGeometryUtils) for hard edges. For skinned/morphed meshes supply morph normals too.
- **Tangents**: MikkTSpace is the standard that baked normal maps assume. three:
  `import * as MikkTSpace from 'three/addons/libs/mikktspace.module.js'; await MikkTSpace.ready;
  computeMikkTSpaceTangents(geometry, MikkTSpace)` (BufferGeometryUtils, needs non-indexed or unindexed-safe).
  `geometry.computeTangents()` is the cheaper non-Mikk version.
- **UV unwrap in code**: xatlas (C++, WASM ports `xatlas-three`, `xatlasjs`) for chart segmentation + packing.
  three r187 ships its own `unwrapUVs(root, {attribute:'uv1', mode:'lightmap'|'normal', resolution, padding, texelsPerUnit})`
  in `three/addons/utils/unwrapUVs.js` (LSCM charts + packing; not xatlas). For procedural parts, analytic UVs per
  primitive (cylindrical for limbs, spherical for head, planar for faces) are cheaper and seam-predictable.
- **Baking** (normal/AO from high to low): in browser, render to a render target in UV space: vertex shader outputs
  `gl_Position = vec4(uv*2−1, 0, 1)`, fragment writes world normal/position; AO by ray casting against a BVH
  (`three-mesh-bvh`) per texel in a worker or by GPU hemisphere sampling; dilate gutters by ≥4 px. Cheaper for
  stylised characters: per-vertex AO (ray cast N=32 per vertex once, store in vertex colour/attribute).

---

## 6. Character rendering extras
Sources: Penner "Pre-integrated skin shading" (GPU Pro 2), Jimenez "Separable SSS" http://www.iryoku.com/separable-sss/ ,
Kajiya-Kay 1989, Marschner et al. 2003, Scheuermann "Hair rendering and shading" (GDC 2004), Jimenez "Next-gen
character rendering" (GDC 2013), https://threejs.org/docs/#api/en/materials/MeshPhysicalMaterial

- **Skin**:
  - *Pre-integrated*: diffuse from a 2D LUT `lut(NoL·0.5+0.5, curvature)` where curvature `= |∂N|/|∂P|`
    (`length(fwidth(N))/length(fwidth(P))`, or baked per vertex). One texture fetch, best phone choice.
  - *Wrap lighting* (cheapest): `max(0,(NoL+w)/(1+w))` per channel with larger w for red (≈0.5) than blue (≈0.2).
  - *Screen-space SSS* (Jimenez): separable blur of diffuse irradiance in screen space with a skin profile, 2 extra
    full-screen passes + stencil; too costly for most phones.
  - Plus: specular f0 0.028, two-lobe GGX (rough 0.75 + 0.3) optional, sheen for peach fuzz, transmission via thickness map.
  - three: `onBeforeCompile` on `MeshStandardMaterial` replacing `RE_Direct_Physical`'s irradiance with LUT lookup.
- **Hair**:
  - *Kajiya-Kay*: uses tangent T: `diff = sin(T,L)`, `spec = sqrt(1 − (T·H)²)^p`. Scheuermann: two shifted
    highlights (`T' = normalize(T + shift·N)`), primary white, secondary tinted and noisy.
  - *Marschner*: R, TT, TRT lobes with longitudinal Gaussians and azimuthal terms (offline-grade; approximations exist).
  - *Anisotropic GGX on cards*: `MeshPhysicalMaterial({ anisotropy: 0.8, anisotropyRotation })` with tangents along
    strands; alpha-tested cards (`alphaTest` + `alphaToCoverage: true` with MSAA) avoid sorting.
  - Stylised: solid hair shells with a flow-map highlight band (texture or analytic band along UV.v) look good and cost nothing.
- **Eyes**: separate cornea (sphere cap, clearcoat or high-gloss transmission) over the iris/sclera; physically,
  refraction through cornea: `refract(−V, N_cornea, 1/1.336)` then intersect iris plane, offset iris UVs.
  Cheap *parallax iris*: `uv += parallaxScale · height · V_tangent.xy/V_tangent.z` with height from pupil depth.
  Add a fixed catch-light (emissive dot or env reflection), wet line, caruncle, AO in sockets. Avoid real transmission
  on phones (extra pass).
- **Toon over PBR**: compute PBR terms, then quantise: `NoL' = smoothstep(t−ε, t+ε, NoL·shadow)` or a ramp texture
  (`MeshToonMaterial.gradientMap` with `NearestFilter`); keep the specular as a hard-edged GGX threshold and a rim
  `pow(1−NoV, k)·NoL'`. Keep the env-light (IBL) diffuse soft so shadowed areas still read material.
- **Outlines**:
  - *Inverted hull*: second mesh/pass, `side: BackSide`, vertices pushed `pos += normal·width` (in view space, scaled by
    clip w for constant pixel width). Needs smooth normals (store averaged normals in an extra attribute for hard-edged
    meshes). Works with skinning (same skeleton). Costs one extra draw per mesh. three: `OutlineEffect`
    (`examples/jsm/effects/OutlineEffect.js`) wraps the renderer and does it for all materials.
  - *Post edge detection*: Sobel/Roberts on depth + normals (+ object ID) in a full-screen pass; uniform width, catches
    inner creases, but needs a normal pass (MRT or extra render) — one extra scene render on WebGL2 without MRT setup.
    three: `OutlinePass` (selection glow, expensive: several passes), or write your own on `EffectComposer`.
  - Phones: inverted hull on characters only; post edges only if you already have a depth/normal pass.

---

## 7. Game side: motion, animation, formats
Sources: https://github.com/vrm-c/vrm-specification (VRMC_springBone-1.0), https://github.com/pixiv/three-vrm ,
Aristidou & Lasenby "FABRIK" (2011), https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html ,
https://github.com/KhronosGroup/glTF/tree/main/extensions , https://threejs.org/docs/#examples/en/loaders/GLTFLoader

- **Spring bones (VRM)**: per joint, Verlet on the tail position:
  `next = cur + (cur − prev)·(1 − drag) + parentRot·boneAxis·stiffness·dt + gravityDir·gravityPower·dt`;
  then renormalise to bone length, resolve sphere/capsule colliders (push out), set bone rotation from rest axis to
  (next − head). Params: stiffness, dragForce, gravityPower/Dir, hitRadius. Run at fixed step (e.g. 60 Hz) and
  substep on frame spikes; reset on teleport. `@pixiv/three-vrm` implements it for VRM; for own rigs port the
  ~100 lines.
- **Secondary motion** (cheap): critically damped spring per value (`x'' = −2ζω x' − ω²(x − target)`, ζ≈0.5–1),
  applied to ears, tails, antennae, belly; lag of child bones behind root velocity; noise breathing on spine scale.
- **IK**:
  - *Two-bone* (legs, arms): analytic law of cosines: `cos(knee) = (a²+b²−c²)/(2ab)` with c = clamp(|target−hip|,
    |a−b|+ε, a+b−ε); pole vector for knee direction. Exact, O(1): feet on ground, hands on objects.
  - *FABRIK*: alternate backward (place end at target, pull chain) and forward (re-anchor root) passes; converges in
    ~3–10 iterations; easy constraints; good for tails, spines.
  - *CCD*: rotate each joint from end to root to point end effector at target; simple, curls; three:
    `CCDIKSolver` (`examples/jsm/animation/CCDIKSolver.js`, `iks:[{target, effector, links:[{index, rotationMin, rotationMax}]}]`).
  - Run IK after the mixer update, before render; blend IK weight.
- **Root motion**: extract the root bone's horizontal delta from the clip (per frame `Δ = pos(t) − pos(t−dt)`), zero
  it in the clip, apply Δ to the character controller. With procedural animation, drive the opposite way: game
  velocity sets stride frequency and phase (no foot sliding: `cycleRate = speed / strideLength`).
- **Blending / state machines**: three `AnimationMixer`, `AnimationAction.crossFadeTo(other, duration, warp)`,
  `setEffectiveWeight`, additive clips via `AnimationUtils.makeClipAdditive` + `blendMode = AdditiveAnimationBlendMode`;
  1D blend tree (idle↔walk↔run by speed, sync phase via `action.time` ratios or `syncWith`). Keep the state machine
  in pure logic (state, timers, transitions) and map to actions in the scene layer. Procedural clips can be built with
  `new AnimationClip(name, duration, [new QuaternionKeyframeTrack('bone.quaternion', times, values)])`.
- **Squash & stretch**: volume-preserving `scale = (1/√s, s, 1/√s)` on a root/body bone, s from vertical velocity
  or landing impact, eased back with a spring; pivot at feet. Apply on a parent group, not the skeleton root used for IK.
- **glTF 2.0 material extensions** (GLTFLoader r187 supports all of these): KHR_materials_clearcoat, sheen,
  transmission, volume, ior, specular, iridescence, anisotropy, emissive_strength, dispersion, diffuse_roughness,
  unlit; plus KHR_texture_transform, KHR_texture_basisu, KHR_mesh_quantization, KHR_draco_mesh_compression,
  EXT_meshopt_compression / KHR_meshopt_compression, EXT_mesh_gpu_instancing, EXT_texture_webp/avif,
  KHR_lights_punctual, EXT_materials_bump. Mapping to `MeshPhysicalMaterial`: `clearcoat*`, `sheen/sheenColor/
  sheenRoughness`, `transmission`, `thickness/attenuationColor/attenuationDistance`, `ior`,
  `specularIntensity/specularColor`, `iridescence/iridescenceIOR/iridescenceThicknessRange`,
  `anisotropy/anisotropyRotation`, `dispersion`, `diffuseRoughness` (EON Oren-Nayar diffuse). Export from code with
  `GLTFExporter` (supports most of these) to cache generated characters.
- **Compression**: KTX2/Basis Universal textures (`KTX2Loader.setTranscoderPath('…/libs/basis/').detectSupport(renderer)`)
  stay compressed on GPU (ETC1S for colour, UASTC for normal maps); Draco (`DRACOLoader`, best ratio, slow decode,
  no animation data) vs meshopt (`GLTFLoader.setMeshoptDecoder(MeshoptDecoder)`, fast WASM decode, compresses
  animation and morphs too; preferred for characters). For code-built characters these matter only if you cache/ship
  generated GLBs; textures generated at runtime can't be Basis-encoded cheaply (keep them small, or use vertex colour).

---

## 8. Mobile WebGL performance
Sources: https://threejs.org/manual/#en/optimize-lots-of-objects , https://developer.arm.com/documentation/101897/latest/ ,
https://www.khronos.org/opengl/wiki/Type_Qualifier_(GLSL)#Precision_qualifiers , https://discoverthreejs.com/tips-and-tricks/

- **Draw calls**: budget ~100–200 per frame on mid phones. One character = one SkinnedMesh with one material (vertex
  colours or an atlas) where possible; each material/part is a draw, and every shadow-casting mesh draws again per
  shadow map. Merge rigid parts (`mergeGeometries`) and skin them to the same skeleton (rigid weight 1).
  Crowds: `InstancedMesh` / `BatchedMesh` (no skinning; use vertex animation textures for many characters).
- **Skinning**: done on GPU in the vertex shader, bone matrices sampled from a float texture: cost ∝ vertices × 4
  influences; CPU cost is the bone hierarchy update (`updateMatrixWorld`) + mixer: keep ≤ ~60 bones, avoid deep
  Object3D trees with non-bone children. `SkinnedMesh.computeBoundingSphere()` once; set `frustumCulled` carefully
  (bounds are bind-pose; enlarge or disable for big motions).
- **Morph targets**: three (WebGL2) packs all targets into a `DataArrayTexture`; vertex shader loops over *all*
  targets with non-zero influence: cost ∝ vertices × active targets (texture fetches for position, normal, colour).
  Keep active morphs few (≤8), zero others; prefer bone-driven faces on phones; `morphTargetsRelative` for glTF.
  Changing the number of targets recompiles the shader.
- **Shadows**: each shadow map = re-render casters. One directional light, `PCFShadowMap` (or `PCFSoftShadowMap`;
  VSM costs more), map 1024–2048, tight `shadow.camera` frustum around the player, `shadow.autoUpdate=false` for static
  worlds + a separate small character shadow or a blob shadow decal (cheapest). Set `castShadow` only where seen.
- **Transmission**: any material with `transmission > 0` makes the renderer render opaque objects again into a
  transmission render target (full or `renderer.transmissionResolutionScale`) each frame + mipmaps. Avoid on phones;
  use `opacity`/`transparent` or a fake refraction with the scene background.
- **Physical material features**: each of clearcoat, sheen, iridescence, anisotropy, transmission adds shader
  branches compiled per combination (more programs, longer first-frame hitch). Pre-warm with `renderer.compileAsync(scene, camera)`.
- **Precision**: phone fragment `mediump` is often fp16 (max 65504, ~3 digits). Overflow sources: physical light
  units (sun 1e5 lx), `pow` with large exponents, `1/(roughness⁴)` near 0 in GGX (clamp α), world positions far from
  origin (keep the camera near origin / rebase). Fix = pre-exposure (§1) and clamps. three defaults
  `precision: 'highp'`; keep it unless profiling shows a gain; never set lowp for lighting.
- **Texture formats**: KTX2 (ETC1S/UASTC → ASTC/ETC2 on device) cuts VRAM 4–8×; PNG/JPEG decode to RGBA8 full size.
  Power-of-two and mipmaps for minified textures; `anisotropy` 2–4 at most; data textures as `HalfFloatType` only
  when needed (float textures not filterable everywhere: `OES_texture_float_linear` missing on many phones).
- **Resolution**: cap `renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5–2))`; dynamic resolution on frame time.
  MSAA (`antialias: true`) is cheap on tile-based GPUs; post-processing passes are expensive (each = full-screen
  read/write of the tile memory). `EffectComposer` with HalfFloat targets doubles bandwidth.
- **Memory/GC**: no allocations per frame (reuse Vector3/Quaternion); dispose geometries/materials/textures of
  regenerated characters; build meshes in workers and transfer buffers.

---

## Pitfalls
1. Roughness is perceptual: α = roughness²; feeding roughness straight into D gives too-sharp highlights.
2. `reflectance` ≠ f0: f0 = 0.16·r²; 0.5 → 0.04. Skin is ~0.35, not 0.5.
3. Metallic between 0 and 1 on large areas looks like plastic-chrome mud; keep it binary.
4. No AO map on a procedural character → environment specular leaks into mouth, armpits, eye sockets.
5. Physical light units without pre-exposure overflow fp16 on phones (white blobs, NaN black pixels).
6. LBS twist > ~90° candy-wraps: add twist bones before reaching for DQS.
7. Skin weights must be ≤4 per vertex and sum to 1; unnormalised weights scale the mesh.
8. Corrective morphs must be authored in bind space; morphs are applied before skinning in three.
9. Polynomial smin k is in world units: the same k blends a finger and a torso very differently; scale per pair.
10. Marching cubes output has slivers and duplicate vertices: weld (`mergeVertices`) and decimate before skinning.
11. Normal maps baked with one tangent basis and shown with another (non-Mikk) show seams; use MikkTSpace both ends.
12. `SkinnedMesh` bounding sphere is from the bind pose: animated limbs get frustum-culled unless you enlarge it.
13. Changing morph-target count, material feature flags or light counts recompiles shaders: pre-warm with `compileAsync`.
14. `transmission > 0` on any visible material adds a full extra scene pass; on phones it halves the frame rate.
15. Inverted-hull outlines on hard-edged meshes crack at corners unless extruded along smoothed (averaged) normals.
16. SMPL/SMPL-X/STAR data is non-commercial only: never ship it or meshes fitted from it.
17. Spring bones stepped with raw frame time explode on a frame spike or tab return: fixed step + reset on teleport.
