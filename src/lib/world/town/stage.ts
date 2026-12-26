// The town drawn: renderer, sky, sun and shadows by day, lamplight and lit windows in the evening, and the houses,
// streets and props merged into a few meshes. Same shape as the café's stage (world.ts drives either): the caller
// owns the camera's position, the canvas size, quality and when to render (on demand).
import * as THREE from 'three';
import type { CafeStage, LightPreset } from '../cafe/stage';
import type { Edition } from '../news';
import { CAFE_HOUSE, CAFE_STEPS, LAMPS, stepsOf, STREAM } from '../townplan';
import { createFrost, type FrostLight } from './frost';
import { buildHouses } from './houses';
import { FIT } from './inside';
import { disposeShapes, Kit } from './kit';
import { buildNews, createPapers } from './news';
import { buildBenches, buildFountain, buildGround, buildLamps, buildTrees, disposeProps, LAMP_Y } from './props';
import { buildSquare, createGlow } from './square';
import { buildStream, createWater, disposeStream } from './stream';
import { boards, leaves, plaster, roses, setts, slabs, tiles } from './textures';

interface Look {
	readonly top: string;
	readonly horizon: string;
	readonly glow: string;
	readonly glowK: number;
	readonly hemi: readonly [string, string, number];
	readonly sun: readonly [string, number];
	readonly fog: readonly [number, number];
	readonly env: number;
	/** Brightness of lit windows and lamp heads. */
	readonly windows: number;
	/** The café's room behind its frosted panes: how bright it is, and what the frost catches from outside. */
	readonly inside: number;
	readonly milk: FrostLight['milk'];
	readonly lamps: number;
	/** Lamplight on the placard and the notice board. */
	readonly papers: number;
	readonly lampLights: number;
}

const LOOKS: Readonly<Record<LightPreset, Look>> = {
	day: {
		top: '#5d8fc4',
		horizon: '#dfe7ea',
		glow: '#fff3d6',
		glowK: 0.5,
		hemi: ['#d7e6f2', '#8a7a64', 1.5],
		sun: ['#fff0d8', 3.1],
		fog: [45, 150],
		env: 0.9,
		windows: 0.35,
		inside: 0.95,
		milk: '#aebcc2',
		lamps: 0.45,
		papers: 0,
		lampLights: 0,
	},
	evening: {
		top: '#0a1330',
		horizon: '#3a3456',
		glow: '#b0674a',
		glowK: 0.6,
		hemi: ['#5a6aa0', '#3a2c24', 1.15],
		sun: ['#a9bbff', 0.5],
		fog: [22, 95],
		env: 0.3,
		windows: 1.9,
		inside: 1.4,
		milk: '#5a4636',
		lamps: 3.2,
		papers: 0.55,
		lampLights: 22,
	},
};

/** Where the sun (or moon) shines from, towards the café's front on the square's north side. */
const SUN_DIR = new THREE.Vector3(-0.42, 0.72, 0.55).normalize();
const SHADOW_SPAN = 24;
/** Real lights at the lamps nearest the camera; the rest glow and pool light on the cobbles. */
const NEAR_LAMPS = 4;
const REAL_LIGHTS = NEAR_LAMPS + 1;
/** Light from the café's door and sign; a real light of its own while the guest is on the square. */
const CAFE_LIGHT = { x: CAFE_STEPS.x, y: 3.1, z: CAFE_STEPS.z + 0.7, intensity: 34, reach: 24 } as const;
const POOLS: readonly { readonly x: number; readonly z: number }[] = [
	...LAMPS,
	{ x: CAFE_LIGHT.x, z: CAFE_LIGHT.z },
	{ x: stepsOf('hall').x, z: CAFE_LIGHT.z },
];
/** The stream mirrors the town once the camera is this far south (z): on Kyrkogatan and the quays. */
const MIRROR_FROM = 9;

const SKY_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
	vDir = normalize(position);
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const SKY_FRAGMENT = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uGlow;
uniform float uGlowK;
uniform vec3 uSun;
varying vec3 vDir;
void main() {
	vec3 d = normalize(vDir);
	float h = max(d.y, 0.0);
	vec3 col = mix(uHorizon, uTop, pow(h, 0.55));
	col += uGlow * uGlowK * pow(max(dot(d, uSun), 0.0), 6.0) * (1.0 - h);
	gl_FragColor = vec4(col, 1.0);
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`;

export function createTownStage(
	canvas: HTMLCanvasElement,
	options: { reduced: boolean; preset: LightPreset; news: Promise<Edition> },
): CafeStage {
	let needsRender = true;
	let width = canvas.clientWidth || canvas.width;
	let height = canvas.clientHeight || canvas.height;

	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
	renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
	renderer.setSize(width, height, false);
	renderer.toneMapping = THREE.NeutralToneMapping;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap;
	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(55, width / Math.max(height, 1), 0.1, 220);

	// ---------------------------------------------------------------- surfaces and materials
	const tex = { setts: setts(), slabs: slabs(), boards: boards(), plaster: plaster(), tiles: tiles() };
	const leafTex = leaves();
	const roseTex = roses();
	const papers = createPapers(options.news, () => {
		needsRender = true;
	});
	const surface = (s: { map: THREE.Texture }, bump: number, rough: number): THREE.MeshStandardMaterial =>
		new THREE.MeshStandardMaterial({
			vertexColors: true,
			map: s.map,
			bumpMap: s.map,
			bumpScale: bump,
			roughness: rough,
		});
	const plain = (rough: number, metal = 0): THREE.MeshStandardMaterial =>
		new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal });
	const litMat = new THREE.MeshBasicMaterial({ vertexColors: true });
	// the café's room carries its lamplight in its vertex colours (inside.ts), so no sun or street lamp reaches it
	const insideMat = new THREE.MeshBasicMaterial({ vertexColors: true });
	const frost = createFrost();
	const lampMat = new THREE.MeshBasicMaterial({ vertexColors: true });
	// the papers carry a little of their own light in the evening, as if from the lamp above them
	const paperMat = new THREE.MeshStandardMaterial({
		vertexColors: true,
		map: papers.texture,
		emissive: 0xffd9a0,
		emissiveMap: papers.texture,
		roughness: 0.9,
	});
	const materials: Record<string, THREE.Material> = {
		paper: paperMat,
		fall: new THREE.MeshStandardMaterial({
			vertexColors: true,
			transparent: true,
			opacity: 0.38,
			depthWrite: false,
			roughness: 0.15,
			side: THREE.DoubleSide,
		}),
		sign: new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }),
		plaster: surface(tex.plaster, 0.6, 0.92),
		boards: surface(tex.boards, 1.2, 0.78),
		stone: surface(tex.plaster, 1.4, 0.88),
		trim: plain(0.6),
		tile: surface(tex.tiles, 2.5, 0.72),
		slate: surface(tex.tiles, 1.5, 0.55),
		glass: new THREE.MeshStandardMaterial({ color: 0x1a2129, roughness: 0.06, metalness: 0.3 }),
		lit: litMat,
		inside: insideMat,
		pane: frost.material,
		door: plain(0.5),
		cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }),
		bloom: plain(0.7),
		iron: plain(0.45, 0.55),
		lamp: lampMat,
		wood: surface(tex.boards, 0.6, 0.7),
		water: new THREE.MeshStandardMaterial({ color: 0x24363b, roughness: 0.04, metalness: 0.1 }),
		cobble: surface(tex.setts, 3, 0.86),
		slab: surface(tex.slabs, 1.2, 0.8),
		grass: surface(tex.plaster, 1, 1),
		bark: plain(0.95),
		leaf: plain(0.85),
		foliage: new THREE.MeshStandardMaterial({
			vertexColors: true,
			map: leafTex,
			alphaTest: 0.5,
			side: THREE.DoubleSide,
			roughness: 0.8,
		}),
		rose: new THREE.MeshStandardMaterial({
			vertexColors: true,
			map: roseTex,
			alphaTest: 0.5,
			side: THREE.DoubleSide,
			roughness: 0.8,
		}),
	};

	// ---------------------------------------------------------------- the town, merged
	const town = new THREE.Group();
	town.name = 'town';
	scene.add(town);
	const kit = new Kit();
	const windows = { dark: 0, lit: 0 };
	buildGround(kit);
	const ground = kit.build(town, materials, { cast: false, receive: true });
	buildHouses(kit, windows);
	buildLamps(kit);
	buildBenches(kit);
	buildFountain(kit);
	buildSquare(kit);
	buildNews(kit);
	buildStream(kit);
	const built = kit.build(town, materials);
	// the café's room is a scene of its own, seen only through the panes
	const room = built.get('inside');
	if (room) {
		built.delete('inside');
		room.castShadow = false;
		frost.scene.add(room);
	}
	const inside = new THREE.Group();
	inside.position.set(CAFE_HOUSE.x, 0, CAFE_HOUSE.z);
	inside.scale.set(...FIT);
	frost.scene.add(inside);
	const panes = built.get('pane');
	buildTrees(kit);
	const trees = kit.build(town, materials);
	const water = createWater([...built.values(), ...trees.values()]);
	town.add(water.mesh, water.mirror);
	for (const m of [
		built.get('lit'),
		built.get('lamp'),
		built.get('sign'),
		built.get('glass'),
		built.get('pane'),
		built.get('water'),
		built.get('fall'),
	])
		if (m) m.castShadow = false;
	const pickable = [...ground.values(), ...built.values(), water.mesh];
	disposeShapes();
	disposeProps();
	disposeStream();

	// ---------------------------------------------------------------- sky, light, fog
	const skyUniforms = {
		uTop: { value: new THREE.Color() },
		uHorizon: { value: new THREE.Color() },
		uGlow: { value: new THREE.Color() },
		uGlowK: { value: 0 },
		uSun: { value: SUN_DIR.clone() },
	};
	const skyMat = new THREE.ShaderMaterial({
		uniforms: skyUniforms,
		vertexShader: SKY_VERTEX,
		fragmentShader: SKY_FRAGMENT,
		side: THREE.BackSide,
		depthWrite: false,
		fog: false,
	});
	const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 12), skyMat);
	sky.name = 'sky';
	sky.renderOrder = -1;
	scene.add(sky);
	scene.fog = new THREE.Fog(0xffffff, 40, 150);

	const hemi = new THREE.HemisphereLight();
	const sun = new THREE.DirectionalLight();
	sun.castShadow = true;
	sun.shadow.mapSize.set(2048, 2048);
	sun.shadow.bias = -0.0005;
	sun.shadow.normalBias = 0.03;
	const sc = sun.shadow.camera;
	sc.left = -SHADOW_SPAN;
	sc.right = SHADOW_SPAN;
	sc.top = SHADOW_SPAN;
	sc.bottom = -SHADOW_SPAN;
	sc.near = 1;
	sc.far = 120;
	scene.add(hemi, sun, sun.target);
	const lampLights = Array.from({ length: REAL_LIGHTS }, () => {
		const l = new THREE.PointLight(0xffc27a, 0, 18, 2);
		scene.add(l);
		return l;
	});

	// pools of lamplight on the cobbles, for every lamp
	const poolTex = (() => {
		const n = 64;
		const data = new Uint8Array(n * n * 4);
		for (let j = 0; j < n; j++)
			for (let i = 0; i < n; i++) {
				const r = Math.hypot(i / (n - 1) - 0.5, j / (n - 1) - 0.5) * 2;
				const a = Math.round(255 * Math.pow(Math.max(0, 1 - r), 2));
				data.set([a, a, a, 255], (i + j * n) * 4);
			}
		const t = new THREE.DataTexture(data, n, n);
		t.needsUpdate = true;
		return t;
	})();
	const poolMat = new THREE.MeshBasicMaterial({
		color: 0xffb867,
		map: poolTex,
		transparent: true,
		blending: THREE.AdditiveBlending,
		depthWrite: false,
		fog: false,
		// none over the stream, where they would float above the water
		clippingPlanes: [
			new THREE.Plane(new THREE.Vector3(0, 0, -1), STREAM.minZ),
			new THREE.Plane(new THREE.Vector3(0, 0, 1), -STREAM.maxZ),
		],
		clipIntersection: true,
	});
	renderer.localClippingEnabled = true;
	const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 9), poolMat, POOLS.length);
	POOLS.forEach((l, i) => {
		pools.setMatrixAt(i, new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(l.x, 0.06, l.z));
	});
	pools.name = 'lamp-pools';
	scene.add(pools);
	const glow = createGlow(poolTex);
	scene.add(glow.object);

	const pmrem = new THREE.PMREMGenerator(renderer);
	let envRT: THREE.WebGLRenderTarget | null = null;

	let preset = options.preset;
	function applyPreset(id: LightPreset): void {
		preset = id;
		const L = LOOKS[id];
		skyUniforms.uTop.value.set(L.top);
		skyUniforms.uHorizon.value.set(L.horizon);
		skyUniforms.uGlow.value.set(L.glow);
		skyUniforms.uGlowK.value = L.glowK;
		// in the evening the glow sits low in the west, where the sun went down
		skyUniforms.uSun.value.copy(id === 'day' ? SUN_DIR : new THREE.Vector3(-1, 0.08, 0.2).normalize());
		const fog = scene.fog as THREE.Fog;
		fog.color.set(L.horizon);
		fog.near = L.fog[0];
		fog.far = L.fog[1];
		hemi.color.set(L.hemi[0]);
		hemi.groundColor.set(L.hemi[1]);
		hemi.intensity = L.hemi[2];
		sun.color.set(L.sun[0]);
		sun.intensity = L.sun[1];
		sun.castShadow = id === 'day';
		litMat.color.setScalar(L.windows);
		frost.setLight({ inside: L.inside, milk: L.milk, sky: L.horizon, fog: L.fog });
		lampMat.color.setScalar(L.lamps);
		paperMat.emissiveIntensity = L.papers;
		pools.visible = id === 'evening';
		glow.object.visible = id === 'evening';
		for (const l of lampLights) l.visible = L.lampLights > 0;
		// reflections of this sky in the windows and the fountain
		const envScene = new THREE.Scene();
		envScene.add(new THREE.Mesh(sky.geometry, skyMat));
		envRT?.dispose();
		envRT = pmrem.fromScene(envScene, 0, 0.1, 300);
		scene.environment = envRT.texture;
		scene.environmentIntensity = L.env;
		needsRender = true;
	}

	/** Shadows and the nearest lamps follow the part of town the camera looks at. */
	const focus = new THREE.Vector3(Infinity, 0, 0);
	const look = new THREE.Vector3();
	function follow(): void {
		camera.getWorldDirection(look);
		const fx = camera.position.x + look.x * 8;
		const fz = camera.position.z + look.z * 8;
		if (Math.hypot(fx - focus.x, fz - focus.z) < 3) return;
		focus.set(fx, 0, fz);
		sun.target.position.copy(focus);
		sun.position.copy(focus).addScaledVector(SUN_DIR, 60);
		const L = LOOKS[preset];
		const nearest = [...LAMPS].sort((a, b) => Math.hypot(a.x - fx, a.z - fz) - Math.hypot(b.x - fx, b.z - fz));
		const cafe = Math.hypot(CAFE_LIGHT.x - fx, CAFE_LIGHT.z - fz) < CAFE_LIGHT.reach;
		lampLights.forEach((l, i) => {
			if (cafe && i === REAL_LIGHTS - 1) {
				l.position.set(CAFE_LIGHT.x, CAFE_LIGHT.y, CAFE_LIGHT.z);
				l.intensity = L.lampLights > 0 ? CAFE_LIGHT.intensity : 0;
				return;
			}
			const lamp = nearest[i];
			l.position.set(lamp.x, LAMP_Y - 0.1, lamp.z);
			l.intensity = L.lampLights;
		});
	}

	function setQuality(pr: number, fine: boolean): void {
		renderer.setPixelRatio(pr);
		renderer.setSize(width, height, false);
		const size = fine ? 2048 : 1024;
		if (sun.shadow.mapSize.x !== size) {
			sun.shadow.mapSize.set(size, size);
			sun.shadow.map?.dispose();
			sun.shadow.map = null;
		}
		needsRender = true;
	}
	applyPreset(options.preset);

	const info = { calls: 0, triangles: 0 };
	const raycaster = new THREE.Raycaster();
	const ndc = new THREE.Vector2();

	return {
		scene,
		inside,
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
		render(_now, force = false) {
			if (!needsRender && !force) return false;
			camera.updateMatrixWorld();
			follow();
			sky.position.copy(camera.position);
			// from the square the water is out of sight, so its reflection costs nothing there
			water.mirror.visible = camera.position.z > MIRROR_FROM;
			const within = panes ? frost.draw(renderer, camera, panes) : { calls: 0, triangles: 0 };
			renderer.render(scene, camera);
			info.calls = within.calls + renderer.info.render.calls;
			info.triangles = within.triangles + renderer.info.render.triangles;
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
			scene.traverse((o) => {
				if (o instanceof THREE.Mesh) (o as THREE.Mesh).geometry.dispose();
			});
			for (const m of [...Object.values(materials), skyMat, poolMat]) m.dispose();
			for (const t of Object.values(tex)) t.map.dispose();
			room?.geometry.dispose();
			frost.dispose();
			water.dispose();
			glow.dispose();
			poolTex.dispose();
			leafTex.dispose();
			roseTex.dispose();
			papers.dispose();
			envRT?.dispose();
			pmrem.dispose();
			sun.shadow.dispose();
			scene.environment = null;
			renderer.dispose();
			renderer.forceContextLoss();
		},
	};
}
