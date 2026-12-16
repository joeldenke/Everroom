// The turning preview in the character picker: the chosen animal on a small round of café floor under a warm lamp,
// lit like the café (ADR 0007: physical materials, neutral tone mapping, a soft environment). Drag turns it; it
// turns slowly by itself unless the guest prefers reduced motion. Loaded lazily with the picker.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadAnimal } from './animals/load';
import { createGuestFigure, type GuestFigure } from './figures';
import { ANIMALS, scarfColour, type GuestLook } from './look';

export interface Preview {
	/** Shows this look; resolves once the animal is on the stage. */
	show(look: GuestLook): Promise<void>;
	dispose(): void;
}

const TURN_SPEED = 0.35;

export function mountPreview(canvas: HTMLCanvasElement, options: { reduced: boolean }): Preview {
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
	renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
	renderer.toneMapping = THREE.NeutralToneMapping;
	renderer.toneMappingExposure = 1.15;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap;

	const scene = new THREE.Scene();
	const pmrem = new THREE.PMREMGenerator(renderer);
	const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
	scene.environment = env;
	scene.environmentIntensity = 0.35;

	const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);

	// a warm lamp up and to the front left, a cool rim from behind, a soft fill so the shadow side is not black
	const lamp = new THREE.SpotLight(0xffd29a, 9, 8, 0.7, 0.6, 1.2);
	lamp.position.set(-1.3, 2.6, 2.0);
	lamp.target.position.set(0, 0.6, 0);
	lamp.castShadow = true;
	lamp.shadow.mapSize.set(1024, 1024);
	lamp.shadow.bias = -0.0004;
	lamp.shadow.normalBias = 0.02;
	lamp.shadow.radius = 4;
	const rim = new THREE.DirectionalLight(0xbcd2ff, 1.3);
	rim.position.set(1.6, 2.0, -2.4);
	const fill = new THREE.HemisphereLight(0xfff1dc, 0x3a2a1f, 0.8);
	const front = new THREE.PointLight(0xffe2bf, 1.6, 6, 1.5);
	front.position.set(0.9, 1.3, 2.2);
	scene.add(lamp, lamp.target, rim, fill, front);

	// the round of floor: oak, fading out at its edge into the page
	const floor = new THREE.Mesh(
		new THREE.CircleGeometry(0.95, 64),
		new THREE.MeshStandardMaterial({ color: 0x6e4a31, roughness: 0.55, transparent: true, alphaMap: edgeFade() }),
	);
	floor.rotation.x = -Math.PI / 2;
	floor.receiveShadow = true;
	scene.add(floor);

	const turntable = new THREE.Group();
	turntable.rotation.y = 0.5;
	scene.add(turntable);
	let figure: GuestFigure | null = null;
	let shown: GuestLook | null = null;
	let disposed = false;
	/** Something changed since the last frame was drawn. */
	let dirty = true;

	const resize = (): void => {
		const w = canvas.clientWidth || 300;
		const h = canvas.clientHeight || 300;
		renderer.setSize(w, h, false);
		camera.aspect = w / h;
		// fit about 1.75 m of height (the hare's ears) whatever the shape of the box
		const fitH = 1.75;
		const dist = fitH / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.min(1, camera.aspect * 1.05);
		camera.position.set(0, 1.05, dist + 0.2);
		camera.lookAt(0, 0.72, 0);
		camera.updateProjectionMatrix();
		dirty = true;
	};
	const observer = new ResizeObserver(resize);
	observer.observe(canvas);
	resize();

	// drag to turn
	let drag: { x: number; turn: number; id: number } | null = null;
	let idleFrom = 0;
	const onDown = (e: PointerEvent): void => {
		drag = { x: e.clientX, turn: turntable.rotation.y, id: e.pointerId };
		canvas.setPointerCapture(e.pointerId);
	};
	const onMove = (e: PointerEvent): void => {
		if (drag?.id !== e.pointerId) return;
		turntable.rotation.y = drag.turn + ((e.clientX - drag.x) / Math.max(canvas.clientWidth, 1)) * Math.PI * 2;
		dirty = true;
	};
	const onUp = (e: PointerEvent): void => {
		if (drag?.id !== e.pointerId) return;
		drag = null;
		idleFrom = performance.now();
	};
	canvas.addEventListener('pointerdown', onDown);
	canvas.addEventListener('pointermove', onMove);
	canvas.addEventListener('pointerup', onUp);
	canvas.addEventListener('pointercancel', onUp);

	// draws at most 30 times a second, only while on screen, and with reduced motion only when something changed
	let visible = true;
	const seen = new IntersectionObserver(([entry]) => {
		visible = entry.isIntersecting;
	});
	seen.observe(canvas);
	let raf = 0;
	let last = 0;
	const frame = (now: number): void => {
		raf = requestAnimationFrame(frame);
		if (document.hidden || !visible || now - last < 1000 / 31) return;
		const dt = last ? Math.min((now - last) / 1000, 0.1) : 1 / 30;
		last = now;
		// turns by itself, but rests a moment after the guest let go
		const turning = !options.reduced && !drag && now - idleFrom > 1500;
		if (turning) turntable.rotation.y += dt * TURN_SPEED;
		if (!turning && !drag && !dirty) return;
		dirty = false;
		figure?.update({ walking: false, stride: 0, sitting: false, seatHeight: 0, reduced: options.reduced });
		renderer.render(scene, camera);
	};
	raf = requestAnimationFrame(frame);

	// mesh the other animals in the background, so switching is instant
	const warm = (): void => {
		for (const a of ANIMALS) void loadAnimal(a);
	};

	return {
		async show(look) {
			if (shown?.animal === look.animal && figure) {
				figure.setScarf(scarfColour(look.scarf));
				shown = look;
				dirty = true;
				return;
			}
			shown = look;
			const model = await loadAnimal(look.animal);
			if (disposed || shown !== look) return;
			figure?.dispose();
			if (figure) turntable.remove(figure.object);
			figure = createGuestFigure(model, scarfColour(look.scarf));
			turntable.add(figure.object);
			dirty = true;
			warm();
		},
		dispose() {
			disposed = true;
			cancelAnimationFrame(raf);
			observer.disconnect();
			seen.disconnect();
			canvas.removeEventListener('pointerdown', onDown);
			canvas.removeEventListener('pointermove', onMove);
			canvas.removeEventListener('pointerup', onUp);
			canvas.removeEventListener('pointercancel', onUp);
			figure?.dispose();
			floor.geometry.dispose();
			floor.material.alphaMap?.dispose();
			floor.material.dispose();
			env.dispose();
			pmrem.dispose();
			renderer.dispose();
		},
	};
}

/** A radial alpha ramp: the floor round fades softly into the page. */
function edgeFade(): THREE.DataTexture {
	const n = 64;
	const data = new Uint8Array(n * n * 4);
	for (let j = 0; j < n; j++)
		for (let i = 0; i < n; i++) {
			const r = Math.hypot(i / (n - 1) - 0.5, j / (n - 1) - 0.5) * 2;
			const a = Math.round(255 * Math.min(1, Math.max(0, (1 - r) / 0.45)));
			data.set([a, a, a, 255], (i + j * n) * 4);
		}
	const t = new THREE.DataTexture(data, n, n);
	t.needsUpdate = true;
	return t;
}
