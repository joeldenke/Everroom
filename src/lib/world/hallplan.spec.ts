import { expect, it } from 'vitest';
import { BOARD } from '../games/shuffleboard/board';
import { follow, framing } from './camera';
import { arrive, sitDown, sits, step, type Guest } from './guest';
import {
	atHallExit,
	fromBoard,
	HALL,
	HALL_ENTRANCE,
	HALL_GROUND,
	HALL_PLACES,
	HALL_SEATS,
	onBoard,
	TABLE,
} from './hallplan';
import { isWalkable, pathToSeat } from './nav';

const seated = (id: string): Guest => {
	const seat = HALL_SEATS.find((s) => s.id === id);
	if (!seat) throw new Error(`no seat ${id}`);
	let guest = sitDown(arrive(HALL_GROUND), seat);
	for (let t = 0; t < 20; t += 1 / 30) guest = step(guest, 1 / 30);
	return guest;
};

it('lets an arriving guest reach every seat', () => {
	expect(isWalkable(HALL_ENTRANCE, HALL_GROUND)).toBe(true);
	expect(atHallExit(HALL_ENTRANCE)).toBe(false);
	for (const seat of HALL_SEATS) {
		const end = pathToSeat(HALL_ENTRANCE, seat, HALL_GROUND).at(-1);
		expect(end, seat.id).toBeDefined();
		if (end) expect(Math.hypot(end.x - seat.x, end.z - seat.z), seat.id).toBeLessThan(0.6);
	}
	expect(new Set(HALL_SEATS.map((s) => s.place))).toEqual(new Set(HALL_PLACES));
	expect(new Set(HALL_SEATS.map((s) => s.id)).size).toBe(HALL_SEATS.length);
});

it('keeps two to six places at every table', () => {
	for (const table of new Set(HALL_SEATS.map((s) => s.table)))
		if (table) {
			const places = HALL_SEATS.filter((s) => s.table === table).length;
			expect(places, table).toBeGreaterThanOrEqual(2);
			expect(places, table).toBeLessThanOrEqual(6);
		}
});

it('plays the shuffleboard standing, and watches it from a stool', () => {
	const player = seated('shuffleboard-1');
	expect(player.mode).toBe('sitting');
	expect(sits(player)).toBe(false);
	expect(sits(seated('shuffleboard-5'))).toBe(true);
});

it('looks down on the whole board from every place at it, on a narrow phone', () => {
	for (const id of ['shuffleboard-1', 'shuffleboard-4', 'shuffleboard-6']) {
		const guest = seated(id);
		let cam = framing(arrive(HALL_GROUND));
		for (let t = 0; t < 12; t += 1 / 30) cam = follow(cam, guest, 1 / 30, false);
		expect(Math.abs(cam.x)).toBeLessThan(HALL.x);
		expect(cam.y).toBeLessThan(HALL.h);
		const f = [cam.tx - cam.x, cam.ty - cam.y, cam.tz - cam.z] as const;
		const pitch = Math.atan2(-f[1], Math.hypot(f[0], f[2]));
		for (const x of [-BOARD.w / 2, BOARD.w / 2])
			for (const y of [0, BOARD.l]) {
				const p = onBoard(x, y);
				const ahead = p.x - cam.x;
				const down = cam.y - TABLE.top;
				const depth = ahead * Math.cos(pitch) + down * Math.sin(pitch);
				const up = ahead * Math.sin(pitch) - down * Math.cos(pitch);
				// the view is 55° high and, on a phone held upright, less than half as wide
				const half = Math.tan((55 * Math.PI) / 360);
				expect(Math.abs(up / depth), `${id} y ${String(y)}`).toBeLessThan(half * 0.85);
				expect(Math.abs((p.z - cam.z) / depth), `${id} x ${String(x)}`).toBeLessThan(half * 0.45);
			}
	}
});

it('counts the same spot on the board both ways', () => {
	const p = fromBoard(onBoard(0.2, 1.7));
	expect(p.x).toBeCloseTo(0.2, 9);
	expect(p.y).toBeCloseTo(1.7, 9);
});
