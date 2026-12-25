// The café drawn: renderer, physical camera and exposure, materials, the light bake, the sun, the view outside, the
// environment light, mirror reflections, shadows, contact shadows, light glows and the candle flicker. The caller owns
// the camera's position, the canvas size, quality and when to render (on demand).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createLabUniforms, filament, type FilamentMaterial, type FilamentParams } from './materials';
import { buildCafe, RUG } from './scene';
import type { BuiltMesh, MaterialFlags, MaterialKey } from './kit';

export type LightPreset = 'evening' | 'day';

export interface CafeStage {
	readonly scene: THREE.Scene;
	/** In the town: the café's room behind its windows, in the café's own coordinates. Figures put there show through. */
	readonly inside?: THREE.Object3D;
	/** Same fov, near and far as the study; the caller positions it every frame. */
	readonly camera: THREE.PerspectiveCamera;
	setPreset(preset: LightPreset): void;
	/** Pixel ratio and whether wood/plaster grain is on (study: grain on at pr >= 1.5 or 'hog'). */
	setQuality(pixelRatio: number, grain: boolean): void;
	/** CSS pixels; updates aspect and renderer size. */
	resize(width: number, height: number): void;
	/** The next render() draws. */
	invalidate(): void;
	/** Draws if invalidated or force, plus the candle flicker every ~90 ms unless reduced motion. Returns whether it drew. */
	render(now: number, force?: boolean): boolean;
	/** Raycasts the café's furniture and room from normalized device coords; nearest hit point or null. */
	pick(ndcX: number, ndcY: number): { x: number; y: number; z: number } | null;
	stats(): { calls: number; triangles: number };
	/** Disposes every geometry, material, texture, render target, PMREM and the renderer; removes nothing from the DOM. */
	dispose(): void;
}

// ------------------------------------------------------------------ physical camera and presets
// EV100 from aperture, shutter and ISO; exposure = 1 / (1.2 · 2^EV100) (Filament). Lights in candela and lux,
// the environment and the view outside in cd/m², all pre-exposed.
interface Preset {
	/** Aperture (f-number), shutter (s), ISO. */
	readonly cam: readonly [number, number, number];
	/** Exposure compensation in stops. */
	readonly ec: number;
	readonly sunLux: number;
	/** 1 by day (sky, sun, daylight bake), 0 in the evening. */
	readonly outside: 0 | 1;
	readonly lamps: number;
	readonly glow: number;
}
const PRESETS: Readonly<Record<LightPreset, Preset>> = {
	evening: { cam: [2.0, 1 / 30, 800], ec: 0.6, sunLux: 0, outside: 0, lamps: 1, glow: 1 },
	day: { cam: [2.8, 1 / 60, 200], ec: 0, sunLux: 70000, outside: 1, lamps: 1, glow: 0.12 },
};
const ev100 = (p: Preset): number => Math.log2(((p.cam[0] * p.cam[0]) / p.cam[1]) * (100 / p.cam[2]));
const exposureOf = (p: Preset): number => (1 / (1.2 * Math.pow(2, ev100(p)))) * Math.pow(2, p.ec);

function kelvinColor(k: number): THREE.Color {
	const t = k / 100;
	const r = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332);
	const g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755);
	const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
	const cl = (x: number): number => Math.min(255, Math.max(0, x)) / 255;
	const c = new THREE.Color().setRGB(cl(r), cl(g), cl(b), THREE.SRGBColorSpace);
	return c.multiplyScalar(1 / Math.max(c.r, c.g, c.b));
}

function context2d(c: HTMLCanvasElement, settings?: CanvasRenderingContext2DSettings): CanvasRenderingContext2D {
	const g = c.getContext('2d', settings);
	if (!g) throw new Error('no 2D canvas');
	return g;
}

// ------------------------------------------------------------------ canvas textures
/** Three small oil landscapes side by side (meadow at dusk, birches by water, a hill farm), all brush dabs. */
function paintingTexture(): THREE.CanvasTexture {
	const c = document.createElement('canvas');
	c.width = 1536;
	c.height = 512;
	const g = context2d(c, { willReadFrequently: true });
	let s = 11;
	const r = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
	const scenes = [
		{ sky: ['#2c3a4a', '#c99a6a'], hills: ['#3d4a2e', '#2b3a24', '#1e2a1a'], sun: '#f2c46d' },
		{ sky: ['#8fa5a8', '#e6dcc4'], hills: ['#6b7a4a', '#4f6b45', '#324a30'], sun: null },
		{ sky: ['#5a6e86', '#e7c9a0'], hills: ['#7a6a3a', '#56603a', '#3a4a2a'], sun: '#efe0b0' },
	] as const;
	const DABS = ['#24361f', '#33482a', '#4f6b45', '#1b2817'] as const;
	scenes.forEach((sc, i) => {
		const x0 = i * 512;
		const gr = g.createLinearGradient(0, 0, 0, 300);
		gr.addColorStop(0, sc.sky[0]);
		gr.addColorStop(1, sc.sky[1]);
		g.fillStyle = gr;
		g.fillRect(x0, 0, 512, 512);
		if (sc.sun) {
			g.fillStyle = sc.sun;
			g.globalAlpha = 0.8;
			g.beginPath();
			g.arc(x0 + 150 + i * 90, 230, 26, 0, 7);
			g.fill();
			g.globalAlpha = 1;
		}
		sc.hills.forEach((col, k) => {
			g.fillStyle = col;
			g.beginPath();
			g.moveTo(x0, 512);
			const base = 250 + k * 70;
			const amp = 50 - k * 10;
			const ph = r() * 6;
			for (let x = 0; x <= 512; x += 8)
				g.lineTo(x0 + x, base - amp * Math.sin(x / 120 + ph) - 12 * Math.sin(x / 31 + ph * 2));
			g.lineTo(x0 + 512, 512);
			g.closePath();
			g.fill();
		});
		// trees as clusters of dabs
		for (let t = 0; t < 7; t++) {
			const tx = x0 + 30 + r() * 450;
			const ty = 300 + r() * 120;
			const th = 50 + r() * 90;
			g.fillStyle = '#2a2018';
			g.fillRect(tx - 2, ty - th * 0.4, 4, th * 0.4);
			for (let d = 0; d < 40; d++) {
				g.fillStyle = DABS[Math.floor(r() * 4)];
				g.globalAlpha = 0.85;
				g.beginPath();
				const ex = tx + (r() - 0.5) * th * 0.5;
				const ey = ty - th * 0.4 - r() * th * 0.6;
				const rx = 5 + r() * 9;
				const ry = 4 + r() * 6;
				g.ellipse(ex, ey, rx, ry, r() * 3, 0, 7);
				g.fill();
			}
			g.globalAlpha = 1;
		}
		if (i === 1) {
			g.fillStyle = 'rgba(200,215,220,0.55)';
			g.fillRect(x0, 400, 512, 40);
		}
		// brushwork everywhere
		for (let d = 0; d < 2600; d++) {
			const x = x0 + r() * 512;
			const y = r() * 512;
			const p = g.getImageData(Math.trunc(x), Math.trunc(y), 1, 1).data;
			const k = 0.85 + r() * 0.3;
			g.fillStyle = `rgb(${String(p[0] * k)},${String(p[1] * k)},${String(p[2] * k)})`;
			g.globalAlpha = 0.5;
			g.beginPath();
			const rx = 3 + r() * 6;
			const ry = 1.5 + r() * 2;
			g.ellipse(x, y, rx, ry, r() * 0.6 - 0.3, 0, 7);
			g.fill();
		}
		g.globalAlpha = 1;
	});
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 4;
	return t;
}

function diamond(g: CanvasRenderingContext2D, x: number, y: number, r: number, a: string, b: string): void {
	g.fillStyle = a;
	g.beginPath();
	g.moveTo(x, y - r);
	g.lineTo(x + r, y);
	g.lineTo(x, y + r);
	g.lineTo(x - r, y);
	g.closePath();
	g.fill();
	g.fillStyle = b;
	g.beginPath();
	g.moveTo(x, y - r / 2);
	g.lineTo(x + r / 2, y);
	g.lineTo(x, y + r / 2);
	g.lineTo(x - r / 2, y);
	g.closePath();
	g.fill();
}

function rugTexture(): THREE.CanvasTexture {
	const c = document.createElement('canvas');
	c.width = 512;
	c.height = 704;
	const g = context2d(c);
	const W = c.width;
	const H = c.height;
	const ox = '#5a181d';
	const moss = '#2f4630';
	const linen = '#d9ccb0';
	const ochre = '#a8783e';
	const bark = '#2c241d';
	const rose = '#8a3a42';
	g.fillStyle = moss;
	g.fillRect(0, 0, W, H);
	const band = (i: number, col: string): void => {
		g.fillStyle = col;
		g.fillRect(i, i, W - 2 * i, H - 2 * i);
	};
	band(10, linen);
	band(16, bark);
	band(22, ox);
	// border of repeating stepped diamonds
	g.save();
	for (let x = 40; x < W - 30; x += 28) for (const y of [36, H - 36]) diamond(g, x, y, 10, linen, ochre);
	for (let y = 64; y < H - 50; y += 28) for (const x of [36, W - 36]) diamond(g, x, y, 10, linen, ochre);
	g.restore();
	band(56, bark);
	band(62, ochre);
	band(66, ox);
	// field: an all-over lattice and a central medallion
	g.strokeStyle = 'rgba(30,10,12,0.55)';
	g.lineWidth = 2;
	for (let x = 66; x < W - 66; x += 36)
		for (let y = 66; y < H - 66; y += 36) {
			g.beginPath();
			g.moveTo(x + 18, y);
			g.lineTo(x + 36, y + 18);
			g.lineTo(x + 18, y + 36);
			g.lineTo(x, y + 18);
			g.closePath();
			g.stroke();
		}
	const cx = W / 2;
	const cy = H / 2;
	const medallion: readonly (readonly [number, string])[] = [
		[150, bark],
		[140, linen],
		[130, moss],
		[104, ochre],
		[96, rose],
		[70, linen],
		[62, ox],
		[36, ochre],
		[20, moss],
	];
	for (const [r, col] of medallion) {
		g.fillStyle = col;
		g.beginPath();
		g.moveTo(cx, cy - r * 1.35);
		g.lineTo(cx + r, cy);
		g.lineTo(cx, cy + r * 1.35);
		g.lineTo(cx - r, cy);
		g.closePath();
		g.fill();
	}
	for (const [sx, sy] of [
		[1, 1],
		[-1, 1],
		[1, -1],
		[-1, -1],
	] as const) {
		g.fillStyle = moss;
		g.beginPath();
		g.moveTo(cx + sx * (W / 2 - 66), cy + sy * (H / 2 - 66));
		g.lineTo(cx + sx * (W / 2 - 66) - sx * 110, cy + sy * (H / 2 - 66));
		g.lineTo(cx + sx * (W / 2 - 66), cy + sy * (H / 2 - 66) - sy * 140);
		g.closePath();
		g.fill();
	}
	// wear and pile: fine speckle
	const img = g.getImageData(0, 0, W, H);
	for (let i = 0; i < img.data.length; i += 4) {
		const n = (Math.random() - 0.5) * 26;
		img.data[i] += n;
		img.data[i + 1] += n;
		img.data[i + 2] += n;
	}
	g.putImageData(img, 0, 0);
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 4;
	return t;
}

/** A soft square and a soft disc side by side, for the contact shadows. */
function decalTexture(): THREE.CanvasTexture {
	const c = document.createElement('canvas');
	c.width = 256;
	c.height = 128;
	const g = context2d(c);
	g.shadowColor = 'rgba(0,0,0,1)';
	g.shadowBlur = 16;
	g.shadowOffsetX = 1000;
	g.fillStyle = '#000';
	g.beginPath();
	g.roundRect(24 - 1000, 24, 80, 80, 14);
	g.fill();
	g.beginPath();
	g.arc(192 - 1000, 64, 38, 0, Math.PI * 2);
	g.fill();
	return new THREE.CanvasTexture(c);
}

// ------------------------------------------------------------------ shaders
const GLOW_VERTEX = `attribute vec3 iPos; attribute vec3 iData; varying vec2 vUv; varying float vI;
      uniform float uTime; uniform float uFlicker;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
        float s = iData.x; mv.xyz += normalize(-mv.xyz) * s * 0.6; mv.xy += position.xy * s;
        float fl = iData.y * uFlicker * (0.07 * sin(uTime * 11.0 + iData.z) * sin(uTime * 6.3 + iData.z * 2.0));
        vI = (iData.y > 0.5 ? 0.55 : 1.0) * (1.0 + fl);
        gl_Position = projectionMatrix * mv; }`;
const GLOW_FRAGMENT = `varying vec2 vUv; varying float vI; uniform float uK;
      void main(){ float r = length(vUv * 2.0 - 1.0); float a = exp(-r * r * 9.0) * 0.32 + exp(-r * r * 45.0) * 0.4;
        a *= smoothstep(1.0, 0.7, r); gl_FragColor = vec4(vec3(1.0, 0.66, 0.34) * a * vI * uK, 1.0); }`;
const SKY_VERTEX = `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const SKY_FRAGMENT = `uniform float intensity; uniform float day; varying vec3 vDir;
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
      }`;

/** The study's opening view (just inside the door, looking at the bar); the caller moves the camera from here. */
const START = { pos: [2.6, 1.62, 3.85], target: [-1.3, 1.15, -3.2] } as const;

/** A light source for the bake: position, colour and intensity (cd) towards a direction from the lamp. */
interface BakeSource {
	readonly p: THREE.Vector3;
	readonly c: THREE.Color;
	readonly I: (dy: number, d: THREE.Vector3) => number;
}

export function createCafeStage(
	canvas: HTMLCanvasElement,
	options: { reduced: boolean; preset: LightPreset },
): CafeStage {
	const { reduced } = options;
	let width = canvas.clientWidth || canvas.width;
	let height = canvas.clientHeight || canvas.height;
	let pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

	// ---------------------------------------------------------------- renderer
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
	renderer.setPixelRatio(pixelRatio);
	renderer.setSize(width, height, false);
	renderer.toneMapping = THREE.NeutralToneMapping;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap;
	renderer.shadowMap.autoUpdate = false;
	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(52, width / Math.max(height, 1), 0.05, 150);
	camera.position.set(...START.pos);
	camera.lookAt(...START.target);

	// ---------------------------------------------------------------- materials (Filament parameters)
	const lab = createLabUniforms();
	const VC = { vertexColors: true };
	const fil = (p: FilamentParams): FilamentMaterial => filament({ ...VC, ...p }, lab);
	const glassMat = new THREE.MeshPhysicalMaterial({
		color: 0x000000,
		roughness: 0.04,
		metalness: 0,
		ior: 1.52,
		transparent: true,
		opacity: 0.1,
		depthWrite: false,
		side: THREE.DoubleSide,
		vertexColors: true,
	});
	// premultiplied-style blend: the reflection adds in full, the view through is dimmed only by the glass' opacity
	glassMat.blending = THREE.CustomBlending;
	glassMat.blendSrc = THREE.OneFactor;
	glassMat.blendDst = THREE.OneMinusSrcAlphaFactor;
	glassMat.blendEquation = THREE.AddEquation;
	const glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
	const frostMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide });
	/** Luminance (cd/m²) and colour temperature of the self-lit materials. */
	const EMITTERS = [
		{ mat: glowMat, nits: 2600, k: 2300 },
		{ mat: frostMat, nits: 160, k: 2600 },
	] as const;
	const paintingTex = paintingTexture();
	const rugTex = rugTexture();
	const decalTex = decalTexture();
	const LIT = {
		oak: fil({
			baseColor: '#ad7c55',
			roughness: 0.4,
			grain: { kind: 'wood', depth: 0.00025, scale: 0.28, color: 0.65, rough: 0.6 },
		}),
		oakFloor: fil({
			baseColor: '#9c6c48',
			roughness: 0.36,
			grain: { kind: 'wood', depth: 0.0003, scale: 0.25, color: 0.7, rough: 0.6 },
		}),
		oakDark: fil({
			baseColor: '#4a2a17',
			roughness: 0.34,
			grain: { kind: 'wood', depth: 0.00015, scale: 0.4, color: 0.4, rough: 0.4 },
		}),
		plaster: fil({
			baseColor: '#e6dac4',
			roughness: 0.92,
			reflectance: 0.35,
			grain: { kind: 'plaster', depth: 0.00025, scale: 1, color: 0.6, rough: 0.5 },
		}),
		ceiling: fil({
			baseColor: '#e9dfcb',
			roughness: 0.95,
			reflectance: 0.3,
			grain: { kind: 'plaster', depth: 0.0002, scale: 1.3, color: 0.5, rough: 0.4 },
		}),
		marble: fil({
			baseColor: '#ece7de',
			roughness: 0.16,
			reflectance: 0.5,
			clearCoat: 0.5,
			clearCoatRoughness: 0.08,
			grain: { kind: 'marble', depth: 0.00004, scale: 1, color: 1, rough: 1 },
		}),
		brass: fil({ baseColor: [0.86, 0.63, 0.3], metallic: 1, roughness: 0.26 }),
		chrome: fil({ baseColor: [0.62, 0.62, 0.62], metallic: 1, roughness: 0.07 }),
		iron: fil({ baseColor: '#1a1714', roughness: 0.45 }),
		mirror: fil({ baseColor: [0.8, 0.78, 0.72], metallic: 1, roughness: 0.035 }),
		curtain: fil({
			baseColor: '#22361c',
			roughness: 0.85,
			cloth: { subsurfaceColor: '#34522a' },
			sheenColor: '#86a46e',
			sheenRoughness: 0.42,
			doubleSided: true,
		}),
		velvetMoss: fil({
			baseColor: '#1f3419',
			roughness: 0.85,
			cloth: { subsurfaceColor: '#2f4f26' },
			sheenColor: '#b4d09a',
			sheenRoughness: 0.33,
		}),
		velvetOx: fil({
			baseColor: '#45101a',
			roughness: 0.85,
			cloth: { subsurfaceColor: '#62182a' },
			sheenColor: '#d8848c',
			sheenRoughness: 0.33,
		}),
		leather: fil({
			baseColor: '#7a3e1c',
			roughness: 0.4,
			grain: { kind: 'leather', depth: 0.0004, scale: 1.0, color: 0.75, rough: 1 },
		}),
		leatherOx: fil({
			baseColor: '#4c1a14',
			roughness: 0.4,
			grain: { kind: 'leather', depth: 0.0003, scale: 1.4, color: 0.7, rough: 1 },
		}),
		books: fil({ baseColor: '#ffffff', roughness: 0.72 }),
		ceramic: fil({ baseColor: '#f4efe4', roughness: 0.1 }),
		bottle: fil({ baseColor: '#ffffff', roughness: 0.06 }),
		matte: fil({ baseColor: '#ffffff', roughness: 0.78 }),
		painting: fil({ baseColor: '#ffffff', map: paintingTex, roughness: 0.45 }),
		rug: fil({ baseColor: '#ffffff', map: rugTex, roughness: 0.95 }),
		leaf: fil({
			baseColor: '#d8e0c8',
			roughness: 0.42,
			reflectance: 0.4,
			subsurface: { color: '#121e06', thickness: 0.75, power: 6 },
			doubleSided: true,
		}),
		orchid: fil({
			baseColor: '#c2548c',
			roughness: 0.5,
			sheenColor: '#ffd6ea',
			sheenRoughness: 0.5,
			subsurface: { color: '#e0558e', thickness: 0.3, power: 5 },
			doubleSided: true,
		}),
		orchidLip: fil({
			baseColor: '#7c1848',
			roughness: 0.4,
			subsurface: { color: '#c02a60', thickness: 0.3, power: 5 },
			doubleSided: true,
		}),
	} satisfies Partial<Record<MaterialKey, FilamentMaterial>>;
	const MATS: Record<MaterialKey, THREE.Material> = { ...LIT, glass: glassMat, glow: glowMat, frost: frostMat };
	const FLAGS: Partial<Record<MaterialKey, MaterialFlags>> = {
		glass: { noShadow: true, noReceive: true, order: 2 },
		glow: { noShadow: true },
		frost: { noShadow: true },
	};
	const litMaterials = new Set<THREE.Material>(Object.values(LIT));

	// ---------------------------------------------------------------- build
	const { b, X } = buildCafe();
	const cafe = new THREE.Group();
	scene.add(cafe);
	const meshes: BuiltMesh[] = b.build(MATS, cafe, FLAGS);
	const pickable = meshes.filter((m) => m.key !== 'glow' && m.key !== 'frost').map((m) => m.mesh);

	// contact shadows: one soft decal per piece of furniture, all in one mesh
	const decalMat = new THREE.MeshBasicMaterial({
		map: decalTex,
		vertexColors: true,
		transparent: true,
		depthWrite: false,
		polygonOffset: true,
		polygonOffsetFactor: -2,
		polygonOffsetUnits: -2,
	});
	{
		const list: THREE.BufferGeometry[] = [];
		for (const d of X.decals) {
			const p = new THREE.PlaneGeometry(1, 1);
			p.rotateX(-Math.PI / 2);
			p.scale(d.w * 1.25, 1, d.d * 1.25);
			p.applyMatrix4(d.m);
			const ctr = new THREE.Vector3().setFromMatrixPosition(d.m);
			const onRug = Math.abs(ctr.x - RUG.x) < RUG.w / 2 && Math.abs(ctr.z - RUG.z) < RUG.d / 2;
			const pos = p.getAttribute('position');
			for (let i = 0; i < pos.count; i++) pos.setY(i, onRug ? 0.0135 : 0.0015);
			const uv = p.getAttribute('uv');
			for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5 + (d.round ? 0.5 : 0));
			const col = new Float32Array(pos.count * 4);
			for (let i = 0; i < pos.count; i++) col[i * 4 + 3] = d.a;
			p.setAttribute('color', new THREE.BufferAttribute(col, 4));
			list.push(p);
		}
		const m = new THREE.Mesh(mergeGeometries(list), decalMat);
		m.renderOrder = 1;
		scene.add(m);
		for (const g of list) g.dispose();
	}

	// light glows: camera-facing quads in one instanced draw, pulled towards the camera so walls don't cut them
	const glowUniforms = { uK: { value: 1 }, uTime: { value: 0 }, uFlicker: { value: reduced ? 0 : 1 } };
	const glowShader = new THREE.ShaderMaterial({
		uniforms: glowUniforms,
		transparent: true,
		depthWrite: false,
		blending: THREE.AdditiveBlending,
		vertexShader: GLOW_VERTEX,
		fragmentShader: GLOW_FRAGMENT,
	});
	{
		const base = new THREE.PlaneGeometry(1, 1);
		const g = new THREE.InstancedBufferGeometry();
		g.setIndex(base.index);
		g.setAttribute('position', base.getAttribute('position'));
		g.setAttribute('uv', base.getAttribute('uv'));
		const n = X.glows.length;
		const ip = new Float32Array(n * 3);
		const id = new Float32Array(n * 3);
		X.glows.forEach((gl, i) => {
			gl.pos.toArray(ip, i * 3);
			id[i * 3] = gl.size;
			id[i * 3 + 1] = gl.kind === 'candle' ? 1 : 0;
			id[i * 3 + 2] = i * 1.7;
		});
		g.setAttribute('iPos', new THREE.InstancedBufferAttribute(ip, 3));
		g.setAttribute('iData', new THREE.InstancedBufferAttribute(id, 3));
		g.instanceCount = n;
		const mesh = new THREE.Mesh(g, glowShader);
		mesh.frustumCulled = false;
		mesh.renderOrder = 3;
		scene.add(mesh);
	}

	// ---------------------------------------------------------------- lights: one real key light, the rest baked
	// At runtime only the centre lantern (evening, a shadowed spot) or the sun (day) is a real light. Every other lamp
	// is baked once at load into per-vertex irradiance (lux) with Lambert falloff, a ray test against the big furniture
	// (counter, tables, sofas, bookcase) for shadows, and the baked AO; evening and day are two baked sets.
	const keyRec = X.lights.find((L) => L.real);
	if (!keyRec) throw new Error('the café has no key light');
	const keyCd = keyRec.cd;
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

	function bakeLight(): void {
		const src = (day: boolean): BakeSource[] => {
			const out: BakeSource[] = [];
			for (const L of X.lights) {
				const c = kelvinColor(L.k);
				const down = L.real && !day ? 0 : L.cd;
				const up = L.up ?? (L.type === 'spot' ? L.cd * 0.3 : L.cd);
				const iso = L.type !== 'spot';
				out.push({
					p: L.pos,
					c,
					I: iso ? () => L.cd : (dy) => (dy < 0 ? up + (down - up) * Math.min(1, -dy * 2) : up),
				});
			}
			if (day) {
				// windows as soft area lights: sky through the glass, a cosine lobe into the room
				for (const w of X.windows) {
					const o = w.o;
					const ctr = new THREE.Vector3(o.c, (o.y0 + o.y1) / 2, 0.25).applyMatrix4(w.m);
					const dir = new THREE.Vector3(0, 0, 1).transformDirection(w.m);
					out.push({
						p: ctr,
						c: new THREE.Color(0.85, 0.92, 1.0),
						I: (_dy, d) => 1600 * Math.max(0, d.dot(dir)),
					});
				}
			}
			return out;
		};
		const occ = X.occluders.map((o) => ({ ...o, bb: new THREE.Box3(o.min, o.max).applyMatrix4(o.m) }));
		const ray = new THREE.Ray();
		const lp = new THREE.Vector3();
		const lo = new THREE.Vector3();
		const hit = new THREE.Vector3();
		const box = new THREE.Box3();
		const blocked = (p: THREE.Vector3, l: THREE.Vector3): boolean => {
			const dist = p.distanceTo(l);
			ray.origin.copy(p);
			ray.direction.subVectors(l, p).normalize();
			for (const o of occ) {
				if (!ray.intersectBox(o.bb, hit) || hit.distanceTo(p) > dist) continue;
				lo.copy(p).applyMatrix4(o.inv);
				lp.copy(l).applyMatrix4(o.inv);
				const r2 = new THREE.Ray(lo, lp.clone().sub(lo).normalize());
				box.min.copy(o.min);
				box.max.copy(o.max);
				if (r2.intersectBox(box, hit) && hit.distanceTo(lo) < lo.distanceTo(lp) - 0.05) return true;
			}
			return false;
		};
		const sets = [src(false), src(true)];
		const p = new THREE.Vector3();
		const n = new THREE.Vector3();
		const d = new THREE.Vector3();
		const q = new THREE.Vector3();
		for (const { mesh } of meshes) {
			if (!litMaterials.has(mesh.material)) continue;
			const g = mesh.geometry;
			const pos = g.getAttribute('position');
			const nor = g.getAttribute('normal');
			const ao = g.getAttribute('ao');
			const two = mesh.material.side === THREE.DoubleSide;
			const arrs = [new Float32Array(pos.count * 3), new Float32Array(pos.count * 3)];
			for (let i = 0; i < pos.count; i++) {
				p.fromBufferAttribute(pos, i);
				n.fromBufferAttribute(nor, i);
				q.copy(p).addScaledVector(n, 0.03);
				const a = ao.getX(i);
				sets.forEach((S, si) => {
					let r = 0;
					let gg = 0;
					let bb = 0;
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
						r += E * L.c.r;
						gg += E * L.c.g;
						bb += E * L.c.b;
					}
					const k = a * a;
					const arr = arrs[si];
					arr[i * 3] = r * k;
					arr[i * 3 + 1] = gg * k;
					arr[i * 3 + 2] = bb * k;
				});
			}
			g.setAttribute('litE', new THREE.BufferAttribute(arrs[0], 3));
			g.setAttribute('litD', new THREE.BufferAttribute(arrs[1], 3));
		}
	}
	bakeLight();
	const sun = new THREE.DirectionalLight(kelvinColor(5600), 1);
	sun.position.set(-6 - 9, 7.5, -2.5);
	sun.target.position.set(-2, 0, 0.5);
	sun.castShadow = true;
	sun.shadow.mapSize.set(2048, 2048);
	const sc = sun.shadow.camera;
	sc.left = -7;
	sc.right = 7;
	sc.top = 7;
	sc.bottom = -7;
	sc.near = 1;
	sc.far = 30;
	sun.shadow.bias = -0.0004;
	sun.shadow.normalBias = 0.03;
	sun.shadow.radius = 3;
	scene.add(sun, sun.target);

	// ---------------------------------------------------------------- outside: dusk or day, trees beyond the street
	const outsideUniforms = { intensity: { value: 1 }, day: { value: 0 } };
	const skyMat = new THREE.ShaderMaterial({
		uniforms: outsideUniforms,
		side: THREE.BackSide,
		depthWrite: false,
		vertexShader: SKY_VERTEX,
		fragmentShader: SKY_FRAGMENT,
	});
	{
		const sky = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), skyMat);
		sky.renderOrder = -1;
		scene.add(sky);
	}

	// ---------------------------------------------------------------- environment light (a simplified copy of the room)
	const pmrem = new THREE.PMREMGenerator(renderer);
	let envRT: THREE.WebGLRenderTarget | null = null;
	function buildEnvironment(p: Preset): void {
		const day = p.outside === 1;
		const env = new THREE.Scene();
		const k = (ev: readonly number[], dy: readonly number[]): THREE.Color => {
			const v = day ? dy : ev;
			return new THREE.Color(v[0], v[1], v[2]);
		};
		const mats = [
			k([3.0, 2.0, 1.3], [95, 85, 72]),
			k([2.4, 1.6, 1.0], [120, 112, 100]),
			k([2.0, 1.5, 1.0], [80, 74, 64]),
			k([1.4, 0.85, 0.5], [55, 40, 28]),
			k([3.0, 2.0, 1.3], [95, 85, 72]),
			k([2.4, 1.5, 0.9], [70, 56, 42]),
		].map((c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.BackSide }));
		env.add(new THREE.Mesh(new THREE.BoxGeometry(12, 3.6, 9), mats).translateY(1.8));
		const win = new THREE.MeshBasicMaterial({
			color: day ? new THREE.Color(1800, 2000, 2300) : new THREE.Color(0.7, 1.6, 1.6),
			side: THREE.DoubleSide,
		});
		for (const z of [-2.6, 0, 2.6])
			env.add(
				new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.15), win)
					.translateX(-5.98)
					.translateY(1.92)
					.translateZ(z)
					.rotateY(Math.PI / 2),
			);
		for (const x of [-3.4, 4.4])
			env.add(
				new THREE.Mesh(new THREE.PlaneGeometry(1.25, 2.15), win)
					.translateZ(4.48)
					.translateY(1.92)
					.translateX(x),
			);
		if (day) {
			const patch = new THREE.MeshBasicMaterial({
				color: new THREE.Color(2600, 2400, 2100),
				side: THREE.DoubleSide,
			});
			for (const z of [-2.6, 0, 2.6])
				env.add(
					new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.6), patch)
						.translateX(-3.6)
						.translateY(0.02)
						.translateZ(z + 0.6)
						.rotateX(-Math.PI / 2),
				);
		}
		const lampMat = new THREE.MeshBasicMaterial({ color: kelvinColor(2400).multiplyScalar(1600) });
		for (const L of X.lights)
			env.add(
				new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), lampMat)
					.translateX(L.pos.x)
					.translateY(L.pos.y)
					.translateZ(L.pos.z),
			);
		envRT?.dispose();
		envRT = pmrem.fromScene(env, 0.02, 0.1, 30);
		scene.environment = envRT.texture;
		disposeScene(env);
	}

	const cubeRT = new THREE.WebGLCubeRenderTarget(256, {
		type: THREE.HalfFloatType,
		generateMipmaps: true,
		minFilter: THREE.LinearMipmapLinearFilter,
	});
	const cubeCam = new THREE.CubeCamera(0.05, 60, cubeRT);
	cubeCam.position.set(-1.0, 1.45, -3.3);
	scene.add(cubeCam);
	for (const m of [LIT.mirror, LIT.chrome, LIT.brass]) {
		m.envMap = cubeRT.texture;
		m.envMapIntensity = 1;
	}
	const mirrors = meshes.filter((m) => m.key === 'mirror').map((m) => m.mesh);
	function captureReflections(): void {
		for (const m of mirrors) m.visible = false;
		cubeCam.update(renderer, scene);
		for (const m of mirrors) m.visible = true;
	}

	let needsRender = true;
	function applyPreset(id: LightPreset): void {
		const p = PRESETS[id];
		const e = exposureOf(p);
		buildEnvironment(p);
		scene.environmentIntensity = e;
		key.visible = !p.outside;
		key.intensity = keyCd * e * p.lamps;
		lab.bakeK.value = e * p.lamps;
		lab.bakeMix.value = p.outside;
		sun.visible = p.sunLux > 0;
		sun.intensity = p.sunLux * e;
		sun.castShadow = p.sunLux > 0;
		outsideUniforms.intensity.value = e;
		outsideUniforms.day.value = p.outside;
		for (const { mat, nits, k } of EMITTERS) mat.color.copy(kelvinColor(k)).multiplyScalar(nits * e * p.lamps);
		glowUniforms.uK.value = p.glow;
		renderer.shadowMap.needsUpdate = true;
		captureReflections();
		needsRender = true;
	}

	function setQuality(pr: number, grain: boolean): void {
		pixelRatio = pr;
		renderer.setPixelRatio(pr);
		renderer.setSize(width, height, false);
		lab.grainOn.value = grain ? 1 : 0;
		needsRender = true;
	}
	setQuality(pixelRatio, pixelRatio >= 1.5);
	applyPreset(options.preset);

	// ---------------------------------------------------------------- render on demand
	const info = { calls: 0, triangles: 0 };
	let lastFlicker = 0;
	const raycaster = new THREE.Raycaster();
	const ndc = new THREE.Vector2();

	return {
		scene,
		camera,
		setPreset: applyPreset,
		setQuality,
		resize(w, h) {
			width = w;
			height = h;
			camera.aspect = w / Math.max(h, 1);
			camera.updateProjectionMatrix();
			renderer.setSize(w, h, false);
			needsRender = true;
		},
		invalidate() {
			needsRender = true;
		},
		render(now, force = false) {
			// candle flicker is the only idle animation: a few frames a second, none with reduced motion
			const flicker = !reduced && now - lastFlicker > 90;
			if (!needsRender && !force && !flicker) return false;
			if (flicker) lastFlicker = now;
			glowUniforms.uTime.value = now / 1000;
			renderer.render(scene, camera);
			info.calls = renderer.info.render.calls;
			info.triangles = renderer.info.render.triangles;
			needsRender = false;
			return true;
		},
		pick(x, y) {
			ndc.set(x, y);
			camera.updateMatrixWorld();
			raycaster.setFromCamera(ndc, camera);
			const hit = raycaster.intersectObjects(pickable, false).at(0);
			return hit ? { x: hit.point.x, y: hit.point.y, z: hit.point.z } : null;
		},
		stats() {
			return { ...info };
		},
		dispose() {
			disposeScene(scene);
			for (const t of [paintingTex, rugTex, decalTex]) t.dispose();
			cubeRT.dispose();
			envRT?.dispose();
			envRT = null;
			pmrem.dispose();
			key.shadow.dispose();
			sun.shadow.dispose();
			scene.environment = null;
			renderer.dispose();
		},
	};
}

/** Disposes every geometry and material under a scene. */
function disposeScene(root: THREE.Object3D): void {
	root.traverse((o) => {
		if (o instanceof THREE.Mesh) {
			const m = o as THREE.Mesh;
			m.geometry.dispose();
			const mats = Array.isArray(m.material) ? m.material : [m.material];
			for (const mat of mats) mat.dispose();
		}
	});
}
