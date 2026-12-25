import { describe, expect, it } from 'vitest';
import { BOARD, film, isShot, MAX_POWER, PUCK, shoot, worth, type Puck, type Shot } from './board';

const shot = (power: number, dir = 0, at = 0): Shot => ({ at, dir, power });

describe('a shot', () => {
	it('glides further the harder it is, straight ahead', () => {
		const [soft] = shoot([], 0, shot(400));
		const [hard] = shoot([], 0, shot(700));
		expect(soft.x).toBe(0);
		expect(soft.y).toBeGreaterThan(BOARD.one);
		expect(hard.y).toBeGreaterThan(soft.y + 0.5);
	});

	it('is taken off when it is too short, and falls off the far end or a side', () => {
		expect(shoot([], 0, shot(100))).toEqual([]);
		expect(shoot([], 0, shot(MAX_POWER))).toEqual([]);
		expect(shoot([], 0, shot(800, 160, 100))).toEqual([]);
	});

	it('can reach every zone', () => {
		const seen = new Set<number>();
		for (let p = 1; p <= MAX_POWER; p += 5) for (const puck of shoot([], 0, shot(p))) seen.add(worth(puck));
		expect(seen).toEqual(new Set([1, 2, 3]));
	});

	it('knocks another puck on, and stays behind itself', () => {
		const other: Puck = { side: 1, x: 0, y: 2 };
		const after = shoot([other], 0, shot(650));
		const [theirs, mine] = after;
		expect(theirs.side).toBe(1);
		expect(theirs.y).toBeGreaterThan(2.3);
		expect(mine.y).toBeLessThan(theirs.y);
	});

	it('never leaves two pucks inside each other', () => {
		let pucks: Puck[] = [];
		for (let i = 0; i < 12; i++) pucks = shoot(pucks, i % 3, shot(480 + ((i * 37) % 200), ((i * 53) % 90) - 45));
		expect(pucks.length).toBeGreaterThan(3);
		for (const [i, a] of pucks.entries())
			for (const b of pucks.slice(i + 1))
				expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(2 * PUCK - 0.004);
	});

	it('ends in the pictures where the room says it ends', () => {
		const before: Puck[] = [
			{ side: 1, x: 0.05, y: 2.2 },
			{ side: 0, x: -0.1, y: 2.9 },
		];
		const s = shot(760, 12, -20);
		const last = film(before, 0, s).at(-1) ?? [];
		const left = last.filter((p) => p.drop === 0 && p.y >= BOARD.one);
		const rest = shoot(before, 0, s);
		expect(left).toHaveLength(rest.length);
		for (const [i, p] of rest.entries()) {
			expect(left[i].x).toBeCloseTo(p.x, 3);
			expect(left[i].y).toBeCloseTo(p.y, 3);
		}
	});

	// a recorded round: if this changes, browsers with an older page see other shots than the room (raise PROTOCOL)
	it('ends the same, to the tenth of a millimetre, as when it was recorded', () => {
		const shots = [shot(610, 8, -30), shot(640, -12, 40), shot(700, 3, -10), shot(655, 0, 5), shot(720, -20, 60)];
		let pucks: Puck[] = [];
		for (const [i, s] of shots.entries()) pucks = shoot(pucks, i % 2, s);
		expect(pucks).toMatchInlineSnapshot(`
			[
			  {
			    "side": 0,
			    "x": -0.19,
			    "y": 2.918,
			  },
			  {
			    "side": 1,
			    "x": 0.1216,
			    "y": 2.901,
			  },
			  {
			    "side": 0,
			    "x": -0.1194,
			    "y": 2.8228,
			  },
			  {
			    "side": 1,
			    "x": 0.0006,
			    "y": 2.4049,
			  },
			  {
			    "side": 0,
			    "x": 0.2458,
			    "y": 2.6084,
			  },
			]
		`);
	});
});

it('uses nothing in a step that browsers round differently', async () => {
	const { readFileSync } = await import('node:fs');
	const source = readFileSync(new URL('./board.ts', import.meta.url), 'utf8');
	const used = new Set([...source.matchAll(/Math\.(\w+)/g)].map((m) => m[1]));
	expect([...used].sort()).toEqual(['min', 'round', 'sqrt']);
	expect(source).not.toMatch(/\w \*\* |Date|performance/);
});

it('takes only whole numbers within reach', () => {
	expect(isShot({ at: 0, dir: 0, power: 1 })).toBe(true);
	for (const bad of [
		{ at: 0, dir: 0, power: 0 },
		{ at: 0, dir: 0, power: 1001 },
		{ at: 0.5, dir: 0, power: 10 },
		{ at: 101, dir: 0, power: 10 },
		{ at: 0, dir: 161, power: 10 },
		{ at: 0, dir: null, power: 10 },
	])
		expect(isShot(bad)).toBe(false);
});
