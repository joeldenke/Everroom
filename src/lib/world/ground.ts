// A ground is somewhere a guest can walk: a floor with things to walk around, seats, a way in, and how the camera
// may follow there. The café is one (indoors, walls all round); the town square is another (open sky, houses).
// Walking, paths and the camera (guest.ts, nav.ts, camera.ts) take the ground they are on.
import type { CameraPose } from './camera.js';
import { ENTRANCE, FLOOR, FOOTPRINTS, ROOM, SEATS, type Footprint, type Placed, type Seat } from './layout.js';

export interface Bounds {
	readonly minX: number;
	readonly maxX: number;
	readonly minZ: number;
	readonly maxZ: number;
}

/** How the follow camera sits behind the guest on this ground. */
export interface View {
	/** Metres behind the guest. */
	readonly back: number;
	/** Metres above the guest's head. */
	readonly up: number;
	/** How far ahead of the guest the camera looks. */
	readonly ahead: number;
	readonly minY: number;
	readonly maxY: number;
	/** How far the camera can back away from (x, z) along (dx, dz), up to `max`, before a wall or house stops it. */
	behind(x: number, z: number, dx: number, dz: number, max: number): number;
	/** Keeps a camera position inside the ground's limits. */
	clamp(x: number, z: number): { x: number; z: number };
}

/** How a guest walks here: brisker outdoors, where the way is longer, with longer strides to match. */
export interface Pace {
	/** Metres per second at a full walk. */
	readonly speed: number;
	/** Metres per stride, for the legs. */
	readonly stride: number;
}

export interface Ground {
	readonly floor: Bounds;
	readonly footprints: readonly Footprint[];
	/** Path grid cell in metres. */
	readonly cell: number;
	readonly seats: readonly Seat[];
	/** Where a guest arrives, and the way it faces. */
	readonly entrance: Placed;
	readonly pace: Pace;
	readonly view: View;
	/** Where the camera goes while the guest has this seat, or one at this place, instead of behind it: over a game's
	 * table. */
	readonly over?: Readonly<Record<string, CameraPose>>;
}

/** The camera's place over the table a seat stands at, if it has one. */
export const overSeat = (ground: Ground, seat: Seat): CameraPose | undefined =>
	ground.over?.[seat.id] ?? ground.over?.[seat.place];

/** How far the café camera may go: inside the walls and under the ceiling beams. */
export const CAMERA_BOUNDS = { x: ROOM.x - 0.28, z: ROOM.z - 0.28, minY: 0.3, maxY: ROOM.h - 0.25 } as const;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** The follow camera in a room with four walls. */
export const roomView = (b: {
	readonly x: number;
	readonly z: number;
	readonly minY: number;
	readonly maxY: number;
}): View => ({
	back: 3.2,
	up: 1.2,
	ahead: 1.4,
	minY: b.minY,
	maxY: b.maxY,
	behind(x, z, dx, dz, max) {
		const tx = dx > 0 ? (b.x - x) / dx : dx < 0 ? (-b.x - x) / dx : Infinity;
		const tz = dz > 0 ? (b.z - z) / dz : dz < 0 ? (-b.z - z) / dz : Infinity;
		return Math.max(0, Math.min(tx, tz, max));
	},
	clamp: (x, z) => ({
		x: clamp(x, -b.x, b.x),
		z: clamp(z, -b.z, b.z),
	}),
});

export const CAFE_GROUND: Ground = {
	floor: FLOOR,
	footprints: FOOTPRINTS,
	cell: 0.1,
	seats: SEATS,
	entrance: ENTRANCE,
	pace: { speed: 1.6, stride: 0.8 },
	view: roomView(CAMERA_BOUNDS),
};

/** The café floor with other things on it (for tests and what-ifs). */
export function cafeFloorWith(footprints: readonly Footprint[]): Ground {
	return { ...CAFE_GROUND, footprints };
}
