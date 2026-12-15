// Everroom café study: a physically lit oak café, built entirely in code.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { filament, labUniforms } from './materials.js';
import { buildCafe, RUG } from './scene.js';
import { WALLS } from './room.js';

const params = new URLSearchParams(location.search);
const status = document.getElementById('status');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || params.has('still');

// ------------------------------------------------------------------ renderer
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.05, 150);

// ------------------------------------------------------------------ physical camera and presets
// EV100 from aperture, shutter and ISO; exposure = 1 / (1.2 · 2^EV100) (Filament). Lights in candela and lux,
// the environment and the view outside in cd/m², all pre-exposed.
const PRESETS = {
  kvall: { cam: [2.0, 1 / 30, 800], ec: 0.6, sunLux: 0, outside: 0, lamps: 1, glow: 1 },
  dag: { cam: [2.8, 1 / 60, 200], ec: 0, sunLux: 70000, outside: 1, lamps: 1, glow: 0.12 },
};
let preset = PRESETS[params.get('preset')] ? params.get('preset') : 'kvall';
const ev100 = (p) => Math.log2((p.cam[0] * p.cam[0]) / p.cam[1] * 100 / p.cam[2]);
const exposureOf = (p) => (1 / (1.2 * Math.pow(2, ev100(p)))) * Math.pow(2, p.ec + (+params.get('ec') || 0));

function kelvinColor(k) {
  const t = k / 100;
  const r = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332);
  const g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
  const c = new THREE.Color().setRGB(...[r, g, b].map((x) => Math.min(255, Math.max(0, x)) / 255), THREE.SRGBColorSpace);
  return c.multiplyScalar(1 / Math.max(c.r, c.g, c.b));
}

// ------------------------------------------------------------------ materials (Filament parameters)
const VC = { vertexColors: true };
const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.04, metalness: 0, ior: 1.52, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, vertexColors: true });
// premultiplied-style blend: the reflection adds in full, the view through is dimmed only by the glass' opacity
Object.assign(glassMat, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation });
glassMat.userData = { noShadow: true, noReceive: true, order: 2 };
const glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
glowMat.userData = { noShadow: true, nits: 2600, k: 2300 };
const frostMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide });
frostMat.userData = { noShadow: true, nits: 160, k: 2600 };
const rugTex = rugTexture();
const MATS = {
  oak: filament({ ...VC, baseColor: '#ad7c55', roughness: 0.4, grain: { kind: 'wood', depth: 0.00025, scale: 0.28, color: 0.65, rough: 0.6 } }),
  oakFloor: filament({ ...VC, baseColor: '#9c6c48', roughness: 0.36, grain: { kind: 'wood', depth: 0.0003, scale: 0.25, color: 0.7, rough: 0.6 } }),
  oakDark: filament({ ...VC, baseColor: '#4a2a17', roughness: 0.34, grain: { kind: 'wood', depth: 0.00015, scale: 0.4, color: 0.4, rough: 0.4 } }),
  plaster: filament({ ...VC, baseColor: '#e6dac4', roughness: 0.92, reflectance: 0.35, grain: { kind: 'plaster', depth: 0.00025, scale: 1, color: 0.6, rough: 0.5 } }),
  ceiling: filament({ ...VC, baseColor: '#e9dfcb', roughness: 0.95, reflectance: 0.3, grain: { kind: 'plaster', depth: 0.0002, scale: 1.3, color: 0.5, rough: 0.4 } }),
  marble: filament({ ...VC, baseColor: '#ece7de', roughness: 0.16, reflectance: 0.5, clearCoat: 0.5, clearCoatRoughness: 0.08, grain: { kind: 'marble', depth: 0.00004, scale: 1, color: 1, rough: 1 } }),
  brass: filament({ ...VC, baseColor: [0.86, 0.63, 0.3], metallic: 1, roughness: 0.26 }),
  chrome: filament({ ...VC, baseColor: [0.62, 0.62, 0.62], metallic: 1, roughness: 0.07 }),
  iron: filament({ ...VC, baseColor: '#1a1714', roughness: 0.45 }),
  mirror: filament({ ...VC, baseColor: [0.8, 0.78, 0.72], metallic: 1, roughness: 0.035 }),
  glass: glassMat,
  glow: glowMat,
  frost: frostMat,
  curtain: filament({ ...VC, baseColor: '#22361c', roughness: 0.85, cloth: { subsurfaceColor: '#34522a' }, sheenColor: '#86a46e', sheenRoughness: 0.42, doubleSided: true }),
  velvetMoss: filament({ ...VC, baseColor: '#1f3419', roughness: 0.85, cloth: { subsurfaceColor: '#2f4f26' }, sheenColor: '#b4d09a', sheenRoughness: 0.33 }),
  velvetOx: filament({ ...VC, baseColor: '#45101a', roughness: 0.85, cloth: { subsurfaceColor: '#62182a' }, sheenColor: '#d8848c', sheenRoughness: 0.33 }),
  leather: filament({ ...VC, baseColor: '#7a3e1c', roughness: 0.4, grain: { kind: 'leather', depth: 0.0004, scale: 1.0, color: 0.75, rough: 1 } }),
  leatherOx: filament({ ...VC, baseColor: '#4c1a14', roughness: 0.4, grain: { kind: 'leather', depth: 0.0003, scale: 1.4, color: 0.7, rough: 1 } }),
  books: filament({ ...VC, baseColor: '#ffffff', roughness: 0.72 }),
  ceramic: filament({ ...VC, baseColor: '#f4efe4', roughness: 0.1 }),
  bottle: filament({ ...VC, baseColor: '#ffffff', roughness: 0.06 }),
  matte: filament({ ...VC, baseColor: '#ffffff', roughness: 0.78 }),
  painting: filament({ ...VC, baseColor: '#ffffff', map: paintingTexture(), roughness: 0.45 }),
  rug: filament({ ...VC, baseColor: '#ffffff', map: rugTex, roughness: 0.95 }),
  leaf: filament({ ...VC, baseColor: '#d8e0c8', roughness: 0.42, reflectance: 0.4, subsurface: { color: '#121e06', thickness: 0.75, power: 6 }, doubleSided: true }),
  orchid: filament({ ...VC, baseColor: '#c2548c', roughness: 0.5, sheenColor: '#ffd6ea', sheenRoughness: 0.5, subsurface: { color: '#e0558e', thickness: 0.3, power: 5 }, doubleSided: true }),
  orchidLip: filament({ ...VC, baseColor: '#7c1848', roughness: 0.4, subsurface: { color: '#c02a60', thickness: 0.3, power: 5 }, doubleSided: true }),
};

/** Three small oil landscapes side by side (meadow at dusk, birches by water, a hill farm), all brush dabs. */
function paintingTexture() {
  const c = document.createElement('canvas');
  c.width = 1536; c.height = 512;
  const g = c.getContext('2d', { willReadFrequently: true });
  let s = 11;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const scenes = [
    { sky: ['#2c3a4a', '#c99a6a'], hills: ['#3d4a2e', '#2b3a24', '#1e2a1a'], sun: '#f2c46d' },
    { sky: ['#8fa5a8', '#e6dcc4'], hills: ['#6b7a4a', '#4f6b45', '#324a30'], sun: null },
    { sky: ['#5a6e86', '#e7c9a0'], hills: ['#7a6a3a', '#56603a', '#3a4a2a'], sun: '#efe0b0' },
  ];
  scenes.forEach((sc, i) => {
    const x0 = i * 512;
    const gr = g.createLinearGradient(0, 0, 0, 300);
    gr.addColorStop(0, sc.sky[0]); gr.addColorStop(1, sc.sky[1]);
    g.fillStyle = gr; g.fillRect(x0, 0, 512, 512);
    if (sc.sun) { g.fillStyle = sc.sun; g.globalAlpha = 0.8; g.beginPath(); g.arc(x0 + 150 + i * 90, 230, 26, 0, 7); g.fill(); g.globalAlpha = 1; }
    sc.hills.forEach((col, k) => {
      g.fillStyle = col; g.beginPath(); g.moveTo(x0, 512);
      const base = 250 + k * 70, amp = 50 - k * 10, ph = r() * 6;
      for (let x = 0; x <= 512; x += 8) g.lineTo(x0 + x, base - amp * Math.sin(x / 120 + ph) - 12 * Math.sin(x / 31 + ph * 2));
      g.lineTo(x0 + 512, 512); g.closePath(); g.fill();
    });
    // trees as clusters of dabs
    for (let t = 0; t < 7; t++) {
      const tx = x0 + 30 + r() * 450, ty = 300 + r() * 120, th = 50 + r() * 90;
      g.fillStyle = '#2a2018'; g.fillRect(tx - 2, ty - th * 0.4, 4, th * 0.4);
      for (let d = 0; d < 40; d++) { g.fillStyle = ['#24361f', '#33482a', '#4f6b45', '#1b2817'][(r() * 4) | 0]; g.globalAlpha = 0.85; g.beginPath(); g.ellipse(tx + (r() - 0.5) * th * 0.5, ty - th * 0.4 - r() * th * 0.6, 5 + r() * 9, 4 + r() * 6, r() * 3, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    }
    if (i === 1) { g.fillStyle = 'rgba(200,215,220,0.55)'; g.fillRect(x0, 400, 512, 40); }
    // brushwork everywhere
    for (let d = 0; d < 2600; d++) {
      const x = x0 + r() * 512, y = r() * 512;
      const p = g.getImageData(x | 0, y | 0, 1, 1).data;
      const k = 0.85 + r() * 0.3;
      g.fillStyle = `rgb(${p[0] * k},${p[1] * k},${p[2] * k})`;
      g.globalAlpha = 0.5;
      g.beginPath(); g.ellipse(x, y, 3 + r() * 6, 1.5 + r() * 2, r() * 0.6 - 0.3, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function rugTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 704;
  const g = c.getContext('2d');
  const W = c.width, H = c.height;
  const ox = '#5a181d', moss = '#2f4630', linen = '#d9ccb0', ochre = '#a8783e', bark = '#2c241d', rose = '#8a3a42';
  g.fillStyle = moss; g.fillRect(0, 0, W, H);
  const band = (i, col) => { g.fillStyle = col; g.fillRect(i, i, W - 2 * i, H - 2 * i); };
  band(10, linen); band(16, bark); band(22, ox);
  // border of repeating stepped diamonds
  g.save();
  for (let x = 40; x < W - 30; x += 28) for (const y of [36, H - 36]) diamond(g, x, y, 10, linen, ochre);
  for (let y = 64; y < H - 50; y += 28) for (const x of [36, W - 36]) diamond(g, x, y, 10, linen, ochre);
  g.restore();
  band(56, bark); band(62, ochre); band(66, ox);
  // field: an all-over lattice and a central medallion
  g.strokeStyle = 'rgba(30,10,12,0.55)'; g.lineWidth = 2;
  for (let x = 66; x < W - 66; x += 36) for (let y = 66; y < H - 66; y += 36) { g.beginPath(); g.moveTo(x + 18, y); g.lineTo(x + 36, y + 18); g.lineTo(x + 18, y + 36); g.lineTo(x, y + 18); g.closePath(); g.stroke(); }
  const cx = W / 2, cy = H / 2;
  for (const [r, col] of [[150, bark], [140, linen], [130, moss], [104, ochre], [96, rose], [70, linen], [62, ox], [36, ochre], [20, moss]]) { g.fillStyle = col; g.beginPath(); g.moveTo(cx, cy - r * 1.35); g.lineTo(cx + r, cy); g.lineTo(cx, cy + r * 1.35); g.lineTo(cx - r, cy); g.closePath(); g.fill(); }
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { g.fillStyle = moss; g.beginPath(); g.moveTo(cx + sx * (W / 2 - 66), cy + sy * (H / 2 - 66)); g.lineTo(cx + sx * (W / 2 - 66) - sx * 110, cy + sy * (H / 2 - 66)); g.lineTo(cx + sx * (W / 2 - 66), cy + sy * (H / 2 - 66) - sy * 140); g.closePath(); g.fill(); }
  // wear and pile: fine speckle
  const img = g.getImageData(0, 0, W, H);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 26;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function diamond(g, x, y, r, a, b) {
  g.fillStyle = a; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); g.fill();
  g.fillStyle = b; g.beginPath(); g.moveTo(x, y - r / 2); g.lineTo(x + r / 2, y); g.lineTo(x, y + r / 2); g.lineTo(x - r / 2, y); g.closePath(); g.fill();
}

// ------------------------------------------------------------------ build
status.textContent = 'Caféet dukas fram…';
await new Promise((r) => setTimeout(r, 30));
const { b, X } = buildCafe();
const cafe = new THREE.Group();
scene.add(cafe);
const meshes = b.build(MATS, cafe);

// contact shadows: one soft decal per piece of furniture, all in one mesh
{
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.shadowColor = 'rgba(0,0,0,1)'; g.shadowBlur = 16; g.shadowOffsetX = 1000;
  g.fillStyle = '#000';
  g.beginPath(); g.roundRect(24 - 1000, 24, 80, 80, 14); g.fill();
  g.beginPath(); g.arc(192 - 1000, 64, 38, 0, Math.PI * 2); g.fill();
  const tex = new THREE.CanvasTexture(c);
  const list = [];
  for (const d of X.decals) {
    const p = new THREE.PlaneGeometry(1, 1);
    p.rotateX(-Math.PI / 2);
    p.scale(d.w * 1.25, 1, d.d * 1.25);
    p.applyMatrix4(d.m);
    const ctr = new THREE.Vector3().setFromMatrixPosition(d.m);
    const onRug = Math.abs(ctr.x - RUG.x) < RUG.w / 2 && Math.abs(ctr.z - RUG.z) < RUG.d / 2;
    const pos = p.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, onRug ? 0.0135 : 0.0015);
    const uv = p.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5 + (d.round ? 0.5 : 0));
    const col = new Float32Array(pos.count * 4);
    for (let i = 0; i < pos.count; i++) col[i * 4 + 3] = d.a;
    p.setAttribute('color', new THREE.BufferAttribute(col, 4));
    list.push(p);
  }
  const m = new THREE.Mesh(mergeGeometries(list), new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.renderOrder = 1;
  scene.add(m);
}

// light glows: camera-facing quads in one instanced draw, pulled towards the camera so walls don't cut them
const glowUniforms = { uK: { value: 1 }, uTime: { value: 0 }, uFlicker: { value: reduced ? 0 : 1 } };
{
  const base = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute('position', base.attributes.position);
  g.setAttribute('uv', base.attributes.uv);
  const n = X.glows.length;
  const ip = new Float32Array(n * 3), id = new Float32Array(n * 3);
  X.glows.forEach((gl, i) => { gl.pos.toArray(ip, i * 3); id[i * 3] = gl.size; id[i * 3 + 1] = gl.kind === 'candle' ? 1 : 0; id[i * 3 + 2] = i * 1.7; });
  g.setAttribute('iPos', new THREE.InstancedBufferAttribute(ip, 3));
  g.setAttribute('iData', new THREE.InstancedBufferAttribute(id, 3));
  g.instanceCount = n;
  const mat = new THREE.ShaderMaterial({
    uniforms: glowUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 iPos; attribute vec3 iData; varying vec2 vUv; varying float vI;
      uniform float uTime; uniform float uFlicker;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
        float s = iData.x; mv.xyz += normalize(-mv.xyz) * s * 0.6; mv.xy += position.xy * s;
        float fl = iData.y * uFlicker * (0.07 * sin(uTime * 11.0 + iData.z) * sin(uTime * 6.3 + iData.z * 2.0));
        vI = (iData.y > 0.5 ? 0.55 : 1.0) * (1.0 + fl);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vUv; varying float vI; uniform float uK;
      void main(){ float r = length(vUv * 2.0 - 1.0); float a = exp(-r * r * 9.0) * 0.32 + exp(-r * r * 45.0) * 0.4;
        a *= smoothstep(1.0, 0.7, r); gl_FragColor = vec4(vec3(1.0, 0.66, 0.34) * a * vI * uK, 1.0); }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  scene.add(mesh);
}

// ------------------------------------------------------------------ lights: one real key light, the rest baked
// At runtime only the centre lantern (evening, a shadowed spot) or the sun (day) is a real light. Every other lamp is
// baked once at load into per-vertex irradiance (lux) with Lambert falloff, a ray test against the big furniture
// (counter, tables, sofas, bookcase) for shadows, and the baked AO; evening and day are two baked sets.
const lamps = [];
const keyRec = X.lights.find((L) => L.real);
const key = new THREE.SpotLight(kelvinColor(keyRec.k), 1, 0, 1.15, 0.85, 2);
key.position.copy(keyRec.pos).add(new THREE.Vector3(0, -0.2, 0));
key.target.position.copy(key.position).add(new THREE.Vector3(0, -1, 0));
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
key.shadow.radius = 5;
key.shadow.camera.near = 0.05;
key.shadow.camera.far = 6;
scene.add(key, key.target);
lamps.push({ light: key, cd: keyRec.cd });

function bakeLight() {
  const t0 = performance.now();
  // bake sources: [pos, colour, intensity(dir from lamp to point) in cd]
  const src = (day) => {
    const out = [];
    for (const L of X.lights) {
      const c = kelvinColor(L.k);
      const down = L.real && !day ? 0 : L.cd, up = L.up ?? (L.type === 'spot' ? L.cd * 0.3 : L.cd);
      const iso = L.type !== 'spot';
      out.push({ p: L.pos, c, I: iso ? () => L.cd : (dy) => (dy < 0 ? up + (down - up) * Math.min(1, -dy * 2) : up) });
    }
    if (day) {
      // windows as soft area lights: sky through the glass, a cosine lobe into the room
      for (const w of X.windows) {
        const o = w.o, ctr = new THREE.Vector3(o.c, (o.y0 + o.y1) / 2, 0.25).applyMatrix4(w.m);
        const dir = new THREE.Vector3(0, 0, 1).transformDirection(w.m);
        out.push({ p: ctr, c: new THREE.Color(0.85, 0.92, 1.0), I: (dy, d) => 1600 * Math.max(0, d.dot(dir)) });
      }
    }
    return out;
  };
  const occ = X.occluders.map((o) => {
    const bb = new THREE.Box3(o.min, o.max).applyMatrix4(o.m);
    return { ...o, bb };
  });
  const ray = new THREE.Ray(), lp = new THREE.Vector3(), lo = new THREE.Vector3(), hit = new THREE.Vector3(), box = new THREE.Box3();
  const blocked = (p, l) => {
    const dist = p.distanceTo(l);
    ray.origin.copy(p); ray.direction.subVectors(l, p).normalize();
    for (const o of occ) {
      if (!ray.intersectBox(o.bb, hit) || hit.distanceTo(p) > dist) continue;
      lo.copy(p).applyMatrix4(o.inv); lp.copy(l).applyMatrix4(o.inv);
      const r2 = new THREE.Ray(lo, lp.clone().sub(lo).normalize());
      box.min.copy(o.min); box.max.copy(o.max);
      if (r2.intersectBox(box, hit) && hit.distanceTo(lo) < lo.distanceTo(lp) - 0.05) return true;
    }
    return false;
  };
  const sets = [src(false), src(true)];
  const p = new THREE.Vector3(), n = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3();
  let verts = 0;
  for (const mesh of Object.values(meshes)) {
    if (!mesh.material.userData.filament) continue;
    const g = mesh.geometry, pos = g.attributes.position, nor = g.attributes.normal, ao = g.attributes.ao;
    const two = mesh.material.side === THREE.DoubleSide;
    const arrs = [new Float32Array(pos.count * 3), new Float32Array(pos.count * 3)];
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i); n.fromBufferAttribute(nor, i);
      q.copy(p).addScaledVector(n, 0.03);
      const a = ao.getX(i);
      sets.forEach((S, si) => {
        let r = 0, gg = 0, bb = 0;
        for (const L of S) {
          d.subVectors(p, L.p);
          const d2 = d.lengthSq() + 0.02;
          d.normalize();
          let cos = -d.dot(n);
          if (two) cos = Math.abs(cos);
          cos = (cos + 0.12) / 1.12;
          if (cos <= 0) continue;
          let E = (L.I(d.y, d) * cos) / d2;
          if (E < 0.05) continue;
          if (p.y < 1.25 && blocked(q, L.p)) E *= 0.12;
          r += E * L.c.r; gg += E * L.c.g; bb += E * L.c.b;
        }
        const k = a * a;
        arrs[si][i * 3] = r * k; arrs[si][i * 3 + 1] = gg * k; arrs[si][i * 3 + 2] = bb * k;
      });
    }
    verts += pos.count;
    g.setAttribute('litE', new THREE.BufferAttribute(arrs[0], 3));
    g.setAttribute('litD', new THREE.BufferAttribute(arrs[1], 3));
  }
  return { ms: Math.round(performance.now() - t0), verts };
}
const bakeInfo = bakeLight();
const sun = new THREE.DirectionalLight(kelvinColor(5600), 1);
sun.position.set(-6 - 9, 7.5, -2.5);
sun.target.position.set(-2, 0, 0.5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
sun.shadow.radius = 3;
scene.add(sun, sun.target);

// ------------------------------------------------------------------ outside: dusk or day, trees beyond the street
const outsideUniforms = { intensity: { value: 1 }, day: { value: 0 } };
{
  const m = new THREE.ShaderMaterial({
    uniforms: outsideUniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float intensity; uniform float day; varying vec3 vDir;
      float h1(float x){ return fract(sin(x * 127.1) * 43758.5453); }
      float n1(float x){ float i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(h1(i), h1(i+1.0), f); }
      float fb(float x){ return n1(x)*0.5 + n1(x*2.1+3.0)*0.25 + n1(x*4.3+7.0)*0.125 + n1(x*9.1)*0.0625; }
      void main(){
        vec3 d = normalize(vDir); float el = d.y; float az = atan(d.z, d.x);
        vec3 zen = mix(vec3(0.35, 0.75, 1.6), vec3(260.0, 430.0, 820.0), day);
        vec3 hor = mix(vec3(1.6, 3.6, 3.4), vec3(650.0, 760.0, 900.0), day);
        vec3 c = mix(hor, zen, pow(clamp(el, 0.0, 1.0), 0.55));
        c += (1.0 - day) * vec3(2.2, 1.2, 0.6) * exp(-max(el, 0.0) * 14.0) * smoothstep(0.2, 1.0, d.z * -0.5 + 0.5);
        float cc = fract(az * 22.0); float ci = floor(az * 22.0); float crown = sqrt(max(1.0 - pow(2.0 * cc - 1.0, 2.0), 0.0)) * (0.025 + 0.03 * h1(ci));
        float tree = 0.06 + 0.08 * fb(az * 3.0) + crown + 0.006 * n1(az * 300.0 + el * 200.0);
        float t = smoothstep(tree + 0.004, tree - 0.004, el);
        vec3 tc = mix(vec3(0.03, 0.06, 0.055), vec3(90.0, 150.0, 70.0) * (0.65 + 0.35 * n1(az * 90.0) * (0.6 + 0.4 * n1(el * 160.0 + 3.0))), day);
        c = mix(c, tc, t);
        // a few warm windows far away in the dusk
        float w = step(0.985, h1(floor(az * 160.0) + floor(el * 90.0) * 13.0)) * step(0.0, el) * step(el, 0.05) * (1.0 - day);
        c += w * vec3(14.0, 8.0, 3.0);
        vec3 gr = mix(vec3(0.04, 0.05, 0.05), vec3(160.0, 150.0, 120.0), day);
        c = mix(gr, c, smoothstep(-0.03, -0.005, el));
        gl_FragColor = vec4(c * intensity, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), m);
  sky.renderOrder = -1;
  scene.add(sky);
}

// ------------------------------------------------------------------ environment light (a simplified copy of the room)
const pmrem = new THREE.PMREMGenerator(renderer);
let envRT = null;
function buildEnvironment(p) {
  const day = p.outside;
  const env = new THREE.Scene();
  const k = (ev, dy) => new THREE.Color(...(day ? dy : ev));
  const mats = [
    k([3.0, 2.0, 1.3], [95, 85, 72]), k([2.4, 1.6, 1.0], [120, 112, 100]), k([2.0, 1.5, 1.0], [80, 74, 64]),
    k([1.4, 0.85, 0.5], [55, 40, 28]), k([3.0, 2.0, 1.3], [95, 85, 72]), k([2.4, 1.5, 0.9], [70, 56, 42]),
  ].map((c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.BackSide }));
  env.add(new THREE.Mesh(new THREE.BoxGeometry(12, 3.6, 9), mats).translateY(1.8));
  const win = new THREE.MeshBasicMaterial({ color: day ? new THREE.Color(1800, 2000, 2300) : new THREE.Color(0.7, 1.6, 1.6), side: THREE.DoubleSide });
  for (const z of [-2.6, 0, 2.6]) env.add(new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.15), win).translateX(-5.98).translateY(1.92).translateZ(z).rotateY(Math.PI / 2));
  for (const x of [-3.4, 4.4]) env.add(new THREE.Mesh(new THREE.PlaneGeometry(1.25, 2.15), win).translateZ(4.48).translateY(1.92).translateX(x));
  if (day) {
    const patch = new THREE.MeshBasicMaterial({ color: new THREE.Color(2600, 2400, 2100), side: THREE.DoubleSide });
    for (const z of [-2.6, 0, 2.6]) env.add(new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.6), patch).translateX(-3.6).translateY(0.02).translateZ(z + 0.6).rotateX(-Math.PI / 2));
  }
  const lampMat = new THREE.MeshBasicMaterial({ color: kelvinColor(2400).multiplyScalar(1600) });
  for (const L of X.lights) env.add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), lampMat).translateX(L.pos.x).translateY(L.pos.y).translateZ(L.pos.z));
  envRT?.dispose();
  envRT = pmrem.fromScene(env, 0.02, 0.1, 30);
  scene.environment = envRT.texture;
}

const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
const cubeCam = new THREE.CubeCamera(0.05, 60, cubeRT);
cubeCam.position.set(-1.0, 1.45, -3.3);
scene.add(cubeCam);
for (const k of ['mirror', 'chrome', 'brass']) { MATS[k].envMap = cubeRT.texture; MATS[k].envMapIntensity = 1; }
const mirrors = Object.values(meshes).filter((m) => m.material === MATS.mirror);
function captureReflections() {
  for (const m of mirrors) m.visible = false;
  cubeCam.update(renderer, scene);
  for (const m of mirrors) m.visible = true;
}

function applyPreset(id) {
  preset = id;
  const p = PRESETS[id];
  const e = exposureOf(p);
  buildEnvironment(p);
  scene.environmentIntensity = e;
  key.visible = !p.outside;
  key.intensity = keyRec.cd * e * p.lamps;
  labUniforms.bakeK.value = e * p.lamps;
  labUniforms.bakeMix.value = p.outside;
  sun.visible = p.sunLux > 0;
  sun.intensity = p.sunLux * e;
  sun.castShadow = p.sunLux > 0;
  outsideUniforms.intensity.value = e;
  outsideUniforms.day.value = p.outside;
  for (const m of [glowMat, frostMat]) m.color.copy(kelvinColor(m.userData.k)).multiplyScalar(m.userData.nits * e * p.lamps);
  glowUniforms.uK.value = p.glow;
  renderer.shadowMap.needsUpdate = true;
  captureReflections();
  needsRender = true;
  document.querySelectorAll('[data-preset]').forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.preset === id)));
}

// ------------------------------------------------------------------ camera, orbit and spots
const controls = new OrbitControls(camera, renderer.domElement);
controls.enablePan = false;
controls.enableDamping = !reduced;
controls.dampingFactor = 0.08;
controls.rotateSpeed = 0.55;
controls.minDistance = 0.35;
controls.maxDistance = 6.5;
controls.maxPolarAngle = Math.PI * 0.9;
const SPOTS = {
  entre: { pos: [2.6, 1.62, 3.85], target: [-1.3, 1.15, -3.2] },
  bar: { pos: [0.45, 1.5, -0.55], target: [-1.35, 1.2, -3.9] },
  soffor: { pos: [1.85, 1.6, 3.15], target: [4.9, 0.55, -0.7] },
  fonster: { pos: [-3.9, 1.28, 1.15], target: [-5.95, 1.12, -0.05] },
};
const lo = new THREE.Vector3(-5.72, 0.3, -4.22), hi = new THREE.Vector3(5.72, 3.35, 4.22);
let tween = null;
function goTo(id, instant = reduced) {
  const s = SPOTS[id];
  if (!s) return;
  const to = { pos: new THREE.Vector3(...s.pos), target: new THREE.Vector3(...s.target) };
  document.querySelectorAll('[data-spot]').forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.spot === id)));
  if (instant) { camera.position.copy(to.pos); controls.target.copy(to.target); controls.update(); tween = null; return; }
  tween = { from: { pos: camera.position.clone(), target: controls.target.clone() }, to, t0: performance.now(), dur: 1200 };
}
goTo(SPOTS[params.get('view')] ? params.get('view') : 'entre', true);

// ------------------------------------------------------------------ UI
document.querySelectorAll('[data-preset]').forEach((el) => el.addEventListener('click', () => applyPreset(el.dataset.preset)));
document.querySelectorAll('[data-spot]').forEach((el) => el.addEventListener('click', () => goTo(el.dataset.spot)));
const hud = document.getElementById('hud');
if (params.get('hud') === '0') document.body.classList.add('clean');
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ------------------------------------------------------------------ quality tiers, adaptive pixel ratio
// Auto starts at 1.5× on touch screens (2× elsewhere), then steps the pixel ratio down while the camera moves at
// under ~45 fps (wood and plaster grain go off at 1× and below) and back up when there is room.
const DPR = devicePixelRatio || 1, touch = matchMedia('(pointer: coarse)').matches;
const LADDER = [2, 1.5, 1.25, 1, 0.75].filter((r, i, a) => r <= Math.max(DPR, 1) || r === 1 || i === a.length - 1);
const MANUAL = { hog: Math.min(DPR, 2), medel: Math.min(DPR, 1.5), lag: 1 };
const TIER_NAME = { hog: 'Hög', medel: 'Medel', lag: 'Låg', auto: 'Auto' };
let mode = ['auto', 'hog', 'medel', 'lag'].includes(params.get('q')) ? params.get('q') : 'auto';
let rung = LADDER.findIndex((r) => r <= (touch ? Math.min(DPR, 1.5) : Math.min(DPR, 2)));
if (rung < 0) rung = LADDER.length - 2;
let pr = 1;
function setQuality() {
  pr = mode === 'auto' ? LADDER[rung] : MANUAL[mode];
  renderer.setPixelRatio(pr);
  renderer.setSize(innerWidth, innerHeight);
  labUniforms.grainOn.value = pr >= 1.5 || mode === 'hog' ? 1 : 0;
  needsRender = true;
  document.querySelectorAll('[data-q]').forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.q === mode)));
}
document.querySelectorAll('[data-q]').forEach((el) => el.addEventListener('click', () => { mode = el.dataset.q; setQuality(); }));

// ------------------------------------------------------------------ render on demand
let needsRender = true;
const bench = params.has('bench');
controls.addEventListener('change', () => { needsRender = true; });
addEventListener('resize', () => { needsRender = true; });
setQuality();
applyPreset(preset);

const info = { calls: 0, triangles: 0 };
let lastT = 0, lastFlicker = 0, fps = 0, moving = [];
const tierLabel = () => (mode === 'auto' ? `Auto · ${pr}×` : `${TIER_NAME[mode]} · ${pr}×`);
function frame(now) {
  if (tween) {
    const t = Math.min((now - tween.t0) / tween.dur, 1), k = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    camera.position.lerpVectors(tween.from.pos, tween.to.pos, k);
    controls.target.lerpVectors(tween.from.target, tween.to.target, k);
    if (t >= 1) tween = null;
    needsRender = true;
  }
  if (controls.update()) needsRender = true;
  camera.position.clamp(lo, hi);
  // candle flicker is the only idle animation: a few frames a second, none with reduced motion
  const flicker = !reduced && now - lastFlicker > 90;
  const active = needsRender || bench;
  if (!active && !flicker) { lastT = 0; return; }
  if (flicker) lastFlicker = now;
  glowUniforms.uTime.value = now / 1000;
  renderer.render(scene, camera);
  info.calls = renderer.info.render.calls;
  info.triangles = renderer.info.render.triangles;
  needsRender = false;
  // adaptive tier: judge only frames rendered back to back while something moves
  if (active && lastT) {
    moving.push(now - lastT);
    if (moving.length >= 45) {
      moving.sort((x, y) => x - y);
      const med = moving[moving.length >> 1];
      fps = 1000 / med;
      moving = [];
      if (mode === 'auto' && !bench) {
        if (fps < 45 && rung < LADDER.length - 1) { rung++; setQuality(); }
        else if (fps > 58 && rung > 0 && LADDER[rung - 1] <= Math.min(DPR, 2)) { rung--; setQuality(); }
      }
    }
  }
  lastT = active ? now : 0;
  hud.textContent = `${fps ? fps.toFixed(0) : '–'} fps · ${info.calls} anrop · ${(info.triangles / 1000).toFixed(0)}k trianglar · ${tierLabel()}`;
}
renderer.setAnimationLoop(frame);
frame(performance.now());
status.remove();

// test hooks for the shot script: draw-call counts and image exposure statistics
window.cafe = {
  meshes: () => Object.fromEntries(Object.entries(meshes).map(([k, m]) => [k, Math.round(m.geometry.index.count / 3)]).sort((a, c) => c[1] - a[1])),
  info: () => ({ ...info, lights: preset === 'dag' ? 1 : lamps.length, preset, pr, bake: bakeInfo }),
  stats() {
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    const i = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
    renderer.render(scene, camera);
    const c = document.createElement('canvas');
    c.width = 200; c.height = Math.round((200 * innerHeight) / innerWidth);
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(renderer.domElement, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let sum = 0, clip = 0, black = 0;
    const n = d.length / 4;
    for (let k = 0; k < d.length; k += 4) {
      const l = (0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]) / 255;
      sum += l; if (l > 0.97) clip++; if (l < 0.04) black++;
    }
    return { mean: +(sum / n).toFixed(3), clipped: +(clip / n).toFixed(3), black: +(black / n).toFixed(3), ...i };
  },
};
requestAnimationFrame(() => requestAnimationFrame(() => { document.body.dataset.ready = '1'; }));
