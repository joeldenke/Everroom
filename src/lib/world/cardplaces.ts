// Where a card game's cards lie on a table in the world: each player's three places in front of its chair, the stock
// and the pile in the middle, clear of the lantern and the cups that stand there. Pure; `cards.ts` draws them.
import type { VandtiaView } from '../games/vandtia/rules.js';
import type { Ground } from './ground.js';
import { CAFE_TABLE_RADIUS, CAFE_TABLES, COFFEE_TABLES, type PlaceId, type Seat } from './layout.js';
import type { Point } from './nav.js';
import { TERRACE_TABLES } from './townplan.js';

/** What stands on the tables where guests sit, from the table's middle: cards keep clear of it. */
const TABLE_THINGS: readonly {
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

/** A real playing card, in metres. */
export const CARD = { w: 0.063, h: 0.088, gap: 0.004 } as const;
const STEP = CARD.w + CARD.gap;
/** The back of a card, among the numbers 0–51 of the faces. */
export const BACK = 52;

export interface TableTop extends Point {
	readonly y: number;
	/** Half its size along x and z; a round table has the same both ways. */
	readonly hx: number;
	readonly hz: number;
	readonly round: boolean;
}

export function tableTop(place: string): TableTop | null {
	const cafe = CAFE_TABLES.find((t) => t.id === place);
	const terrace = TERRACE_TABLES.find((t) => t.id === place);
	const round = cafe ?? terrace;
	const r = CAFE_TABLE_RADIUS;
	if (round) return { x: round.x, z: round.z, y: cafe ? 0.747 : 0.767, hx: r, hz: r, round: true };
	const [low] = COFFEE_TABLES;
	// turned a quarter: its length lies along z
	if (place === 'sofaCorner')
		return { x: low.x, z: low.z, y: 0.452, hx: low.depth / 2, hz: low.width / 2, round: false };
	return null;
}

export interface Spot extends Point {
	/** The way the card's top points, as a rotation about y: away from whoever reads it. */
	readonly facing: number;
}
export interface Places {
	readonly top: TableTop;
	/** The middle of each player's row of three, by seat. */
	readonly rows: ReadonlyMap<string, Spot>;
	/** Between the stock (left) and the pile (right), as `reader` sees them. */
	readonly middle: Spot;
}

interface Disc extends Point {
	readonly r: number;
}
const right = (facing: number): Point => ({ x: -Math.cos(facing), z: Math.sin(facing) });
const row = (s: Spot): Disc[] =>
	[-STEP, 0, STEP].map((d) => ({ x: s.x + right(s.facing).x * d, z: s.z + right(s.facing).z * d, r: 0.045 }));
const pair = (s: Spot): Disc[] =>
	[-0.042, 0.042].map((d) => ({ x: s.x + right(s.facing).x * d, z: s.z + right(s.facing).z * d, r: 0.047 }));
/** How far discs lie into each other, in metres. */
export function overlap(a: readonly Disc[], b: readonly Disc[]): number {
	let sum = 0;
	for (const p of a) for (const q of b) sum += Math.max(0, p.r + q.r - Math.hypot(p.x - q.x, p.z - q.z));
	return sum;
}
export const things = (place: string): Disc[] => {
	const top = tableTop(place);
	if (!top) return [];
	return TABLE_THINGS.filter((t) => t.table === place).map((t) => ({ x: top.x + t.dx, z: top.z + t.dz, r: t.r }));
};

/** Every place a row may lie for a seat, the one straight in front of it first. */
function choices(top: TableTop, seat: Seat): Spot[] {
	const all: Spot[] = [];
	for (const k of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) {
		if (top.round) {
			const a = Math.atan2(seat.x - top.x, seat.z - top.z) + k * 0.12;
			for (const r of [top.hx - 0.095, top.hx - 0.125])
				all.push({ x: top.x + Math.sin(a) * r, z: top.z + Math.cos(a) * r, facing: a + Math.PI });
		} else {
			// along the edge nearest the seat
			const byX = Math.abs(seat.x - top.x) / top.hx > Math.abs(seat.z - top.z) / top.hz;
			const keep = (v: number, half: number): number => Math.min(half, Math.max(-half, v));
			const along = byX ? seat.z - top.z : seat.x - top.x;
			const slide = keep(along + k * 0.05, (byX ? top.hz : top.hx) - 0.12);
			const out = Math.sign(byX ? seat.x - top.x : seat.z - top.z) * ((byX ? top.hx : top.hz) - 0.06);
			const at = byX ? { x: top.x + out, z: top.z + slide } : { x: top.x + slide, z: top.z + out };
			all.push({ ...at, facing: byX ? (out > 0 ? -Math.PI / 2 : Math.PI / 2) : out > 0 ? Math.PI : 0 });
		}
	}
	return all;
}

/** Lays a table for the players in these seats, as the guest in the seat `reader` sees it. */
export function layTable(ground: Ground, place: string, players: readonly string[], reader: string): Places | null {
	const top = tableTop(place);
	const seats = ground.seats.filter((s) => s.place === place);
	const me = seats.find((s) => s.id === reader);
	if (!top || !me) return null;
	const stands = things(place);
	const [front] = choices(top, me);
	let best: { places: Places; cost: number } | null = null;
	for (const dx of [0, 0.04, -0.04, 0.08, -0.08, 0.12, -0.12])
		for (const dz of [0, 0.04, -0.04, 0.08, -0.08, 0.12, -0.12, 0.24, -0.24]) {
			if (Math.abs(dx) > top.hx - 0.1 || Math.abs(dz) > top.hz - 0.1) continue;
			const middle: Spot = { x: top.x + dx, z: top.z + dz, facing: front.facing };
			const taken = [...stands, ...pair(middle)];
			let cost = overlap(pair(middle), stands) * 2 + Math.hypot(dx, dz) * 0.02;
			const rows = new Map<string, Spot>();
			for (const seat of seats.filter((s) => players.includes(s.id))) {
				let least = Infinity;
				let chosen: Spot | undefined;
				choices(top, seat).forEach((spot, i) => {
					const c = overlap(row(spot), taken) + i * 0.0005;
					if (c < least) {
						least = c;
						chosen = spot;
					}
				});
				if (!chosen) continue;
				cost += least;
				taken.push(...row(chosen));
				rows.set(seat.id, chosen);
			}
			if (!best || cost < best.cost) best = { places: { top, rows, middle }, cost };
		}
	return best?.places ?? null;
}

/** For the tests: how much of the cards lies into each other or into what stands on the table. */
export function clutter(place: string, { rows, middle }: Places): number {
	const taken = [...things(place), ...pair(middle)];
	let sum = overlap(pair(middle), things(place));
	for (const spot of rows.values()) {
		sum += overlap(row(spot), taken);
		taken.push(...row(spot));
	}
	return sum;
}

export interface Laid extends Spot {
	/** The same card keeps its key when it moves. */
	readonly key: string;
	/** 0–51, or `BACK`. */
	readonly face: number;
	readonly y: number;
}

/** Every card that lies on the table, as the view shows it. `seatOf` finds a player's chair. */
export function layCards(places: Places, view: VandtiaView, seatOf: (id: number) => string | null): Laid[] {
	const { top, rows, middle } = places;
	const cards: Laid[] = [];
	const put = (key: string, face: number, at: Spot, dRight: number, dUp: number, layer: number, twist = 0): void => {
		const r = right(at.facing);
		cards.push({
			key,
			face,
			x: at.x + r.x * dRight + Math.sin(at.facing) * dUp,
			z: at.z + r.z * dRight + Math.cos(at.facing) * dUp,
			y: top.y + 0.001 + layer * 0.0012,
			facing: at.facing + twist,
		});
	};
	for (const p of view.players) {
		const spot = rows.get(seatOf(p.id) ?? '');
		if (!spot) continue;
		for (let i = 0; i < p.down; i++) put(`down-${String(p.id)}-${String(i)}`, BACK, spot, (i - 1) * STEP, 0.004, 0);
		// the open cards leave a little of the hidden ones to be seen
		p.up.forEach((card, i) => {
			put(`card-${String(card)}`, card, spot, (i - 1) * STEP + 0.004, -0.008, 1);
		});
	}
	for (let i = 0; i < Math.min(6, Math.ceil(view.stock / 5)); i++)
		put(`stock-${String(i)}`, BACK, middle, -0.042, i * 0.0008, i);
	view.pile.forEach((card, i) => {
		// each card lies a little askew, always the same way
		put(`card-${String(card)}`, card, middle, 0.036 + i * 0.006, 0, i, (((card * 7) % 11) - 5) * 0.025);
	});
	return cards;
}
