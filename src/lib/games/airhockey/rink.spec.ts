import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import {
	drawn,
	FASTEST,
	glide,
	HALF,
	MALLET,
	PUCK,
	RATE,
	RINK,
	scoredOn,
	servedTo,
	strike,
	turned,
	within,
	type Puck,
} from './rink.js';

const run = (p: Puck, seconds: number, walled = false): Puck => {
	for (let i = 0; i < seconds * RATE && scoredOn(p) === null; i++) p = glide(p, walled);
	return p;
};
const speed = (p: Puck): number => Math.hypot(p.vx, p.vy);

it('uses only arithmetic that is rounded the same everywhere', () => {
	const source = readFileSync(new URL('./rink.ts', import.meta.url), 'utf8');
	const used = new Set([...source.matchAll(/Math\.(\w+)/g)].map((m) => m[1]));
	expect([...used].sort()).toEqual(['abs', 'max', 'min', 'sqrt']);
});

it('ends a recorded glide at exactly the same spot', () => {
	expect(run({ x: 0.1, y: 0.3, vx: 1.7, vy: 1.1 }, 3)).toMatchInlineSnapshot(`
		{
		  "vx": -0.5851750812195798,
		  "vy": -0.46746012297860307,
		  "x": -0.3253871170446578,
		  "y": 1.1716552626062593,
		}
	`);
});

it('keeps the puck on the table except through a goal', () => {
	for (let k = 0; k < 400; k++) {
		let p: Puck = { x: 0, y: HALF, vx: Math.sin(k) * FASTEST, vy: Math.cos(k) * FASTEST };
		// every step is measured, and the furthest out checked: an expect per step takes seconds
		let widest = 0;
		let widestInGoal = 0;
		for (let i = 0; i < 10 * RATE && scoredOn(p) === null; i++) {
			p = glide(p);
			widest = Math.max(widest, Math.abs(p.x));
			if (p.y < PUCK || p.y > RINK.l - PUCK) widestInGoal = Math.max(widestInGoal, Math.abs(p.x));
		}
		expect(widest).toBeLessThanOrEqual(RINK.w / 2 - PUCK);
		expect(widestInGoal).toBeLessThan(RINK.goal / 2);
	}
});

it('scores straight into a goal, and bounces beside it', () => {
	expect(scoredOn(run({ ...servedTo(1), vy: -2 }, 3))).toBe(0);
	expect(scoredOn(run({ ...servedTo(0), vy: 2 }, 3))).toBe(1);
	expect(scoredOn(run({ x: 0.4, y: 0.5, vx: 0, vy: -1 }, 2))).toBeNull();
});

it('has a board across the middle for practice', () => {
	let p: Puck = { x: 0, y: 0.5, vx: 0.4, vy: 2 };
	for (let i = 0; i < 2 * RATE; i++) {
		p = glide(p, true);
		expect(p.y).toBeLessThanOrEqual(HALF - PUCK);
	}
});

it('comes to rest in the end', () => {
	expect(speed(run({ x: 0.3, y: HALF, vx: 1, vy: 0 }, 30))).toBe(0);
});

it('sends the puck off the way the mallet pushes it, never faster than the limit', () => {
	const p = servedTo(0);
	const to = { x: 0, y: p.y - PUCK - MALLET + 0.005 };
	const soft = strike(p, { x: 0, y: to.y - 0.002 }, to);
	expect(soft?.puck.vy).toBeGreaterThan(0.3);
	expect(soft?.puck.vx).toBe(0);
	const hard = strike(p, { x: 0, y: to.y - 0.05 }, to);
	expect(hard && speed(hard.puck)).toBeCloseTo(FASTEST, 9);
	expect(strike(p, to, { x: 0, y: 0.2 })).toBeNull();
});

it('stops the mallet at a puck pressed into the corner', () => {
	const p: Puck = { x: RINK.w / 2 - PUCK, y: PUCK, vx: 0, vy: 0 };
	const to = { x: p.x - 0.05, y: p.y + 0.05 };
	const s = strike(p, to, to);
	expect(s).not.toBeNull();
	if (!s) return;
	expect(s.puck.x).toBeLessThanOrEqual(RINK.w / 2 - PUCK);
	expect(Math.hypot(s.puck.x - s.mallet.x, s.puck.y - s.mallet.y)).toBeCloseTo(PUCK + MALLET, 3);
});

it('keeps each mallet in its own half, where it still reaches a puck on the middle line', () => {
	expect(within(0, { x: 9, y: 9 })).toEqual({ x: RINK.w / 2 - MALLET, y: HALF - MALLET });
	expect(turned(within(1, { x: -9, y: -9 }))).toEqual({ x: RINK.w / 2 - MALLET, y: HALF - MALLET });
	const top = within(0, { x: 0, y: 9 });
	expect(strike({ x: 0, y: HALF, vx: 0, vy: 0 }, top, top)).not.toBeNull();
});

it('draws the mallet to the finger without leaping', () => {
	let p = { x: 0, y: 0.2 };
	const goal = { x: 0.3, y: 0.7 };
	for (let i = 0; i < RATE / 4; i++) {
		const next = drawn(p, goal);
		expect(Math.hypot(next.x - p.x, next.y - p.y)).toBeLessThanOrEqual(5 / RATE + 1e-9);
		p = next;
	}
	expect(Math.hypot(p.x - goal.x, p.y - goal.y)).toBeLessThan(0.01);
});
