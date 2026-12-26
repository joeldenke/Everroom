// The games hall's floor plan as plain data (spec, *The games hall*): the shuffleboard and the places round it, high
// tables and benches. Walking, sitting, the camera and the 2D view read it, and the drawing in `hall/` builds from the
// same numbers. No three.js here.
// World axes (metres): x −6..6, z −4.5..4.5 (door on +z), y up; a rotation `ry` turns a front (local +z) to face
// (sin ry, cos ry). The shuffleboard lies along x, shot from its west end.
import { RINK } from '../games/airhockey/rink.js';
import { BOARD } from '../games/shuffleboard/board.js';
import type { CameraPose } from './camera.js';
import { roomView, type Ground } from './ground.js';
import type { Footprint, Placed, Seat } from './layout.js';

export const HALL = { x: 6, z: 4.5, h: 4.4 } as const;
/** Along the front wall, from its middle; the same as on the house (townplan.ts). */
export const HALL_DOOR = -1.5;
export const HALL_ENTRANCE: Placed = { x: HALL_DOOR, z: 2.35, ry: Math.PI - 0.35 };

export type HallPlaceId = 'shuffleboard' | 'airhockey' | 'highWest' | 'highEast' | 'mirrors';

/** The board's middle, its top's height, and the rim and gutter outside it. */
export const TABLE = { x: 0, z: -0.7, top: 0.74, rim: 0.13 } as const;

/** A spot on the board (board.ts: x across, y from the players' end) in the hall. */
export const onBoard = (x: number, y: number): { x: number; z: number } => ({
	x: TABLE.x - BOARD.l / 2 + y,
	z: TABLE.z + x,
});
/** The other way: a spot in the hall as the board counts. */
export const fromBoard = (p: { readonly x: number; readonly z: number }): { x: number; y: number } => ({
	x: p.z - TABLE.z,
	y: p.x - TABLE.x + BOARD.l / 2,
});

/** The air hockey table: its middle, its top's height and the rail round it. Side 0 plays from its back end (−z). */
export const AIR = { x: 1.65, z: 2.45, top: 0.78, rail: 0.1 } as const;
/** A spot on the rink (rink.ts) in the hall. */
export const onRink = (p: { readonly x: number; readonly y: number }): { x: number; z: number } => ({
	x: AIR.x - p.x,
	z: AIR.z - RINK.l / 2 + p.y,
});
/** The other way: a spot in the hall as the rink counts. */
export const fromRink = (p: { readonly x: number; readonly z: number }): { x: number; y: number } => ({
	x: AIR.x - p.x,
	y: p.z - AIR.z + RINK.l / 2,
});

const HALF = BOARD.w / 2 + TABLE.rim;
const STOOL = { r: 0.17, high: 0.7 } as const;

export interface HighTable {
	readonly id: HallPlaceId;
	readonly x: number;
	readonly z: number;
	readonly turn: number;
}
export const HIGH_TABLE = { r: 0.33, height: 1.02, stools: 3, out: 0.62 } as const;
export const HIGH_TABLES: readonly HighTable[] = [
	{ id: 'highWest', x: -4.4, z: 1.7, turn: 0.4 },
	{ id: 'highEast', x: 4.1, z: 1.8, turn: -0.5 },
];

/** Velvet benches along the back wall, under the mirrors. */
export const WALL_BENCHES: readonly Placed[] = [
	{ x: -2.9, z: -4.08, ry: 0 },
	{ x: 2.9, z: -4.08, ry: 0 },
];
export const WALL_BENCH = { width: 1.9, depth: 0.56, seat: 0.46 } as const;

/** Places to stand and play, two on either side of the players' end, then a stool on either side to watch from. */
function boardSeats(): Seat<HallPlaceId>[] {
	const stand = HALF + 0.27;
	const spots: readonly (readonly [along: number, side: 1 | -1, kind: 'standing' | 'stool'])[] = [
		[0.35, 1, 'standing'],
		[0.35, -1, 'standing'],
		[1.1, 1, 'standing'],
		[1.1, -1, 'standing'],
		[2.5, 1, 'stool'],
		[2.5, -1, 'stool'],
	];
	return spots.map(([along, side, kind], i) => ({
		id: `shuffleboard-${String(i + 1)}`,
		place: 'shuffleboard',
		table: 'shuffleboard',
		kind,
		x: onBoard(0, along).x,
		z: TABLE.z + side * stand,
		facing: side > 0 ? Math.PI : 0,
		height: kind === 'stool' ? STOOL.high : 0,
	}));
}

/** The players at either end of the air hockey table, side 0 first, and a stool on either side to watch from. */
function rinkSeats(): Seat<HallPlaceId>[] {
	const end = RINK.l / 2 + AIR.rail + 0.3;
	const out = RINK.w / 2 + AIR.rail + 0.34;
	const spots: readonly (readonly [dx: number, dz: number, facing: number, kind: 'standing' | 'stool'])[] = [
		[0, -end, 0, 'standing'],
		[0, end, Math.PI, 'standing'],
		[-out, 0, Math.PI / 2, 'stool'],
		[out, 0, -Math.PI / 2, 'stool'],
	];
	return spots.map(([dx, dz, facing, kind], i) => ({
		id: `airhockey-${String(i + 1)}`,
		place: 'airhockey',
		table: 'airhockey',
		kind,
		x: AIR.x + dx,
		z: AIR.z + dz,
		facing,
		height: kind === 'stool' ? STOOL.high : 0,
	}));
}

export const HALL_SEATS: readonly Seat<HallPlaceId>[] = [
	...boardSeats(),
	...rinkSeats(),
	...HIGH_TABLES.flatMap((t) =>
		Array.from({ length: HIGH_TABLE.stools }, (_, i): Seat<HallPlaceId> => {
			const a = t.turn + (i * 2 * Math.PI) / HIGH_TABLE.stools;
			return {
				id: `${t.id}-${String(i + 1)}`,
				place: t.id,
				table: t.id,
				kind: 'stool',
				x: t.x + Math.sin(a) * HIGH_TABLE.out,
				z: t.z + Math.cos(a) * HIGH_TABLE.out,
				facing: a + Math.PI,
				height: STOOL.high,
			};
		}),
	),
	...WALL_BENCHES.flatMap((b, n) =>
		[-0.45, 0.45].map((lx, i): Seat<HallPlaceId> => ({
			id: `mirrors-${String(n * 2 + i + 1)}`,
			place: 'mirrors',
			table: null,
			kind: 'bench',
			x: b.x + lx,
			z: b.z + 0.06,
			facing: b.ry,
			height: WALL_BENCH.seat,
		})),
	),
];
export const HALL_PLACES: readonly HallPlaceId[] = ['shuffleboard', 'airhockey', 'highWest', 'highEast', 'mirrors'];

/** Against the side walls: the high striker to the right, the prize shelf to the left. */
export const STRIKER: Placed = { x: 5.55, z: -1.4, ry: -Math.PI / 2 };
export const PRIZES: Placed & { readonly w: number; readonly d: number } = {
	x: -5.72,
	z: -1.6,
	ry: Math.PI / 2,
	w: 2.6,
	d: 0.42,
};

const FOOTPRINTS: readonly Footprint[] = [
	{ shape: 'box', ...STRIKER, w: 0.9, d: 0.7 },
	{ shape: 'box', ...PRIZES },
	{ shape: 'box', x: TABLE.x, z: TABLE.z, w: BOARD.l + TABLE.rim * 2, d: HALF * 2, ry: 0 },
	{ shape: 'box', x: AIR.x, z: AIR.z, w: RINK.w + AIR.rail * 2, d: RINK.l + AIR.rail * 2, ry: 0 },
	...HIGH_TABLES.map((t): Footprint => ({ shape: 'circle', x: t.x, z: t.z, r: HIGH_TABLE.r })),
	...WALL_BENCHES.map((b): Footprint => ({ shape: 'box', ...b, w: WALL_BENCH.width, d: WALL_BENCH.depth })),
	...HALL_SEATS.filter((s) => s.kind === 'stool').map((s): Footprint => ({
		shape: 'circle',
		x: s.x,
		z: s.z,
		r: STOOL.r,
		seat: s.id,
	})),
];

/** Over the players' end, so that the whole board runs up a phone held upright. */
const OVER_BOARD: CameraPose = {
	x: TABLE.x - 2.95,
	y: 3.35,
	z: TABLE.z,
	tx: TABLE.x - 0.72,
	ty: TABLE.top,
	tz: TABLE.z,
	yaw: Math.PI / 2,
};

/** Over a player's end of the air hockey table, its own goal at the bottom of a phone held upright. */
const overRink = (side: 1 | -1): CameraPose => ({
	x: AIR.x,
	y: 3.12,
	z: AIR.z + side * 0.7,
	tx: AIR.x,
	ty: AIR.top,
	tz: AIR.z + side * 0.03,
	yaw: side > 0 ? Math.PI : 0,
});

export const HALL_GROUND: Ground = {
	floor: { minX: -HALL.x + 0.12, maxX: HALL.x - 0.12, minZ: -HALL.z + 0.1, maxZ: HALL.z - 0.1 },
	footprints: FOOTPRINTS,
	cell: 0.1,
	seats: HALL_SEATS,
	entrance: HALL_ENTRANCE,
	pace: { speed: 1.6, stride: 0.8 },
	view: roomView({ x: HALL.x - 0.28, z: HALL.z - 0.28, minY: 0.3, maxY: 3.4 }),
	over: { shuffleboard: OVER_BOARD, airhockey: overRink(-1), 'airhockey-2': overRink(1) },
};

/** Walking right up to the door from inside is walking out of it. */
export function atHallExit(p: { readonly x: number; readonly z: number }): boolean {
	return Math.abs(p.x - HALL_ENTRANCE.x) < 0.55 && p.z > 4.1;
}
