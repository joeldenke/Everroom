// The fox host in the café window, built from simple three.js shapes (skill `character-3d`,
// `examples/fox.html` is the reference). Loaded only in the browser, after the page is shown.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

type Vec3 = [number, number, number];

export interface FoxScene {
	dispose: () => void;
}

const C = {
	night: 0x17221c,
	linen: 0xefe7d8,
	bark: 0x2c241d,
	moss: 0x4f6b45,
	wood: 0x8a5a3b,
	orchid: 0xb04a7f,
	lamp: 0xf2c46d,
	fur: 0xc9652b,
	cream: 0xf6ead4,
};

const mat = (color: number, o: THREE.MeshStandardMaterialParameters = {}) =>
	new THREE.MeshStandardMaterial({ color, roughness: 0.82, ...o });

const add = (
	parent: THREE.Object3D,
	geo: THREE.BufferGeometry,
	material: THREE.Material,
	p: Vec3 = [0, 0, 0],
	s: Vec3 = [1, 1, 1],
	r: Vec3 = [0, 0, 0],
	shadow = true,
): THREE.Mesh => {
	const m = new THREE.Mesh(geo, material);
	m.position.set(...p);
	m.scale.set(...s);
	m.rotation.set(...r);
	m.castShadow = shadow;
	m.receiveShadow = true;
	parent.add(m);
	return m;
};

// A sphere painted in two fur colours; `mix(x, y, z)` on the unit sphere is below 0 for fur and above 0 for cream.
const paintedSphere = (mix: (x: number, y: number, z: number) => number, width: number, height: number) => {
	const g = new THREE.SphereGeometry(1, width, height);
	const pos = g.attributes.position;
	const col = new Float32Array(pos.count * 3);
	const a = new THREE.Color(C.fur);
	const b = new THREE.Color(C.cream);
	const c = new THREE.Color();
	for (let i = 0; i < pos.count; i++) {
		c.copy(a).lerp(b, THREE.MathUtils.smoothstep(mix(pos.getX(i), pos.getY(i), pos.getZ(i)), -0.03, 0.03));
		col.set([c.r, c.g, c.b], i * 3);
	}
	g.setAttribute('color', new THREE.BufferAttribute(col, 3));
	return g;
};

const archShape = (half: number, foot: number, spring: number) => {
	const s = new THREE.Shape();
	s.moveTo(-half, foot);
	s.lineTo(-half, spring);
	s.absarc(0, spring, half, Math.PI, 0, true);
	s.lineTo(half, foot);
	s.closePath();
	return s;
};

const leafShape = (pts: [number, number, number, number, number, number][]) => {
	const s = new THREE.Shape();
	s.moveTo(0, 0);
	for (const [a, b, c, d, e, g] of pts) s.bezierCurveTo(a, b, c, d, e, g);
	return new THREE.ExtrudeGeometry(s, {
		depth: 0.5,
		bevelEnabled: true,
		bevelThickness: 0.5,
		bevelSize: 0.45,
		bevelSegments: 3,
		curveSegments: 20,
	});
};

/** The fox host's parts that move, for scenes that animate it. */
export interface FoxModel {
	readonly root: THREE.Group;
	readonly torso: THREE.Group;
	readonly head: THREE.Group;
	readonly tail: THREE.Group;
	readonly waveArm: THREE.Group;
	readonly eyes: readonly THREE.Mesh[];
	readonly leftEar: THREE.Group;
	readonly rightEar: THREE.Group;
	readonly steam: readonly { mesh: THREE.Mesh; material: THREE.MeshBasicMaterial }[];
}

/**
 * The fox host, about 1.5 m to the top of its head, feet on y = 0, facing +z. `detail` scales the segment counts
 * (1 for the home page's close-up, lower for a café where the fox is one figure among many).
 */
export function buildFox(detail = 1): FoxModel {
	const seg = (n: number, least = 3) => Math.max(least, Math.round(n * detail));
	const painted = (mix: (x: number, y: number, z: number) => number) => paintedSphere(mix, seg(72, 8), seg(54, 6));
	const M = {
		dark: mat(C.bark, { roughness: 0.7 }),
		moss: mat(C.moss, { roughness: 0.95 }),
		orchid: mat(C.orchid, { roughness: 0.95 }),
		linen: mat(C.linen, { roughness: 0.5 }),
		cream: mat(C.cream),
		fur: mat(C.fur),
		wood: mat(C.wood),
		two: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }),
	};
	const ball = new THREE.SphereGeometry(1, seg(48, 8), seg(36, 6));

	const fox = new THREE.Group();
	const torso = new THREE.Group();
	torso.position.y = 0.34;
	fox.add(torso);

	// Legs and feet stay planted; everything above breathes with the torso.
	for (const x of [-0.13, 0.13]) {
		add(fox, new THREE.CapsuleGeometry(0.085, 0.2, seg(8, 2), seg(20, 6)), M.dark, [x, 0.22, 0]);
		add(fox, ball, M.dark, [x * 1.08, 0.07, 0.06], [0.105, 0.07, 0.17]);
	}
	add(torso, ball, M.moss, [0, 0.3, 0], [0.33, 0.4, 0.29]);
	add(
		torso,
		new THREE.TorusGeometry(0.255, 0.045, seg(12, 4), seg(40, 10)),
		M.moss,
		[0, 0.02, 0],
		[1, 1, 1.35],
		[Math.PI / 2, 0, 0],
	);

	// Tail: a plump teardrop with a cream tip, swaying from the hip.
	const tail = new THREE.Group();
	tail.position.set(0, 0.08, -0.22);
	torso.add(tail);
	add(
		tail,
		painted((x, y, z) => y - 0.38 + 0.07 * Math.sin(Math.atan2(z, x) * 7)),
		M.two,
		[0, 0.36, -0.2],
		[0.17, 0.46, 0.17],
		[-0.55, 0, 0],
	);

	// Scarf.
	add(
		torso,
		new THREE.TorusGeometry(0.19, 0.07, seg(16, 5), seg(40, 10)),
		M.orchid,
		[0, 0.62, 0.01],
		[1, 1, 1.25],
		[Math.PI / 2 - 0.12, 0, 0],
	);
	add(
		torso,
		new THREE.CapsuleGeometry(0.06, 0.2, seg(8, 2), seg(16, 6)),
		M.orchid,
		[0.13, 0.47, 0.25],
		[1, 1, 0.55],
		[0.18, 0, -0.16],
	);

	// Arms hang from shoulder pivots so they can be posed.
	const arm = (x: number) => {
		const pivot = new THREE.Group();
		pivot.position.set(x, 0.56, 0.02);
		torso.add(pivot);
		add(pivot, new THREE.CapsuleGeometry(0.072, 0.24, seg(8, 2), seg(20, 6)), M.moss, [0, -0.15, 0]);
		add(pivot, ball, M.dark, [0, -0.33, 0], [0.08, 0.08, 0.08]);
		return pivot;
	};
	const mugArm = arm(-0.3);
	const waveArm = arm(0.3);
	mugArm.rotation.set(-1.15, 0.5, 0.15);
	const mug = new THREE.Group();
	mug.position.set(0, -0.36, 0.09);
	mugArm.add(mug);
	add(mug, new THREE.CylinderGeometry(0.078, 0.066, 0.14, seg(32, 8)), M.linen);
	add(
		mug,
		new THREE.CylinderGeometry(0.068, 0.068, 0.01, seg(32, 8)),
		mat(0x6b3f22, { roughness: 0.3 }),
		[0, 0.068, 0],
	);
	add(mug, new THREE.TorusGeometry(0.042, 0.013, seg(10, 3), seg(24, 6)), M.linen, [-0.085, 0, 0]);
	const steam = [0, 1, 2, 3].map(() => {
		const material = new THREE.MeshBasicMaterial({
			color: C.linen,
			transparent: true,
			opacity: 0,
			depthWrite: false,
		});
		return { mesh: add(mug, ball, material, [0, 0, 0], [1, 1, 1], [0, 0, 0], false), material };
	});
	fox.updateMatrixWorld(true);
	torso.attach(mug);
	mug.rotation.set(0, 0.5, 0);

	// Head: orange above, cream cheeks and chin, on a neck pivot.
	const head = new THREE.Group();
	head.position.set(0, 0.86, 0.02);
	torso.add(head);
	add(
		head,
		painted((x, y, z) => -y - 0.1 + 0.16 * Math.exp(-((x / 0.2) ** 2)) + Math.min(0, z + 0.15) * 3),
		M.two,
		[0, 0, 0],
		[0.33, 0.285, 0.3],
	);
	for (const s of [-1, 1]) {
		add(
			head,
			new THREE.ConeGeometry(0.11, 0.26, seg(24, 6)),
			M.cream,
			[s * 0.27, -0.1, 0.05],
			[1, 1, 0.55],
			[0, 0, s * -1.95],
		);
		add(
			head,
			new THREE.ConeGeometry(0.075, 0.18, seg(24, 6)),
			M.cream,
			[s * 0.22, -0.2, 0.08],
			[1, 1, 0.55],
			[0, 0, s * -2.35],
		);
	}
	add(head, ball, M.cream, [0, -0.085, 0.24], [0.125, 0.095, 0.16]);
	add(head, ball, M.fur, [0, -0.04, 0.23], [0.085, 0.07, 0.15]);
	add(head, ball, M.dark, [0, -0.045, 0.385], [0.045, 0.036, 0.036]);
	add(
		head,
		new THREE.TorusGeometry(0.04, 0.008, seg(8, 3), seg(20, 5), Math.PI),
		M.dark,
		[0, -0.115, 0.37],
		[1, 0.7, 1],
		[0.35, 0, Math.PI],
	);
	const eyeMat = mat(C.bark, { roughness: 0.25 });
	const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
	const eyes = [-1, 1].map((s) => {
		const e = add(head, ball, eyeMat, [s * 0.125, 0.035, 0.262], [0.04, 0.05, 0.03], [0, 0, 0], false);
		add(e, ball, glintMat, [-0.3, 0.38, 0.8], [0.26, 0.21, 0.26], [0, 0, 0], false);
		return e;
	});
	const ears = [-1, 1].map((s) => {
		const ear = new THREE.Group();
		ear.position.set(s * 0.19, 0.2, 0);
		ear.rotation.z = s * -0.3;
		head.add(ear);
		add(ear, new THREE.ConeGeometry(0.115, 0.32, seg(28, 6)), M.fur, [0, 0.13, 0], [1, 1, 0.6]);
		add(ear, new THREE.ConeGeometry(0.07, 0.21, seg(24, 6)), M.cream, [0, 0.1, 0.04], [1, 1, 0.35]);
		add(ear, new THREE.ConeGeometry(0.052, 0.13, seg(20, 5)), M.dark, [0, 0.232, 0], [1, 1, 0.6]);
		return ear;
	});
	const [leftEar, rightEar] = ears;
	waveArm.rotation.z = 0.22;
	return { root: fox, torso, head, tail, waveArm, eyes, leftEar, rightEar, steam };
}

export function mountFoxScene(canvas: HTMLCanvasElement, calm: boolean): FoxScene {
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
	renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap;
	renderer.toneMapping = THREE.ACESFilmicToneMapping;
	renderer.toneMappingExposure = 1.15;

	const scene = new THREE.Scene();
	scene.background = new THREE.Color(C.night);
	scene.fog = new THREE.Fog(C.night, 8, 18);
	const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
	camera.position.set(1.05, 1.25, 4.1);
	const controls = new OrbitControls(camera, canvas);
	controls.target.set(0, 0.92, -0.45);
	controls.enablePan = false;
	controls.enableZoom = false; // the page scrolls on a phone; turning is enough
	controls.enableDamping = true;
	controls.maxPolarAngle = Math.PI * 0.52;
	// The room has a wall behind the fox, so the guest turns within the doorway, not around it.
	controls.minAzimuthAngle = -0.75;
	controls.maxAzimuthAngle = 0.85;
	controls.minPolarAngle = Math.PI * 0.3;

	const fox = buildFox();
	scene.add(fox.root);
	const { torso, head, tail, waveArm, eyes, leftEar, rightEar, steam } = fox;
	const M = {
		dark: mat(C.bark, { roughness: 0.7 }),
		orchid: mat(C.orchid, { roughness: 0.95 }),
		wood: mat(C.wood),
	};
	const ball = new THREE.SphereGeometry(1, 48, 36);

	// The room: a round wooden floor, a rug and one hanging lamp.
	// Seen through the page's arch, the room runs past every edge: a wide floor and a wall, no stage.
	add(scene, new THREE.BoxGeometry(12, 0.1, 8), M.wood, [0, -0.05, 0], [1, 1, 1], [0, 0, 0], false);
	add(
		scene,
		new THREE.CylinderGeometry(0.95, 0.95, 0.012, 64),
		mat(0x3d5a3f, { roughness: 1 }),
		[0, 0.006, 0],
		[1, 1, 1],
		[0, 0, 0],
		false,
	);
	add(
		scene,
		new THREE.TorusGeometry(0.86, 0.012, 8, 64),
		M.orchid,
		[0, 0.014, 0],
		[1, 1, 1],
		[Math.PI / 2, 0, 0],
		false,
	);
	const lamp = new THREE.Group();
	lamp.position.set(-0.8, 3.5, 0.8);
	scene.add(lamp);
	const none: Vec3 = [0, 0, 0];
	const one: Vec3 = [1, 1, 1];
	add(
		lamp,
		new THREE.ConeGeometry(0.24, 0.2, 32, 1, true),
		mat(C.moss, { side: THREE.DoubleSide }),
		[0, 0.06, 0],
		one,
		none,
		false,
	);
	add(lamp, ball, new THREE.MeshBasicMaterial({ color: 0xffe2a0 }), [0, -0.02, 0], [0.07, 0.07, 0.07], none, false);
	add(lamp, new THREE.CylinderGeometry(0.006, 0.006, 3, 6), M.dark, [0, 1.65, 0], one, none, false);
	const glow = new THREE.PointLight(C.lamp, 34, 12, 1.6);
	glow.position.set(0, -0.05, 0);
	glow.castShadow = true;
	glow.shadow.mapSize.set(1024, 1024);
	glow.shadow.radius = 5;
	glow.shadow.bias = -0.002;
	glow.shadow.normalBias = 0.02;
	lamp.add(glow);
	scene.add(new THREE.HemisphereLight(0x6f9486, 0x2c241d, 0.9));
	const rim = new THREE.DirectionalLight(0x9cc0d8, 1.1);
	rim.position.set(1.5, 2.2, -3);
	scene.add(rim);
	const fill = new THREE.DirectionalLight(0xffe9c4, 0.35);
	fill.position.set(1.5, 1.2, 3);
	scene.add(fill);

	// The window: a moss wall shaped like the mark's arch, a wooden frame, the night outside.
	const WZ = -1.22;
	const wallShape = new THREE.Shape();
	wallShape.moveTo(-6, 0);
	wallShape.lineTo(-6, 5);
	wallShape.lineTo(6, 5);
	wallShape.lineTo(6, 0);
	wallShape.closePath();
	wallShape.holes.push(archShape(0.5, 0.8, 1.35));
	add(
		scene,
		new THREE.ExtrudeGeometry(wallShape, { depth: 0.14, bevelEnabled: false, curveSegments: 48 }),
		mat(0x355a45, { roughness: 1 }),
		[0, 0, WZ - 0.07],
	);
	const sky = (geo: THREE.BufferGeometry, color: number, p: Vec3, side: THREE.Side = THREE.FrontSide) =>
		add(scene, geo, new THREE.MeshBasicMaterial({ color, fog: false, side }), p, one, none, false);
	sky(new THREE.ShapeGeometry(archShape(0.52, 0.78, 1.35), 48), 0x0e1a24, [0, 0, WZ - 0.05], THREE.DoubleSide);
	sky(new THREE.CircleGeometry(0.09, 32), C.cream, [-0.22, 1.55, WZ - 0.045]);
	sky(new THREE.CircleGeometry(0.078, 32), 0x0e1a24, [-0.185, 1.575, WZ - 0.04]);
	const stars: Vec3[] = [
		[0.2, 1.62, 0.008],
		[0.05, 1.72, 0.006],
		[0.33, 1.4, 0.007],
		[-0.36, 1.3, 0.006],
		[0.12, 1.25, 0.005],
		[-0.1, 1.42, 0.006],
		[0.38, 1.12, 0.006],
		[-0.3, 1.02, 0.005],
	];
	for (const [x, y, r] of stars) sky(new THREE.CircleGeometry(r, 10), C.cream, [x, y, WZ - 0.04]);
	const firs: [number, number][] = [
		[-0.38, 0.3],
		[-0.2, 0.42],
		[-0.02, 0.34],
		[0.18, 0.46],
		[0.36, 0.32],
	];
	for (const [x, h] of firs) sky(new THREE.ConeGeometry(h * 0.36, h, 3), 0x14261d, [x, 0.8 + h / 2, WZ - 0.04]);
	const trim = mat(0x8a5a3b, { roughness: 0.75 });
	add(scene, new THREE.TorusGeometry(0.5, 0.04, 12, 48, Math.PI), trim, [0, 1.35, WZ + 0.07]);
	for (const x of [-0.5, 0.5]) add(scene, new THREE.BoxGeometry(0.08, 0.55, 0.08), trim, [x, 1.075, WZ + 0.07]);
	add(scene, new THREE.BoxGeometry(0.035, 1.03, 0.035), trim, [0, 1.32, WZ]);
	add(scene, new THREE.BoxGeometry(1, 0.035, 0.035), trim, [0, 1.35, WZ]);
	add(scene, new THREE.BoxGeometry(1.3, 0.06, 0.34), trim, [0, 0.78, WZ + 0.1]);

	// The orchid that always stands in the window: the mark's bloom, cut from its own curves and given depth.
	const sepalGeo = leafShape([
		[-5.6, 5, -6.4, 16, 0, 23],
		[6.4, 16, 5.6, 5, 0, 0],
	]);
	const petalGeo = leafShape([
		[-11.5, 3.5, -13.5, 18.5, 0, 21],
		[13.5, 18.5, 11.5, 3.5, 0, 0],
	]);
	// Lamplight turns orchid pink into coral: the base leans violet, the emissive keeps the true brand colour.
	const sepalMat = mat(0x7a2f7c, { roughness: 0.7, emissive: C.orchid, emissiveIntensity: 0.22 });
	const petalMat = mat(0x9a3f96, { roughness: 0.65, emissive: C.orchid, emissiveIntensity: 0.3 });
	const lipMat = mat(C.linen, { roughness: 0.6 });
	const columnMat = mat(C.lamp, { roughness: 0.4, emissive: C.lamp, emissiveIntensity: 0.35 });
	const bloom3d = (size: number) => {
		const g = new THREE.Group();
		const part = (geo: THREE.BufferGeometry, m: THREE.Material, turn: number, lean: number, z: number) => {
			const spin = new THREE.Group();
			spin.rotation.z = THREE.MathUtils.degToRad(turn);
			spin.position.z = z;
			g.add(spin);
			add(spin, geo, m, none, one, [lean, 0, 0]);
		};
		part(sepalGeo, sepalMat, 0, -0.22, -1);
		part(sepalGeo, sepalMat, 126, -0.22, -1);
		part(sepalGeo, sepalMat, -126, -0.22, -1);
		part(petalGeo, petalMat, 74, 0.2, 0.4);
		part(petalGeo, petalMat, -74, 0.2, 0.4);
		add(g, ball, lipMat, [0, -3.6, 2.6], [2.3, 3.5, 2], [0.5, 0, 0]);
		add(g, ball, columnMat, [0, 0.4, 2.4], [1.8, 1.8, 1.8]);
		g.scale.setScalar(size / 46);
		return g;
	};
	const orchid = new THREE.Group();
	orchid.position.set(0.36, 0.81, WZ + 0.16);
	orchid.scale.setScalar(1.25);
	scene.add(orchid);
	const clay = mat(0xb5683e, { roughness: 0.9 });
	add(orchid, new THREE.CylinderGeometry(0.085, 0.062, 0.13, 32), clay, [0, 0.065, 0]);
	add(orchid, new THREE.CylinderGeometry(0.095, 0.095, 0.03, 32), clay, [0, 0.13, 0]);
	add(orchid, new THREE.CylinderGeometry(0.08, 0.08, 0.01, 32), M.dark, [0, 0.146, 0]);
	const leafMat = mat(0x4b6a3a, { roughness: 0.6 });
	const leaves: Vec3[] = [
		[0.5, 0.2, 0.35],
		[2.5, 0.22, 0.3],
		[-1.1, 0.19, 0.4],
		[-2.4, 0.17, 0.25],
		[1.5, 0.15, 0.1],
	];
	for (const [turn, len, droop] of leaves) {
		const yaw = new THREE.Group();
		yaw.position.y = 0.15;
		yaw.rotation.y = turn;
		orchid.add(yaw);
		add(yaw, ball, leafMat, [len * 0.48, 0.02, 0], [len * 0.55, 0.012, 0.05], [0, 0, -droop + 0.3]);
	}
	const spray = new THREE.Group();
	spray.position.y = 0.15;
	orchid.add(spray);
	const stemPoints: Vec3[] = [
		[0, 0, 0],
		[0.01, 0.24, 0.01],
		[-0.02, 0.46, 0.03],
		[-0.09, 0.63, 0.06],
		[-0.2, 0.74, 0.09],
		[-0.31, 0.77, 0.11],
	];
	const stemCurve = new THREE.CatmullRomCurve3(stemPoints.map((v) => new THREE.Vector3(...v)));
	add(spray, new THREE.TubeGeometry(stemCurve, 48, 0.012, 10), mat(0x3a5229, { roughness: 0.7 }));
	const blooms: Vec3[] = [
		[0.5, 0.25, 0.25],
		[0.69, 0.22, -0.1],
		[0.86, 0.18, -0.35],
	];
	for (const [u, size, turn] of blooms) {
		const b = bloom3d(size);
		b.position.copy(stemCurve.getPointAt(u)).add(new THREE.Vector3(0.015, -0.01, 0.05));
		b.rotation.set(-0.12, turn, turn * 0.3);
		spray.add(b);
	}
	const bud = (u: number, s: Vec3, tilt: number) => {
		const p = stemCurve.getPointAt(u);
		add(spray, ball, sepalMat, [p.x, p.y, p.z], s, [0, 0, tilt]);
	};
	bud(0.95, [0.022, 0.03, 0.022], 0.9);
	bud(1, [0.016, 0.022, 0.016], 1.2);

	// The host greets each guest once with a wave, a moment after the room appears.
	let waveStart = calm ? -10 : Number.NaN;

	const resize = () => {
		const w = canvas.clientWidth;
		const h = canvas.clientHeight;
		if (w === 0 || h === 0) return;
		renderer.setSize(w, h, false);
		camera.aspect = w / h;
		// A tall arch on a phone needs the wider lens to keep the window and the fox in view together.
		camera.fov = w < h ? 46 : 36;
		camera.updateProjectionMatrix();
	};
	const sizer = new ResizeObserver(resize);
	sizer.observe(canvas);
	resize();

	const frame = (ms: number) => {
		const t = ms / 1000;
		const k = calm ? 0 : 1;
		if (Number.isNaN(waveStart)) waveStart = t + 1.2;
		torso.position.y = 0.34 + Math.sin(t * 1.7) * 0.008 * k;
		torso.scale.set(1 + Math.sin(t * 1.7) * 0.012 * k, 1, 1 + Math.sin(t * 1.7) * 0.012 * k);
		head.rotation.set(Math.sin(t * 0.9) * 0.04 * k, Math.sin(t * 0.5) * 0.16 * k, Math.sin(t * 0.7) * 0.05 * k);
		tail.rotation.z = Math.sin(t * 1.3) * 0.28 * k;
		fox.root.rotation.y = Math.sin(t * 0.22) * 0.3 * k;
		const twitch = Math.max(0, Math.sin(t * 0.8 + 1) - 0.96) * 6 * k;
		leftEar.rotation.z = 0.3 + twitch;
		rightEar.rotation.z = -0.3;
		const blink = t % 3.6 < 0.13 && k ? 0.1 : 1;
		for (const e of eyes) e.scale.y = 0.05 * blink;
		const w = t - waveStart;
		const up = w < 2.4 ? Math.sin((Math.min(1, w / 0.35) * Math.PI) / 2) * Math.min(1, (2.4 - w) / 0.35) : 0;
		waveArm.rotation.z = 0.22 + up * 2.35 + up * Math.sin(w * 11) * 0.32 * k;
		head.rotation.z += up * 0.12;
		steam.forEach((s, i) => {
			const u = (t * 0.35 + i / steam.length) % 1;
			s.mesh.position.set(Math.sin(u * 6 + i) * 0.02, 0.09 + u * 0.3, 0);
			s.mesh.scale.setScalar(0.018 + u * 0.03);
			s.material.opacity = k ? Math.sin(u * Math.PI) * 0.3 : 0.18;
		});
		spray.rotation.z = Math.sin(t * 0.8) * 0.02 * k;
		controls.update();
		renderer.render(scene, camera);
	};

	// Draw only while the stage is on screen, so a scrolled-past fox costs no battery.
	let running = false;
	const visibility = new IntersectionObserver((entries) => {
		const show = entries.some((entry) => entry.isIntersecting);
		if (show === running) return;
		running = show;
		renderer.setAnimationLoop(show ? frame : null);
	});
	visibility.observe(canvas);

	return {
		dispose: () => {
			renderer.setAnimationLoop(null);
			visibility.disconnect();
			sizer.disconnect();
			controls.dispose();
			const materials = new Set<THREE.Material>();
			scene.traverse((o) => {
				if (!(o instanceof THREE.Mesh)) return;
				const mesh = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
				mesh.geometry.dispose();
				materials.add(mesh.material);
			});
			for (const m of materials) m.dispose();
			renderer.dispose();
		},
	};
}
