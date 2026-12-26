// The town as plain data: an old Swedish wooden town round a cobbled square, with the café on its north side. Houses,
// lamps, trees, benches and the fountain stand where this file says; walking, sitting and the 2D view read it, and
// the drawing in `town/` builds from the same numbers. No three.js here.
// Axes (metres): x east, z south, y up. The square is x −12..12, z −9..9; streets leave it west (towards the forest),
// east and south; Kyrkogatan, the south one, comes out on a quay by the stream, with a stone bridge over it and a
// café terrace on the water. A rotation `ry` turns a house's front (local +z) to face (sin ry, cos ry).
import type { Bounds, Ground, View } from './ground.js';
import { HALL_DOOR } from './hallplan.js';
import { CAFE_TABLE_RADIUS, type Footprint, type Placed, type Seat } from './layout.js';

export type TerraceTableId = 'terraceWest' | 'terraceMiddle' | 'terraceEast';
export type TownPlaceId = 'cafeView' | 'fountain' | 'lindens' | 'storgatan' | 'quay' | TerraceTableId;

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
	/** Windows on the end walls too, where they look out over open ground. */
	readonly ends?: boolean;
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
	cladding: 'boards',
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

/** The games hall's house, next door on the square: as big as its room too (hallplan.ts), its door in the same place. */
export const HALL_HOUSE: House = {
	x: 6,
	z: -13.5,
	w: 12,
	d: 9,
	ry: SOUTH,
	storeys: 2,
	wall: '#d99a34',
	trim: '#f6ead0',
	roof: 'tile',
	cladding: 'boards',
	door: HALL_DOOR,
};

export const HOUSES: readonly House[] = [
	CAFE_HOUSE,
	HALL_HOUSE,
	// the south side, either side of Kyrkogatan (seen from the square: east to west)
	...row({ x: 12, z: 9, ry: NORTH }, [
		[0, 4.5, plain('#9db1c0', 2, { roof: 'slate' })],
		[4.5, 9, plain('#d79a52', 2)],
		[15, 19.5, plain('#f0ead9', 2, { door: 1 })],
		[19.5, 24, plain('#9b3a2c', 2, { trim: '#f4efe4' })],
	]),
	// the square's west side, north and south of Skogsgatan
	...row({ x: -12, z: -3.5, ry: EAST }, [[0, 5.5, plain('#d6b77a', 2)]]),
	...row({ x: -12, z: 9, ry: EAST }, [[0, 5.5, plain('#b9c4a4', 2, { roof: 'slate' })]]),
	// the square's east side, north and south of Storgatan
	...row({ x: 12, z: 3.5, ry: WEST }, [[0, 5.5, plain('#8c2f22', 2)]]),
	...row({ x: 12, z: -9, ry: WEST }, [[0, 5.5, plain('#efd9a0', 2)]]),
	// Skogsgatan, out towards the forest
	...row({ x: -27, z: -3.5, ry: SOUTH }, [[0, 7, plain('#9b3a2c', 2)]]),
	...row({ x: -20, z: 3.5, ry: NORTH }, [[0, 7, plain('#e8dcc0', 2, { roof: 'slate' })]]),
	// Storgatan, east
	...row({ x: 20, z: -3.5, ry: SOUTH }, [
		[0, 6, plain('#cfae6b', 2)],
		[6, 12, plain('#8fa7a0', 2)],
	]),
	...row({ x: 32, z: 3.5, ry: NORTH }, [
		[0, 5, plain('#e7d2b8', 2)],
		[5, 12, plain('#93372a', 2, { door: -1.5 })],
	]),
	...row({ x: 34, z: -5, ry: WEST }, [[0, 10, plain('#f2e6c4', 2, { roof: 'slate', cladding: 'plaster' })]]),
	// Kyrkogatan, south
	...row({ x: -3, z: 23, ry: EAST }, [[0, 6, plain('#c9b68d', 2, { ends: true })]]),
	// the quay's north side, looking over the stream
	...row({ x: -18, z: 23, ry: SOUTH }, [[0, 7, plain('#d6a75c', 2, { d: 6 })]]),
	...row({ x: 3, z: 23, ry: SOUTH }, [
		[0, 8, plain('#8c2f22', 2, { d: 6, door: 0.9 })],
		[8, 15, plain('#e3cf9c', 2, { d: 6, roof: 'slate' })],
	]),
	// and across the water
	...row({ x: 18, z: 36.5, ry: NORTH }, [
		[0, 7, plain('#9b3a2c', 2, { d: 7 })],
		[7, 14, plain('#e9dfc6', 2, { d: 7 })],
		[14, 21, plain('#a7bfb3', 2, { d: 7 })],
		[21, 28, plain('#93372a', 2, { d: 7 })],
		[28, 36, plain('#d9b36a', 2, { d: 7, roof: 'slate' })],
	]),
];

/** The stream: its banks run east–west, and the water lies this far under the quays. */
export const STREAM = { minZ: 27, maxZ: 33, surface: -1.05, bed: -1.9 } as const;
/** The stone bridge at Kyrkogatan's end: level with the quays, so walking stays flat; an arch underneath. */
export const BRIDGE = { x: 0, w: 4, parapet: 0.32, height: 0.85 } as const;
/** The café terrace: a wooden deck on posts, out from the north quay over the water. */
export const TERRACE = { minX: 3.6, maxX: 12.4, minZ: STREAM.minZ, maxZ: 30.05 } as const;

export interface TerraceTable {
	readonly id: TerraceTableId;
	readonly x: number;
	readonly z: number;
	/** The first chair's direction from the table; the others stand evenly round it. */
	readonly turn: number;
	readonly chairs: number;
}
export const TERRACE_TABLES: readonly TerraceTable[] = [
	{ id: 'terraceWest', x: 5.2, z: 28.75, turn: Math.PI / 2, chairs: 2 },
	{ id: 'terraceMiddle', x: 7.95, z: 28.7, turn: 0.45, chairs: 4 },
	{ id: 'terraceEast', x: 10.8, z: 28.75, turn: -0.35, chairs: 3 },
];
/** From a terrace table's middle to its chairs. */
const CHAIR_OUT = 0.68;
const CHAIR = { r: 0.24, seat: 0.46 } as const;

/** Every chair on the terrace, turned to its table. */
function terraceSeats(): Seat<TownPlaceId>[] {
	return TERRACE_TABLES.flatMap((t) =>
		Array.from({ length: t.chairs }, (_, i): Seat<TownPlaceId> => {
			const a = t.turn + (i * 2 * Math.PI) / t.chairs;
			return {
				id: `${t.id}-${String(i + 1)}`,
				place: t.id,
				table: t.id,
				kind: 'chair',
				x: t.x + Math.sin(a) * CHAIR_OUT,
				z: t.z + Math.cos(a) * CHAIR_OUT,
				facing: a + Math.PI,
				height: CHAIR.seat,
			};
		}),
	);
}
export const TERRACE_SEATS: readonly Seat<TownPlaceId>[] = terraceSeats();

/** The fountain in the middle of the square: a round stone basin. */
export const FOUNTAIN = { x: 0, z: 0, r: 1.7 } as const;

export interface Bench extends Placed {
	readonly place: TownPlaceId;
}

/**
 * Benches: one across the square from the café; four round the fountain; two under the lindens; two on
 * Storgatan; two across the stream, looking at the terrace. */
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
	{ x: 6, z: 35.7, ry: Math.PI, place: 'quay' },
	{ x: -8, z: 35.7, ry: Math.PI, place: 'quay' },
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
	// along the stream, where the quays end
	{ x: -21, z: 24.6, kind: 'birch', h: 8.4 },
	{ x: -23.5, z: 35.2, kind: 'birch', h: 9 },
	{ x: -29, z: 25.4, kind: 'spruce', h: 12 },
	{ x: -31, z: 36.5, kind: 'spruce', h: 13.5 },
	{ x: 20.8, z: 25, kind: 'birch', h: 8.8 },
	{ x: 22.5, z: 35, kind: 'birch', h: 7.8 },
	{ x: 27.5, z: 25.2, kind: 'birch', h: 9.2 },
	{ x: 30, z: 35.6, kind: 'spruce', h: 12.5 },
	{ x: 36, z: 25, kind: 'spruce', h: 13 },
	{ x: 38, z: 36, kind: 'spruce', h: 14 },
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
	{ x: -2.7, z: 25.9 },
	{ x: 13.4, z: 25.9 },
	{ x: -13, z: 25.9 },
	{ x: 2.9, z: 34.1 },
	{ x: 14, z: 34.1 },
	{ x: -12, z: 34.1 },
];

/**
 * Where a guest arrives: the square's south edge, at the mouth of Kyrkogatan, turned so that the café's lit door and
 * the fountain are both in a phone's first view (townplan.spec.ts).
 */
export const TOWN_ENTRANCE: Placed = { x: 1, z: 9.2, ry: Math.PI + 0.17 };
/** The houses a guest can walk into. */
export const OPEN_HOUSES = { cafe: CAFE_HOUSE, hall: HALL_HOUSE } as const;
export type OpenHouse = keyof typeof OPEN_HOUSES;

/** Just outside an open house's door, facing the square: where a guest stands after stepping out. */
export function stepsOf(id: OpenHouse): Placed {
	const h: House = OPEN_HOUSES[id];
	return { x: h.x + (h.door ?? 0), z: h.z + h.d / 2 + 0.8, ry: 0 };
}
export const CAFE_STEPS: Placed = stepsOf('cafe');

/** Walking into the box before an open house's door (from the street side) is walking in: half its width, its depth. */
const DOOR_BOX = { half: 0.6, deep: 0.42 } as const;

/** The spot to walk to in order to go in. */
export function doorwayOf(id: OpenHouse): { x: number; z: number } {
	const h: House = OPEN_HOUSES[id];
	return { x: h.x + (h.door ?? 0), z: h.z + h.d / 2 + DOOR_BOX.deep - 0.1 };
}
export const CAFE_DOORWAY = doorwayOf('cafe');

const openHouses = Object.keys(OPEN_HOUSES) as OpenHouse[];
interface Spot {
	readonly x: number;
	readonly z: number;
}

/** Whether the guest is near enough the café's windows to make out who is inside. */
export function seesIntoCafe(p: Spot): boolean {
	return Math.hypot(p.x - CAFE_HOUSE.x, p.z - CAFE_DOORWAY.z) < 16;
}

/** The open house whose door is so near that nobody needs showing the way, or null. */
export function nearDoor(p: Spot): OpenHouse | null {
	const near = (id: OpenHouse): boolean => {
		const d = doorwayOf(id);
		return Math.hypot(p.x - d.x, p.z - d.z) < 2.5;
	};
	return openHouses.find(near) ?? null;
}

/** The open house a guest standing at (x, z) is walking into, or null. */
export function atDoor(p: Spot): OpenHouse | null {
	const within = (id: OpenHouse): boolean => {
		const h: House = OPEN_HOUSES[id];
		const out = p.z - (h.z + h.d / 2);
		return Math.abs(p.x - h.x - (h.door ?? 0)) <= DOOR_BOX.half && out >= 0 && out <= DOOR_BOX.deep;
	};
	return openHouses.find(within) ?? null;
}

/** Tubs of flowers: either side of the café's door and under its windows, and round the fountain. */
export const PLANTERS: readonly { readonly x: number; readonly z: number; readonly r: number }[] = [
	{ x: CAFE_STEPS.x - 1.55, z: -8.62, r: 0.28 },
	{ x: CAFE_STEPS.x + 1.55, z: -8.62, r: 0.28 },
	{ x: -11.4, z: -8.6, r: 0.28 },
	{ x: stepsOf('hall').x - 1.4, z: -8.62, r: 0.28 },
	{ x: stepsOf('hall').x + 1.4, z: -8.62, r: 0.28 },
	{ x: -2.1, z: -2.1, r: 0.34 },
	{ x: 2.1, z: -2.1, r: 0.34 },
	{ x: -2.1, z: 2.1, r: 0.34 },
	{ x: 2.1, z: 2.1, r: 0.34 },
];

export type NewsStandId = 'placard' | 'board';
export interface NewsStand extends Placed {
	readonly id: NewsStandId;
	readonly w: number;
	readonly d: number;
	readonly h: number;
	/** How far in front of it a guest stands to read. */
	readonly read: number;
}
/** Where the good news hangs: a placard on its stand by the café's door, and a notice board out on the square. */
export const PLACARD: NewsStand = { id: 'placard', x: -6.3, z: -6.9, ry: 0.3, w: 0.74, d: 0.5, h: 1.15, read: 1.2 };
export const NOTICE_BOARD: NewsStand = { id: 'board', x: 3.4, z: -6, ry: -0.1, w: 1.9, d: 0.36, h: 2.4, read: 1.7 };
export const NEWS_STANDS: readonly NewsStand[] = [PLACARD, NOTICE_BOARD];

/** Where a guest stands to read it. */
export const readingSpot = (s: NewsStand): { x: number; z: number } => ({
	x: s.x + Math.sin(s.ry) * s.read,
	z: s.z + Math.cos(s.ry) * s.read,
});

/** The stand a tap landed on, if any; the ground at its foot is still ground. */
export function newsStandAt(hit: { readonly x: number; readonly y: number; readonly z: number }): NewsStand | null {
	if (hit.y < 0.15) return null;
	return NEWS_STANDS.find((s) => hit.y < s.h + 0.2 && inside(newsBox(s), hit.x, hit.z, 0.15)) ?? null;
}

const newsBox = (s: NewsStand): Footprint => box(s.x, s.z, s.w, s.d, s.ry);

export type LandmarkId = 'cafe' | 'hall' | 'news' | 'fountain' | 'terrace' | 'quay' | 'forest';
/** A place worth finding: on the map, and most with a sign floating over the roofs. */
export interface Landmark {
	readonly id: LandmarkId;
	/** Where a guest who chose it walks. */
	readonly x: number;
	readonly z: number;
	/** The sign's height in metres, above the roofs round it; null for none, where the place is seen anyway. */
	readonly sign: number | null;
}
export const LANDMARKS: readonly Landmark[] = [
	{ id: 'cafe', ...CAFE_DOORWAY, sign: 9.5 },
	{ id: 'hall', ...doorwayOf('hall'), sign: 9.5 },
	{ id: 'news', ...readingSpot(NOTICE_BOARD), sign: null },
	{ id: 'fountain', x: 0, z: 2.7, sign: null },
	{ id: 'terrace', x: 6.6, z: 27.7, sign: 7 },
	{ id: 'quay', x: 0, z: 34.7, sign: null },
	{ id: 'forest', x: -29.5, z: 0, sign: 9 },
];

// ------------------------------------------------------------------ derived: seats, footprints, the ground

const FLOOR: Bounds = { minX: -34, maxX: 33, minZ: -9, maxZ: 36.5 };

/** The blocks behind the houses, so nobody walks between or behind them. */
const BLOCKS: readonly Footprint[] = [
	box(-24, -21.75, 24, 36.5), // north of Skogsgatan and the square's west side
	box(0, -25, 24, 32), // north of the square
	box(24, -21.75, 24, 36.5), // north of Storgatan
	span(-44, -12, 3.5, 23), // south of Skogsgatan
	span(-12, -3, 9, 23), // west of Kyrkogatan
	span(12, 44, 3.5, 23), // south of Storgatan
	span(3, 12, 9, 23), // east of Kyrkogatan
	span(-44, -18, 23, 50), // where the quays end, west
	span(18, 44, 23, 50), // and east
	box(43.5, 0, 21, 20), // east end of Storgatan
];

function box(x: number, z: number, w: number, d: number, ry = 0): Footprint {
	return { shape: 'box', x, z, w, d, ry };
}

/** The same from its edges. */
function span(x0: number, x1: number, z0: number, z1: number): Footprint {
	return box((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0);
}

/** The water nobody walks on: all of the stream but the bridge between its parapets and the terrace. */
function water(): Footprint[] {
	const { minZ, maxZ } = STREAM;
	const west = BRIDGE.x - BRIDGE.w / 2 + BRIDGE.parapet;
	const east = BRIDGE.x + BRIDGE.w / 2 - BRIDGE.parapet;
	const rail = 0.12;
	return [
		span(-44, west, minZ, maxZ),
		span(east, TERRACE.minX + rail, minZ, maxZ),
		span(TERRACE.minX, TERRACE.maxX, TERRACE.maxZ - rail, maxZ),
		span(TERRACE.maxX - rail, 44, minZ, maxZ),
	];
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
	const f: Footprint[] = [...BLOCKS, ...water()];
	for (const h of HOUSES) f.push(box(h.x, h.z, h.w, h.d, h.ry));
	f.push({ shape: 'circle', x: FOUNTAIN.x, z: FOUNTAIN.z, r: FOUNTAIN.r });
	for (const b of BENCHES) f.push(box(b.x, b.z, BENCH.width, BENCH.depth, b.ry));
	for (const t of TREES) f.push({ shape: 'circle', x: t.x, z: t.z, r: t.kind === 'spruce' ? 0.9 : 0.45 });
	for (const p of PLANTERS) f.push({ shape: 'circle', x: p.x, z: p.z, r: p.r });
	for (const l of LAMPS) f.push({ shape: 'circle', x: l.x, z: l.z, r: 0.14 });
	for (const s of NEWS_STANDS) f.push(newsBox(s));
	for (const t of TERRACE_TABLES) f.push({ shape: 'circle', x: t.x, z: t.z, r: CAFE_TABLE_RADIUS });
	for (const c of TERRACE_SEATS) f.push({ shape: 'circle', x: c.x, z: c.z, r: CHAIR.r, seat: c.id });
	return f;
}

export const TOWN_SEATS: readonly Seat<TownPlaceId>[] = [...benchSeats(), ...TERRACE_SEATS];
export const TOWN_PLACES: readonly TownPlaceId[] = [
	'cafeView',
	'fountain',
	'lindens',
	'storgatan',
	...TERRACE_TABLES.map((t) => t.id),
	'quay',
];
const TOWN_FOOTPRINTS = footprints();
/** What stops the camera: houses and the blocks behind them, lamp posts and tree trunks (never between it and the guest). */
const TALL: readonly Footprint[] = [
	...BLOCKS,
	...HOUSES.map((h) => box(h.x, h.z, h.w, h.d, h.ry)),
	newsBox(NOTICE_BOARD),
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
	back: 5.4,
	up: 2.3,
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
	pace: { speed: 2.6, stride: 1.15 },
	view: TOWN_VIEW,
};
