// The figures in the walkable café: guests (a badger stand-in for now) and the fox host behind the counter.
// Built from simple shapes like the home page's fox (skill `character-3d`), but sized in metres for the café,
// lit physically, and merged into a few meshes per figure so a full café stays cheap to draw.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildFox } from '../fox/scene';

export interface FigurePose {
	walking: boolean;
	/** 0..1 progress through a stride, for legs/bob */
	stride: number;
	sitting: boolean;
	seatHeight: number;
	reduced: boolean;
}

export interface Figure {
	readonly object: THREE.Group;
	update(pose: FigurePose): void;
	dispose(): void;
}

type Vec3 = readonly [number, number, number];
type Paint = THREE.ColorRepresentation | ((x: number, y: number, z: number) => THREE.Color);

const NONE: Vec3 = [0, 0, 0];
const ONE: Vec3 = [1, 1, 1];
const TAU = Math.PI * 2;

/** Collects coloured shapes per material bucket and merges each bucket into one geometry. */
class Kit {
	private readonly buckets = new Map<string, THREE.BufferGeometry[]>();

	put(
		bucket: string,
		geo: THREE.BufferGeometry,
		paint: Paint,
		p: Vec3 = NONE,
		s: Vec3 = ONE,
		r: Vec3 = NONE,
		parent?: THREE.Matrix4,
	): void {
		const g = geo.clone();
		g.deleteAttribute('uv');
		const pos = g.getAttribute('position');
		const col = new Float32Array(pos.count * 3);
		const c = new THREE.Color();
		for (let i = 0; i < pos.count; i++) {
			if (typeof paint === 'function') c.copy(paint(pos.getX(i), pos.getY(i), pos.getZ(i)));
			else c.set(paint);
			col.set([c.r, c.g, c.b], i * 3);
		}
		g.setAttribute('color', new THREE.BufferAttribute(col, 3));
		const m = new THREE.Matrix4().compose(
			new THREE.Vector3(...p),
			new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
			new THREE.Vector3(...s),
		);
		if (parent) m.premultiply(parent);
		g.applyMatrix4(m);
		this.add(bucket, g);
	}

	/** Adds a geometry that is already coloured and placed. */
	add(bucket: string, geo: THREE.BufferGeometry): void {
		const list = this.buckets.get(bucket) ?? [];
		list.push(geo);
		this.buckets.set(bucket, list);
	}

	/** One shadow-casting mesh per bucket that has a material, added to `parent`. */
	build(parent: THREE.Object3D, materials: Readonly<Record<string, THREE.Material>>, name: string): void {
		for (const [bucket, list] of this.buckets) {
			const material = materials[bucket];
			if (!(bucket in materials) || list.length === 0) continue;
			const merged = mergeGeometries(list);
			for (const g of list) g.dispose();
			const mesh = new THREE.Mesh(merged, material);
			mesh.name = `${name}-${bucket}`;
			mesh.castShadow = true;
			mesh.receiveShadow = true;
			parent.add(mesh);
		}
		this.buckets.clear();
	}
}

const disposeAll = (root: THREE.Object3D) => {
	const materials = new Set<THREE.Material>();
	root.traverse((o) => {
		if (!(o instanceof THREE.Mesh)) return;
		const mesh = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
		mesh.geometry.dispose();
		materials.add(mesh.material);
	});
	for (const m of materials) m.dispose();
};

// Badger colours (sRGB): grey coat, near-black stripes and legs, an off-white blaze. Mid albedo under real light.
const BADGER = {
	coat: new THREE.Color(0x8a857d),
	dark: new THREE.Color(0x2b2724),
	blaze: new THREE.Color(0xc9c1b1),
	eye: new THREE.Color(0x1c1714),
};

/** The hips' lowest point above the feet when standing: a sitting guest's body rests here on the seat. */
const BADGER_SEAT = 0.21;
const HIP_Y = 0.3;

/**
 * A guest: a badger about 1.2 m tall in a scarf of the given colour. Feet at y = 0, facing +z. The caller places
 * the group (at a seat's x/z and rotation when sitting).
 */
export function createGuestFigure(scarf: string): Figure {
	const object = new THREE.Group();
	object.name = 'guest';
	const body = new THREE.Group();
	body.name = 'guest-body';
	object.add(body);

	const ball = new THREE.SphereGeometry(1, 16, 12);
	const pea = new THREE.SphereGeometry(1, 10, 8);
	const torso = new THREE.SphereGeometry(1, 24, 16);
	const kit = new Kit();

	// Torso: a broad grey pear with a dark belly.
	kit.put('fur', torso, (_x, y) => (y < -0.55 ? BADGER.dark : BADGER.coat), [0, 0.55, 0], [0.31, 0.34, 0.27]);
	kit.put('fur', pea, BADGER.coat, [0, 0.33, -0.25], [0.06, 0.05, 0.08]);

	// Arms hang a little outward from the shoulders.
	const arm = new THREE.CapsuleGeometry(0.065, 0.2, 3, 10);
	for (const side of [-1, 1]) {
		const shoulder = new THREE.Matrix4().compose(
			new THREE.Vector3(side * 0.29, 0.74, 0.02),
			new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, 0, side * 0.15)),
			new THREE.Vector3(1, 1, 1),
		);
		kit.put('fur', arm, BADGER.dark, [0, -0.14, 0], ONE, NONE, shoulder);
		kit.put('fur', pea, BADGER.dark, [0, -0.29, 0.01], [0.07, 0.07, 0.07], NONE, shoulder);
	}

	// Head: the blaze down the middle, a dark stripe through each eye, pale cheeks, grey behind.
	const face = (x: number, y: number, z: number) => {
		if (z < -0.15 && y < 0.6) return BADGER.coat;
		const ax = Math.abs(x);
		if (ax < 0.2) return BADGER.blaze;
		if (ax < 0.58 && y > -0.75) return BADGER.dark;
		return y < 0.15 ? BADGER.blaze : BADGER.coat;
	};
	const headBall = new THREE.SphereGeometry(1, 24, 18);
	kit.put('fur', headBall, face, [0, 0.95, 0.02], [0.26, 0.22, 0.24]);
	kit.put('fur', ball, BADGER.blaze, [0, 0.9, 0.2], [0.1, 0.08, 0.13]);
	kit.put('fur', pea, BADGER.dark, [0, 0.91, 0.33], [0.04, 0.032, 0.03]);
	for (const side of [-1, 1]) {
		kit.put(
			'fur',
			ball,
			(_x, y) => (y > 0.45 ? BADGER.blaze : BADGER.dark),
			[side * 0.2, 1.1, -0.03],
			[0.055, 0.05, 0.03],
		);
		kit.put('eye', pea, BADGER.eye, [side * 0.104, 0.985, 0.232], [0.03, 0.035, 0.022]);
		kit.put('glint', pea, 0xffffff, [side * 0.104 - 0.009, 0.997, 0.25], [0.009, 0.009, 0.006]);
	}

	// The scarf: a ring round the neck and one end hanging down the chest.
	const wool = new THREE.Color(scarf);
	kit.put(
		'scarf',
		new THREE.TorusGeometry(0.17, 0.05, 8, 24),
		wool,
		[0, 0.82, 0.01],
		[1, 1, 1.2],
		[Math.PI / 2 - 0.1, 0, 0],
	);
	kit.put(
		'scarf',
		new THREE.CapsuleGeometry(0.045, 0.18, 3, 10),
		wool,
		[0.1, 0.68, 0.255],
		[1, 1, 0.55],
		[0.2, 0, -0.15],
	);

	const fur = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
	const materials = {
		fur,
		eye: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25 }),
		glint: new THREE.MeshBasicMaterial({ vertexColors: true }),
		scarf: new THREE.MeshPhysicalMaterial({
			vertexColors: true,
			roughness: 0.92,
			sheen: 0.6,
			sheenRoughness: 0.8,
			sheenColor: wool.clone().lerp(new THREE.Color(0xffffff), 0.3),
		}),
	};
	kit.build(body, materials, 'body');

	// Legs swing from hip pivots; each is one mesh.
	const leg = new THREE.CapsuleGeometry(0.075, 0.14, 3, 10);
	const legs = [-1, 1].map((side) => {
		const pivot = new THREE.Group();
		pivot.position.set(side * 0.13, HIP_Y, 0);
		body.add(pivot);
		kit.put('fur', leg, BADGER.dark, [0, -0.13, 0]);
		kit.put('fur', ball, BADGER.dark, [0, -0.25, 0.05], [0.085, 0.05, 0.13]);
		kit.build(pivot, { fur }, `leg-${side < 0 ? 'left' : 'right'}`);
		return pivot;
	});
	for (const g of [ball, pea, torso, headBall, arm, leg]) g.dispose();

	return {
		object,
		update(pose) {
			const [left, right] = legs;
			if (pose.sitting) {
				body.position.set(0, pose.seatHeight - BADGER_SEAT, 0);
				body.rotation.set(0, 0, 0);
				for (const l of legs) l.rotation.set(-1.35, 0, 0);
				return;
			}
			const moving = pose.walking && !pose.reduced;
			const phase = pose.stride * TAU;
			const swing = moving ? Math.sin(phase) * 0.5 : 0;
			left.rotation.set(swing, 0, 0);
			right.rotation.set(-swing, 0, 0);
			body.position.set(0, moving ? Math.abs(Math.sin(phase)) * 0.025 : 0, 0);
			body.rotation.set(0, 0, moving ? Math.sin(phase) * 0.03 : 0);
		},
		dispose() {
			disposeAll(object);
		},
	};
}

/** The fox host is scaled so its scarf and head clear a 1.07 m counter (about 1.7 m to the top of its head). */
export const FOX_HOST_SCALE = 1.15;
// The home page's fox colours are bright for its ACES stage; under the café's real light they are toned down.
const FOX_ALBEDO = 0.8;

/** The fox host for behind the café counter: feet at y = 0, facing +z. Its head turns gently with `stride`. */
export function createFoxHost(): Figure {
	const model = buildFox(0.3);
	const root = model.root;
	root.updateMatrixWorld(true);

	const object = new THREE.Group();
	object.name = 'fox-host';
	object.scale.setScalar(FOX_HOST_SCALE);
	const headPivot = new THREE.Group();
	headPivot.name = 'fox-head';
	model.head.getWorldPosition(headPivot.position);
	object.add(headPivot);

	// Bake each shape into one of three buckets: matte fur and cloth, glossy eyes and coffee, unlit eye glints.
	const body = new Kit();
	const head = new Kit();
	const toHead = new THREE.Matrix4().makeTranslation(headPivot.position).invert();
	const inHead = (o: THREE.Object3D) => {
		for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === model.head) return true;
		return false;
	};
	const c = new THREE.Color();
	root.traverse((o) => {
		if (!(o instanceof THREE.Mesh)) return;
		const mesh = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
		const material = mesh.material;
		if (material.transparent) return; // the mug's steam belongs to the home page
		const basic = material instanceof THREE.MeshBasicMaterial;
		if (!basic && !(material instanceof THREE.MeshStandardMaterial)) return;
		const bucket = basic ? 'glint' : material.roughness < 0.4 ? 'gloss' : 'fur';
		const g = mesh.geometry.clone();
		if (g.hasAttribute('uv')) g.deleteAttribute('uv');
		const pos = g.getAttribute('position');
		const own = g.hasAttribute('color') ? g.getAttribute('color') : null;
		const col = new Float32Array(pos.count * 3);
		for (let i = 0; i < pos.count; i++) {
			if (own) c.setRGB(own.getX(i), own.getY(i), own.getZ(i));
			else c.setRGB(1, 1, 1);
			c.multiply(material.color);
			col.set([c.r, c.g, c.b], i * 3);
		}
		g.setAttribute('color', new THREE.BufferAttribute(col, 3));
		const m = mesh.matrixWorld.clone();
		if (inHead(mesh)) {
			g.applyMatrix4(m.premultiply(toHead));
			head.add(bucket, g);
		} else {
			g.applyMatrix4(m);
			body.add(bucket, g);
		}
	});
	disposeAll(root);

	const tone = new THREE.Color(FOX_ALBEDO, FOX_ALBEDO, FOX_ALBEDO);
	const materials = {
		fur: new THREE.MeshStandardMaterial({ vertexColors: true, color: tone, roughness: 0.82 }),
		gloss: new THREE.MeshStandardMaterial({ vertexColors: true, color: tone, roughness: 0.28 }),
		glint: new THREE.MeshBasicMaterial({ vertexColors: true }),
	};
	body.build(object, materials, 'fox-body');
	head.build(headPivot, materials, 'fox-head');

	return {
		object,
		update(pose) {
			const k = pose.reduced ? 0 : 1;
			const phase = pose.stride * TAU;
			headPivot.rotation.set(Math.sin(phase * 2) * 0.03 * k, Math.sin(phase) * 0.14 * k, 0);
		},
		dispose() {
			disposeAll(object);
		},
	};
}
