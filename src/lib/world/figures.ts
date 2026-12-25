// The figures in the walkable café: guests (the animal each guest chose, meshed in animals/) and the fox host behind
// the counter (built from simple shapes like the home page's fox, skill `character-3d`), sized in metres for the
// café and lit physically.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildFox } from '../fox/scene';
import type { Gesture } from '../rooms/protocol';
import type { AnimalModel } from './animals/model';
import type { PartName } from './animals/species';
import type { CupPose } from './coffee';

export interface FigurePose {
	walking: boolean;
	/** 0..1 progress through a stride, for legs/bob */
	stride: number;
	sitting: boolean;
	seatHeight: number;
	reduced: boolean;
	/** A gesture under way: which one, and 0..1 through it. */
	gesture?: { readonly name: Gesture; readonly t: number } | null;
	/** The guest's cup of coffee, if it has one. */
	cup?: CupPose | null;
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

/**
 * A guest: an animal from `animals/model.ts` (meshed from its distance fields) in a scarf of the given colour. Feet at
 * y = 0, facing +z; the caller places the group (at a seat's x/z and rotation when sitting). The scarf's colour can
 * change without meshing the animal again.
 */
export interface GuestFigure extends Figure {
	setScarf(colour: string): void;
	/** 0..1: other guests fade in when they come and out when they leave. */
	setOpacity(opacity: number): void;
	/** The cup is on its way between the paw and the table: draw on. */
	readonly settling: boolean;
}

/** The arm that holds the cup; the other one waves meanwhile. */
const CUP_ARM = 'armLeft';
/** Where the cup is held in front of the chest, and where it is raised to someone (the body's space). */
const CARRIED: Vec3 = [-0.2, 0.585, 0.365];
const RAISED: Vec3 = [-0.3, 1.02, 0.3];
/** Seconds to set the cup down on the table, or pick it up. */
const SETTLE_S = 0.6;

/** A mug of coffee, its foot at the origin: one mesh. */
function createCup(): THREE.Group {
	const cup = new THREE.Group();
	cup.name = 'guest-cup';
	const kit = new Kit();
	const P = (x: number, y: number) => new THREE.Vector2(x, y);
	const wall = [P(0, 0), P(0.034, 0), P(0.044, 0.012), P(0.048, 0.085), P(0.042, 0.085), P(0.038, 0.02)];
	kit.put('mug', new THREE.LatheGeometry(wall, 20), 0xefe7d8);
	kit.put('mug', new THREE.CircleGeometry(0.042, 20), 0x3a2114, [0, 0.074, 0], ONE, [-Math.PI / 2, 0, 0]);
	kit.put('mug', new THREE.TorusGeometry(0.024, 0.006, 8, 16), 0xefe7d8, [-0.055, 0.045, 0]);
	kit.build(cup, { mug: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }) }, 'guest-cup');
	return cup;
}

export function createGuestFigure(model: AnimalModel, scarf: string): GuestFigure {
	const object = new THREE.Group();
	object.name = `guest-${model.animal}`;
	const body = new THREE.Group();
	body.name = 'guest-body';
	object.add(body);

	const fur = new THREE.MeshPhysicalMaterial({
		vertexColors: true,
		roughness: 0.86,
		sheen: 0.55,
		sheenRoughness: 0.55,
		sheenColor: new THREE.Color(0xf3e6d2),
	});
	const wool = new THREE.Color(scarf);
	const scarfMat = new THREE.MeshPhysicalMaterial({
		vertexColors: true,
		color: wool,
		roughness: 0.93,
		sheen: 0.7,
		sheenRoughness: 0.7,
		sheenColor: wool.clone().lerp(new THREE.Color(0xffffff), 0.35),
	});

	const pivots = new Map<PartName, THREE.Group>();
	for (const part of model.parts) {
		const pivot = new THREE.Group();
		pivot.name = `guest-${part.name}`;
		pivot.position.set(...part.pivot);
		body.add(pivot);
		pivots.set(part.name, pivot);
		const g = new THREE.BufferGeometry();
		const [px, py, pz] = part.pivot;
		const P = part.positions.slice();
		for (let i = 0; i < P.length; i += 3) {
			P[i] -= px;
			P[i + 1] -= py;
			P[i + 2] -= pz;
		}
		g.setAttribute('position', new THREE.BufferAttribute(P, 3));
		g.setAttribute('normal', new THREE.BufferAttribute(part.normals, 3));
		g.setAttribute('color', new THREE.BufferAttribute(linear(part.colors), 3));
		g.setIndex(new THREE.BufferAttribute(part.indices, 1));
		g.computeBoundingSphere();
		const mesh = new THREE.Mesh(g, part.name === 'scarf' ? scarfMat : fur);
		mesh.name = `guest-${part.name}-mesh`;
		mesh.castShadow = true;
		mesh.receiveShadow = true;
		pivot.add(mesh);
	}
	const head = pivots.get('head') ?? body;
	// a sitting guest rests the lowest point of its hips on the seat
	const seatDrop = Math.min(...model.parts.filter((p) => p.name === 'body').map((p) => lowest(p.positions)));
	addFace(head, model);

	const legs = [pivots.get('legLeft'), pivots.get('legRight')];
	const tail = pivots.get('tail');
	const armOf = (name: PartName) => {
		const pivot = pivots.get(name) ?? new THREE.Group();
		const [x, y, z] = model.paw;
		const hang = new THREE.Vector3(name === 'armLeft' ? -x : x, y, z).sub(pivot.position).normalize();
		return { pivot, hang };
	};
	const arms = { armLeft: armOf('armLeft'), armRight: armOf('armRight') };
	const way = new THREE.Vector3();
	const turn = new THREE.Quaternion();
	/** Points an arm at a spot in the body's space, `k` of the way there from where it is. */
	const point = (name: keyof typeof arms, x: number, y: number, z: number, k: number): void => {
		const { pivot, hang } = arms[name];
		way.set(x, y, z).sub(pivot.position).normalize();
		pivot.quaternion.slerp(turn.setFromUnitVectors(hang, way), k);
	};

	// the cup: held in one paw, on the table while the guest sits at one, up at the mouth for a sip
	let cup: THREE.Group | null = null;
	/** 0 in the paw, 1 on the table. */
	let settled = 0;
	let settling = false;
	const rest = new THREE.Vector3();
	const held = new THREE.Vector3();
	const mouth = new THREE.Vector3(-0.01, model.nose.c[1] - 0.12, Math.max(model.nose.c[2], 0.29));
	const raised = new THREE.Vector3(...RAISED);
	const drink = (pose: FigurePose): void => {
		if (!pose.cup) {
			if (cup) {
				object.remove(cup);
				disposeAll(cup);
			}
			cup = null;
			settled = 0;
			settling = false;
			return;
		}
		if (!cup) {
			cup = createCup();
			object.add(cup);
			fade(cup);
		}
		if (pose.cup.rest) rest.set(...pose.cup.rest);
		const goal = pose.cup.rest ? 1 : 0;
		const by = pose.reduced ? 1 : 1 / 60 / SETTLE_S;
		settled = goal > settled ? Math.min(goal, settled + by) : Math.max(goal, settled - by);
		settling = settled !== goal;

		const swell = pose.gesture?.name === 'raise' && !pose.reduced ? Math.sin(pose.gesture.t * Math.PI) : 0;
		const { sip } = pose.cup;
		const lift = pose.reduced || swell > 0 ? 0 : sip.lift;
		const reach = pose.reduced ? 0 : Math.max(sip.reach, Math.min(1, swell * 3));
		const up = Math.min(1, Math.max(0, swell * 3 - 1));
		const down = settled * settled * (3 - 2 * settled);
		held.set(...CARRIED)
			.lerp(mouth, lift)
			.lerp(raised, up);
		body.updateMatrix();
		held.applyMatrix4(body.matrix);
		cup.position.copy(held).lerp(rest, down * (1 - Math.max(lift, up)));
		// the paw follows the cup; on the table it lets go
		held.copy(cup.position).applyMatrix4(turnBack.copy(body.matrix).invert());
		point(CUP_ARM, held.x, held.y + 0.03, held.z, 1 - down * (1 - reach));
		head.rotation.x -= 0.1 * lift;
	};
	const turnBack = new THREE.Matrix4();
	// gestures, on top of standing or sitting; the arm with the cup keeps holding it
	const gesture = (name: Gesture, k: number, hasCup: boolean): void => {
		const swell = Math.sin(k * Math.PI);
		const beat = Math.sin(k * TAU * 3);
		const up = Math.min(1, swell * 2.5);
		if (name === 'nod') head.rotation.x += 0.3 * Math.abs(Math.sin(k * TAU)) * swell;
		else if (name === 'wave') {
			body.rotation.z += 0.04 * beat * swell;
			point('armRight', 0.62 + 0.13 * beat, 1.1, 0.16, up);
			head.rotation.z = 0.16 * beat * swell;
			tail?.rotation.set(0, 0.7 * beat * swell, 0);
		} else if (name === 'clap') {
			body.position.y += 0.05 * Math.abs(beat) * swell;
			head.rotation.x -= 0.12 * swell;
			const apart = 0.05 + 0.09 * Math.abs(beat);
			point('armRight', apart, 0.66, 0.36, up);
			if (!hasCup) point('armLeft', -apart, 0.66, 0.36, up);
		} else if (name === 'think') {
			head.rotation.set(0.12 * swell, 0.25 * swell, 0.22 * swell);
			point('armRight', 0.06, 0.8, 0.32, up);
		} else head.rotation.x -= 0.1 * swell;
	};
	let t = 0;
	let opacity = 1;
	const fade = (root: THREE.Object3D): void => {
		root.traverse((o) => {
			if (!(o instanceof THREE.Mesh)) return;
			const { material } = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
			if (material.transparent !== opacity < 1) {
				material.transparent = opacity < 1;
				material.needsUpdate = true;
			}
			material.opacity = opacity;
		});
	};
	return {
		object,
		get settling() {
			return settling;
		},
		setOpacity(next) {
			opacity = next;
			object.visible = opacity > 0;
			fade(object);
		},
		setScarf(colour) {
			wool.set(colour);
			scarfMat.color.copy(wool);
			scarfMat.sheenColor.copy(wool).lerp(new THREE.Color(0xffffff), 0.35);
		},
		update(pose) {
			const [left, right] = legs;
			t = pose.reduced ? 0 : t + 1 / 60;
			head.rotation.z = 0;
			arms.armLeft.pivot.quaternion.identity();
			arms.armRight.pivot.quaternion.identity();
			const gestures = (): void => {
				if (pose.gesture && !pose.reduced) gesture(pose.gesture.name, pose.gesture.t, !!pose.cup);
				drink(pose);
			};
			if (pose.sitting) {
				body.position.set(0, pose.seatHeight - seatDrop, 0);
				body.rotation.set(0, 0, 0);
				left?.rotation.set(-1.4, 0, 0.04);
				right?.rotation.set(-1.4, 0, -0.04);
				// the tail curls round to the side, clear of the chair's back
				tail?.rotation.set(0.5, 1.1, 0);
				head.rotation.set(0.06, pose.reduced ? 0 : Math.sin(t * 0.4) * 0.12, 0);
				gestures();
				return;
			}
			const moving = pose.walking && !pose.reduced;
			const phase = pose.stride * TAU;
			const swing = moving ? Math.sin(phase) * 0.55 : 0;
			left?.rotation.set(swing, 0, 0);
			right?.rotation.set(-swing, 0, 0);
			arms.armLeft.pivot.rotation.set(-swing * 0.7, 0, 0);
			arms.armRight.pivot.rotation.set(swing * 0.7, 0, 0);
			body.position.set(0, moving ? Math.abs(Math.sin(phase)) * 0.03 : 0, 0);
			body.rotation.set(moving ? 0.05 : 0, 0, moving ? Math.sin(phase) * 0.035 : 0);
			const idle = pose.reduced ? 0 : 1;
			tail?.rotation.set(0, Math.sin(moving ? phase : t * 1.3) * (moving ? 0.25 : 0.12) * idle, 0);
			head.rotation.set(
				moving ? -0.04 : Math.sin(t * 0.7) * 0.03 * idle,
				moving ? 0 : Math.sin(t * 0.45) * 0.16 * idle,
				0,
			);
			gestures();
		},
		dispose() {
			disposeAll(object);
		},
	};
}

/** Seconds a gesture takes. */
export const GESTURE_S = 1.6;

/** A point just above a guest's head, for its bubble. */
export function overHead(figure: GuestFigure, out: THREE.Vector3): boolean {
	const head = figure.object.getObjectByName('guest-head');
	if (!head) return false;
	head.getWorldPosition(out);
	out.y += 0.5;
	return true;
}

function lowest(positions: Float32Array): number {
	let y = Infinity;
	for (let i = 1; i < positions.length; i += 3) y = Math.min(y, positions[i]);
	return y;
}

/** sRGB vertex colours to the renderer's linear working space. */
function linear(srgb: Float32Array): Float32Array {
	const out = new Float32Array(srgb.length);
	const c = new THREE.Color();
	for (let i = 0; i < srgb.length; i += 3) {
		c.setRGB(srgb[i], srgb[i + 1], srgb[i + 2], THREE.SRGBColorSpace);
		out[i] = c.r;
		out[i + 1] = c.g;
		out[i + 2] = c.b;
	}
	return out;
}

/** Glossy eyes with a big dark pupil, an iris ring and a glint, and the nose; added to the head's pivot. */
function addFace(head: THREE.Group, model: AnimalModel): void {
	const pivot = head.position;
	const eyeGeo = new THREE.SphereGeometry(1, 20, 12);
	const eyeMat = new THREE.MeshPhysicalMaterial({
		vertexColors: true,
		roughness: 0.12,
		clearcoat: 1,
		clearcoatRoughness: 0.04,
	});
	const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
	const glintGeo = new THREE.SphereGeometry(1, 10, 8);
	for (const eye of model.eyes) {
		const g = eyeGeo.clone();
		const pos = g.getAttribute('position');
		const col = new Float32Array(pos.count * 3);
		const iris = new THREE.Color().setRGB(...eye.iris, THREE.SRGBColorSpace);
		const pupil = new THREE.Color(0x0b0807);
		const rim = new THREE.Color(0x1a110c);
		const c = new THREE.Color();
		for (let i = 0; i < pos.count; i++) {
			const a = Math.acos(Math.max(-1, Math.min(1, pos.getZ(i))));
			if (a < 0.38) c.copy(pupil);
			else if (a < 0.7) c.copy(iris).lerp(rim, Math.max(0, (a - 0.55) / 0.15));
			else c.copy(rim);
			col.set([c.r, c.g, c.b], i * 3);
		}
		g.setAttribute('color', new THREE.BufferAttribute(col, 3));
		const mesh = new THREE.Mesh(g, eyeMat);
		mesh.name = 'guest-eye';
		mesh.position.set(eye.c[0] - pivot.x, eye.c[1] - pivot.y, eye.c[2] - pivot.z);
		mesh.scale.set(...eye.r);
		mesh.rotation.set(-0.05, eye.out, 0);
		head.add(mesh);
		const glint = new THREE.Mesh(glintGeo, glintMat);
		glint.name = 'guest-glint';
		glint.position.set(-0.32, 0.38, 0.9);
		glint.scale.setScalar(0.2);
		mesh.add(glint);
	}
	eyeGeo.dispose();
	const { c, r, colour } = model.nose;
	const nose = new THREE.Mesh(
		new THREE.SphereGeometry(1, 20, 12),
		new THREE.MeshPhysicalMaterial({
			color: new THREE.Color().setRGB(...colour, THREE.SRGBColorSpace),
			roughness: 0.35,
			clearcoat: 0.6,
			clearcoatRoughness: 0.2,
		}),
	);
	nose.name = 'guest-nose';
	nose.position.set(c[0] - pivot.x, c[1] - pivot.y, c[2] - pivot.z);
	nose.scale.set(...r);
	nose.castShadow = true;
	head.add(nose);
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
