// The games hall drawn: renderer, the warm light of the bulbs, and the room merged into a few meshes. Same shape as the
// café's and the town's stages (world.ts drives any of them), plus `board` for the pucks on the
// shuffleboard and `rink` for the air hockey table.
import * as THREE from 'three';
import type { LightPreset } from '../cafe/stage';
import { HALL, TABLE } from '../hallplan';
import { disposeShapes, Kit, matrix, seeded, SHAPES } from '../town/kit';
import type { Stage } from '../world';
import { buildCradle, createBoard } from './board';
import { buildCabinet, createRink } from './rink';
import { buildRoom, disposeRoom } from './room';

/** The hall is lit by its own bulbs day and night; by day a little light comes in through the cloth. */
const LOOKS: Readonly<Record<LightPreset, { hemi: number; lamp: number; door: string }>> = {
	day: { hemi: 1.5, lamp: 1.7, door: '#cfe0ea' },
	evening: { hemi: 1.05, lamp: 1.9, door: '#1b2546' },
};
/** Metres per repeat of the floor. */
const FLOOR = 1.6;

/** Painted floorboards in big diamonds, worn a little. */
function floorTexture(): THREE.CanvasTexture {
	const n = 1024;
	const el = document.createElement('canvas');
	el.width = n;
	el.height = n;
	const ctx = el.getContext('2d');
	if (!ctx) throw new Error('no 2D canvas');
	const rnd = seeded(77);
	ctx.fillStyle = '#d8bd8c';
	ctx.fillRect(0, 0, n, n);
	ctx.fillStyle = '#7d2a22';
	ctx.beginPath();
	ctx.moveTo(n / 2, 0);
	ctx.lineTo(n, n / 2);
	ctx.lineTo(n / 2, n);
	ctx.lineTo(0, n / 2);
	ctx.fill();
	const planks = 10;
	for (let i = 0; i < planks; i++) {
		ctx.fillStyle = `rgba(40,18,8,${String(rnd() * 0.16)})`;
		ctx.fillRect(0, (i * n) / planks, n, n / planks);
		ctx.fillStyle = 'rgba(30,14,8,0.55)';
		ctx.fillRect(0, (i * n) / planks, n, 3);
	}
	for (let i = 0; i < 900; i++) {
		ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,240,210,0.06)' : 'rgba(30,12,6,0.08)';
		ctx.fillRect(rnd() * n, rnd() * n, 20 + rnd() * 120, 1 + rnd() * 2);
	}
	const map = new THREE.CanvasTexture(el);
	map.wrapS = THREE.RepeatWrapping;
	map.wrapT = THREE.RepeatWrapping;
	map.colorSpace = THREE.SRGBColorSpace;
	map.anisotropy = 8;
	return map;
}

export function createHallStage(canvas: HTMLCanvasElement, options: { reduced: boolean; preset: LightPreset }): Stage {
	let width = canvas.clientWidth || canvas.width;
	let height = canvas.clientHeight || canvas.height;
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
	renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
	renderer.setSize(width, height, false);
	renderer.toneMapping = THREE.NeutralToneMapping;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap;
	const scene = new THREE.Scene();
	scene.background = new THREE.Color('#1a0f0c');
	const camera = new THREE.PerspectiveCamera(55, width / Math.max(height, 1), 0.1, 40);

	const plain = (roughness: number, metalness = 0): THREE.MeshStandardMaterial =>
		new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness });
	const floorMap = floorTexture();
	const dusk = new THREE.MeshBasicMaterial();
	const materials: Record<string, THREE.Material> = {
		floor: new THREE.MeshStandardMaterial({ vertexColors: true, map: floorMap, roughness: 0.5 }),
		cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }),
		velvet: new THREE.MeshPhysicalMaterial({
			vertexColors: true,
			roughness: 0.85,
			sheen: 1,
			sheenRoughness: 0.4,
			sheenColor: new THREE.Color('#ff9a7a'),
		}),
		felt: plain(1),
		paint: plain(0.38),
		wood: plain(0.5),
		brass: plain(0.28, 0.85),
		iron: plain(0.4, 0.7),
		mirror: new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.04, metalness: 1 }),
		// brighter than white, so the bulbs glow through the tone mapping
		bulb: new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.4, 2.1, 1.7) }),
		dusk,
	};

	const kit = new Kit();
	const hall = new THREE.Group();
	hall.name = 'hall';
	scene.add(hall);
	kit.put('floor', SHAPES.box, matrix({ p: [0, -0.05, 0], s: [HALL.x * 2, 0.1, HALL.z * 2] }), '#ffffff', FLOOR);
	buildRoom(kit);
	buildCradle(kit);
	buildCabinet(kit);
	const built = kit.build(hall, materials);
	// what glows, and the cloth overhead, throw no shadow
	for (const id of ['bulb', 'dusk', 'cloth', 'floor', 'mirror']) {
		const mesh = built.get(id);
		if (mesh) mesh.castShadow = false;
	}
	disposeShapes();
	disposeRoom();
	const board = createBoard();
	scene.add(board.object);
	const rink = createRink();
	scene.add(rink.object);
	const pickable = [...built.values(), board.face, rink.face];

	const hemi = new THREE.HemisphereLight('#ffe9c9', '#7a3a2a', 1);
	// the lamp in the canopy over the board: the one light that throws shadows
	const lamp = new THREE.DirectionalLight('#ffdfae', 1);
	lamp.position.set(TABLE.x + 0.8, 6, TABLE.z + 1.4);
	lamp.target.position.set(TABLE.x, 0, TABLE.z);
	lamp.castShadow = true;
	lamp.shadow.mapSize.set(2048, 2048);
	lamp.shadow.bias = -0.0004;
	lamp.shadow.normalBias = 0.015;
	const sc = lamp.shadow.camera;
	sc.left = -7;
	sc.right = 7;
	sc.top = 6;
	sc.bottom = -6;
	sc.near = 0.5;
	sc.far = 12;
	scene.add(hemi, lamp, lamp.target);

	// what the brass, the mirrors and the wax mirror is the hall itself, caught once from its middle
	const pmrem = new THREE.PMREMGenerator(renderer);
	let caught: THREE.WebGLRenderTarget | null = null;

	let needsRender = true;
	function applyPreset(id: LightPreset): void {
		const L = LOOKS[id];
		hemi.intensity = L.hemi;
		lamp.intensity = L.lamp;
		dusk.color.set(L.door);
		scene.environment = null;
		const next = pmrem.fromScene(scene, 0.01, 0.1, 40, { position: new THREE.Vector3(0, 1.7, 1.6) });
		caught?.dispose();
		caught = next;
		scene.environment = next.texture;
		scene.environmentIntensity = 0.55;
		needsRender = true;
	}
	applyPreset(options.preset);

	const info = { calls: 0, triangles: 0 };
	const raycaster = new THREE.Raycaster();
	const ndc = new THREE.Vector2();
	return {
		scene,
		camera,
		board(picture) {
			board.show(picture);
		},
		rink(picture) {
			rink.show(picture);
		},
		setPreset: applyPreset,
		setQuality(pr, fine) {
			renderer.setPixelRatio(pr);
			renderer.setSize(width, height, false);
			const size = fine ? 2048 : 1024;
			if (lamp.shadow.mapSize.x !== size) {
				lamp.shadow.mapSize.set(size, size);
				lamp.shadow.map?.dispose();
				lamp.shadow.map = null;
			}
			needsRender = true;
		},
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
			for (const mesh of built.values()) mesh.geometry.dispose();
			for (const m of Object.values(materials)) m.dispose();
			board.dispose();
			rink.dispose();
			floorMap.dispose();
			caught?.dispose();
			pmrem.dispose();
			lamp.shadow.dispose();
			scene.environment = null;
			renderer.dispose();
			renderer.forceContextLoss();
		},
	};
}
