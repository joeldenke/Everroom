// Meshes an animal: each part's field through surface nets, painted, with the fur's grain and ambient occlusion
// baked into the vertex colours (from the whole figure's field, so the head shades the scarf and the arms the
// body). Pure: no three.js, so it runs and is tested in Node; figures.ts turns the arrays into meshes.
import type { Animal } from '../look';
import { surfaceNets } from './nets';
import type { Shape } from './sdf';
import { type EyeSpec, type PartName, SPECIES, wholeField, type AnimalSpec, type Rgb } from './species';

export interface PartMesh {
	readonly name: PartName;
	readonly pivot: readonly [number, number, number];
	/** Figure space (feet on y = 0, facing +z). */
	readonly positions: Float32Array;
	readonly normals: Float32Array;
	/** sRGB 0..1, occlusion and grain included. */
	readonly colors: Float32Array;
	readonly indices: Uint32Array;
}

export interface AnimalModel {
	readonly animal: Animal;
	readonly parts: readonly PartMesh[];
	readonly eyes: readonly EyeSpec[];
	readonly nose: AnimalSpec['nose'];
	readonly paw: AnimalSpec['paw'];
}

/** Metres between occlusion samples along the normal. */
const AO_STEP = 0.02;
const AO_SAMPLES = 5;

/** How much larger the mesh cells are for the other guests in a room: about a sixth of the triangles. */
const COARSE = 2.4;

export function buildAnimal(animal: Animal, coarse = false): AnimalModel {
	const spec = SPECIES[animal]();
	const whole = wholeField(spec);
	const parts = spec.parts.map((part): PartMesh => {
		const [cx, cy, cz, r] = part.shape.bs;
		const cell = part.cell * (coarse ? COARSE : 1);
		const pad = cell * 3;
		const mesh = surfaceNets(
			(x, y, z) => part.shape.d(x, y, z),
			[cx - r - pad, Math.max(cy - r - pad, -pad), cz - r - pad],
			[cx + r + pad, cy + r + pad, cz + r + pad],
			cell,
		);
		const { positions: P, normals: N } = mesh;
		const colors = new Float32Array(P.length);
		for (let i = 0; i < P.length; i += 3) {
			const x = P[i];
			const y = P[i + 1];
			const z = P[i + 2];
			const c = part.paint(x, y, z);
			const g = 1 + part.grain * grain(x, y, z);
			const ao = occlusion(whole, x, y, z, N[i], N[i + 1], N[i + 2]);
			colors[i] = clamp01(c[0] * g * ao);
			colors[i + 1] = clamp01(c[1] * g * ao);
			colors[i + 2] = clamp01(c[2] * g * ao);
		}
		return { name: part.name, pivot: part.pivot, ...mesh, colors };
	});
	return { animal, parts, eyes: spec.eyes, nose: spec.nose, paw: spec.paw };
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** 1 in the open, darker in creases: how much of the space along the normal is free (Quilez's SDF occlusion). */
function occlusion(f: Shape, x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
	let occ = 0;
	let w = 0.5;
	for (let i = 1; i <= AO_SAMPLES; i++) {
		const t = i * AO_STEP;
		const d = f.d(x + nx * t, y + ny * t, z + nz * t);
		occ += (w * Math.max(0, t - Math.max(d, 0))) / t;
		w *= 0.5;
	}
	return 0.35 + 0.65 * clamp01(1 - occ * 1.6);
}

/** The fur's grain: fine flecks over broad mottling, about −0.25..0.25. */
function grain(x: number, y: number, z: number): number {
	return 0.18 * (noise(x * 110, y * 110, z * 110) - 0.5) * 2 + 0.07 * (noise(x * 14, y * 14, z * 14) - 0.5) * 2;
}

function hash(i: number, j: number, k: number): number {
	let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647);
	h = Math.imul(h ^ (h >>> 13), 1274126177);
	return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Smooth value noise in 0..1. */
function noise(x: number, y: number, z: number): number {
	const i = Math.floor(x);
	const j = Math.floor(y);
	const k = Math.floor(z);
	const u = fade(x - i);
	const v = fade(y - j);
	const w = fade(z - k);
	const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
	return lerp(
		lerp(lerp(hash(i, j, k), hash(i + 1, j, k), u), lerp(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v),
		lerp(
			lerp(hash(i, j, k + 1), hash(i + 1, j, k + 1), u),
			lerp(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u),
			v,
		),
		w,
	);
}
const fade = (t: number): number => t * t * (3 - 2 * t);

export type { Rgb };
