// Air hockey on one guest's phone (ADR 0013). The player's own half is decided here, at once: its mallet, its hits and
// whether the puck went into its goal. What happens in the other half is heard from the room a moment later, so the puck
// is shown a little slower over there: by as much as the way to the other phone and back takes. Pure: the time is passed
// in, and everything inside is seen from the player's own end (its goal at y 0), whichever side it plays.
import { readPoint, readPuck, wirePoint, wirePuck, type Live } from './live.js';
import type { RinkPicture } from './picture.js';
import {
	drawn,
	glide,
	guardOf,
	HALF,
	RATE,
	scoredOn,
	servedTo,
	strike,
	turned,
	within,
	type Point,
	type Puck,
	type Side,
} from './rink.js';
import type { AirHockeyView } from './rules.js';

const STEP_MS = 1000 / RATE;
/** After a longer pause than this (a hidden page) the picture goes on from where it was. */
const LONGEST_MS = 250;
/** The pace of what is told: hits (a few may come closer, when the puck has just left the mallet), the mallet while it
 * moves, and a sign of life while the puck is loose. */
const HIT_MS = 125;
const SPARE_HITS = 4;
const LEFT_MS = 20;
const MALLET_MS = 200;
const ALIVE_MS = 1000;
/** The puck is held back over there from the middle line to about where the other's mallet meets it (metres), but
 * never to less than a share of its pace. */
const MEETS = 0.55;
const SLOWEST = 0.3;
const MOST_LAG = 400;
const WATCHED_LAG = 100;
/** Metres per second with the arrow keys. */
const KEYS = 1.7;
/** Milliseconds for a correction, and for the other mallet, to come most of the way. */
const BLEND_MS = 60;
/** How long the puck is out of sight after a goal in practice. */
const AGAIN_MS = 700;

const turnedPuck = (p: Puck): Puck => ({ ...turned(p), vx: -p.vx, vy: -p.vy });
const near = (a: Point, b: Point): boolean => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < 1e-4;

export interface DuelOptions {
	/** Which end the guest is at; null for one who only watches. */
	readonly side: Side | null;
	readonly say: (live: Live) => void;
}

export class Duel {
	readonly #side: Side | null;
	readonly #say: (live: Live) => void;
	#view: AirHockeyView | null = null;
	/** The other player's line is down. */
	#paused = false;
	#now: number | null = null;
	#owed = 0;

	#puck: Puck = servedTo(0);
	#mallets: [Point, Point] = [guardOf(0), guardOf(1)];
	/** Where the finger wants the own mallet, and where the others were last said to be. */
	#goals: [Point, Point] = [guardOf(0), guardOf(1)];
	#keys: Point = { x: 0, y: 0 };
	/** How far the puck is shown from where it is, after a correction. */
	#off: Point = { x: 0, y: 0 };
	/** The puck waits in a goal for the room's word. */
	#gone = false;
	#againAt = 0;
	/** Milliseconds the puck is still to be held back over there. */
	#hold = 0;
	#pace = 1;
	#credit = 0;

	/** The latest hit heard of. */
	#on = 0;
	/** A hit not told yet. */
	#hit: Puck | null = null;
	/** Whether anyone has hit the puck in this rally. */
	#loose = false;
	#k = 0;
	#heard = { k: 0, at: 0 };
	#hitAt = -Infinity;
	/** Hits that may be told now, and when the mallet last touched the puck. */
	#spare = SPARE_HITS;
	#touchedAt = 0;
	/** The own goal has been told. */
	#toldGoal = false;
	#toldAt = -Infinity;
	#toldMallet: Point = guardOf(0);
	readonly #sent = new Map<number, number>();
	#ways: number[] = [];
	#picture: RinkPicture | null = null;

	constructor({ side, say }: DuelOptions) {
		this.#side = side;
		this.#say = say;
	}

	/** How it stands, or null while no match is on: then a player practises. */
	show(view: AirHockeyView | null, paused = false): void {
		const before = this.#view;
		this.#view = view;
		this.#paused = paused;
		if (view?.rally === before?.rally) return;
		this.#lay(view ? (view.serve === (this.#side ?? 0) ? 0 : 1) : 0);
		if (before) return;
		// a new match: the counts begin again with it
		this.#on = 0;
		this.#sent.clear();
		this.#ways = [];
		this.#heard = { k: 0, at: 0 };
	}

	/** Something a player told. `n` is the latest hit the room has taken. */
	hear(by: Side, n: number, live: Live, now: number): void {
		if (this.#view?.rally !== live.rally) return;
		this.#advance(now);
		const mine = by === this.#side || (this.#side === null && by === 0) ? 0 : 1;
		this.#goals[mine] = this.#own(readPoint(live.at));
		if (this.#side !== null) {
			const sent = this.#sent.get(live.saw);
			if (sent !== undefined && live.saw > this.#k - 16)
				this.#ways = [...this.#ways.slice(-7), Math.min(MOST_LAG, Math.max(0, now - sent - live.held))];
			this.#heard = { k: live.k, at: now };
		}
		if (!live.puck) return;
		const was = this.#shown();
		const puck = readPuck(live.puck);
		this.#puck = this.#side === 1 ? turnedPuck(puck) : puck;
		this.#off = { x: was.x - this.#puck.x, y: was.y - this.#puck.y };
		this.#gone = false;
		this.#loose = true;
		this.#hold = 0;
		this.#hit = null;
		this.#on = n;
	}

	/** Where the finger is, on the table. */
	aim(at: Point): void {
		if (this.#side === null) return;
		this.#goals[0] = within(0, this.#own(at));
	}

	/** The arrow keys held, as seen from the player's end: −1, 0 or 1 each way. */
	steer(x: number, y: number): void {
		this.#keys = { x, y };
	}

	/** The table as it looks now, in the table's own terms; the same object while nothing moves. */
	picture(now: number): RinkPicture {
		this.#advance(now);
		const seen = (p: Point): Point => (this.#side === 1 ? turned(p) : p);
		const puck = seen(this.#shown());
		const [a, b] = this.#mallets.map(seen);
		const mallets: [Point, Point] = this.#side === 1 ? [b, a] : [a, b];
		const wall = this.#practises;
		const last = this.#picture;
		if (
			last?.gone === this.#gone &&
			last.wall === wall &&
			near(last.puck, puck) &&
			near(last.mallets[0], mallets[0]) &&
			near(last.mallets[1], mallets[1])
		)
			return last;
		return (this.#picture = { puck, gone: this.#gone, mallets, wall });
	}

	get #practises(): boolean {
		return this.#view === null && this.#side !== null;
	}

	#own(p: Point): Point {
		return this.#side === 1 ? turned(p) : p;
	}

	#shown(): Point {
		return { x: this.#puck.x + this.#off.x, y: this.#puck.y + this.#off.y };
	}

	/** Lays the puck out for one's own side (0) or the other. */
	#lay(side: Side): void {
		this.#puck = servedTo(side);
		this.#off = { x: 0, y: 0 };
		this.#gone = false;
		this.#loose = false;
		this.#hold = 0;
		this.#hit = null;
		this.#againAt = 0;
	}

	#advance(now: number): void {
		const passed = Math.min(LONGEST_MS, Math.max(0, now - (this.#now ?? now)));
		this.#now = Math.max(now, this.#now ?? now);
		const k = Math.exp(-passed / BLEND_MS);
		this.#off = { x: this.#off.x * k, y: this.#off.y * k };
		for (const i of this.#side === null ? [0, 1] : [1]) {
			const [m, g] = [this.#mallets[i], this.#goals[i]];
			this.#mallets[i] = { x: g.x + (m.x - g.x) * k, y: g.y + (m.y - g.y) * k };
		}
		this.#owed += passed;
		while (this.#owed >= STEP_MS) {
			this.#owed -= STEP_MS;
			this.#step();
		}
		if (this.#gone && this.#practises) {
			this.#againAt ||= now + AGAIN_MS;
			if (now >= this.#againAt) this.#lay(0);
		}
		this.#spare = Math.min(SPARE_HITS, this.#spare + passed / HIT_MS);
		if (this.#view && this.#side !== null && !this.#paused) this.#tell(now);
	}

	#step(): void {
		const before = this.#puck;
		if (!this.#gone && !this.#paused && this.#paces(before)) this.#puck = glide(before, this.#practises);
		if (this.#side !== null) this.#draw();
		if (scoredOn(this.#puck) !== null) this.#gone = true;
		// into the other half, or while watching into either: from here on it waits for word
		const over = this.#puck.y > HALF;
		if (over !== before.y > HALF && !this.#practises) this.#holdBack(over || this.#side === null ? this.#way() : 0);
	}

	/** Shows the puck later by `ms` by the time it is met over there. */
	#holdBack(ms: number): void {
		const { vy } = this.#puck;
		const takes = (MEETS / Math.max(Math.abs(vy), 0.1)) * 1000;
		this.#hold = ms;
		this.#pace = Math.max(SLOWEST, takes / (takes + ms));
	}

	/** Whether the puck moves this step. */
	#paces(p: Puck): boolean {
		if (this.#hold <= 0 || (this.#side !== null && p.y <= HALF)) return true;
		this.#hold -= STEP_MS * (1 - this.#pace);
		this.#credit += this.#pace;
		if (this.#credit < 1) return false;
		this.#credit -= 1;
		return true;
	}

	/** The own mallet follows the finger, and hits the puck in the own half. */
	#draw(): void {
		if (this.#keys.x !== 0 || this.#keys.y !== 0) {
			const long = Math.hypot(this.#keys.x, this.#keys.y) * RATE;
			const at = this.#goals[0];
			this.#goals[0] = within(0, {
				x: at.x + (this.#keys.x * KEYS) / long,
				y: at.y + (this.#keys.y * KEYS) / long,
			});
		}
		const from = this.#mallets[0];
		const to = within(0, drawn(from, this.#goals[0]));
		this.#mallets[0] = to;
		if (this.#gone || this.#paused || this.#puck.y > HALF) return;
		const struck = strike(this.#puck, from, to);
		if (!struck) return;
		this.#puck = struck.puck;
		this.#mallets[0] = struck.mallet;
		this.#loose = true;
		this.#touchedAt = this.#now ?? 0;
		if (this.#view) this.#hit = struck.puck;
	}

	/** The way to the other phone and back, in milliseconds: the middle one of the latest. */
	#way(): number {
		if (this.#side === null || this.#ways.length === 0) return WATCHED_LAG;
		return this.#ways.toSorted((a, b) => a - b)[Math.floor(this.#ways.length / 2)];
	}

	#tell(now: number): void {
		const [mallet] = this.#mallets;
		if (this.#gone) {
			// one's own goal is said at once; the other's is the other's to say, or the room's to call
			if (scoredOn(this.#puck) === 0) {
				if (this.#toldGoal && now - this.#toldAt < ALIVE_MS) return;
				if (this.#hit) this.#send(now, this.#hit, false);
				this.#hit = null;
				this.#send(now, null, true);
				this.#toldGoal = true;
				return;
			}
		} else this.#toldGoal = false;
		const due = now - this.#hitAt >= HIT_MS || now - this.#touchedAt >= LEFT_MS;
		if (this.#hit && due && this.#spare >= 1) {
			this.#spare--;
			// what has happened since is told with it, as long as the puck is still this side
			const puck = this.#puck.y <= HALF && !this.#gone ? this.#puck : this.#hit;
			const same = puck === this.#puck;
			this.#hitAt = now;
			const told = this.#send(now, puck, false);
			// both go on from the same whole millimetres
			if (same && told) this.#puck = told;
			this.#hit = null;
			return;
		}
		const since = now - this.#toldAt;
		const moved = Math.abs(mallet.x - this.#toldMallet.x) + Math.abs(mallet.y - this.#toldMallet.y) > 0.008;
		if ((moved && since >= MALLET_MS) || (this.#loose && since >= ALIVE_MS)) this.#send(now, null, false);
	}

	/** Tells the room; returns the puck as it was told. */
	#send(now: number, puck: Puck | null, goal: boolean): Puck | null {
		const turn = this.#side === 1;
		const wire = puck && wirePuck(turn ? turnedPuck(puck) : puck);
		const [mallet] = this.#mallets;
		this.#k++;
		this.#sent.set(this.#k, now);
		this.#sent.delete(this.#k - 32);
		this.#toldAt = now;
		this.#toldMallet = mallet;
		this.#say({
			rally: this.#view?.rally ?? 0,
			k: this.#k,
			saw: this.#heard.k,
			held: this.#heard.k > 0 ? Math.round(now - this.#heard.at) : 0,
			at: wirePoint(this.#own(mallet)),
			on: this.#on,
			puck: wire,
			goal,
		});
		if (!wire) return null;
		const told = readPuck(wire);
		return turn ? turnedPuck(told) : told;
	}
}
