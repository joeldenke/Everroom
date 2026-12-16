// The fox host, built from simple three.js shapes (skill `character-3d`, `examples/fox.html` is the reference):
// behind the café counter (world/figures.ts) and on the path in the clearing picture (world/clearing/fox.ts).
import * as THREE from 'three';

type Vec3 = [number, number, number];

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
