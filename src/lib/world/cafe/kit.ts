// Geometry kit: small shape builders and a batch that merges every piece per material into one mesh, so the whole
// café draws in a few dozen calls. Every piece carries a tint (vertex colour), baked ambient occlusion (`ao`) and
// grain info (`gInfo`: fibre axis, ring seed) for the Filament materials in materials.ts.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ROOM } from '../layout';

export { ROOM };

export type Vec3 = readonly [number, number, number];
export type Vec2 = readonly [number, number];

// ------------------------------------------------------------------ seeded random
let seed = 7;
/** Starts the seeded sequence over, so every build of the café is the same. */
export function resetSeed(s = 7): void {
	seed = s;
}
export function rnd(): number {
	seed |= 0;
	seed = (seed + 0x6d2b79f5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rr = (a: number, b: number): number => a + (b - a) * rnd();

const V = new THREE.Vector3();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const S = new THREE.Vector3();
/** Matrix from position, Euler rotation (radians) and scale. */
export function M(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): THREE.Matrix4 {
	return new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz));
}

// ------------------------------------------------------------------ the café's record (lights, glows, decals...)
export type LightType = 'point' | 'spot';
/** A lamp as authored: candela, colour temperature, and for spots the share thrown upwards. */
export interface LightSpec {
	readonly type: LightType;
	readonly cd: number;
	readonly k: number;
	readonly shadow?: boolean;
	readonly up?: number;
	/** The one lamp that is a real light at runtime (in the evening). */
	readonly real?: boolean;
}
export interface LightRec extends LightSpec {
	readonly pos: THREE.Vector3;
}
export type GlowKind = 'candle' | 'lamp' | 'sconce';
export interface Glow {
	readonly pos: THREE.Vector3;
	readonly size: number;
	readonly kind: GlowKind;
}
/** A soft contact shadow under a piece: footprint w × d at transform m, opacity a. */
export interface Decal {
	readonly m: THREE.Matrix4;
	readonly w: number;
	readonly d: number;
	readonly a: number;
	readonly round?: boolean;
}
export interface Opening {
	readonly c: number;
	readonly w: number;
	readonly y0: number;
	readonly y1: number;
	readonly door?: boolean;
	readonly orchid?: boolean;
}
export type WallName = 'back' | 'front' | 'left' | 'right';
export interface WindowRec {
	readonly wall: WallName;
	readonly o: Opening;
	readonly m: THREE.Matrix4;
}
/** A box in local space under a transform, for shadows in the light bake. */
export interface Occluder {
	readonly inv: THREE.Matrix4;
	readonly m: THREE.Matrix4;
	readonly min: THREE.Vector3;
	readonly max: THREE.Vector3;
}
export type PlacedKind = 'table' | 'chair' | 'stool' | 'sofa' | 'clubChair' | 'coffeeTable';
/** A piece of furniture as placed, for checking the drawing against the floor plan. */
export interface PlacedRec {
	readonly kind: PlacedKind;
	readonly x: number;
	readonly z: number;
	readonly ry: number;
}
export interface CafeRecord {
	readonly lights: LightRec[];
	readonly glows: Glow[];
	readonly decals: Decal[];
	readonly windows: WindowRec[];
	readonly occluders: Occluder[];
	/** Heights of the bookcase shelves and the back-bar shelves, set by their builders. */
	shelves: number[];
	backShelves: number[];
	readonly placed: PlacedRec[];
}
export function newRecord(): CafeRecord {
	return { lights: [], glows: [], decals: [], windows: [], occluders: [], shelves: [], backShelves: [], placed: [] };
}

// ------------------------------------------------------------------ shapes
/** Box, subdivided about every 0.45 m so the baked per-vertex light has points to land on. */
const sub = (v: number): number => Math.min(40, Math.max(1, Math.ceil(v / 0.45)));
export const box = (w: number, h: number, d: number, sw = sub(w), sh = sub(h), sd = sub(d)): THREE.BufferGeometry =>
	new THREE.BoxGeometry(w, h, d, sw, sh, sd);
/** Box with a rounded edge where it shows (radius ≥ 1 cm); thinner chamfers are not worth their triangles on a phone. */
export const cbox = (w: number, h: number, d: number, r = 0.003, seg = 1): THREE.BufferGeometry =>
	r < 0.011 ? box(w, h, d) : new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
/** Round-shape detail for phones: segment counts scaled down, with floors so small parts stay round. */
const DETAIL = 0.6;
const dt = (n: number, min: number): number => Math.max(min, Math.round(n * DETAIL));
export const cyl = (rt: number, rb: number, h: number, seg = 24, open = false): THREE.BufferGeometry =>
	new THREE.CylinderGeometry(rt, rb, h, seg === 6 || seg === 4 ? seg : dt(seg, 8), 1, open);
export const sphere = (
	r: number,
	ws = 20,
	hs = 14,
	ps = 0,
	pl = Math.PI * 2,
	ts = 0,
	tl = Math.PI,
): THREE.BufferGeometry => new THREE.SphereGeometry(r, dt(ws, 6), dt(hs, 4), ps, pl, ts, tl);
export const torus = (R: number, r: number, rs = 10, ts = 32, arc = Math.PI * 2): THREE.BufferGeometry =>
	new THREE.TorusGeometry(R, r, rs <= 4 ? rs : dt(rs, 4), ts === 6 ? 6 : dt(ts, 6), arc);
/** Lathe from [radius, height] pairs. */
export const lathe = (pts: readonly Vec2[], seg = 28): THREE.BufferGeometry =>
	new THREE.LatheGeometry(
		pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)),
		dt(seg, 8),
	);
/** Tube along a Catmull-Rom curve through points. */
export function tube(
	pts: readonly (THREE.Vector3 | Vec3)[],
	r: number,
	segs = 32,
	rs = 8,
	closed = false,
): THREE.BufferGeometry {
	const c = new THREE.CatmullRomCurve3(
		pts.map((p) => (p instanceof THREE.Vector3 ? p : new THREE.Vector3(p[0], p[1], p[2]))),
		closed,
		'centripetal',
	);
	return new THREE.TubeGeometry(c, dt(segs, 4), r, rs, closed);
}
/** Square frustum (a raised panel's field and bevels): w × d footprint, h tall, top inset by `inset`. */
export function frustum(w: number, h: number, d: number, inset: number): THREE.BufferGeometry {
	const g = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 1, 4, 1, false);
	g.rotateY(Math.PI / 4);
	const p = g.getAttribute('position');
	for (let i = 0; i < p.count; i++) {
		const top = p.getY(i) > 0;
		const sx = top ? w / 2 - inset : w / 2;
		const sz = top ? d / 2 - inset : d / 2;
		p.setXYZ(i, Math.sign(p.getX(i)) * sx, p.getY(i) * h, Math.sign(p.getZ(i)) * sz);
	}
	g.computeVertexNormals();
	return g;
}

/** Pushes a soft box's surface along its normal: v the point, n the normal, half the box's half size. */
export type Deform = (v: THREE.Vector3, n: THREE.Vector3, half: THREE.Vector3) => number;

/**
 * Soft box: a finely subdivided box mapped onto a rounded box, then pushed along its normal by `deform(p, n, h)`
 * (pillow bulge, tufting dimples). Normals are recomputed after the push.
 */
export function softBox(
	w: number,
	h: number,
	d: number,
	r: number,
	seg: number | Vec3 = 12,
	deform: Deform | null = null,
): THREE.BufferGeometry {
	const [sx, sy, sz] = typeof seg === 'number' ? [seg, seg, seg] : seg;
	const g = new THREE.BoxGeometry(w, h, d, sx, sy, sz);
	g.deleteAttribute('uv');
	const half = new THREE.Vector3(w / 2, h / 2, d / 2);
	const inner = half.clone().subScalar(r);
	const p = g.getAttribute('position');
	const v = new THREE.Vector3();
	const c = new THREE.Vector3();
	const n = new THREE.Vector3();
	for (let i = 0; i < p.count; i++) {
		v.fromBufferAttribute(p, i);
		c.set(
			THREE.MathUtils.clamp(v.x, -inner.x, inner.x),
			THREE.MathUtils.clamp(v.y, -inner.y, inner.y),
			THREE.MathUtils.clamp(v.z, -inner.z, inner.z),
		);
		n.subVectors(v, c);
		if (n.lengthSq() < 1e-12) n.set(0, 1, 0);
		n.normalize();
		v.copy(c).addScaledVector(n, r);
		if (deform) v.addScaledVector(n, deform(v, n, half));
		p.setXYZ(i, v.x, v.y, v.z);
	}
	g.deleteAttribute('normal');
	const m = mergeVertices(g, 1e-5);
	m.computeVertexNormals();
	return m;
}

export interface PetalOptions {
	cup?: number;
	bend?: number;
	tip?: number;
	seg?: number;
	cols?: number;
}
/** A thin flat leaf or petal: an ellipse disc, cupped by `cup` and bent along its length by `bend`. */
export function petal(
	len: number,
	wid: number,
	{ cup = 0, bend = 0, tip = 1, seg = 10, cols = 6 }: PetalOptions = {},
): THREE.BufferGeometry {
	const g = new THREE.PlaneGeometry(1, 1, cols, seg);
	g.deleteAttribute('uv');
	const p = g.getAttribute('position');
	for (let i = 0; i < p.count; i++) {
		const u = p.getX(i) * 2; // across -1..1
		const t = p.getY(i) + 0.5; // along 0..1
		const half = Math.sin(Math.PI * Math.pow(t, 0.75 * tip)) * 0.5 * wid;
		const x = u * half;
		const y = t * len;
		const z = cup * (u * u) * half * 2 + bend * t * t * len;
		p.setXYZ(i, x, y, z);
	}
	g.computeVertexNormals();
	return g;
}

// ------------------------------------------------------------------ batch
function prep(src: THREE.BufferGeometry): THREE.BufferGeometry {
	const g = src.index ? src : src.setIndex([...Array(src.getAttribute('position').count).keys()]);
	for (const k of Object.keys(g.attributes))
		if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
	if (!g.hasAttribute('normal')) g.computeVertexNormals();
	return g;
}

/** The materials the café is drawn with. */
export type MaterialKey =
	| 'oak'
	| 'oakFloor'
	| 'oakDark'
	| 'plaster'
	| 'ceiling'
	| 'marble'
	| 'brass'
	| 'chrome'
	| 'iron'
	| 'mirror'
	| 'glass'
	| 'glow'
	| 'frost'
	| 'curtain'
	| 'velvetMoss'
	| 'velvetOx'
	| 'leather'
	| 'leatherOx'
	| 'books'
	| 'ceramic'
	| 'bottle'
	| 'matte'
	| 'painting'
	| 'rug'
	| 'leaf'
	| 'orchid'
	| 'orchidLip';

/** Material keys that share one material (vertex colour carries the difference). */
const ALIAS = {
	cork: 'matte',
	cake: 'matte',
	fill: 'matte',
	beans: 'matte',
	soil: 'matte',
	stem: 'matte',
	pot: 'matte',
	paint: 'matte',
	rugPlain: 'matte',
	cord: 'matte',
	coffee: 'bottle',
	wood: 'bottle',
} as const satisfies Record<string, MaterialKey>;
type AliasKey = keyof typeof ALIAS;
export type PieceKey = MaterialKey | AliasKey;
const isAlias = (k: PieceKey): k is AliasKey => k in ALIAS;

export interface AddOptions {
	color?: THREE.ColorRepresentation;
	ao?: number | ((worldPos: THREE.Vector3, worldNormal: THREE.Vector3) => number);
	/** Fibre axis for the grain: 0 = x, 1 = y, 2 = z. */
	axis?: 0 | 1 | 2;
	seed?: number;
	keepUv?: boolean;
}

/** How a material is drawn beyond the material itself. */
export interface MaterialFlags {
	noShadow?: boolean;
	noReceive?: boolean;
	order?: number;
}

export type Zone = 'E' | 'W';
export interface BuiltMesh {
	readonly key: MaterialKey;
	readonly zone: Zone;
	readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
}

/** Collects pieces per material key under a transform stack. */
export class Batch {
	readonly parts = new Map<string, { key: MaterialKey; zone: Zone; list: THREE.BufferGeometry[] }>();
	readonly stack: THREE.Matrix4[] = [new THREE.Matrix4()];
	get top(): THREE.Matrix4 {
		const t = this.stack.at(-1);
		if (!t) throw new Error('transform stack is empty');
		return t;
	}
	push(m: THREE.Matrix4): this {
		this.stack.push(this.top.clone().multiply(m));
		return this;
	}
	pop(): this {
		this.stack.pop();
		return this;
	}
	/** Runs fn under transform m. */
	at(m: THREE.Matrix4, fn: () => void): void {
		this.push(m);
		try {
			fn();
		} finally {
			this.pop();
		}
	}
	add(
		key: PieceKey,
		geom: THREE.BufferGeometry,
		m: THREE.Matrix4 | null = null,
		opt: AddOptions = {},
	): THREE.BufferGeometry {
		const mk: MaterialKey = isAlias(key) ? ALIAS[key] : key;
		const g = prep(geom.clone());
		const mat = m ? this.top.clone().multiply(m) : this.top;
		g.applyMatrix4(mat);
		if (!opt.keepUv && g.hasAttribute('uv')) g.deleteAttribute('uv');
		const pos = g.getAttribute('position');
		const nor = g.getAttribute('normal');
		const n = pos.count;
		const col = new THREE.Color(opt.color ?? '#ffffff');
		const cArr = new Float32Array(n * 3);
		const aoArr = new Float32Array(n);
		const gArr = new Float32Array(n * 2);
		const p = new THREE.Vector3();
		const q = new THREE.Vector3();
		const s = opt.seed ?? rnd() * 40;
		const ao = opt.ao;
		for (let i = 0; i < n; i++) {
			cArr[i * 3] = col.r;
			cArr[i * 3 + 1] = col.g;
			cArr[i * 3 + 2] = col.b;
			p.fromBufferAttribute(pos, i);
			q.fromBufferAttribute(nor, i);
			aoArr[i] = typeof ao === 'function' ? ao(p, q) : (ao ?? defaultAO(p, q));
			gArr[i * 2] = opt.axis ?? 1;
			gArr[i * 2 + 1] = s;
		}
		g.setAttribute('color', new THREE.BufferAttribute(cArr, 3));
		g.setAttribute('ao', new THREE.BufferAttribute(aoArr, 1));
		g.setAttribute('gInfo', new THREE.BufferAttribute(gArr, 2));
		// two zones, so the sofa corner (east, behind the start view) is frustum-culled as a whole
		g.computeBoundingBox();
		const c = (g.boundingBox ?? new THREE.Box3()).getCenter(new THREE.Vector3());
		const zone: Zone = c.x > 2.3 && c.z < 2.4 && c.y < 3.3 ? 'E' : 'W';
		const pk = `${mk}|${zone}`;
		let part = this.parts.get(pk);
		if (!part) {
			part = { key: mk, zone, list: [] };
			this.parts.set(pk, part);
		}
		part.list.push(g);
		return g;
	}
	/** Merges each material's pieces into one mesh under `group`. */
	build(
		materials: Readonly<Record<MaterialKey, THREE.Material>>,
		group: THREE.Group,
		flags: Readonly<Partial<Record<MaterialKey, MaterialFlags>>> = {},
	): BuiltMesh[] {
		const out: BuiltMesh[] = [];
		for (const [pk, { key, zone, list }] of this.parts) {
			const withUv = list.some((g) => g.hasAttribute('uv'));
			if (withUv)
				for (const g of list)
					if (!g.hasAttribute('uv'))
						g.setAttribute(
							'uv',
							new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2),
						);
			const geo = mergeGeometries(list, false);
			geo.computeBoundingSphere();
			const mat = materials[key];
			const f = flags[key] ?? {};
			const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(geo, mat);
			mesh.name = pk;
			mesh.castShadow = !f.noShadow;
			mesh.receiveShadow = !f.noReceive;
			if (f.order) mesh.renderOrder = f.order;
			group.add(mesh);
			out.push({ key, zone, mesh });
		}
		return out;
	}
	/** Number of pieces per material and zone, for checking that two builds agree. */
	counts(): Record<string, { pieces: number; vertices: number }> {
		const out: Record<string, { pieces: number; vertices: number }> = {};
		for (const [pk, { list }] of this.parts)
			out[pk] = { pieces: list.length, vertices: list.reduce((s, g) => s + g.getAttribute('position').count, 0) };
		return out;
	}
}

/** Cheap ambient occlusion: darker low down near the floor, into room corners and on faces pointing down. */
export function defaultAO(p: THREE.Vector3, n: THREE.Vector3): number {
	const floor = 0.62 + 0.38 * THREE.MathUtils.smoothstep(p.y, 0.0, 0.35);
	const dx = ROOM.x - Math.abs(p.x);
	const dz = ROOM.z - Math.abs(p.z);
	const wall = 1 - 0.22 * Math.exp(-Math.min(dx, dz) / 0.3);
	const down = n.y < -0.5 ? 0.7 : 1;
	return floor * wall * down;
}
/** AO for room surfaces (walls, floor, ceiling): corners and edges darken. */
export function roomAO(p: THREE.Vector3): number {
	const dx = ROOM.x - Math.abs(p.x);
	const dz = ROOM.z - Math.abs(p.z);
	const dy = Math.min(p.y, ROOM.h - p.y);
	const e = (d: number): number => Math.exp(-Math.max(d, 0) / 0.35);
	return 1 - 0.3 * Math.max(e(dx) * e(dy) * 1.0, e(dz) * e(dy), e(dx) * e(dz), 0.5 * e(dy), 0.5 * e(dx), 0.5 * e(dz));
}

/** Occluders for the light bake: boxes in local space under a transform. */
export function occluder(X: CafeRecord, b: Batch, min: Vec3, max: Vec3): void {
	X.occluders.push({
		inv: b.top.clone().invert(),
		m: b.top.clone(),
		min: new THREE.Vector3(min[0], min[1], min[2]),
		max: new THREE.Vector3(max[0], max[1], max[2]),
	});
}
