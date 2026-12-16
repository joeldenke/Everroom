// The café in the clearing at dusk, rendered once: the house, the glasshouse and the garden built in code with the
// café's Filament materials, lit by the blue-hour sky (an environment map), the lanterns, the porch lamp and the lit
// windows, with the fox host waving on the path, halos round the lanterns and a few fireflies, through a physical
// camera with lens rise (the top of each framing stays calm sky for the home page's title), then a tight bloom on
// the brightest lights and AgX tone mapping. Used by /render/clearing (ADR 0007).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { Batch, resetSeed, type MaterialFlags, type MaterialKey } from '../cafe/kit';
import { createLabUniforms, filament, type FilamentParams } from '../cafe/materials';
import { newClearingRecord } from './parts';
import { buildHouse } from './house';
import { buildGlasshouse } from './glasshouse';
import { buildNature, groundY, type TreeCap } from './nature';
import { buildFoxHost, foxSpot } from './fox';
import { addSparkle } from './sparkle';
import { birchTexture, gravelTexture, lawnTexture, roomTexture } from './textures';

export type ClearingView = 'wide' | 'tall';

interface ViewSpec {
	readonly pos: THREE.Vector3Tuple;
	readonly target: THREE.Vector3Tuple;
	/** Vertical field of view (degrees). */
	readonly fov: number;
	/** Lens rise, as a share of the picture's height: the scene sits lower, verticals stay vertical. */
	readonly rise: number;
	/** Where the moon shows, in the picture (0..1 from the left and from the top). */
	readonly moon: readonly [number, number];
	readonly aspect: number;
}
/** Where the camera stands and looks, per framing. The top ~30% of both is kept for the title over the sky. */
const VIEWS: Readonly<Record<ClearingView, ViewSpec>> = {
	wide: { pos: [1.6, 4.0, 27], target: [1.2, 3.4, 0], fov: 40, rise: 0.17, moon: [0.87, 0.12], aspect: 16 / 9 },
	tall: { pos: [-0.4, 4.0, 25.5], target: [-1.6, 3.9, 0], fov: 47, rise: 0.12, moon: [0.8, 0.1], aspect: 3 / 4 },
};
/** The share of each picture's height, from the top, where no tree may reach (except at the sides). */
const TITLE_BAND = 0.34;

function viewCamera(view: ClearingView, aspect = VIEWS[view].aspect): THREE.PerspectiveCamera {
	const V = VIEWS[view];
	const camera = new THREE.PerspectiveCamera(V.fov, aspect, 0.1, 1200);
	camera.position.set(...V.pos);
	camera.lookAt(...V.target);
	const H = 1000;
	camera.setViewOffset(H * aspect, H, 0, -V.rise * H, H * aspect, H);
	camera.updateMatrixWorld(true);
	return camera;
}

/** Caps trees so their tops stay below the title band in both framings; at the sides they may rise into it. */
function treeCap(): TreeCap {
	const cams = (['wide', 'tall'] as const).map((v) => viewCamera(v));
	const p = new THREE.Vector3();
	const top = (cam: THREE.PerspectiveCamera, x: number, y: number, z: number): [number, number, boolean] => {
		p.set(x, y, z).project(cam);
		return [(p.x + 1) / 2, (1 - p.y) / 2, p.z < 1];
	};
	return (x, y0, z) => {
		let cap = Infinity;
		for (const cam of cams) {
			const [sx, , front] = top(cam, x, y0, z);
			if (!front || sx < -0.05 || sx > 1.05) continue;
			// the band's floor: full depth across the middle, rising to nothing at the sides
			const edge = Math.min(sx, 1 - sx);
			const limit = TITLE_BAND * THREE.MathUtils.smoothstep(edge, 0.04, 0.2);
			if (limit <= 0) continue;
			if (top(cam, x, y0 + 40, z)[1] >= limit) continue;
			let lo = 0;
			let hi = 40;
			for (let i = 0; i < 24; i++) {
				const mid = (lo + hi) / 2;
				if (top(cam, x, y0 + mid, z)[1] >= limit) lo = mid;
				else hi = mid;
			}
			cap = Math.min(cap, lo);
		}
		return cap;
	};
}

/** The moon's direction from the sky's centre so it shows at the view's chosen spot. */
function moonDirection(camera: THREE.PerspectiveCamera, at: readonly [number, number], radius: number): THREE.Vector3 {
	const dir = new THREE.Vector3(at[0] * 2 - 1, 1 - at[1] * 2, 0.5).unproject(camera).sub(camera.position).normalize();
	// where the ray from the camera meets the sky sphere (centred on the origin)
	const o = camera.position;
	const b = o.dot(dir);
	const t = -b + Math.sqrt(b * b - (o.lengthSq() - radius * radius));
	return o.clone().addScaledVector(dir, t).normalize();
}

/** Physical camera: aperture, shutter (s), ISO, then exposure compensation in stops (Filament's exposure). */
const CAMERA = { aperture: 2.0, shutter: 1 / 4, iso: 400, ec: 0.25 } as const;
const EXPOSURE =
	(1 / (1.2 * ((CAMERA.aperture * CAMERA.aperture) / CAMERA.shutter) * (100 / CAMERA.iso))) * Math.pow(2, CAMERA.ec);

/** Direction of the last light of the sunset: low in the north-west, behind the house to the left. */
const SUNSET = new THREE.Vector3(-0.75, 0.06, -0.65).normalize();

function kelvin(k: number): THREE.Color {
	const t = k / 100;
	const r = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332);
	const g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755);
	const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
	const cl = (x: number): number => Math.min(255, Math.max(0, x)) / 255;
	const c = new THREE.Color().setRGB(cl(r), cl(g), cl(b), THREE.SRGBColorSpace);
	return c.multiplyScalar(1 / Math.max(c.r, c.g, c.b));
}

// The blue-hour sky in cd/m²: deep blue overhead, warm and pale at the horizon towards the sunset, a few thin
// clouds catching the last light, a faint first star or two, and the far forest as a dark band at the horizon.
const SKY_VERTEX = `varying vec3 vDir;
void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_FRAGMENT = `uniform float uK; uniform vec3 uSun; uniform vec3 uMoon; uniform float uTrees; varying vec3 vDir;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n2(p); p = p * 2.03 + 17.0; a *= 0.5; } return s; }
void main() {
  vec3 d = normalize(vDir);
  float el = max(d.y, 0.0);
  vec2 hz = normalize(d.xz + 1e-5);
  float toSun = max(dot(hz, normalize(uSun.xz)), 0.0);
  vec3 zen = vec3(0.012, 0.028, 0.15);
  vec3 mid = vec3(0.08, 0.16, 0.46);
  vec3 hor = vec3(0.85, 0.72, 0.68);
  vec3 c = mix(hor, mid, smoothstep(0.0, 0.22, el));
  c = mix(c, zen, smoothstep(0.15, 0.7, el));
  c += vec3(2.4, 1.05, 0.38) * pow(toSun, 2.5) * exp(-el * 10.0);
  c += vec3(0.5, 0.3, 0.25) * pow(toSun, 1.5) * exp(-el * 3.5);
  // thin clouds, lit pink underneath towards the sunset
  vec2 uv = d.xz / (d.y + 0.12);
  float cl = fbm(uv * vec2(0.5, 1.6) + vec2(3.0, 1.0));
  cl = smoothstep(0.5, 0.78, cl) * smoothstep(0.02, 0.12, el) * (1.0 - smoothstep(0.6, 0.95, el));
  vec3 cloud = mix(vec3(0.07, 0.08, 0.16), vec3(1.5, 0.62, 0.5), pow(toSun, 1.3) * exp(-el * 2.5));
  c = mix(c, cloud, cl * 0.6);
  // a few early stars high up, away from the glow
  float st = step(0.9985, h2(floor(d.xz / (d.y + 0.3) * 260.0))) * smoothstep(0.35, 0.8, el);
  c += st * vec3(0.5, 0.55, 0.7);
  // a young moon, high to the south-east, its dark side faintly lit by the earth
  vec3 moon = normalize(uMoon);
  float md = acos(clamp(dot(d, moon), -1.0, 1.0));
  float disc = smoothstep(0.0068, 0.006, md);
  vec3 lit = normalize(vec3(0.8, 0.5, 0.2));
  vec3 q = (d - moon) / 0.0065;
  float crescent = disc * smoothstep(-0.1, 0.25, dot(q, lit) + 0.35);
  c = mix(c, vec3(0.06, 0.07, 0.1) + c * 0.6, disc);
  c += crescent * vec3(14.0, 13.0, 11.0);
  c += vec3(0.08, 0.09, 0.12) * exp(-md * 40.0);
  // the far forest and the ground
  float az = atan(d.z, d.x);
  float tree = uTrees * (0.03 + 0.03 * n2(vec2(az * 9.0, 0.0)) + 0.025 * sqrt(max(0.0, 1.0 - pow(2.0 * fract(az * 40.0) - 1.0, 2.0))));
  c = mix(c, vec3(0.012, 0.02, 0.018), smoothstep(tree + 0.003, tree - 0.003, d.y));
  c = mix(vec3(0.02, 0.03, 0.02), c, smoothstep(-0.02, 0.0, d.y));
  gl_FragColor = vec4(c * uK, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function skyMaterial(k: number, trees: number, moon: THREE.Vector3): THREE.ShaderMaterial {
	return new THREE.ShaderMaterial({
		uniforms: {
			uK: { value: k },
			uSun: { value: SUNSET.clone() },
			uMoon: { value: moon.clone() },
			uTrees: { value: trees },
		},
		side: THREE.BackSide,
		depthWrite: false,
		vertexShader: SKY_VERTEX,
		fragmentShader: SKY_FRAGMENT,
	});
}

const nextFrame = (): Promise<void> =>
	new Promise((resolve) => {
		requestAnimationFrame(() => {
			resolve();
		});
	});

/** Builds the clearing, renders it once into `canvas` at width × height (pixel ratio 1) and resolves. */
export async function renderClearing(
	canvas: HTMLCanvasElement,
	{ width, height, view }: { width: number; height: number; view: ClearingView },
): Promise<void> {
	const e = EXPOSURE;
	RectAreaLightUniformsLib.init();
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
	renderer.setPixelRatio(1);
	renderer.setSize(width, height, false);
	renderer.toneMapping = THREE.AgXToneMapping;
	renderer.toneMappingExposure = 1;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap;
	const scene = new THREE.Scene();

	// ---------------------------------------------------------------- build
	resetSeed(11);
	const b = new Batch();
	const C = newClearingRecord();
	buildHouse(b, C);
	buildGlasshouse(b, C);
	buildNature(b, C, treeCap());

	// ---------------------------------------------------------------- materials (Filament parameters, tinted per piece)
	const lab = createLabUniforms();
	const fil = (p: FilamentParams): THREE.Material => filament({ vertexColors: true, ...p }, lab);
	const glass = new THREE.MeshPhysicalMaterial({
		color: 0x000000,
		roughness: 0.08,
		metalness: 0,
		ior: 1.52,
		transparent: true,
		opacity: 0.12,
		depthWrite: false,
		side: THREE.DoubleSide,
		vertexColors: true,
	});
	// the reflection adds in full, the view through is dimmed only by the glass' opacity
	glass.blending = THREE.CustomBlending;
	glass.blendSrc = THREE.OneFactor;
	glass.blendDst = THREE.OneMinusSrcAlphaFactor;
	glass.blendEquation = THREE.AddEquation;
	const glow = new THREE.MeshBasicMaterial({ color: kelvin(2200).multiplyScalar(320 * e), vertexColors: true });
	const matte = fil({ roughness: 0.82 });
	const lawnMap = lawnTexture();
	const gravelMap = gravelTexture();
	const birchMap = birchTexture();
	const MATS: Record<MaterialKey, THREE.Material> = {
		plaster: fil({
			roughness: 0.6,
			reflectance: 0.4,
			grain: { kind: 'wood', depth: 0.00015, scale: 0.6, color: 0.22, rough: 0.2 },
		}),
		ceiling: fil({ roughness: 0.42, reflectance: 0.45 }),
		oakDark: fil({ roughness: 0.58, reflectance: 0.45 }),
		marble: fil({
			roughness: 0.86,
			reflectance: 0.35,
			grain: { kind: 'plaster', depth: 0.0012, scale: 0.35, color: 0.55, rough: 0.2 },
		}),
		leather: fil({
			roughness: 0.88,
			grain: { kind: 'plaster', depth: 0.0008, scale: 0.5, color: 0.5, rough: 0.2 },
		}),
		iron: fil({ baseColor: '#1c1a18', roughness: 0.42, reflectance: 0.5 }),
		brass: fil({ baseColor: [0.86, 0.63, 0.3], metallic: 1, roughness: 0.3 }),
		glass,
		glow,
		curtain: fil({
			roughness: 0.85,
			cloth: { subsurfaceColor: '#f2e0c0' },
			sheenColor: '#ffffff',
			sheenRoughness: 0.5,
			doubleSided: true,
		}),
		painting: fil({ map: lawnMap, roughness: 0.96, reflectance: 0.3 }),
		// the gravel damp with dew: a thin clear coat catches the lanterns in warm glints near them
		rug: fil({ map: gravelMap, roughness: 0.82, reflectance: 0.35, clearCoat: 0.22, clearCoatRoughness: 0.3 }),
		oak: fil({ roughness: 0.9, grain: { kind: 'wood', depth: 0.0006, scale: 0.15, color: 0.5, rough: 0.2 } }),
		books: fil({ map: birchMap, roughness: 0.72 }),
		velvetMoss: fil({
			roughness: 0.78,
			reflectance: 0.35,
			subsurface: { color: '#0b1606', thickness: 0.8, power: 5 },
			doubleSided: true,
		}),
		leaf: fil({
			roughness: 0.45,
			reflectance: 0.4,
			subsurface: { color: '#1a2a08', thickness: 0.7, power: 6 },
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
		ceramic: fil({ roughness: 0.14 }),
		matte,
		bottle: fil({ roughness: 0.3, clearCoat: 0.5, clearCoatRoughness: 0.2 }),
		oakFloor: fil({ roughness: 0.62, grain: { kind: 'wood', depth: 0.0002, scale: 0.4, color: 0.4, rough: 0.3 } }),
		velvetOx: fil({ roughness: 0.85 }),
		leatherOx: matte,
		chrome: fil({ roughness: 0.55, subsurface: { color: '#a03040', thickness: 0.5, power: 4 } }),
		mirror: matte,
		frost: matte,
	};
	const FLAGS: Partial<Record<MaterialKey, MaterialFlags>> = {
		glass: { noShadow: true, noReceive: true, order: 2 },
		glow: { noShadow: true },
	};
	const group = new THREE.Group();
	scene.add(group);
	b.build(MATS, group, FLAGS);

	// ---------------------------------------------------------------- lit rooms behind the windows
	const roomMats = new Map<string, THREE.MeshBasicMaterial>();
	for (const card of C.cards) {
		const key = `${String(card.v % 4)}|${card.lit.toFixed(2)}`;
		let mat = roomMats.get(key);
		if (!mat) {
			mat = new THREE.MeshBasicMaterial({
				map: roomTexture(card.v, card.lit),
				color: kelvin(2700).multiplyScalar(30 * e),
			});
			roomMats.set(key, mat);
		}
		const mesh = new THREE.Mesh(new THREE.PlaneGeometry(card.w, card.h), mat);
		mesh.applyMatrix4(card.m);
		scene.add(mesh);
	}

	// ---------------------------------------------------------------- lights
	const target = new THREE.Vector3();
	for (const p of C.panes) {
		const L = new THREE.RectAreaLight(kelvin(2600), p.nits * e, p.w, p.h);
		const pos = new THREE.Vector3().setFromMatrixPosition(p.m);
		const out = new THREE.Vector3(0, 0, 1).transformDirection(p.m);
		L.position.copy(pos);
		L.lookAt(target.copy(pos).add(out));
		scene.add(L);
	}
	for (const L of C.X.lights) {
		const light = new THREE.PointLight(kelvin(L.k), L.cd * e, 0, 2);
		light.position.copy(L.pos);
		if (L.shadow) {
			light.castShadow = true;
			light.shadow.mapSize.set(1024, 1024);
			light.shadow.radius = 4;
			light.shadow.bias = -0.002;
			light.shadow.normalBias = 0.02;
			light.shadow.camera.near = 0.08;
			light.shadow.camera.far = 30;
		}
		scene.add(light);
	}
	// the last of the sunset: a low warm light from the north-west, and the cool sky from above, both soft
	const dusk = new THREE.DirectionalLight(kelvin(2600), 0.8 * e);
	dusk.position.copy(SUNSET).multiplyScalar(60);
	const sky = new THREE.DirectionalLight(kelvin(12000), 1.6 * e);
	sky.position.set(8, 60, 20);
	for (const d of [dusk, sky]) {
		d.castShadow = true;
		d.shadow.mapSize.set(2048, 2048);
		const cam = d.shadow.camera;
		cam.left = -30;
		cam.right = 30;
		cam.top = 30;
		cam.bottom = -30;
		cam.near = 1;
		cam.far = 160;
		d.shadow.radius = 6;
		d.shadow.bias = -0.0005;
		d.shadow.normalBias = 0.04;
		scene.add(d, d.target);
	}

	// ---------------------------------------------------------------- the fox host and the shimmer
	const camera = viewCamera(view, width / height);
	const spot = foxSpot();
	scene.add(buildFoxHost(spot, camera.position, groundY(spot.x, spot.z) + 0.03));
	addSparkle(scene, C.X.lights, kelvin(2200), e);

	// ---------------------------------------------------------------- sky and environment
	const moon = moonDirection(camera, VIEWS[view].moon, 800);
	const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(800, 64, 32), skyMaterial(e, 0.6, moon));
	skyMesh.renderOrder = -1;
	scene.add(skyMesh);
	const envScene = new THREE.Scene();
	envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 64, 32), skyMaterial(1, 2.5, moon)));
	const pmrem = new THREE.PMREMGenerator(renderer);
	const envRT = pmrem.fromScene(envScene, 0.02, 0.1, 100);
	scene.environment = envRT.texture;
	scene.environmentIntensity = e;

	// ---------------------------------------------------------------- camera and render
	const rt = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples: 4 });
	const composer = new EffectComposer(renderer, rt);
	composer.setPixelRatio(1);
	composer.setSize(width, height);
	composer.addPass(new RenderPass(scene, camera));
	composer.addPass(new UnrealBloomPass(new THREE.Vector2(width, height), 0.16, 0.12, 3.2));
	composer.addPass(new OutputPass());
	composer.render();
	await nextFrame();
	pmrem.dispose();
}
