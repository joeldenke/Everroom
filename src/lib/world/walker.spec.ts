import { describe, expect, it } from 'vitest';
import { CAFE_GROUND } from './ground.js';
import { arrive, sitDown, step, walkTo } from './guest.js';
import { ENTRANCE, SEATS } from './layout.js';
import { isWalkable } from './nav.js';
import { catchUp, createReins, heed, meet, spotOf, tick, type Walker } from './walker.js';

const from = [ENTRANCE.x, ENTRANCE.z, ENTRANCE.ry] as const;
const seat = SEATS[0];
const run = (w: Walker, seconds: number): Walker => {
	for (let t = 0; t < seconds; t += 1 / 60) w = tick(w, 1 / 60);
	return w;
};
const drawn = (w: Walker) => ({ x: w.guest.x + w.glide.x, z: w.guest.z + w.glide.z });

it('ends in the chair the guest chose, whether seen from the start or met later', () => {
	const move = { do: 'sit', from, seat: seat.id } as const;
	const seen = run(heed(meet(CAFE_GROUND, { do: 'be', from }, 0), move), 30);
	const met = meet(CAFE_GROUND, move, 30_000);
	for (const w of [seen, met]) {
		expect(w.guest.mode).toBe('sitting');
		expect(w.guest.x).toBeCloseTo(seat.x, 3);
		expect(w.guest.z).toBeCloseTo(seat.z, 3);
	}
});

it('is as far along a walk as the guest itself', () => {
	const move = { do: 'sit', from, seat: seat.id } as const;
	let own = sitDown(arrive(CAFE_GROUND), seat);
	for (let t = 0; t < 1.5; t += 0.05) own = step(own, 0.05);
	const met = meet(CAFE_GROUND, move, 1500);
	expect(Math.hypot(met.guest.x - own.x, met.guest.z - own.z)).toBeLessThan(0.1);
});

describe('corrections', () => {
	it('glide: the guest is drawn where it was, then comes to where it is', () => {
		const w = meet(CAFE_GROUND, { do: 'be', from }, 0);
		const at = [from[0] + 0.3, from[1] - 0.2, 0] as const;
		const next = heed(w, { do: 'be', from: at });
		expect(drawn(next).x).toBeCloseTo(from[0], 5);
		const later = run(next, 2);
		expect(drawn(later).x).toBeCloseTo(at[0], 2);
		expect(later.glide).toEqual({ x: 0, z: 0 });
	});

	it('do not glide right across the room', () => {
		const w = heed(meet(CAFE_GROUND, { do: 'be', from }, 0), { do: 'be', from: [-4, -2, 0] });
		expect(w.glide).toEqual({ x: 0, z: 0 });
	});
});

it('keeps walking by stick until told to stop, and never through the furniture', () => {
	let w = heed(meet(CAFE_GROUND, { do: 'be', from }, 0), { do: 'steer', from, dir: [-0.6, -0.8] });
	for (let i = 0; i < 600; i++) {
		w = tick(w, 1 / 60);
		expect(isWalkable(w.guest, CAFE_GROUND)).toBe(true);
	}
	expect(w.guest.walked).toBeGreaterThan(1);
	const stopped = run(heed(w, { do: 'be', from: spotOf(w.guest) }), 1);
	expect(tick(stopped, 1 / 60)).toBe(stopped);
});

it('gets up from the chair before walking on', () => {
	const seated = meet(CAFE_GROUND, { do: 'sit', from, seat: seat.id }, 60_000);
	const up = heed(seated, { do: 'go', from: spotOf(seated.guest), to: [from[0], from[1]] });
	expect(up.guest.mode).toBe('standingUp');
	expect(catchUp(up, 60).guest.mode).toBe('standing');
});

it('tells where a guest set off: where it began to sit down, when it sits', () => {
	const seated = meet(CAFE_GROUND, { do: 'sit', from, seat: seat.id }, 60_000).guest;
	const [x, z] = spotOf(seated);
	expect(x).toBeCloseTo(seated.from.x, 2);
	expect(z).toBeCloseTo(seated.from.z, 2);
	const walking = step(walkTo(arrive(CAFE_GROUND), { x: 0, z: 0 }), 0.5);
	expect(spotOf(walking)[0]).toBeCloseTo(walking.x, 2);
});

it('tells the room of a new direction at most four times a second, and at once when the stick is let go', () => {
	const reins = createReins();
	const guest = arrive(CAFE_GROUND);
	let told = 0;
	for (let ms = 0; ms < 1000; ms += 16) {
		const a = ms / 200;
		if (reins(guest, { x: Math.sin(a), z: Math.cos(a) }, ms)) told++;
	}
	expect(told).toBe(4);
	expect(reins(guest, null, 1001)).toMatchObject({ do: 'be' });
	expect(reins(guest, null, 1017)).toBeNull();
	expect(reins(guest, { x: 0, z: 1 }, 1020)).toMatchObject({ do: 'steer', dir: [0, 1] });
	expect(reins(guest, { x: 0.01, z: 1 }, 5000)).toBeNull();
});
