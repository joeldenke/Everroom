// The town as plain data: a small Swedish town round a cobbled square, with the café on its north side. Houses,
// lamps, trees, benches and the fountain stand where this file says; walking, sitting and the 2D view read it, and
// the drawing in `town/` builds from the same numbers. No three.js here.
// Axes (metres): x east, z south, y up. The square is x −12..12, z −9..9; streets leave it west (towards the forest),
// east and south. A rotation `ry` turns a house's front (local +z) to face (sin ry, cos ry).
import type { Bounds, Ground, View } from './ground.js';
import type { Footprint, Placed, Seat } from './layout.js';

export type TownPlaceId = 'cafeView' | 'fountain' | 'lindens' | 'storgatan';

export interface House {
	/** Centre of the house's footprint. */
	readonly x: number;
	readonly z: number;
	/** Along the façade. */
	readonly w: number;
	/** From the façade back. */
	readonly d: number;
	readonly ry: number;
	/** Full storeys under the eaves. */
	readonly storeys: number;
	readonly wall: string;
	readonly trim: string;
	readonly roof: 'tile' | 'slate';
	/** Plaster or painted boards. */
	readonly cladding: 'plaster' | 'boards';
	/** Where the street door is, along the façade from its centre, or null for none. */
	readonly door: number | null;
}

/** One house per façade, `at` from its own corner: builds the house from the line it stands on. */
function row(
	line: { readonly x: number; readonly z: number; readonly ry: number },
	spans: readonly (readonly [number, number, Omit<House, 'x' | 'z' | 'w' | 'ry'>])[],
): House[] {
	const c = Math.cos(line.ry);
	const s = Math.sin(line.ry);
	return spans.map(([from, to, h]) => {
		const along = (from + to) / 2;
		const back = -h.d / 2;
		// along the façade is local +x; into the house is local −z
		return {
			...h,
			x: line.x + c * along + s * back,
			z: line.z - s * along + c * back,
			w: to - from,
			ry: line.ry,
		};
	});
}

const plain = (
	wall: string,
	storeys: number,
	more: Partial<Omit<House, 'x' | 'z' | 'w' | 'ry'>> = {},
): Omit<House, 'x' | 'z' | 'w' | 'ry'> => ({
	d: 8,
	storeys,
	wall,
	trim: '#f1ece0',
	roof: 'tile',
	cladding: 'plaster',
	door: 0,
	...more,
});

// Facing south (ry 0), east (π/2), north (π), west (−π/2): each line is the façade, measured left to right as seen
// from the street.
const SOUTH = 0;
const EAST = Math.PI / 2;
const NORTH = Math.PI;
const WEST = -Math.PI / 2;

/** The café's house: its room inside is 12 × 9 m (layout.ts), door at 1.6 m right of centre. */
export const CAFE_HOUSE: House = {
	x: -6,
	z: -13.5,
	w: 12,
	d: 9,
	ry: SOUTH,
	storeys: 2,
	wall: '#4f6b45',
	trim: '#efe7d8',
	roof: 'slate',
	cladding: 'boards',
	door: 1.6,
};

export const HOUSES: readonly House[] = [
	CAFE_HOUSE,
	// the north side of the square, east of the café
	...row({ x: 0, z: -9, ry: SOUTH }, [
		[0, 6, plain('#e3c27a', 3)],
		[6, 12, plain('#a9b99a', 2, { door: -1.2 })],
	]),
	// the south side, either side of Kyrkogatan (seen from the square: east to west)
	...row({ x: 12, z: 9, ry: NORTH }, [
		[0, 4.5, plain('#9db1c0', 2, { roof: 'slate' })],
		[4.5, 9, plain('#d79a52', 3)],
		[15, 19.5, plain('#f0ead9', 2, { door: 1 })],
		[19.5, 24, plain('#9b3a2c', 2, { cladding: 'boards', trim: '#f4efe4' })],
	]),
	// the square's west side, north and south of Skogsgatan
	...row({ x: -12, z: -3.5, ry: EAST }, [[0, 5.5, plain('#d8a7a0', 2)]]),
	...row({ x: -12, z: 9, ry: EAST }, [[0, 5.5, plain('#b9c4a4', 2, { roof: 'slate' })]]),
	// the square's east side, north and south of Storgatan
	...row({ x: 12, z: 3.5, ry: WEST }, [[0, 5.5, plain('#c46b4a', 2)]]),
	...row({ x: 12, z: -9, ry: WEST }, [[0, 5.5, plain('#efd9a0', 3)]]),
	// Skogsgatan, out towards the forest
	...row({ x: -27, z: -3.5, ry: SOUTH }, [[0, 7, plain('#9b3a2c', 2, { cladding: 'boards' })]]),
	...row({ x: -20, z: 3.5, ry: NORTH }, [[0, 7, plain('#e8dcc0', 2, { cladding: 'boards', roof: 'slate' })]]),
	// Storgatan, east
	...row({ x: 20, z: -3.5, ry: SOUTH }, [
		[0, 6, plain('#cfae6b', 3)],
		[6, 12, plain('#8fa7a0', 2)],
	]),
	...row({ x: 32, z: 3.5, ry: NORTH }, [
		[0, 5, plain('#e7d2b8', 2)],
		[5, 12, plain('#b25843', 3, { door: -1.5 })],
	]),
	...row({ x: 34, z: -5, ry: WEST }, [[0, 10, plain('#f2e6c4', 3, { roof: 'slate', door: 0 })]]),
	// Kyrkogatan, south
	...row({ x: -3, z: 23, ry: EAST }, [[0, 6, plain('#c9b68d', 2)]]),
	...row({ x: 3, z: 17, ry: WEST }, [[0, 6, plain('#a7bfb3', 2, { cladding: 'boards' })]]),
	...row({ x: 6, z: 26, ry: NORTH }, [[0, 12, plain('#ede3cf', 3, { door: 0 })]]),
];

/** The fountain in the middle of the square: a round stone basin. */
export const FOUNTAIN = { x: 0, z: 0, r: 1.7 } as const;

export interface Bench extends Placed {
	readonly place: TownPlaceId;
}

/** Benches: one across the square from the café; four round the fountain; two under the lindens; two on Storgatan. */
export const BENCHES: readonly Bench[] = [
	{ x: CAFE_HOUSE.x + 1.6, z: 4.8, ry: Math.PI, place: 'cafeView' },
	{ x: 0, z: -4.2, ry: 0, place: 'fountain' },
	{ x: 4.2, z: 0, ry: -Math.PI / 2, place: 'fountain' },
	{ x: 0, z: 4.2, ry: Math.PI, place: 'fountain' },
	{ x: -4.2, z: 0, ry: Math.PI / 2, place: 'fountain' },
	{ x: -9.6, z: -6.8, ry: Math.PI / 4, place: 'lindens' },
	{ x: 9.6, z: 6.8, ry: (-3 * Math.PI) / 4, place: 'lindens' },
	{ x: 22, z: -2.7, ry: 0, place: 'storgatan' },
	{ x: 28, z: 2.7, ry: Math.PI, place: 'storgatan' },
];
export const BENCH = { width: 1.7, depth: 0.62, seat: 0.45 } as const;

export interface Tree {
	readonly x: number;
	readonly z: number;
	readonly kind: 'linden' | 'birch' | 'spruce';
	/** Height in metres. */
	readonly h: number;
}

/** Lindens at the square's corners, birches along the streets, and the forest where Skogsgatan ends. */
export const TREES: readonly Tree[] = [
	{ x: -10.5, z: -7.6, kind: 'linden', h: 9 },
	{ x: 10.5, z: -7.6, kind: 'linden', h: 8.5 },
	{ x: -10.5, z: 7.6, kind: 'linden', h: 8.2 },
	{ x: 10.5, z: 7.6, kind: 'linden', h: 9.4 },
	{ x: -22, z: -2.8, kind: 'birch', h: 8 },
	{ x: -16, z: 2.8, kind: 'birch', h: 7.2 },
	{ x: 17, z: 2.8, kind: 'birch', h: 7.5 },
	{ x: 25, z: -2.8, kind: 'birch', h: 8.2 },
	{ x: -2.3, z: 14, kind: 'birch', h: 7 },
	{ x: 2.3, z: 20, kind: 'birch', h: 7.6 },
	...forest(),
];

/** The forest's edge west of town: spruces and birches either side of the path, thick enough to close the view. */
function forest(): Tree[] {
	const trees: Tree[] = [];
	let seed = 7;
	const rnd = (): number => {
		seed = (seed * 16807) % 2147483647;
		return seed / 2147483647;
	};
	for (let i = 0; i < 46; i++) {
		const x = -29 - rnd() * 16;
		const side = i % 2 === 0 ? -1 : 1;
		// the path itself (|z| < 1.6) stays open until the edge of what can be walked
		const z = side * (1.8 + rnd() * 11) * (x < -36 ? rnd() * 1.2 : 1);
		if (x > -36 && Math.abs(z) < 2.6) continue;
		trees.push({ x, z, kind: rnd() < 0.7 ? 'spruce' : 'birch', h: 9 + rnd() * 9 });
	}
	return trees;
}

/** Street lamps: round the square and along each street. */
export const LAMPS: readonly { readonly x: number; readonly z: number }[] = [
	{ x: -7, z: -8.2 },
	{ x: 7, z: -8.2 },
	{ x: -7, z: 8.2 },
	{ x: 7, z: 8.2 },
	{ x: -11.4, z: -4.1 },
	{ x: 11.4, z: 4.1 },
	{ x: -19, z: -2.9 },
	{ x: -26, z: 2.9 },
	{ x: 19, z: 2.9 },
	{ x: 26, z: -2.9 },
	{ x: 32, z: 2.9 },
	{ x: -2.5, z: 12 },
	{ x: 2.5, z: 18 },
	{ x: -2.5, z: 24 },
];

/** Where the guest steps out of the forest onto Skogsgatan, facing the square. */
export const TOWN_ENTRANCE: Placed = { x: -29.5, z: 0, ry: Math.PI / 2 };
/** Just outside the café's door, facing the square: where a guest stands after stepping out. */
export const CAFE_STEPS: Placed = { x: CAFE_HOUSE.x + 1.6, z: CAFE_HOUSE.z + CAFE_HOUSE.d / 2 + 0.8, ry: 0 };
/** Walking into this box (from the street side) is walking in through the café's door. */
export const CAFE_DOOR = {
	minX: CAFE_HOUSE.x + 1.6 - 0.6,
	maxX: CAFE_HOUSE.x + 1.6 + 0.6,
	minZ: CAFE_HOUSE.z + CAFE_HOUSE.d / 2,
	maxZ: CAFE_HOUSE.z + CAFE_HOUSE.d / 2 + 0.42,
} as const;

/** Whether a guest standing at (x, z) is at the café's door. */
export function atCafeDoor(p: { readonly x: number; readonly z: number }): boolean {
	return p.x >= CAFE_DOOR.minX && p.x <= CAFE_DOOR.maxX && p.z >= CAFE_DOOR.minZ && p.z <= CAFE_DOOR.maxZ;
}

// ------------------------------------------------------------------ derived: seats, footprints, the ground

const FLOOR: Bounds = { minX: -34, maxX: 33, minZ: -9, maxZ: 25 };

/** The blocks behind the houses, so nobody walks between or behind them. */
const BLOCKS: readonly Footprint[] = [
	box(-24, -21.75, 24, 36.5), // north of Skogsgatan and the square's west side
	box(0, -25, 24, 32), // north of the square
	box(24, -21.75, 24, 36.5), // north of Storgatan
	box(-28, 25, 32, 43), // south of Skogsgatan
	box(-7.5, 27.75, 9, 37.5), // west of Kyrkogatan
	box(28, 25, 32, 43), // south of Storgatan
	box(7.5, 27.75, 9, 37.5), // east of Kyrkogatan
	box(0, 32.5, 24, 15), // south end of Kyrkogatan
	box(43.5, 0, 21, 20), // east end of Storgatan
];

function box(x: number, z: number, w: number, d: number, ry = 0): Footprint {
	return { shape: 'box', x, z, w, d, ry };
}

function benchSeats(): Seat<TownPlaceId>[] {
	const seats: Seat<TownPlaceId>[] = [];
	const count = new Map<TownPlaceId, number>();
	for (const b of BENCHES) {
		const c = Math.cos(b.ry);
		const s = Math.sin(b.ry);
		for (const lx of [-0.42, 0.42]) {
			const n = (count.get(b.place) ?? 0) + 1;
			count.set(b.place, n);
			seats.push({
				id: `${b.place}-${String(n)}`,
				place: b.place,
				table: null,
				kind: 'bench',
				x: b.x + c * lx + s * 0.06,
				z: b.z - s * lx + c * 0.06,
				facing: b.ry,
				height: BENCH.seat,
			});
		}
	}
	return seats;
}

function footprints(): Footprint[] {
	const f: Footprint[] = [...BLOCKS];
	for (const h of HOUSES) f.push(box(h.x, h.z, h.w, h.d, h.ry));
	f.push({ shape: 'circle', x: FOUNTAIN.x, z: FOUNTAIN.z, r: FOUNTAIN.r });
	for (const b of BENCHES) f.push(box(b.x, b.z, BENCH.width, BENCH.depth, b.ry));
	for (const t of TREES) f.push({ shape: 'circle', x: t.x, z: t.z, r: t.kind === 'spruce' ? 0.9 : 0.45 });
	for (const l of LAMPS) f.push({ shape: 'circle', x: l.x, z: l.z, r: 0.14 });
	return f;
}

export const TOWN_SEATS: readonly Seat<TownPlaceId>[] = benchSeats();
export const TOWN_PLACES: readonly TownPlaceId[] = ['cafeView', 'fountain', 'lindens', 'storgatan'];
const TOWN_FOOTPRINTS = footprints();
/** What stops the camera: houses and the blocks behind them, lamp posts and tree trunks (never between it and the guest). */
const TALL: readonly Footprint[] = [
	...TOWN_FOOTPRINTS.filter((f) => f.shape === 'box' && (f.w > 3 || f.d > 3)),
	...LAMPS.map((l): Footprint => ({ shape: 'circle', x: l.x, z: l.z, r: 0.12 })),
	...TREES.map((t): Footprint => ({ shape: 'circle', x: t.x, z: t.z, r: 0.25 })),
];

/** The radius of a footprint's bounding circle. */
const reach = (f: Footprint): number => (f.shape === 'circle' ? f.r : Math.hypot(f.w, f.d) / 2);

function inside(f: Footprint, x: number, z: number, margin: number): boolean {
	if (f.shape === 'circle') return Math.hypot(x - f.x, z - f.z) < f.r + margin;
	const c = Math.cos(f.ry);
	const s = Math.sin(f.ry);
	const dx = x - f.x;
	const dz = z - f.z;
	return Math.abs(c * dx - s * dz) < f.w / 2 + margin && Math.abs(s * dx + c * dz) < f.d / 2 + margin;
}

const TOWN_VIEW: View = {
	back: 3.4,
	up: 1.5,
	ahead: 2.6,
	minY: 0.6,
	maxY: 6,
	behind(x, z, dx, dz, max) {
		const step = 0.2;
		// only what stands within reach (the frame loop asks this two dozen times a frame)
		const near = TALL.filter((f) => Math.hypot(f.x - x, f.z - z) < max + reach(f) + 0.4);
		for (let t = step; t <= max; t += step) {
			const px = x + dx * t;
			const pz = z + dz * t;
			if (near.some((f) => inside(f, px, pz, 0.35))) return Math.max(0, t - step);
		}
		return max;
	},
	clamp: (x, z) => ({ x, z }),
};

export const TOWN_GROUND: Ground = {
	floor: FLOOR,
	footprints: TOWN_FOOTPRINTS,
	cell: 0.25,
	seats: TOWN_SEATS,
	entrance: TOWN_ENTRANCE,
	view: TOWN_VIEW,
};
