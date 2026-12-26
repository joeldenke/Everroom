import { describe, expect, it } from 'vitest';
import { Duel } from './duel.js';
import type { Live } from './live.js';
import { referee, type Flight } from './referee.js';
import { HALF, MALLET, PUCK, RINK, type Side } from './rink.js';
import { airhockey, type AirHockeyState } from './rules.js';

const FRAME = 1000 / 60;
/** Two phones and the room between them, each `way` ms from it, and one who watches. */
function match(way: number, serve: Side = 0) {
	let now = 0;
	let state: AirHockeyState = { ...airhockey.setup([1, 2], () => 0), serve };
	let flight: Flight | null = null;
	const post: { at: number; act: () => void }[] = [];
	const later = (act: () => void): void => void post.push({ at: now + way, act });
	const told: { side: Side; live: Live; at: number }[] = [];
	const refused: Live[] = [];
	const all = (): Duel[] => [...players, watcher];
	const say = (side: Side) => (live: Live) => {
		told.push({ side, live, at: now });
		later(() => {
			const ruling = referee(flight, state, side, live, now);
			({ flight } = ruling);
			const passed = ruling.live;
			if (live.puck && passed && !passed.puck) refused.push(live);
			const n = flight?.n ?? live.on;
			if (passed)
				for (const d of all().filter((_, i) => i !== side)) {
					later(() => {
						d.hear(side, n, passed, now);
					});
				}
			if (!ruling.call) return;
			({ state } = airhockey.apply(state, 0, ruling.call, () => 0));
			const view = airhockey.view(state, null);
			for (const d of all())
				later(() => {
					d.show(view);
				});
		});
	};
	const players = [new Duel({ side: 0, say: say(0) }), new Duel({ side: 1, say: say(1) })] as const;
	const watcher = new Duel({ side: null, say: () => undefined });
	for (const d of all()) d.show(airhockey.view(state, null));
	return {
		players,
		watcher,
		told,
		refused,
		points: () => state.points,
		run(ms: number, each: (now: number) => void = () => undefined): void {
			for (const end = now + ms; now < end;) {
				now += FRAME;
				for (const p of post.splice(0).sort((a, b) => a.at - b.at))
					if (p.at <= now) p.act();
					else post.push(p);
				each(now);
				for (const d of all()) d.picture(now);
			}
		},
		at: (d: Duel) => d.picture(now),
	};
}
/** A player who keeps between the puck and its goal, and strikes when it comes near. */
const defend = (d: Duel, side: Side, now: number): void => {
	const { puck } = d.picture(now);
	const deep = side === 0 ? puck.y : RINK.l - puck.y;
	const y = deep < 0.55 ? deep - 0.02 : 0.2;
	d.aim({ x: puck.x * (deep < 0.55 ? 1 : 0.8), y: side === 0 ? y : RINK.l - y });
};

describe('a duel', () => {
	it('answers the finger at once, and tells the first hit in the same moment', () => {
		const g = match(80);
		g.players[0].aim({ x: 0, y: 0.7 });
		g.run(200);
		expect(g.at(g.players[0]).puck.y).toBeGreaterThan(RINK.spot + 0.05);
		const first = g.told.find((t) => t.live.puck);
		expect(first?.at).toBeLessThan(200);
	});

	it.each([0, 20, 60, 120])('keeps both phones and the room agreed for a whole match, %i ms away', (way) => {
		const g = match(way);
		g.run(60_000, (now) => {
			if (Math.max(...g.points()) >= 7) return;
			defend(g.players[0], 0, now);
			defend(g.players[1], 1, now);
		});
		const hits = g.told.filter((t) => t.live.puck);
		expect(hits.length).toBeGreaterThan(30);
		expect(new Set(hits.map((h) => h.side)).size).toBe(2);
		// a hit is refused only when both went for a puck on the middle line
		expect(g.refused.length).toBeLessThan(hits.length * 0.1);
	});

	it('lets the shooter wait for the goal, then counts it once', () => {
		const g = match(60);
		g.players[1].aim({ x: 0.4, y: RINK.l - 0.1 });
		g.run(300);
		g.players[0].aim({ x: 0, y: 0.8 });
		g.run(3000);
		expect(g.points()).toEqual([1, 0]);
		// the puck is now with the one who let it in, on every phone
		for (const d of [...g.players, g.watcher]) expect(g.at(d).puck.y).toBeCloseTo(RINK.l - RINK.spot, 6);
	});

	it('shows the save where the other made it, without a leap, on a slow line', () => {
		// a fifth of a second there and back
		const g = match(50);
		// messages first, so that the way is known
		g.run(2500, (now) => {
			g.players[0].aim({ x: 0.3 + 0.05 * Math.sin(now / 100), y: 0.1 });
			g.players[1].aim({ x: 0.05 * Math.sin(now / 100), y: RINK.l - 0.25 });
		});
		g.players[1].aim({ x: 0, y: RINK.l - 0.25 });
		g.players[0].aim({ x: 0, y: 0.1 });
		g.run(400);
		g.players[0].aim({ x: 0, y: 0.75 });
		let most = 0;
		let last = g.at(g.players[0]).puck;
		g.run(1800, () => {
			const { puck } = g.at(g.players[0]);
			most = Math.max(most, Math.hypot(puck.x - last.x, puck.y - last.y));
			last = puck;
		});
		expect(g.told.some((t) => t.side === 1 && t.live.puck)).toBe(true);
		// the fastest puck moves 0.043 a frame by itself: never more than twice that
		expect(most).toBeLessThan(0.087);
	});

	it('stays within the pace the room allows, also when the puck is worried in a corner', () => {
		const g = match(30);
		g.run(20_000, (now) => {
			const d = g.players[0];
			const { puck } = d.picture(now);
			d.aim({ x: puck.x + 0.1 * Math.sin(now / 40), y: Math.min(puck.y, 0.4) + 0.05 * Math.cos(now / 30) });
		});
		const mine = g.told.filter((t) => t.side === 0);
		for (const t of mine) expect(mine.filter((o) => o.at >= t.at && o.at < t.at + 10_000).length).toBeLessThan(95);
	});

	it('says nothing while the puck lies still and nobody moves', () => {
		const g = match(30);
		g.run(5000);
		expect(g.told).toEqual([]);
		const { watcher } = g;
		expect(g.at(watcher)).toBe(g.at(watcher));
	});

	it('stops while the other player’s line is down', () => {
		const g = match(30);
		g.players[0].aim({ x: 0, y: 0.7 });
		g.run(300);
		const view = airhockey.view({ ...airhockey.setup([1, 2], () => 0), rally: 2 }, null);
		g.players[0].show(view, true);
		const said = g.told.filter((t) => t.side === 0).length;
		g.run(1000);
		expect(g.told.filter((t) => t.side === 0)).toHaveLength(said);
		expect(g.at(g.players[0]).puck.y).toBe(RINK.spot);
	});
});

describe('practice', () => {
	const alone = (side: Side) => new Duel({ side, say: () => expect.fail('nobody is told') });
	it.each([0, 1] as const)('keeps the puck on side %i’s half, behind the board', (side) => {
		const d = alone(side);
		for (let now = 0; now < 8000; now += FRAME) {
			const { puck, wall } = d.picture(now);
			expect(wall).toBe(true);
			const y = side === 0 ? puck.y : RINK.l - puck.y;
			expect(y).toBeLessThanOrEqual(HALF - PUCK + 1e-9);
			const at = y < 0.6 ? { x: puck.x, y: y - 0.02 } : { x: 0, y: 0.15 };
			d.aim(side === 0 ? at : { x: at.x, y: RINK.l - at.y });
		}
	});
	it('lays the puck out again after a goal', () => {
		const d = alone(0);
		d.picture(0);
		// from above the puck, down into the own goal
		d.aim({ x: 0.3, y: 0.8 });
		for (let now = 0; now < 1000; now += FRAME) d.picture(now);
		d.aim({ x: 0, y: 0.8 });
		for (let now = 1000; now < 2000; now += FRAME) d.picture(now);
		d.aim({ x: 0, y: 0.1 });
		let gone = false;
		for (let now = 2000; now < 6000; now += FRAME) gone ||= d.picture(now).gone;
		expect(gone).toBe(true);
	});
	it('moves with the arrow keys, no further than its half', () => {
		const d = alone(0);
		d.picture(0);
		d.steer(1, 1);
		for (let now = 0; now < 3000; now += FRAME) d.picture(now);
		const [m] = d.picture(3000).mallets;
		expect(m.x).toBeCloseTo(RINK.w / 2 - MALLET, 2);
		expect(m.y).toBeCloseTo(HALF - MALLET, 2);
	});
});
