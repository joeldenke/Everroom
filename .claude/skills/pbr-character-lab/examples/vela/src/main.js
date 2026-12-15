import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { deriveShape } from './gen.js';
import { NAMES, PARENT, B, NS, SMPL, BETAS, toHeadWorld, HEAD_SCALE } from './rig.js';
import { filament, labUniforms, setLayer, iorFromReflectance } from './materials.js';
import { irisTexture, capeTextures, pedestalTexture } from './textures.js';
import { buildUI } from './ui.js';
import { ARKIT, VISEMES, EXPRESSIONS, LID_CLOSE, expressionDeltas, textToVisemes, visemeWeightsAt, toDesign, toWorld as faceToWorld } from './face.js';

const params = new URLSearchParams(location.search);
const status = document.getElementById('status');
const say = (t) => { status.textContent = t; };

// ------------------------------------------------------------------ renderer, physical camera
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
const mobile = matchMedia('(pointer: coarse)').matches;
renderer.setPixelRatio(Math.min(devicePixelRatio, params.has('dpr') ? +params.get('dpr') : mobile ? 1.75 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, innerWidth / innerHeight, 0.02, 200);
camera.position.set(0.9, 1.15, 3.0);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.86, 0);
controls.enableDamping = true;
controls.minDistance = 0.25;
controls.maxDistance = 6;
controls.maxPolarAngle = Math.PI * 0.92;

/** Filament's physical camera: EV100 from aperture, shutter and ISO; exposure = 1 / (1.2 · 2^EV100). */
export const cam = { aperture: 5.6, shutter: 1 / 125, iso: 100, ec: 0 };
const ev100 = () => Math.log2((cam.aperture * cam.aperture) / cam.shutter * 100 / cam.iso);
const exposure = () => 1 / (1.2 * Math.pow(2, ev100() - cam.ec));

// ------------------------------------------------------------------ light: sun (lux), sky (cd/m²), pre-exposed
// Golden hour: a low sun (~8°) reddened by the long path through the air, ~30k lx direct, a deep blue zenith and a
// warm horizon; the sky fill is weaker relative to the sun than at noon, so shadows stay blue and long.
const ENV = {
  golden: { sunLux: 55000, skyNits: 850, elevation: 13, azimuth: 72, kelvin: 3300, warmth: 1, softness: 2.5, iblScale: 1, cam: [5.6, 1 / 125, 100] },
  day: { sunLux: 95000, skyNits: 6000, elevation: 52, azimuth: 35, kelvin: 5800, warmth: 0, softness: 1.5, iblScale: 1, cam: [11, 1 / 125, 100] },
  studio: { sunLux: 60000, skyNits: 5000, elevation: 35, azimuth: 35, kelvin: 5200, warmth: 0.2, softness: 3, iblScale: 1, cam: [11, 1 / 125, 100] },
};
export const light = { env: 'golden', ...ENV.golden };
function setEnv(id) {
  const { cam: c, ...rest } = ENV[id];
  Object.assign(light, rest, { env: id });
  [cam.aperture, cam.shutter, cam.iso] = c;
  rebuildEnvironment();
}
/** Black-body colour of a colour temperature (Tanner Helland's fit), linear-ish RGB scaled to max 1. */
function kelvinColor(k) {
  const t = k / 100;
  const r = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332);
  const g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
  const c = new THREE.Color().setRGB(...[r, g, b].map((x) => Math.min(255, Math.max(0, x)) / 255), THREE.SRGBColorSpace);
  return c.multiplyScalar(1 / Math.max(c.r, c.g, c.b));
}
const sun = new THREE.DirectionalLight(0xffffff, 1);
sun.castShadow = true;
sun.shadow.mapSize.set(mobile ? 1536 : 2048, mobile ? 1536 : 2048);
Object.assign(sun.shadow.camera, { left: -1.1, right: 1.1, top: 1.9, bottom: -0.3, near: 0.5, far: 8 });
sun.shadow.bias = -0.0003;
sun.shadow.normalBias = 0.012;
sun.shadow.radius = 3;
scene.add(sun, sun.target);
sun.target.position.set(0, 0.8, 0);

const skyVert = `varying vec3 vDir; void main(){ vDir = normalize((modelMatrix * vec4(position,0.0)).xyz); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`;
const skyFrag = (withBoxes) => `
uniform vec3 sunDir; uniform float intensity; uniform float studio; uniform float warmth;
varying vec3 vDir;
#include <common>
vec3 sky(vec3 d){
  float h = d.y;
  float toSun = max(dot(normalize(vec3(d.x,0.0,d.z)+1e-4), normalize(vec3(sunDir.x,0.0,sunDir.z)+1e-4)),0.0);
  vec3 zenith = mix(vec3(0.2,0.38,0.9), vec3(0.1,0.2,0.6), warmth);
  vec3 horizonWarm = mix(vec3(1.0,0.95,0.88), vec3(1.5,0.8,0.42), warmth);
  vec3 horizonCool = mix(vec3(0.72,0.8,1.0), vec3(0.42,0.52,0.86), warmth);
  vec3 horizon = mix(horizonCool, horizonWarm, pow(toSun, 2.0));
  vec3 c = mix(horizon, zenith, pow(clamp(h,0.0,1.0), 0.45));
  c += mix(vec3(1.0,0.9,0.75), vec3(1.0,0.6,0.3), warmth) * (pow(max(dot(d,sunDir),0.0), 12.0) * 1.6 + pow(max(dot(d,sunDir),0.0), 400.0) * 30.0);
  vec3 ground = mix(vec3(0.34,0.33,0.3), vec3(0.36,0.26,0.22), warmth) + vec3(0.25,0.14,0.08)*toSun*warmth;
  c = mix(ground, c, smoothstep(-0.06,0.02,h));
  vec3 st = mix(vec3(0.16,0.15,0.2), vec3(0.42,0.4,0.48), smoothstep(-0.3,0.8,h));
  return mix(c, st, studio);
}
float box(vec3 d, vec3 c, vec2 size){
  vec3 up = vec3(0.0,1.0,0.0); vec3 r = normalize(cross(up, c)); vec3 u = cross(c, r);
  float f = dot(d,c); if (f <= 0.0) return 0.0;
  vec2 p = vec2(dot(d,r), dot(d,u)) / f;
  vec2 q = abs(p) - size;
  return f * (1.0 - smoothstep(0.0, 0.05, max(q.x,q.y)));
}
void main(){
  vec3 d = normalize(vDir);
  vec3 c = sky(d);
  ${withBoxes ? `
  c += vec3(1.0,0.86,0.72) * 7.0 * box(d, normalize(vec3(0.8,0.55,1.0)), vec2(0.38,0.3)) * (0.35 + 0.65*studio);
  c += vec3(0.55,0.68,1.0) * 9.0 * box(d, normalize(vec3(-0.9,0.35,-0.8)), vec2(0.08,0.5));
  c += vec3(0.6,0.55,1.0) * 3.0 * box(d, normalize(vec3(-1.0,0.2,0.5)), vec2(0.3,0.25)) * studio;` : ''}
  gl_FragColor = vec4(c * intensity, 1.0);
  ${withBoxes ? '' : '#include <tonemapping_fragment>\n#include <colorspace_fragment>'}
}`;
const skyUniforms = () => ({ sunDir: { value: new THREE.Vector3() }, intensity: { value: 1 }, studio: { value: 0 }, warmth: { value: 1 } });
const envScene = new THREE.Scene();
const envSky = new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), new THREE.ShaderMaterial({ vertexShader: skyVert, fragmentShader: skyFrag(true), uniforms: skyUniforms(true), side: THREE.BackSide, depthWrite: false }));
envScene.add(envSky);
const bgSky = new THREE.Mesh(new THREE.SphereGeometry(80, 64, 32), new THREE.ShaderMaterial({ vertexShader: skyVert, fragmentShader: skyFrag(false), uniforms: skyUniforms(false), side: THREE.BackSide, depthWrite: false }));
bgSky.renderOrder = -1;
scene.add(bgSky);
const pmrem = new THREE.PMREMGenerator(renderer);
let envRT = null;
function rebuildEnvironment() {
  const el = THREE.MathUtils.degToRad(light.elevation), az = THREE.MathUtils.degToRad(light.azimuth);
  const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  for (const m of [envSky, bgSky]) { m.material.uniforms.sunDir.value.copy(dir); m.material.uniforms.studio.value = light.env === 'studio' ? 1 : 0; m.material.uniforms.warmth.value = light.warmth; }
  envSky.material.uniforms.intensity.value = 1;
  envRT?.dispose();
  envRT = pmrem.fromScene(envScene, 0.0, 0.1, 20);
  scene.environment = envRT.texture;
  sun.position.copy(dir).multiplyScalar(4).add(sun.target.position);
  sun.color.copy(kelvinColor(light.kelvin));
  sun.shadow.radius = light.softness;
  applyExposure();
}
function applyExposure() {
  const e = exposure();
  // pre-exposed light units, like Filament: keeps values small enough for mediump GPUs
  sun.intensity = light.sunLux * e;
  scene.environmentIntensity = light.skyNits * e * light.iblScale;
  bgSky.material.uniforms.intensity.value = light.skyNits * e;
  if (crystalLight) crystalLight.intensity = 0.09 * (e / 5.5e-5);
  for (const m of glowMats) m.color.copy(m.userData.base).multiplyScalar(e / 5.5e-5);
  for (const m of allMaterials) if (m.emissiveMap || m.userData.filament?.emissive) m.emissiveIntensity = (m.userData.filament?.emissiveNits ?? 1) * (e / 5.5e-5);
}

// ------------------------------------------------------------------ materials (Filament parameters)
const tex = capeTextures();
const iris = irisTexture();
const M = {
  skin: filament({ baseColor: '#ffffff', vertexColors: true, roughness: 0.6, reflectance: 0.35, sheenColor: '#3a2a26', sheenRoughness: 0.7, subsurface: { color: '#c8402c', thickness: 0.55, power: 10 }, grain: { kind: 'pores', depth: 0.00003, scale: 1, color: 0.6, rough: 1 } }),
  // velvet on Filament's cloth model: a dark base, a bright sheen at grazing angles, light bleeding into the pile
  leggings: filament({ baseColor: '#191b40', roughness: 0.8, cloth: { subsurfaceColor: '#2a2d6e' }, sheenColor: '#6f78d8', sheenRoughness: 0.42 }),
  tunic: filament({ baseColor: '#6e5a86', roughness: 0.85, cloth: { subsurfaceColor: '#5d4f8c' }, sheenColor: '#f2eaff', sheenRoughness: 0.4, doubleSided: true }),
  gold: filament({ baseColor: [1.0, 0.78, 0.34], metallic: 1, roughness: 0.3 }),
  goldBrushed: filament({ baseColor: [1.0, 0.78, 0.34], metallic: 1, roughness: 0.34, anisotropy: 0.6 }),
  mantle: filament({ baseColor: '#1f1c5c', roughness: 0.9, cloth: { subsurfaceColor: '#3a2f96' }, sheenColor: '#a49cff', sheenRoughness: 0.34, doubleSided: true }),
  // leather: pebbled grain and creases in bind space, a thin waxed finish instead of lacquer
  belt: filament({ baseColor: '#5c3a34', roughness: 0.6, clearCoat: 0.25, clearCoatRoughness: 0.45, grain: { kind: 'leather', depth: 0.0005, scale: 1.2, color: 0.8, rough: 1 } }),
  glove: filament({ baseColor: '#2c2442', roughness: 0.55, clearCoat: 0.2, clearCoatRoughness: 0.4, grain: { kind: 'leather', depth: 0.00035, scale: 1.8, color: 0.6, rough: 1 } }),
  boot: filament({ baseColor: '#4a3050', roughness: 0.58, clearCoat: 0.3, clearCoatRoughness: 0.35, grain: { kind: 'leather', depth: 0.0006, scale: 1, color: 0.9, rough: 1 } }),
  silver: filament({ baseColor: [0.88, 0.87, 0.86], metallic: 1, roughness: 0.32, anisotropy: 0.65, clearCoat: 1, clearCoatRoughness: 0.04 }),
  hair: filament({ baseColor: '#3c3f7a', roughness: 0.34, anisotropy: 0.85, ior: 1.55, specularColor: '#d6e2ff', sheenColor: '#4a56b8', sheenRoughness: 0.4 }),
  lash: filament({ baseColor: '#1a1535', roughness: 0.6 }),
  eye: filament({ baseColor: '#ffffff', map: iris, roughness: 0.4, clearCoat: 1, clearCoatRoughness: 0.02, reflectance: 0.5 }),
  cape: filament({ baseColor: '#ffffff', map: tex.map, ormMap: tex.orm, emissiveMap: tex.emissive, emissive: '#ffffff', emissiveNits: 0.2, sheenColor: '#7a74e8', sheenRoughness: 0.32, doubleSided: true, lining: '#3d3170' }),
  // oiled wood: fibres along the staff, rings warped by noise, darker latewood; a thin oil coat, not varnish
  wood: filament({ baseColor: '#7a5236', roughness: 0.55, clearCoat: 0.3, clearCoatRoughness: 0.3, grain: { kind: 'wood', depth: 0.00012, scale: 1, color: 1, rough: 1 } }),
  crystal: filament({ baseColor: '#ffffff', roughness: 0.04, transmission: 1, ior: 1.55, thickness: 0.035, attenuationColor: '#bfe9ff', attenuationDistance: 0.06, iridescence: 0.7, iridescenceIOR: 1.6, iridescenceThicknessRange: [250, 600], dispersion: 3 }),
  moonstone: filament({ baseColor: '#ffffff', roughness: 0.12, transmission: 0.85, ior: 1.52, thickness: 0.01, attenuationColor: '#cfe3ff', attenuationDistance: 0.02, iridescence: 1, iridescenceIOR: 1.45, iridescenceThicknessRange: [300, 700], clearCoat: 1 }),
  stone: filament({ baseColor: '#8b7c8f', roughness: 0.82, reflectance: 0.45 }),
  engraving: filament({ baseColor: '#6f6274', roughness: 0.7, emissiveMap: pedestalTexture(), emissive: '#ffffff', emissiveNits: 0.5 }),
};
M.goldTie = M.gold;
const allMaterials = Object.values(M);
const glowMats = [];
let crystalLight = null;

const meshMaterial = {
  body: [M.skin, M.leggings], head: M.skin, face: M.skin, tunic: M.tunic, tunicTrim: M.goldBrushed, mantle: M.mantle, mantleTrim: M.goldBrushed,
  belt: M.belt, buckle: M.gold, glove_l: M.glove, glove_r: M.glove, boot_l: M.boot, boot_r: M.boot,
  bootCuff_l: M.goldBrushed, bootCuff_r: M.goldBrushed, pauldron: M.silver, pauldronRim: M.goldBrushed, hair: M.hair, lashes: M.lash, cape: M.cape,
};

// ------------------------------------------------------------------ decode the packed meshes
async function decode() {
  const meta = JSON.parse(document.getElementById('vela-meta').textContent);
  const b64 = document.getElementById('vela-data').textContent.trim();
  let gz;
  if (Uint8Array.fromBase64) gz = Uint8Array.fromBase64(b64);
  else { const bin = atob(b64); gz = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) gz[i] = bin.charCodeAt(i); }
  const buf = await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const view = (T, [off, len]) => new T(buf, off, len);
  const octDec = (u, v) => {
    let x = u, y = v; const z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) { const ox = x; x = (1 - Math.abs(y)) * Math.sign(ox || 1); y = (1 - Math.abs(ox)) * Math.sign(y || 1); }
    const l = Math.hypot(x, y, z); return [x / l, y / l, z / l];
  };
  const meshes = meta.manifest.map((e) => {
    const n = e.n;
    const q = view(Uint16Array, e.pos).slice();
    for (let i = 3; i < q.length; i++) q[i] = (q[i] + q[i - 3]) & 0xffff;
    const positions = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) { const j = i % 3; positions[i] = e.lo[j] + (q[i] / 65535) * (e.hi[j] - e.lo[j]); }
    const nq = view(Int16Array, e.nrm), normals = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) normals.set(octDec(nq[i * 2] / 32767, nq[i * 2 + 1] / 32767), i * 3);
    const si = view(Uint8Array, e.si), sw = view(Uint8Array, e.sw);
    const skinIndex = new Uint16Array(si), skinWeight = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      let s = 0; for (let k = 0; k < 4; k++) s += sw[i * 4 + k];
      for (let k = 0; k < 4; k++) skinWeight[i * 4 + k] = s ? sw[i * 4 + k] / s : (k === 0 ? 1 : 0);
    }
    const di = view(Int32Array, e.idx);
    const indices = n > 65535 ? new Uint32Array(di.length) : new Uint16Array(di.length);
    let acc = 0; for (let i = 0; i < di.length; i++) { acc += di[i]; indices[i] = acc; }
    const aoB = view(Uint8Array, e.ao), ao = new Float32Array(n);
    for (let i = 0; i < n; i++) ao[i] = aoB[i] / 255;
    const m = { name: e.name, positions, normals, skinIndex, skinWeight, indices, ao, groups: e.groups, doubleSided: e.doubleSided };
    if (e.col) { const c = view(Uint8Array, e.col); m.colors = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) m.colors[i] = Math.pow(c[i] / 255, 2.2); }
    if (e.tan) { const t = view(Int8Array, e.tan); m.tangents = new Float32Array(n * 4); for (let i = 0; i < n; i++) { m.tangents.set(octDec(t[i * 2] / 127, t[i * 2 + 1] / 127), i * 4); m.tangents[i * 4 + 3] = 1; } }
    if (e.uv) m.uvs = view(Float32Array, e.uv).slice();
    return m;
  });
  return { meshes, meta };
}

// ------------------------------------------------------------------ skeleton (SMPL tree + spring chains)
const bones = NAMES.map((n) => { const b = new THREE.Bone(); b.name = n; return b; });
NAMES.forEach((_, i) => { if (PARENT[i] >= 0) bones[PARENT[i]].add(bones[i]); });
const rig = new THREE.Group();
rig.add(bones[0]);
scene.add(rig);
const skeleton = new THREE.Skeleton(bones);
const betas = [0, 0, 0, 0, 0, 0];
let shape = null; // { J0, dJ, dExtra }
const restWorld = NAMES.map(() => new THREE.Vector3());
const tails = {}; // spring chain end points (rest, world)

function jointRest(name, i) {
  const base = shape.J0[name];
  const out = new THREE.Vector3(...base);
  for (let k = 0; k < 6; k++) {
    const d = i >= 0 && i < NS ? shape.dJ[k][i] : shape.dExtra[k][name];
    out.x += betas[k] * d[0]; out.y += betas[k] * d[1]; out.z += betas[k] * d[2];
  }
  return out;
}
function applyShape() {
  NAMES.forEach((n, i) => restWorld[i].copy(jointRest(n, i)));
  for (const t of ['capeL3', 'capeR3', 'pony3']) tails[t] = jointRest(t, -1);
  const saved = bones.map((b) => b.quaternion.clone());
  bones.forEach((b, i) => {
    b.quaternion.identity();
    if (PARENT[i] < 0) b.position.copy(restWorld[i]);
    else b.position.copy(restWorld[i]).sub(restWorld[PARENT[i]]);
  });
  rig.updateMatrixWorld(true);
  skeleton.calculateInverses();
  bones.forEach((b, i) => b.quaternion.copy(saved[i]));
  for (const m of skinned) m.morphTargetInfluences.splice(0, 6, ...betas);
  springs.forEach((s) => s.reset());
}

// ------------------------------------------------------------------ meshes
const skinned = [];
function makeGeometry(m) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(m.normals, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(m.skinIndex, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(m.skinWeight, 4));
  g.setAttribute('ao', new THREE.BufferAttribute(m.ao ?? new Float32Array(m.positions.length / 3).fill(1), 1));
  if (m.colors) g.setAttribute('color', new THREE.BufferAttribute(m.colors, 3));
  if (m.uvs) g.setAttribute('uv', new THREE.BufferAttribute(m.uvs, 2));
  let tangents = m.tangents;
  if (!tangents) {
    // brushing direction for anisotropic metals: around the vertical axis
    const n = m.positions.length / 3, N = m.normals;
    tangents = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      let tx = N[i * 3 + 2], ty = 0, tz = -N[i * 3];
      const l = Math.hypot(tx, tz);
      if (l < 1e-3) { tx = 1; tz = 0; } else { tx /= l; tz /= l; }
      tangents.set([tx, ty, tz, 1], i * 4);
    }
  }
  g.setAttribute('tangent', new THREE.BufferAttribute(tangents, 4));
  g.setIndex(new THREE.BufferAttribute(m.indices, 1));
  if (m.groups) for (const gr of m.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
  if (m.morphs) {
    g.morphAttributes.position = m.morphs.map((d) => new THREE.BufferAttribute(d, 3));
    g.morphTargetsRelative = true;
  }
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 1.2);
  return g;
}

// ------------------------------------------------------------------ spring bones (VRM-style verlet)
const springs = [];
const colliders = [];
class SpringChain {
  constructor(names, tailName, opts) {
    this.joints = names.map((n) => bones[B[n]]);
    this.tailName = tailName;
    Object.assign(this, { stiffness: 1.2, drag: 0.35, gravity: 0.6, radius: 0.02, ...opts });
    this.state = this.joints.map(() => ({ cur: new THREE.Vector3(), prev: new THREE.Vector3(), len: 0, axis: new THREE.Vector3() }));
  }
  tailRest(i) { return i + 1 < this.joints.length ? restWorld[B[this.joints[i + 1].name]] : tails[this.tailName]; }
  reset() {
    rig.updateMatrixWorld(true);
    this.joints.forEach((b, i) => {
      const s = this.state[i];
      const head = restWorld[B[b.name]], tail = this.tailRest(i);
      s.len = head.distanceTo(tail);
      s.axis.copy(tail).sub(head).normalize(); // rest direction in the bone's own frame (rest rotation is identity)
      const w = b.localToWorld(s.axis.clone().multiplyScalar(s.len));
      s.cur.copy(w); s.prev.copy(w);
    });
  }
  update(dt) {
    const q = new THREE.Quaternion(), pq = new THREE.Quaternion(), head = new THREE.Vector3(), restDir = new THREE.Vector3(), next = new THREE.Vector3();
    this.joints.forEach((b, i) => {
      const s = this.state[i];
      b.quaternion.identity();
      b.updateMatrixWorld(true);
      b.getWorldPosition(head);
      b.getWorldQuaternion(q);
      restDir.copy(s.axis).applyQuaternion(q);
      next.copy(s.cur).sub(s.prev).multiplyScalar(1 - this.drag).add(s.cur)
        .addScaledVector(restDir, this.stiffness * dt).add(new THREE.Vector3(0, -this.gravity * dt, 0));
      next.sub(head).setLength(s.len).add(head);
      for (const c of colliders) {
        const r = c.r + this.radius, dv = next.clone().sub(c.p), d = dv.length();
        if (d < r) next.copy(c.p).addScaledVector(dv.normalize(), r);
      }
      next.sub(head).setLength(s.len).add(head);
      s.prev.copy(s.cur); s.cur.copy(next);
      const dir = next.clone().sub(head).normalize();
      pq.setFromUnitVectors(restDir, dir);
      // world delta into the bone's parent-relative rotation
      const parentQ = b.parent.getWorldQuaternion(new THREE.Quaternion());
      b.quaternion.copy(parentQ.clone().invert().multiply(pq).multiply(parentQ));
      b.updateMatrixWorld(true);
    });
  }
}

// ------------------------------------------------------------------ poses (axis-angle per joint, in the rest frame, as SMPL's θ)
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const aa = (axis, a) => new THREE.Quaternion().setFromAxisAngle(axis.clone().normalize(), a);
const chain = (...qs) => qs.reduce((acc, q) => acc.multiply(q), new THREE.Quaternion());
let J0v = null;
const dirOf = (a, b) => V(...J0v[b]).sub(V(...J0v[a])).normalize();
const armFlex = (s, a) => aa(dirOf(`${s}_shoulder`, `${s}_elbow`).cross(V(0, 0, 1)), a);
const armDown = (s, a) => aa(V(0, 0, 1), s === 'l' ? -a : a);
const elbowFlex = (s, a) => aa(dirOf(`${s}_elbow`, `${s}_wrist`).cross(V(0, 0, 1)), a);
const forearmTwist = (s, a) => aa(dirOf(`${s}_elbow`, `${s}_wrist`), a);
const hipFlex = (a) => aa(V(-1, 0, 0), a);
const kneeFlex = (a) => aa(V(1, 0, 0), a);
const rx = (a) => aa(V(1, 0, 0), a), ry = (a) => aa(V(0, 1, 0), a), rz = (a) => aa(V(0, 0, 1), a);

function poseAt(name, t) {
  const P = {}; let root = V(0, 0, 0);
  const breathe = Math.sin(t * 1.7);
  if (name === 'A') { /* SMPL rest */ }
  else if (name === 'T') {
    P.l_shoulder = rz(0.927); P.r_shoulder = rz(-0.927);
  } else if (name === 'idle' || name === 'hero') {
    const hero = name === 'hero';
    P.pelvis = chain(rz(0.035), ry(-0.06));
    root = V(0.012, -0.004 + 0.002 * breathe, 0);
    P.l_hip = chain(hipFlex(0.02), rz(0.0));
    P.r_hip = chain(hipFlex(hero ? 0.25 : -0.05), rz(-0.06));
    P.l_knee = kneeFlex(0.05);
    P.r_knee = kneeFlex(hero ? 0.35 : 0.12);
    P.r_ankle = rx(hero ? -0.1 : 0);
    P.spine1 = rz(-0.02);
    P.spine2 = chain(rx(0.01 * breathe), rz(-0.02));
    P.spine3 = chain(rx(0.015 * breathe), ry(0.07));
    P.neck = rx(0.04);
    P.head = chain(rz(-0.08 + 0.01 * Math.sin(t * 0.6)), ry(0.14 + 0.04 * Math.sin(t * 0.4)), rx(0.04));
    P.r_shoulder = chain(armDown('r', 0.6), armFlex('r', 0.2));
    P.r_elbow = elbowFlex('r', hero ? 1.65 : 1.3);
    P.r_wrist = forearmTwist('r', 0.2);
    P.l_shoulder = chain(armDown('l', hero ? 0.2 : 0.42), armFlex('l', hero ? 0.25 : 0.08));
    P.l_elbow = elbowFlex('l', hero ? 1.1 : 0.45 + 0.01 * breathe);
    P.l_wrist = hero ? forearmTwist('l', -0.6) : forearmTwist('l', 0.1);
    P.l_collar = rz(0.01 * breathe); P.r_collar = rz(-0.01 * breathe);
  } else if (name === 'walk') {
    const ph = t * Math.PI * 2 * 0.85;
    const s = Math.sin(ph), c = Math.cos(ph);
    P.l_hip = hipFlex(0.42 * s); P.r_hip = hipFlex(-0.42 * s);
    const knee = (p) => 0.08 + 0.8 * Math.pow(Math.max(0, Math.cos(p + 0.35)), 2);
    P.l_knee = kneeFlex(knee(ph)); P.r_knee = kneeFlex(knee(ph + Math.PI));
    P.l_ankle = rx(-0.18 * s); P.r_ankle = rx(0.18 * s);
    P.pelvis = chain(ry(-0.1 * s), rz(0.04 * c));
    P.spine2 = ry(0.06 * s); P.spine3 = chain(ry(0.06 * s), rx(0.04));
    P.head = chain(ry(-0.08 * s), rx(0.03));
    P.l_shoulder = chain(armDown('l', 0.58), armFlex('l', -0.32 * s));
    P.l_elbow = elbowFlex('l', 0.35 - 0.15 * s);
    P.r_shoulder = chain(armDown('r', 0.6), armFlex('r', 0.2 + 0.12 * s));
    P.r_elbow = elbowFlex('r', 1.3);
    P.r_wrist = forearmTwist('r', 0.2);
    root = V(0, -0.016 + 0.014 * Math.cos(2 * ph), 0);
  } else if (name === 'wave') {
    Object.assign(P, poseAt('idle', t).P);
    const w = Math.sin(t * 7);
    P.l_shoulder = chain(armDown('l', -1.75), armFlex('l', 0.35));
    P.l_elbow = elbowFlex('l', 0.9 + 0.25 * w);
    P.l_wrist = forearmTwist('l', -1.2);
    P.head = chain(rz(0.1), ry(0.12), rx(-0.04));
    root = V(0.012, -0.004, 0);
  }
  return { P, root };
}

let poseName = params.get('pose') ?? 'idle';
let poseFrom = null, poseBlend = 1;
function setPose(name) { poseFrom = currentPose; poseName = name; poseBlend = 0; }
let currentPose = null;
function applyPose(t, dt) {
  const target = poseAt(poseName, t);
  if (poseBlend < 1) poseBlend = Math.min(1, poseBlend + dt / 0.6);
  const k = poseBlend * poseBlend * (3 - 2 * poseBlend);
  const quats = {}; const root = target.root.clone();
  SMPL.forEach((n) => {
    const q = target.P[n]?.clone() ?? new THREE.Quaternion();
    if (poseFrom && k < 1) q.slerp(poseFrom.quats[n] ?? new THREE.Quaternion(), 1 - k);
    quats[n] = q;
    bones[B[n]].quaternion.copy(q);
  });
  if (poseFrom && k < 1) root.lerp(poseFrom.root, 1 - k);
  bones[0].position.copy(restWorld[0]).add(root);
  currentPose = { quats, root };
}

// ------------------------------------------------------------------ props: eyes, staff, pendant, ponytail tie, pedestal
let eyeMeshes = [];
function buildEyes(eyes) {
  const head = bones[B.head];
  const geo = new THREE.SphereGeometry(1, 64, 40);
  geo.setAttribute('ao', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(1), 1));
  eyeMeshes = eyes.map((e) => {
    const m = new THREE.Mesh(geo, M.eye);
    m.scale.set(...e.r);
    m.userData.rest = new THREE.Vector3(...e.c);
    m.userData.sg = e.sg;
    m.castShadow = false; m.receiveShadow = true;
    head.add(m);
    return m;
  });
}
function placeHeadProps() {
  const hs = 1 + 0.09 * betas[4];
  const headW = restWorld[B.head];
  for (const m of eyeMeshes) {
    m.position.copy(m.userData.rest).sub(V(...shape.J0.head)).multiplyScalar(hs);
    m.userData.restY = m.position.y;
    m.userData.scale = m.userData.scale ?? m.scale.clone();
    m.scale.copy(m.userData.scale).multiplyScalar(hs);
  }
  mouthGroup.position.copy(V(...shape.J0.head)).multiplyScalar(-hs);
  mouthGroup.scale.setScalar(hs);
  tie.position.copy(V(...toHeadWorld([0, 1.446, -0.123])).sub(V(...shape.J0.head)).multiplyScalar(hs));
  tie.scale.setScalar(hs * 1.1);
  void headW;
}
const tie = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0055, 16, 48), M.gold);
tie.rotation.x = -0.35;
const pendant = new THREE.Group();
function buildPendant() {
  const stone = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), M.moonstone);
  stone.scale.set(0.012, 0.016, 0.007);
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.0142, 0.0022, 12, 48), M.gold);
  bezel.scale.set(1, 1.3, 1);
  pendant.add(stone, bezel);
  for (const sg of [1, -1]) {
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.004, 0.016, 12), M.gold);
    tip.position.set(0, sg * 0.027, 0); if (sg < 0) tip.rotation.z = Math.PI;
    pendant.add(tip);
  }
  for (const o of pendant.children) aoAttr(o.geometry);
  pendant.position.set(0, 1.2, 0.098).sub(V(...shape.J0.spine3));
  bones[B.spine3].add(pendant);
}
function aoAttr(g) { if (!g.attributes.ao) g.setAttribute('ao', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1)); return g; }

const staff = new THREE.Group();
function buildStaff() {
  const L = 1.42;
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const y = (i / 40) * L;
    const r = 0.0125 - 0.003 * (i / 40) + 0.0018 * Math.exp(-Math.pow((y - 0.95) / 0.02, 2)) + 0.002 * Math.exp(-Math.pow((y - 0.02) / 0.02, 2));
    pts.push(new THREE.Vector2(r, y));
  }
  const shaft = new THREE.Mesh(aoAttr(new THREE.LatheGeometry(pts, 24)), M.wood);
  shaft.position.y = -0.86;
  staff.add(shaft);
  const top = 0.56;
  for (const [y, R] of [[-0.84, 0.014], [-0.0, 0.013], [0.05, 0.012], [top - 0.02, 0.012]]) {
    const ring = new THREE.Mesh(aoAttr(new THREE.TorusGeometry(R, 0.0035, 12, 32)), M.gold);
    ring.rotation.x = Math.PI / 2; ring.position.y = y; staff.add(ring);
  }
  // crescent cradle
  const cres = new THREE.Mesh(aoAttr(new THREE.TorusGeometry(0.075, 0.0065, 16, 64, Math.PI * 1.45)), M.goldBrushed);
  cres.position.y = top + 0.075; cres.rotation.z = -Math.PI * 0.5 - Math.PI * 0.725 + Math.PI;
  staff.add(cres);
  const inner = new THREE.Mesh(aoAttr(new THREE.TorusGeometry(0.058, 0.003, 12, 64, Math.PI * 1.3)), M.gold);
  inner.position.y = top + 0.075; inner.rotation.z = cres.rotation.z + 0.08;
  staff.add(inner);
  // the star crystal
  const crystal = new THREE.Group();
  const oct = aoAttr(new THREE.OctahedronGeometry(0.03, 0));
  for (const [sx, sy, rot] of [[1, 1.7, 0], [0.75, 1.15, Math.PI / 4]]) {
    const c = new THREE.Mesh(oct, M.crystal);
    c.scale.set(sx, sy, sx); c.rotation.y = rot; crystal.add(c);
  }
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.008, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  core.material.userData.base = new THREE.Color(0.7, 0.95, 1.0).multiplyScalar(3.0);
  glowMats.push(core.material);
  crystal.add(core);
  crystal.position.y = top + 0.075;
  staff.add(crystal);
  crystalLight = new THREE.PointLight(0x9fe7ff, 0.09, 0, 2);
  crystalLight.position.y = top + 0.075;
  staff.add(crystalLight);
  staff.userData.crystal = crystal;
  staff.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
}
function attachStaff() {
  // grip: palm centre in the right wrist's frame; aim the staff up in the idle pose and keep that offset
  const wrist = bones[B.r_wrist];
  const saved = SMPL.map((n) => bones[B[n]].quaternion.clone());
  applyPose(0, 1);
  rig.updateMatrixWorld(true);
  const d2 = dirOf('r_wrist', 'r_hand');
  const gripWorld = wrist.localToWorld(d2.clone().multiplyScalar(0.046));
  const want = new THREE.Matrix4().compose(gripWorld, new THREE.Quaternion().setFromEuler(new THREE.Euler(0.06, 0, 0.05)), V(1, 1, 1));
  const local = wrist.matrixWorld.clone().invert().multiply(want);
  local.decompose(staff.position, staff.quaternion, staff.scale);
  wrist.add(staff);
  SMPL.forEach((n, i) => bones[B[n]].quaternion.copy(saved[i]));
}

function buildPedestal() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(aoAttr(new THREE.CylinderGeometry(0.72, 0.78, 0.12, 96, 1)), M.stone);
  base.position.y = -0.06; base.receiveShadow = true; base.castShadow = true;
  const step = new THREE.Mesh(aoAttr(new THREE.CylinderGeometry(0.86, 0.9, 0.08, 96, 1)), M.stone);
  step.position.y = -0.16; step.receiveShadow = true;
  const top = new THREE.Mesh(aoAttr(new THREE.CircleGeometry(0.7, 96)), M.engraving);
  top.rotation.x = -Math.PI / 2; top.position.y = 0.0008; top.receiveShadow = true;
  const ring = new THREE.Mesh(aoAttr(new THREE.TorusGeometry(0.722, 0.012, 16, 128)), M.goldBrushed);
  ring.rotation.x = Math.PI / 2; ring.position.y = -0.002; ring.receiveShadow = true;
  g.add(base, step, top, ring);
  scene.add(g);
}

// ------------------------------------------------------------------ debug views
const debugMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
debugMat.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 dbg;\nvarying vec3 vDbg;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDbg = dbg;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDbg;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vDbg;');
};
debugMat.toneMapped = false;
const normalMat = new THREE.MeshNormalMaterial();
const heat = (w) => { const c = new THREE.Color(); c.setHSL(0.66 * (1 - w), 0.9, 0.12 + 0.45 * Math.min(1, w * 1.4)); return c; };
const view = { mode: 'final', bone: 'l_elbow', wire: false, skeleton: false };
let skelHelper = null;
function applyView() {
  const all = [...skinned, ...eyeMeshes];
  for (const mesh of all) {
    const g = mesh.geometry, n = g.attributes.position.count;
    if (view.mode === 'final') { mesh.material = mesh.userData.final; continue; }
    if (view.mode === 'normal') { mesh.material = normalMat; continue; }
    const arr = new Float32Array(n * 3);
    const mats = Array.isArray(mesh.userData.final) ? mesh.userData.final : [mesh.userData.final];
    const mat0 = mats[0];
    for (let i = 0; i < n; i++) {
      let c;
      if (view.mode === 'ao') { const a = g.attributes.ao.getX(i); c = new THREE.Color(a, a, a); }
      else if (view.mode === 'weights') {
        let w = 0;
        if (g.attributes.skinIndex) for (let k = 0; k < 4; k++) if (g.attributes.skinIndex.getComponent(i, k) === B[view.bone]) w += g.attributes.skinWeight.getComponent(i, k);
        c = heat(w);
      } else if (view.mode === 'baseColor') {
        c = mat0.color.clone();
        if (g.attributes.color) c.multiply(new THREE.Color(g.attributes.color.getX(i), g.attributes.color.getY(i), g.attributes.color.getZ(i)));
        if (mat0.map === tex.map) c.set(0x2a2868).convertSRGBToLinear();
        if (mat0.map === iris) c.setRGB(0.8, 0.8, 0.85);
      } else if (view.mode === 'roughness') { const r = mat0.roughnessMap ? 0.85 : mat0.roughness; c = new THREE.Color(r, r, r); }
      else if (view.mode === 'metallic') { const r = mat0.metalness * (mat0.metalnessMap ? 0 : 1); c = new THREE.Color(r, r, r); }
      c.convertLinearToSRGB();
      arr.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('dbg', new THREE.BufferAttribute(arr, 3));
    mesh.material = debugMat;
  }
  debugMat.wireframe = view.wire; normalMat.wireframe = view.wire;
  for (const m of allMaterials) m.wireframe = view.wire;
  if (skelHelper) skelHelper.visible = view.skeleton;
}

// ------------------------------------------------------------------ boot
async function main() {
  say('Packar upp geometrin…');
  const t0 = performance.now();
  const { meshes, meta } = await decode();
  say('Formparametrar (SMPL β)…');
  await new Promise((r) => setTimeout(r, 0));
  shape = deriveShape(meshes);
  J0v = shape.J0;
  say('Uttryck (ARKit-blendshapes)…');
  await new Promise((r) => setTimeout(r, 0));
  eyesDesign = meta.eyes.map((e) => ({ c: toDesign(...e.c), r: e.r.map((r) => r / HEAD_SCALE), sg: e.sg, rim: e.rimTop, lowRim: e.rimBot }));
  mouthZ = meta.mouth.z;

  for (const m of meshes) {
    if (m.name !== 'face' && m.name !== 'lashes') continue;
    const d = expressionDeltas(m.name, m.positions, eyesDesign, mouthZ);
    m.exprNames = Object.keys(d);
    m.morphs = [...m.morphs, ...Object.values(d)];
  }
  for (const m of meshes) {
    const g = makeGeometry(m);
    const mat = meshMaterial[m.name];
    const mesh = new THREE.SkinnedMesh(g, mat);
    mesh.name = m.name;
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.userData.final = mat;
    mesh.userData.exprNames = m.exprNames ?? [];
    rig.add(mesh);
    skinned.push(mesh);
  }
  buildEyes(meta.eyes);
  bones[B.head].add(tie);
  buildPendant();
  buildStaff();
  buildPedestal();
  // shape → skeleton, then bind every mesh to the same skeleton (bind matrix: identity, meshes live in rig space)
  applyShape();
  for (const m of skinned) {
    m.bind(skeleton, new THREE.Matrix4());
    m.morphTargetInfluences = [...betas, ...m.userData.exprNames.map(() => 0)];
  }
  buildMouth();
  placeHeadProps();
  attachStaff();
  springs.push(
    new SpringChain(['capeL0', 'capeL1', 'capeL2'], 'capeL3', { stiffness: 0.9, drag: 0.32, gravity: 0.9, radius: 0.015 }),
    new SpringChain(['capeR0', 'capeR1', 'capeR2'], 'capeR3', { stiffness: 0.9, drag: 0.32, gravity: 0.9, radius: 0.015 }),
    new SpringChain(['pony0', 'pony1', 'pony2'], 'pony3', { stiffness: 1.6, drag: 0.4, gravity: 0.5, radius: 0.02 }),
  );
  springs.forEach((s) => s.reset());
  skelHelper = new THREE.SkeletonHelper(bones[0]);
  skelHelper.visible = false;
  scene.add(skelHelper);
  rebuildEnvironment();
  const info = {
    verts: meshes.reduce((a, m) => a + m.positions.length / 3, 0),
    tris: meshes.reduce((a, m) => a + m.indices.length / 3, 0),
    ms: Math.round(performance.now() - t0),
  };
  const materialList = [['skin', 'Hud'], ['mantle', 'Mantel (sammet)'], ['tunic', 'Tunika (sammet)'], ['leggings', 'Byxor (sammet)'], ['cape', 'Cape'], ['boot', 'Stövlar (läder)'], ['glove', 'Handskar (läder)'], ['belt', 'Bälte (läder)'], ['wood', 'Stav (trä)'], ['gold', 'Guld'], ['goldBrushed', 'Borstat guld'], ['silver', 'Silver'], ['hair', 'Hår'], ['eye', 'Ögon'], ['crystal', 'Kristall'], ['moonstone', 'Månsten'], ['stone', 'Sten']];
  buildUI({ ARKIT, VISEMES, expr, lip, exprPreset: { value: params.get('expr') ?? 'neutral' }, setExpression, playLipSync, previewViseme, betas, BETAS, cam, light, view, ev100, setEnv, materials: M, materialList, SRGB: THREE.SRGBColorSpace, iorFromReflectance, setPose: (n) => setPose(n), poseName: () => poseName, onShape: () => { applyShape(); placeHeadProps(); }, onCamera: applyExposure, onLight: rebuildEnvironment, onView: applyView, setLayer: (layer, on) => { if (layer === 'subsurface') labUniforms.sssOn.value = on ? 1 : 0; else allMaterials.forEach((m) => setLayer(m, layer, on)); }, labUniforms, renderer, focus, info, bones: SMPL });
  status.remove();
  focus(params.get('view') ?? 'full', true);
  if (params.has('betas')) { params.get('betas').split(',').forEach((b, i) => { betas[i] = +b; }); applyShape(); placeHeadProps(); }
  if (params.get('mode')) { view.mode = params.get('mode'); applyView(); }
  if (params.has('expr')) { setExpression(params.get('expr')); for (const n of ARKIT) expr.now[n] = expr.target[n]; }
  if (params.has('viseme')) { Object.assign(expr.target, VISEMES[params.get('viseme')] ?? {}); Object.assign(expr.now, expr.target); }
  if (params.has('debug')) Object.assign(window, { velaDebug: { expr, skinned, eyeMeshes, mouthMeshes, eyesDesign, mouthZ } });
  document.body.dataset.ready = '1';
}

// camera presets
let camTween = null;
function focus(which, instant = false) {
  const presets = {
    full: { pos: V(1.05, 1.2, 3.55), target: V(0, 0.88, 0) },
    face: { pos: V(0.13, 1.44, 0.55), target: V(0, 1.41, 0.03) },
    back: { pos: V(-1.3, 1.3, -3.0), target: V(0, 0.88, 0) },
    staff: { pos: V(-0.75, 1.5, 1.0), target: V(-0.2, 1.3, 0.2) },
  };
  const p = presets[which] ?? presets.full;
  if (instant) { camera.position.copy(p.pos); controls.target.copy(p.target); controls.update(); return; }
  camTween = { t: 0, fromP: camera.position.clone(), fromT: controls.target.clone(), toP: p.pos, toT: p.target };
}

// eyes follow the camera, blink now and then
// ------------------------------------------------------------------ expressions: ARKit weights, lip sync, the mouth
let eyesDesign = [], mouthZ = 0.06;
/** The ARKit weights the sliders and presets ask for, the weights shown now (eased), and the lip-sync player. */
const expr = { target: Object.fromEntries(ARKIT.map((n) => [n, 0])), now: Object.fromEntries(ARKIT.map((n) => [n, 0])), shown: {} };
const lip = { track: null, length: 0, charT: [], t: 0, playing: false, strength: 1, viseme: null, visemeT: 0 };
const mouthGroup = new THREE.Group();
const mouthMeshes = [];
function buildMouth() {
  // the mouth's inside, seen only through the lips: a back-faced bag (its near wall is culled wherever it pokes out),
  // two rows of teeth bent along an arc, and a tongue; built in design space, drawn at the head's size
  const bagMat = filament({ baseColor: '#4a1820', roughness: 0.75, reflectance: 0.35 });
  bagMat.side = THREE.BackSide;
  const teethMat = filament({ baseColor: '#f1ebe0', roughness: 0.32, clearCoat: 0.3, clearCoatRoughness: 0.2 });
  const tongueMat = filament({ baseColor: '#c45a66', roughness: 0.42, reflectance: 0.35, subsurface: { color: '#ff5050', thickness: 0.5, power: 6 } });
  const toWorldGeo = (g, ao) => {
    const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) P.setXYZ(i, ...faceToWorld([P.getX(i), P.getY(i), P.getZ(i)]));
    g.computeVertexNormals();
    g.setAttribute('ao', new THREE.BufferAttribute(new Float32Array(P.count).fill(ao), 1));
    return g;
  };
  const ellipsoid = (c, r, seg = 32) => { const g = new THREE.SphereGeometry(1, seg, seg / 2); g.scale(...r); g.translate(...c); return g; };
  const arch = (R, y, h, depth) => {
    const g = new THREE.BoxGeometry(2, h, depth, 20, 2, 2), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const phi = P.getX(i) * 0.7, rr = R - P.getZ(i);
      P.setXYZ(i, rr * Math.sin(phi), y + P.getY(i), mouthZ - 0.0052 - R + rr * Math.cos(phi));
    }
    return g;
  };
  const parts = [
    ['bag', toWorldGeo(ellipsoid([0, 1.3435, mouthZ - 0.014], [0.017, 0.0135, 0.016]), 0.3), bagMat],
    ['teethUpper', toWorldGeo(arch(0.0105, 1.3457, 0.0036, 0.0018), 0.65), teethMat],
    ['teethLower', toWorldGeo(arch(0.0095, 1.3402, 0.0032, 0.0016), 0.55), teethMat],
    ['tongue', toWorldGeo(ellipsoid([0, 1.3385, mouthZ - 0.0175], [0.0088, 0.0038, 0.0095], 24), 0.55), tongueMat],
  ];
  for (const [name, g, mat] of parts) {
    const d = expressionDeltas(name, g.attributes.position.array, eyesDesign, mouthZ);
    const names = Object.keys(d);
    g.morphAttributes.position = names.map((k) => new THREE.BufferAttribute(d[k], 3));
    g.morphTargetsRelative = true;
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = name;
    mesh.userData.exprNames = names;
    mesh.morphTargetInfluences = names.map(() => 0);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mouthGroup.add(mesh);
    mouthMeshes.push(mesh);
  }
  bones[B.head].add(mouthGroup);
}
function setExpression(name) {
  const e = EXPRESSIONS[name] ?? {};
  for (const n of ARKIT) expr.target[n] = e[n] ?? 0;
}
function playLipSync(text, speak) {
  const { track, length, charT } = textToVisemes(text);
  Object.assign(lip, { track, length, charT, t: 0, playing: false, viseme: null });
  if (!speak || !('speechSynthesis' in window)) { lip.playing = true; return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'sv-SE';
  const voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('sv'));
  if (voice) u.voice = voice;
  u.onstart = () => { lip.t = 0; lip.playing = true; };
  // each spoken word puts the mouth back on the voice: move the playhead to that word's first viseme
  u.onboundary = (ev) => { const at = charT[ev.charIndex]; if (ev.name === 'word' && at != null) lip.t = at; };
  setTimeout(() => { if (!lip.playing) lip.playing = true; }, 700);
  speechSynthesis.speak(u);
}
function previewViseme(v) { lip.playing = false; lip.viseme = v; lip.visemeT = 0.7; }
function updateExpression(dt) {
  const k = 1 - Math.exp(-dt * 12);
  for (const n of ARKIT) expr.now[n] += (expr.target[n] - expr.now[n]) * k;
  const vis = {};
  if (lip.playing && lip.track) {
    lip.t += dt;
    Object.assign(vis, visemeWeightsAt(lip.track, lip.t, lip.strength));
    if (lip.t > lip.length + 0.2) lip.playing = false;
  } else if (lip.viseme) {
    lip.visemeT -= dt;
    const a = Math.max(0, Math.min(1, lip.visemeT / 0.15, (0.7 - lip.visemeT) / 0.08));
    for (const [n, v] of Object.entries(VISEMES[lip.viseme])) vis[n] = v * a;
    if (lip.visemeT <= 0) lip.viseme = null;
  }
  const close = eyeState.blink > 0 ? Math.sin((eyeState.blink / 0.14) * Math.PI) : 0;
  for (const n of ARKIT) {
    let v = expr.now[n] + (vis[n] ?? 0);
    if (n === 'eyeBlinkLeft' || n === 'eyeBlinkRight') v = Math.max(v, close);
    expr.shown[n] = Math.min(1, Math.max(0, v));
  }
  for (const m of [...skinned, ...mouthMeshes]) {
    const names = m.userData.exprNames;
    if (!names?.length) continue;
    const base = m.isSkinnedMesh ? 6 : 0;
    for (let j = 0; j < names.length; j++) m.morphTargetInfluences[base + j] = expr.shown[names[j]];
  }
}

const eyeState = { yaw: 0, pitch: 0, nextBlink: 2, blink: 0, clock: 0 };
function updateEyes(t, dt) {
  if (!eyeMeshes.length) return;
  const head = bones[B.head];
  const local = head.worldToLocal(camera.position.clone());
  const c = eyeMeshes[0].position.clone().add(eyeMeshes[1].position).multiplyScalar(0.5);
  local.sub(c);
  // ARKit's look shapes steer the gaze; with none set, the eyes follow the camera
  const w = expr.shown;
  const lookX = ((w.eyeLookOutLeft ?? 0) - (w.eyeLookInLeft ?? 0) + (w.eyeLookInRight ?? 0) - (w.eyeLookOutRight ?? 0)) / 2;
  const lookY = ((w.eyeLookUpLeft ?? 0) - (w.eyeLookDownLeft ?? 0) + (w.eyeLookUpRight ?? 0) - (w.eyeLookDownRight ?? 0)) / 2;
  const follow = 1 - Math.min(1, Math.abs(lookX) + Math.abs(lookY));
  const yaw = THREE.MathUtils.clamp(Math.atan2(local.x, local.z), -0.45, 0.45) * follow + 0.45 * lookX;
  const pitch = THREE.MathUtils.clamp(Math.atan2(local.y, Math.hypot(local.x, local.z)), -0.3, 0.3) * follow + 0.3 * lookY;
  const k = 1 - Math.exp(-dt * 10);
  eyeState.yaw += (yaw - eyeState.yaw) * k; eyeState.pitch += (pitch - eyeState.pitch) * k;
  iris.offset.set(-eyeState.yaw / (Math.PI * 2) * 0.85, -eyeState.pitch / Math.PI * 0.8);
  eyeState.clock += dt;
  if (eyeState.clock > eyeState.nextBlink && !params.has('noblink')) { eyeState.blink = 0.14; eyeState.nextBlink = eyeState.clock + 2.5 + Math.random() * 3; }
  eyeState.blink = Math.max(0, eyeState.blink - dt);
  // the lid closes from the top: squash the eyeball towards its lower edge and let the skin behind show
  const hs = 1 + 0.09 * betas[4];
  for (const m of eyeMeshes) {
    const S = m.userData.sg > 0 ? 'Left' : 'Right';
    const blink = w[`eyeBlink${S}`] ?? 0, squint = w[`eyeSquint${S}`] ?? 0, wide = w[`eyeWide${S}`] ?? 0;
    // the top edge follows the lash line of face.js down from the visible rim; above the rim the face hides the eye
    const e = eyesDesign.find((q) => q.sg === m.userData.sg);
    const rimN = e ? (e.rim - e.c[1]) / e.r[1] : 0.9, lowN = e ? (e.lowRim - e.c[1]) / e.r[1] : -0.3;
    const a = blink + 0.35 * squint;
    const bottom = 1;
    let top = 1 + 0.12 * wide;
    if (a > 0) top = Math.min(1, rimN - LID_CLOSE * (rimN - lowN) * a + (1 - rimN) * (1 - Math.min(1, a * 8)));
    top = Math.max(0.02 - bottom, top);
    const ry = m.userData.scale.y * hs;
    m.scale.y = ry * (top + bottom) / 2;
    m.position.y = m.userData.restY + ry * (top - bottom) / 2;
  }
}

function updateColliders() {
  colliders.length = 0;
  const add = (name, r, off = V(0, 0, 0)) => colliders.push({ p: bones[B[name]].localToWorld(off.clone()), r });
  add('spine3', 0.13, V(0, 0.0, -0.01)); add('spine2', 0.12); add('spine1', 0.11); add('pelvis', 0.14, V(0, -0.03, -0.01));
  add('l_hip', 0.08, V(0, -0.15, 0)); add('r_hip', 0.08, V(0, -0.15, 0)); add('l_knee', 0.06, V(0, -0.12, 0)); add('r_knee', 0.06, V(0, -0.12, 0));
  add('head', 0.125, V(0, 0.1, -0.01)); add('neck', 0.06);
  add('pelvis', 0.2, V(0, -0.2, -0.03));
}

const timer = new THREE.Timer();
timer.connect(document);
let simT = 0;
function frame(ts) {
  timer.update(ts);
  const dt = Math.min(timer.getDelta(), 1 / 20);
  const t = timer.getElapsed();
  if (shape) {
    applyPose(t, dt);
    rig.updateMatrixWorld(true);
    updateColliders();
    simT += dt;
    const step = 1 / 120;
    while (simT >= step) { springs.forEach((s) => s.update(step)); simT -= step; }
    updateExpression(dt);
    updateEyes(t, dt);
    if (staff.userData.crystal) staff.userData.crystal.rotation.y = t * 0.5;
  }
  if (camTween) {
    camTween.t = Math.min(1, camTween.t + dt / 0.8);
    const k = 1 - Math.pow(1 - camTween.t, 3);
    camera.position.lerpVectors(camTween.fromP, camTween.toP, k);
    controls.target.lerpVectors(camTween.fromT, camTween.toT, k);
    if (camTween.t >= 1) camTween = null;
  }
  controls.update();
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(frame);
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
main().catch((e) => { say('Fel: ' + e.message); console.error(e); });
