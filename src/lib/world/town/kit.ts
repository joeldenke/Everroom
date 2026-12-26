// Building blocks for the town's drawing: shapes are placed in world space, coloured per vertex and collected per
// material, then merged so the whole town is a handful of draw calls. UVs are projected from world space (metres),
// so a texture repeats at its real size on every wall, roof and street.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Vec3 = readonly [number, number, number];
/** A colour, or one worked out per vertex from where it stands and which way it faces (n). */
export type Tint =
	THREE.ColorRepresentation | ((x: number, y: number, z: number, nx: number, ny: number, nz: number) => THREE.Color);

/** A placement: position, Euler rotation, scale. */
export interface At {
	readonly p?: Vec3;
	readonly r?: Vec3;
	readonly s?: Vec3;
}

export function matrix(at: At, parent?: THREE.Matrix4): THREE.Matrix4 {
	const m = new THREE.Matrix4().compose(
		new THREE.Vector3(...(at.p ?? [0, 0, 0])),
		new THREE.Quaternion().setFromEuler(new THREE.Euler(...(at.r ?? [0, 0, 0]))),
		new THREE.Vector3(...(at.s ?? [1, 1, 1])),
	);
	return parent ? m.premultiply(parent) : m;
}

/** Collects shapes per material bucket and merges each into one mesh. */
export class Kit {
	private readonly buckets = new Map<string, THREE.BufferGeometry[]>();
	private readonly c = new THREE.Color();

	/**
	 * Adds `geo` (cloned) placed by `m`, coloured by `tint`; world-space UVs at `uvScale` metres per repeat, or the
	 * shape's own UVs when `uvScale` is 0 (leaf cards).
	 */
	put(bucket: string, geo: THREE.BufferGeometry, m: THREE.Matrix4, tint: Tint, uvScale = 1): void {
		const g = geo.index ? geo.toNonIndexed() : geo.clone();
		g.applyMatrix4(m);
		const pos = g.getAttribute('position');
		const nor = g.getAttribute('normal');
		const col = new Float32Array(pos.count * 3);
		const own = uvScale > 0 ? null : g.getAttribute('uv');
		const uv = new Float32Array(pos.count * 2);
		for (let i = 0; i < pos.count; i++) {
			const x = pos.getX(i);
			const y = pos.getY(i);
			const z = pos.getZ(i);
			if (typeof tint === 'function') this.c.copy(tint(x, y, z, nor.getX(i), nor.getY(i), nor.getZ(i)));
			else this.c.set(tint);
			col.set([this.c.r, this.c.g, this.c.b], i * 3);
			if (own) {
				uv.set([own.getX(i), own.getY(i)], i * 2);
				continue;
			}
			// project along the face's main axis
			const ax = Math.abs(nor.getX(i));
			const ay = Math.abs(nor.getY(i));
			const az = Math.abs(nor.getZ(i));
			if (ay >= ax && ay >= az) uv.set([x / uvScale, z / uvScale], i * 2);
			else if (ax >= az) uv.set([z / uvScale, y / uvScale], i * 2);
			else uv.set([x / uvScale, y / uvScale], i * 2);
		}
		g.setAttribute('color', new THREE.BufferAttribute(col, 3));
		g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
		const list = this.buckets.get(bucket) ?? [];
		list.push(g);
		this.buckets.set(bucket, list);
	}

	/** One mesh per bucket that has a material; returns them by bucket. */
	build(
		parent: THREE.Object3D,
		materials: Readonly<Record<string, THREE.Material>>,
		shadows: { cast: boolean; receive: boolean } = { cast: true, receive: true },
	): Map<string, THREE.Mesh> {
		const out = new Map<string, THREE.Mesh>();
		for (const [bucket, list] of this.buckets) {
			const material = materials[bucket] as THREE.Material | undefined;
			if (!material || list.length === 0) continue;
			const merged = mergeGeometries(list);
			for (const g of list) g.dispose();
			merged.computeBoundingSphere();
			const mesh = new THREE.Mesh(merged, material);
			mesh.name = `town-${bucket}`;
			mesh.castShadow = shadows.cast;
			mesh.receiveShadow = shadows.receive;
			parent.add(mesh);
			out.set(bucket, mesh);
		}
		this.buckets.clear();
		return out;
	}
}

/** A seeded random number generator, so the town is the same for everyone. */
export function seeded(seed: number): () => number {
	let s = seed;
	return () => {
		s = (s * 16807) % 2147483647;
		return s / 2147483647;
	};
}

/** Shared unit shapes, made once. */
export const SHAPES = {
	box: new THREE.BoxGeometry(1, 1, 1),
	cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
	sphere: new THREE.IcosahedronGeometry(1, 2),
};

export function disposeShapes(): void {
	for (const g of Object.values(SHAPES)) g.dispose();
}
