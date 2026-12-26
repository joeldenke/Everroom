// The café's floor plan as plain data: where every seat, table and piece of furniture stands, for walking, sitting
// and the 2D view. No three.js here; the drawing in `cafe/` places its furniture from these same numbers.
// World axes (metres): x −6..6 (windows on −x), z −4.5..4.5 (counter on −z, door on +z at x 1.6), y up.
// A rotation `ry` turns the piece's front (local +z) to face the direction (sin ry, cos ry).

export const ROOM = { x: 6, z: 4.5, h: 3.6 } as const;

/** The guest's body seen from above, for keeping clear of furniture and walls. */
export const GUEST_RADIUS = 0.18;

/** `standing`: a place at a table played on one's feet; the guest stops there but does not sit. */
export type SeatKind = 'standing' | 'chair' | 'stool' | 'sofa' | 'armchair' | 'bench';

/** Places that group seats in the 2D view; a table's seats share one talk once talk exists. */
export type PlaceId =
	| 'windowNorth'
	| 'windowMiddle'
	| 'windowSouth'
	| 'middleBack'
	| 'middleFront'
	| 'middlePair'
	| 'doorTable'
	| 'counter'
	| 'sofaCorner'
	| 'windowSofa'
	| 'armchairs';

/** A seat on some ground; `P` names the places it groups under (the café's tables, the town's benches). */
export interface Seat<P extends string = string> {
	readonly id: string;
	readonly place: P;
	/** The table whose talk the seat joins, or null for an armchair or bench, which joins none. */
	readonly table: P | null;
	readonly kind: SeatKind;
	readonly x: number;
	readonly z: number;
	/** The direction a guest sitting here faces, as a rotation about y. */
	readonly facing: number;
	/** Height of the seat cushion above the floor. */
	readonly height: number;
}

/** A piece of furniture as drawn: position and rotation about y. */
export interface Placed {
	readonly x: number;
	readonly z: number;
	readonly ry: number;
}

/** Something on the floor a guest walks around: an oriented box or a circle. */
export type Footprint =
	| {
			readonly shape: 'box';
			readonly x: number;
			readonly z: number;
			readonly w: number;
			readonly d: number;
			readonly ry: number;
	  }
	| {
			readonly shape: 'circle';
			readonly x: number;
			readonly z: number;
			readonly r: number;
			/** The seat this piece is, if it is a chair or stool a guest steps into to sit. */
			readonly seat?: string;
	  };

// ------------------------------------------------------------------ furniture, as placed in the café study
// The numbers are the study's own (seeded jitter included), so the drawing and the plan agree to the millimetre.

export interface CafeTable {
	readonly id: PlaceId;
	readonly x: number;
	readonly z: number;
	readonly ry: number;
	readonly lantern: boolean;
	readonly chairs: readonly Placed[];
}

export const CAFE_TABLES: readonly CafeTable[] = [
	{
		id: 'windowNorth',
		x: -4.85,
		z: -2.6,
		ry: -1.553,
		lantern: true,
		chairs: [
			{ x: -5.25, z: -2.154, ry: 2.533 },
			{ x: -5.225, z: -3.037, ry: 0.748 },
			{ x: -4.277, z: -2.635, ry: -1.66 },
		],
	},
	{
		id: 'windowMiddle',
		x: -4.85,
		z: 0,
		ry: 1.402,
		lantern: true,
		chairs: [
			{ x: -5.209, z: 0.481, ry: 2.737 },
			{ x: -5.251, z: -0.464, ry: 0.608 },
			{ x: -4.256, z: 0.04, ry: -1.742 },
		],
	},
	{
		id: 'windowSouth',
		x: -4.85,
		z: 2.6,
		ry: -1.474,
		lantern: true,
		chairs: [
			{ x: -5.279, z: 2.947, ry: 2.323 },
			{ x: -5.212, z: 2.165, ry: 0.856 },
			{ x: -4.284, z: 2.428, ry: -1.401 },
		],
	},
	{
		id: 'middleBack',
		x: -2.6,
		z: -0.7,
		ry: -2.074,
		lantern: false,
		chairs: [
			{ x: -2.041, z: -0.517, ry: -1.677 },
			{ x: -2.92, z: -0.242, ry: 2.537 },
			{ x: -2.894, z: -1.177, ry: 0.577 },
		],
	},
	{
		id: 'middleFront',
		x: -2.2,
		z: 1.6,
		ry: -2.637,
		lantern: true,
		chairs: [
			{ x: -1.878, z: 2.07, ry: -2.791 },
			{ x: -2.72, z: 1.797, ry: 1.867 },
			{ x: -2.032, z: 1.035, ry: -0.37 },
		],
	},
	{
		id: 'middlePair',
		x: -0.3,
		z: 0.5,
		ry: -2.465,
		lantern: false,
		chairs: [
			{ x: -0.365, z: 1.083, ry: 2.97 },
			{ x: -0.295, z: -0.102, ry: 0.22 },
		],
	},
	{
		id: 'doorTable',
		x: 4.4,
		z: 3.5,
		ry: -2.061,
		lantern: false,
		chairs: [
			{ x: 3.851, z: 3.441, ry: 1.227 },
			{ x: 4.976, z: 3.602, ry: -1.598 },
		],
	},
];

export const CAFE_TABLE_RADIUS = 0.38;
export const COUNTER = { x: -0.8, z: -2.9, length: 5.2, depth: 0.62, height: 1.07 } as const;
export const BAR_STOOLS: readonly Placed[] = [
	{ x: -2.6, z: -2.08, ry: 0.242 },
	{ x: -1.1, z: -2.08, ry: 0.22 },
	{ x: 0.4, z: -2.08, ry: -0.245 },
];

export interface Sofa extends Placed {
	readonly place: PlaceId;
	readonly width: number;
	readonly depth: number;
	readonly seats: number;
	/** Width of each arm and depth of the back, for where the cushions sit. */
	readonly arm: number;
	readonly back: number;
}

export const SOFAS: readonly Sofa[] = [
	// the leather Chesterfield against the east wall, three seats
	{
		place: 'sofaCorner',
		x: 5.47,
		z: 0.3,
		ry: -Math.PI / 2,
		width: 2.15,
		depth: 0.95,
		seats: 3,
		arm: 0.25,
		back: 0.24,
	},
	// the oxblood velvet sofa facing the rug
	{ place: 'sofaCorner', x: 4, z: -1.85, ry: 0, width: 2, depth: 0.92, seats: 2, arm: 0.2, back: 0.18 },
	// the moss velvet sofa under the window, facing the room
	{ place: 'windowSofa', x: -3.4, z: 3.98, ry: Math.PI, width: 1.9, depth: 0.9, seats: 2, arm: 0.2, back: 0.18 },
];

export const CLUB_CHAIR = { width: 0.9, depth: 0.88 } as const;
export const CLUB_CHAIRS: readonly Placed[] = [
	{ x: 3, z: -0.15, ry: 1.821 },
	{ x: 3, z: 1.15, ry: 1.321 },
	{ x: -1.85, z: 3.3, ry: -1.816 },
];

export const COFFEE_TABLES: readonly (Placed & { readonly width: number; readonly depth: number })[] = [
	{ x: 4.2, z: 0.35, ry: Math.PI / 2, width: 1.15, depth: 0.62 },
	{ x: -3.4, z: 3.05, ry: 0, width: 0.9, depth: 0.5 },
];

/** What stands on the tables where guests sit, from the table's middle: cards keep clear of it. */
export const TABLE_THINGS: readonly {
	readonly table: PlaceId;
	readonly kind: 'cup' | 'lantern' | 'books';
	readonly dx: number;
	readonly dz: number;
	readonly r: number;
}[] = [
	...CAFE_TABLES.flatMap((t, i) => [
		...(t.lantern ? [{ table: t.id, kind: 'lantern', dx: 0.08, dz: -0.06, r: 0.065 } as const] : []),
		...(i % 2 === 0 ? [{ table: t.id, kind: 'cup', dx: -0.15, dz: 0.12, r: 0.06 } as const] : []),
		...(i === 1 || i === 4 ? [{ table: t.id, kind: 'cup', dx: 0.1, dz: 0.2, r: 0.06 } as const] : []),
		...(i === 3 ? [{ table: t.id, kind: 'books', dx: 0.05, dz: 0.12, r: 0.1 } as const] : []),
	]),
	{ table: 'sofaCorner', kind: 'books', dx: -0.15, dz: -0.35, r: 0.1 },
	{ table: 'sofaCorner', kind: 'cup', dx: 0.15, dz: 0.35, r: 0.06 },
	{ table: 'sofaCorner', kind: 'cup', dx: -0.05, dz: 0.5, r: 0.06 },
	{ table: 'sofaCorner', kind: 'lantern', dx: 0.15, dz: -0.1, r: 0.07 },
];

/** Where the fox host stands: behind the counter, facing the room. */
export const FOX_HOST: Placed = { x: -0.8, z: -3.6, ry: 0 };

/** Where a guest arrives: just inside the door, facing into the room. */
export const ENTRANCE: Placed = { x: 1.6, z: 3.7, ry: Math.PI };

/** Walking right up to the door from inside (past where a guest arrives) is walking out of it. */
export function atCafeExit(p: { readonly x: number; readonly z: number }): boolean {
	return Math.abs(p.x - ENTRANCE.x) < 0.55 && p.z > 4.1;
}

// ------------------------------------------------------------------ derived: seats and footprints

/** World position of a point given in a piece's own frame. */
export function toWorld(p: Placed, lx: number, lz: number): { x: number; z: number } {
	const c = Math.cos(p.ry);
	const s = Math.sin(p.ry);
	return { x: p.x + c * lx + s * lz, z: p.z - s * lx + c * lz };
}

function sofaSeats(sofa: Sofa, from: number): Seat<PlaceId>[] {
	const cw = (sofa.width - 2 * sofa.arm) / sofa.seats;
	const cushionDepth = sofa.depth - sofa.back;
	const seats: Seat<PlaceId>[] = [];
	for (let i = 0; i < sofa.seats; i++) {
		const lx = -sofa.width / 2 + sofa.arm + cw * (i + 0.5);
		const p = toWorld(sofa, lx, -sofa.depth / 2 + sofa.back + cushionDepth / 2);
		seats.push({
			id: `${sofa.place}-${String(from + i + 1)}`,
			place: sofa.place,
			table: sofa.place,
			kind: 'sofa',
			x: p.x,
			z: p.z,
			facing: sofa.ry,
			height: 0.42,
		});
	}
	return seats;
}

function buildSeats(): Seat<PlaceId>[] {
	const seats: Seat<PlaceId>[] = [];
	for (const t of CAFE_TABLES) {
		t.chairs.forEach((c, i) => {
			seats.push({
				id: `${t.id}-${String(i + 1)}`,
				place: t.id,
				table: t.id,
				kind: 'chair',
				x: c.x,
				z: c.z,
				facing: c.ry,
				height: 0.46,
			});
		});
	}
	BAR_STOOLS.forEach((s, i) => {
		// a stool turns freely; a guest on it faces the counter
		seats.push({
			id: `counter-${String(i + 1)}`,
			place: 'counter',
			table: 'counter',
			kind: 'stool',
			x: s.x,
			z: s.z,
			facing: Math.PI,
			height: 0.76,
		});
	});
	let corner = 0;
	for (const sofa of SOFAS) {
		const list = sofaSeats(sofa, sofa.place === 'sofaCorner' ? corner : 0);
		if (sofa.place === 'sofaCorner') corner += list.length;
		seats.push(...list);
	}
	CLUB_CHAIRS.forEach((c, i) => {
		const p = toWorld(c, 0, 0.05);
		seats.push({
			id: `armchairs-${String(i + 1)}`,
			place: 'armchairs',
			table: null,
			kind: 'armchair',
			x: p.x,
			z: p.z,
			facing: c.ry,
			height: 0.44,
		});
	});
	return seats;
}

export const SEATS: readonly Seat<PlaceId>[] = buildSeats();

/** The order places are listed in the 2D view, from the door inwards. */
export const PLACES: readonly PlaceId[] = [
	'doorTable',
	'sofaCorner',
	'armchairs',
	'middlePair',
	'middleFront',
	'middleBack',
	'counter',
	'windowNorth',
	'windowMiddle',
	'windowSouth',
	'windowSofa',
];

function buildFootprints(): Footprint[] {
	const f: Footprint[] = [];
	for (const t of CAFE_TABLES) {
		f.push({ shape: 'circle', x: t.x, z: t.z, r: CAFE_TABLE_RADIUS });
		t.chairs.forEach((c, i) =>
			f.push({ shape: 'circle', x: c.x, z: c.z, r: 0.22, seat: `${t.id}-${String(i + 1)}` }),
		);
	}
	BAR_STOOLS.forEach((s, i) =>
		f.push({ shape: 'circle', x: s.x, z: s.z, r: 0.19, seat: `counter-${String(i + 1)}` }),
	);
	// the counter and everything behind it, wall to wall: guests stay on the room side until the apron exists
	const left = COUNTER.x - COUNTER.length / 2 - 0.05;
	const right = COUNTER.x + COUNTER.length / 2 + 0.05;
	const front = COUNTER.z + COUNTER.depth / 2;
	f.push({ shape: 'box', x: (left + right) / 2, z: (front - ROOM.z) / 2, w: right - left, d: front + ROOM.z, ry: 0 });
	for (const s of SOFAS) f.push({ shape: 'box', x: s.x, z: s.z, w: s.width, d: s.depth, ry: s.ry });
	for (const c of CLUB_CHAIRS)
		f.push({ shape: 'box', x: c.x, z: c.z, w: CLUB_CHAIR.width, d: CLUB_CHAIR.depth, ry: c.ry });
	for (const t of COFFEE_TABLES) f.push({ shape: 'box', x: t.x, z: t.z, w: t.width, d: t.depth, ry: t.ry });
	// the bookcase, the palm by the door and the fern on its stand
	f.push({ shape: 'box', x: 4.4, z: -4.5 + 0.18, w: 2.2, d: 0.36, ry: 0 });
	f.push({ shape: 'circle', x: 0.35, z: 3.95, r: 0.32 });
	f.push({ shape: 'circle', x: 3, z: 4.15, r: 0.2 });
	return f;
}

export const FOOTPRINTS: readonly Footprint[] = buildFootprints();

/** The floor inside the walls (the wainscot and sills take a little). */
export const FLOOR = { minX: -ROOM.x + 0.12, maxX: ROOM.x - 0.12, minZ: -ROOM.z + 0.1, maxZ: ROOM.z - 0.1 } as const;
