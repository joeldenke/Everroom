import { describe, expect, it } from 'vitest';
import { framing } from './camera';
import { arrive, step, walkTo, type Guest } from './guest';
import { findPath, isWalkable, pathToSeat } from './nav';
import {
	atDoor,
	BENCHES,
	BRIDGE,
	CAFE_DOORWAY,
	CAFE_HOUSE,
	CAFE_STEPS,
	doorwayOf,
	FOUNTAIN,
	HALL_HOUSE,
	HOUSES,
	LAMPS,
	LANDMARKS,
	stepsOf,
	nearDoor,
	NEWS_STANDS,
	newsStandAt,
	NOTICE_BOARD,
	readingSpot,
	STREAM,
	TERRACE,
	TERRACE_TABLES,
	TOWN_ENTRANCE,
	TOWN_GROUND,
	TOWN_PLACES,
	TOWN_SEATS,
	TREES,
	type House,
} from './townplan';
import { HALL, HALL_ENTRANCE } from './hallplan';
import { ROOM, ENTRANCE } from './layout';

const corners = (h: House): [number, number, number, number] => {
	// every house stands square to the axes (ry a multiple of π/2)
	const across = Math.abs(Math.sin(h.ry)) > 0.5;
	const hw = (across ? h.d : h.w) / 2;
	const hd = (across ? h.w : h.d) / 2;
	return [h.x - hw, h.x + hw, h.z - hd, h.z + hd];
};
const overlap = (a: House, b: House): boolean => {
	const [ax0, ax1, az0, az1] = corners(a);
	const [bx0, bx1, bz0, bz1] = corners(b);
	return ax0 < bx1 - 0.01 && bx0 < ax1 - 0.01 && az0 < bz1 - 0.01 && bz0 < az1 - 0.01;
};
const inHouse = (x: number, z: number): boolean =>
	HOUSES.some((h) => {
		const [x0, x1, z0, z1] = corners(h);
		return x > x0 && x < x1 && z > z0 && z < z1;
	});
const run = (g: Guest, seconds: number): Guest => {
	let guest = g;
	for (let t = 0; t < seconds; t += 1 / 30) guest = step(guest, 1 / 30);
	return guest;
};

describe('the town', () => {
	it('stands every house square to the street and clear of every other', () => {
		for (const h of HOUSES)
			expect(Math.abs(Math.sin(2 * h.ry)), `${String(h.x)},${String(h.z)}`).toBeLessThan(1e-9);
		for (let i = 0; i < HOUSES.length; i++)
			for (let j = i + 1; j < HOUSES.length; j++)
				expect(overlap(HOUSES[i], HOUSES[j]), `houses ${String(i)} and ${String(j)}`).toBe(false);
	});

	it('gives the café a house the size of its room, its door on the square', () => {
		expect(CAFE_HOUSE.w).toBe(ROOM.x * 2);
		expect(CAFE_HOUSE.d).toBe(ROOM.z * 2);
		// the room's door is at x = 1.6 inside; the house's door is at the same place along its front
		expect(CAFE_HOUSE.door).toBeCloseTo(ENTRANCE.x, 5);
		expect(CAFE_HOUSE.z + CAFE_HOUSE.d / 2).toBeCloseTo(-9, 5);
	});

	it('gives the games hall a house the size of its room, next to the café, with a door of its own', () => {
		expect([HALL_HOUSE.w, HALL_HOUSE.d]).toEqual([HALL.x * 2, HALL.z * 2]);
		expect(HALL_HOUSE.door).toBe(HALL_ENTRANCE.x);
		const doorway = doorwayOf('hall');
		expect(isWalkable(doorway, TOWN_GROUND)).toBe(true);
		expect(atDoor(run(walkTo(arrive(TOWN_GROUND), doorway), 12))).toBe('hall');
		expect(atDoor(stepsOf('hall'))).toBeNull();
	});

	it('puts no lamp, tree or bench inside a house', () => {
		for (const p of [...LAMPS, ...TREES, ...BENCHES])
			expect(inHouse(p.x, p.z), `${String(p.x)},${String(p.z)}`).toBe(false);
	});

	it('shows an arriving guest the café door, the fountain and the good news at once, on a narrow phone', () => {
		const cam = framing(arrive(TOWN_GROUND));
		const ahead = Math.atan2(cam.tx - cam.x, cam.tz - cam.z);
		// the view is 55° high (town/stage.ts); a phone shows it about 0.7 as wide as high
		const half = Math.atan(Math.tan((55 * Math.PI) / 360) * 0.7);
		for (const [name, p] of [
			['door', CAFE_DOORWAY],
			['fountain', FOUNTAIN],
			...NEWS_STANDS.map((n) => [n.id, n] as const),
		] as const) {
			const off = Math.atan2(p.x - cam.x, p.z - cam.z) - ahead;
			expect(Math.abs(Math.atan2(Math.sin(off), Math.cos(off))), name).toBeLessThan(half * 0.85);
			// and no house stands in between
			for (let t = 0; t < 0.95; t += 0.01)
				expect(inHouse(cam.x + (p.x - cam.x) * t, cam.z + (p.z - cam.z) * t), name).toBe(false);
		}
	});

	it('walks a guest from the way in to the café in under ten seconds', () => {
		expect(nearDoor(TOWN_ENTRANCE)).toBeNull();
		expect(nearDoor(CAFE_STEPS)).toBe('cafe');
		expect(atDoor(run(walkTo(arrive(TOWN_GROUND), CAFE_DOORWAY), 10))).toBe('cafe');
	});

	it('leads to every place on the map', () => {
		for (const l of LANDMARKS) {
			expect(isWalkable(l, TOWN_GROUND), l.id).toBe(true);
			const there = run(walkTo(arrive(TOWN_GROUND), l), 60);
			expect(Math.hypot(there.x - l.x, there.z - l.z), l.id).toBeLessThan(0.3);
		}
	});

	it('hides neither the placard nor the notice board behind the fountain from an arriving guest', () => {
		const cam = framing(arrive(TOWN_GROUND));
		for (const s of NEWS_STANDS) {
			const [dx, dz] = [s.x - cam.x, s.z - cam.z];
			const aside = Math.abs((FOUNTAIN.x - cam.x) * dz - (FOUNTAIN.z - cam.z) * dx) / Math.hypot(dx, dz);
			expect(aside, s.id).toBeGreaterThan(FOUNTAIN.r + s.w / 2);
		}
	});

	it('lets an arriving guest walk up to the placard and the notice board and face them', () => {
		for (const s of NEWS_STANDS) {
			const spot = readingSpot(s);
			expect(isWalkable(spot, TOWN_GROUND), s.id).toBe(true);
			expect(isWalkable(s, TOWN_GROUND), s.id).toBe(false);
			const there = run(walkTo(arrive(TOWN_GROUND), spot), 30);
			expect(Math.hypot(there.x - spot.x, there.z - spot.z), s.id).toBeLessThan(0.3);
		}
	});

	it('takes a tap on the paper as reading it, and one on the cobbles before it as walking', () => {
		for (const s of NEWS_STANDS) {
			expect(newsStandAt({ x: s.x, y: s.h * 0.6, z: s.z })).toBe(s);
			expect(newsStandAt({ x: s.x, y: 0, z: s.z })).toBeNull();
			expect(newsStandAt({ ...readingSpot(s), y: s.h * 0.6 })).toBeNull();
		}
		expect(newsStandAt({ x: NOTICE_BOARD.x, y: 5, z: NOTICE_BOARD.z })).toBeNull();
	});

	it('lets a guest walk out to the forest and back', () => {
		const forest = { x: -29.5, z: 0 };
		const there = run(walkTo(arrive(TOWN_GROUND), forest), 60);
		expect(Math.hypot(there.x - forest.x, there.z - forest.z)).toBeLessThan(0.3);
		expect(atDoor(run(walkTo(there, CAFE_DOORWAY), 60))).toBe('cafe');
	});

	it('lets an arriving guest reach every bench and the café door', () => {
		expect(isWalkable(TOWN_ENTRANCE, TOWN_GROUND)).toBe(true);
		for (const seat of TOWN_SEATS) {
			const end = pathToSeat(TOWN_ENTRANCE, seat, TOWN_GROUND).at(-1);
			expect(end, seat.id).toBeDefined();
			if (end) expect(Math.hypot(end.x - seat.x, end.z - seat.z), seat.id).toBeLessThan(0.9);
		}
	});

	it('lets the stream be crossed only on the bridge', () => {
		const middle = (STREAM.minZ + STREAM.maxZ) / 2;
		expect(isWalkable({ x: BRIDGE.x, z: middle }, TOWN_GROUND)).toBe(true);
		for (let x = -17; x <= 17; x += 0.5) {
			if (Math.abs(x - BRIDGE.x) < BRIDGE.w / 2) continue;
			// the open water south of the terrace's edge
			expect(isWalkable({ x, z: STREAM.maxZ - 1 }, TOWN_GROUND), `x ${String(x)}`).toBe(false);
		}
		const across = { x: 8, z: STREAM.maxZ + 1.2 };
		const there = run(walkTo(arrive(TOWN_GROUND), across), 90);
		expect(Math.hypot(there.x - across.x, there.z - across.z)).toBeLessThan(0.3);
	});

	it('puts the terrace over the water, each table with its own talk', () => {
		expect(TERRACE.maxZ).toBeGreaterThan(STREAM.minZ + 2);
		expect(TERRACE.maxZ).toBeLessThan(STREAM.maxZ - 1);
		for (const t of TERRACE_TABLES) {
			const chairs = TOWN_SEATS.filter((s) => s.table === t.id);
			expect(chairs.length).toBeGreaterThanOrEqual(2);
			expect(chairs.length).toBeLessThanOrEqual(6);
			for (const c of chairs) {
				expect(c.x > TERRACE.minX && c.x < TERRACE.maxX && c.z < TERRACE.maxZ, c.id).toBe(true);
				// a guest sitting there looks at the table
				const d = Math.hypot(t.x - c.x, t.z - c.z);
				expect(c.x + Math.sin(c.facing) * d).toBeCloseTo(t.x, 5);
				expect(c.z + Math.cos(c.facing) * d).toBeCloseTo(t.z, 5);
			}
		}
		for (const s of TOWN_SEATS) if (s.kind === 'bench') expect(s.table).toBeNull();
	});

	it('brings a guest out of the café onto the square, clear of the door', () => {
		expect(isWalkable(CAFE_STEPS, TOWN_GROUND)).toBe(true);
		expect(atDoor(CAFE_STEPS)).toBeNull();
		expect(findPath(CAFE_STEPS, TOWN_ENTRANCE, TOWN_GROUND).length).toBeGreaterThan(1);
	});

	it('names every bench place in the 2D view', () => {
		expect(new Set(TOWN_SEATS.map((s) => s.place))).toEqual(new Set(TOWN_PLACES));
		expect(new Set(TOWN_SEATS.map((s) => s.id)).size).toBe(TOWN_SEATS.length);
	});

	it('never puts the camera inside a house, wherever the guest stands and looks', () => {
		const { floor } = TOWN_GROUND;
		let checked = 0;
		const inside: string[] = [];
		for (let x = floor.minX; x <= floor.maxX; x += 1.5)
			for (let z = floor.minZ; z <= floor.maxZ; z += 1.5) {
				if (!isWalkable({ x, z }, TOWN_GROUND)) continue;
				for (let k = 0; k < 8; k++) {
					const c = framing({ ...arrive(TOWN_GROUND), x, z, facing: (k * Math.PI) / 4 });
					if (inHouse(c.x, c.z)) inside.push(`guest at ${String(x)},${String(z)}`);
					checked++;
				}
			}
		expect(inside).toEqual([]);
		expect(checked).toBeGreaterThan(500);
	});

	it('never hides the guest behind a lamp post or a tree trunk', () => {
		const posts = [...LAMPS.map((l) => ({ ...l, r: 0.1 })), ...TREES.map((t) => ({ x: t.x, z: t.z, r: 0.12 }))];
		const { floor } = TOWN_GROUND;
		const hidden: string[] = [];
		for (let x = floor.minX; x <= floor.maxX; x += 1.5)
			for (let z = floor.minZ; z <= floor.maxZ; z += 1.5) {
				if (!isWalkable({ x, z }, TOWN_GROUND)) continue;
				for (let k = 0; k < 8; k++) {
					const c = framing({ ...arrive(TOWN_GROUND), x, z, facing: (k * Math.PI) / 4 });
					for (const p of posts) {
						// distance from the post to the segment camera → guest, seen from above
						const dx = x - c.x;
						const dz = z - c.z;
						const t = Math.max(
							0,
							Math.min(1, ((p.x - c.x) * dx + (p.z - c.z) * dz) / (dx * dx + dz * dz || 1)),
						);
						const d = Math.hypot(c.x + dx * t - p.x, c.z + dz * t - p.z);
						if (d <= p.r)
							hidden.push(`guest at ${String(x)},${String(z)} behind ${String(p.x)},${String(p.z)}`);
					}
				}
			}
		expect(hidden).toEqual([]);
	});
});
