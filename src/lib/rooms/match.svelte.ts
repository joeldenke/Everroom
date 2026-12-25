// The game at the table as one guest's page shows it: what the room says, shot by shot at the pace of the picture, the
// guest's own aim, and free practice while no game is on. The 3D view asks for `picture`; the words come from Score.svelte
// and the action sheet.
import {
	film,
	FRAMES_PER_SECOND,
	MAX_DIR,
	MAX_POWER,
	shoot,
	startOf,
	type Puck,
	type Shot,
} from '../games/shuffleboard/board.js';
import type { BoardPicture } from '../games/shuffleboard/picture.js';
import { PUCKS_EACH, type ShotEvent } from '../games/shuffleboard/rules.js';
import { isIn, onTurn, QUIET_MS, type BoardTable, type BoardAct } from '../games/table.js';
import type { GuestSays, RoomSays, BoardSeen } from './protocol.js';

/** How long the board is left as the shot left it, and after the last shot of a round. */
const HOLD_MS = 350;
const ROUND_MS = 2600;

type BoardSays = Extract<RoomSays, { t: 'board' }>;

export interface MatchOptions {
	readonly say: (say: GuestSays) => void;
	/** Under reduced motion a shot is shown by where it ends. */
	readonly reduced: boolean;
	/** A shot has come to rest, or the table changed, and this is how it is now. */
	readonly onShown: (table: BoardSeen, event: ShotEvent | null, before: BoardSeen) => void;
}

export class Match {
	/** The table as the picture shows it: a shot still gliding has not counted yet. */
	table: BoardSeen = $state.raw({ phase: 'open' });
	/** A shot is gliding. */
	gliding = $state(false);
	/** The guest's next shot: where the puck stands, which way and how hard. */
	aim: Shot = $state.raw({ at: 0, dir: 0, power: 560 });
	/** The guest is drawing back, so the picture shows which way. */
	aiming = $state(false);
	/** The guest's own number in the room. */
	you = $state(0);
	/** Whether the guest has a place at the table. */
	here = $state(false);
	practice: readonly Puck[] = $state.raw([]);

	readonly #options: MatchOptions;
	#thrown = 0;
	#since = performance.now();
	readonly #queue: BoardSays[] = [];
	/** The guest's own shot, shown at once: the room's answer is not shown again. */
	#sent: Shot | null = null;
	/** The own shot has been shown to its end, before the room answered. */
	#waiting = false;
	#film: { readonly frames: ReturnType<typeof film>; readonly from: number } | null = null;
	#timer: ReturnType<typeof setTimeout> | undefined;
	#picture: BoardPicture | null = null;

	constructor(options: MatchOptions) {
		this.#options = options;
	}

	/** The room let the guest in, perhaps again: the table is open unless it says otherwise. */
	enter(you: number): void {
		this.you = you;
		this.#stop();
		this.#show({ t: 'board', at: 'shuffleboard', table: { phase: 'open' }, event: null });
	}

	hear(say: BoardSays): void {
		const mine =
			say.event && this.#sent && 'players' in say.table && say.table.players[say.event.player] === this.you;
		if (mine) {
			this.#sent = null;
			this.#queue.push(say);
			// the picture may be ahead of the room, or still gliding
			if (this.#waiting) this.#next();
			return;
		}
		// an answer without a shot while one's own is out: the room did not take it
		if (this.#sent && !say.event) this.#stop();
		// a game that starts ends the practice
		if (say.table.phase === 'playing' && this.table.phase !== 'playing') this.#stop();
		this.#queue.push(say);
		if (!this.gliding) this.#next();
	}

	/** Whether the guest is in the game, and whose turn it is. */
	get playing(): boolean {
		return this.table.phase === 'playing' && isIn(this.#asTable(), this.you);
	}
	get turn(): number | null {
		return onTurn(this.#asTable());
	}
	/** Whether the guest may shoot now, for points or for practice. */
	get ready(): boolean {
		if (!this.here || this.gliding || this.#sent) return false;
		return this.table.phase === 'playing' ? this.turn === this.you : true;
	}
	/** The colour of the guest's next puck. */
	get side(): number {
		return this.table.phase === 'playing' ? (this.table.state.turn ?? 0) : 0;
	}

	/** Whether the one whose turn it is has been quiet so long that it may be let out. */
	quiet(): boolean {
		return (
			this.table.phase === 'playing' &&
			this.playing &&
			this.turn !== this.you &&
			this.table.ago + performance.now() - this.#since >= QUIET_MS
		);
	}

	act(act: BoardAct): void {
		this.#options.say({ t: 'board', act });
	}

	/** Sets some of the aim, kept within reach. */
	take(aim: Partial<Shot>, drawing = false): void {
		const keep = (v: number, lo: number, hi: number): number => Math.round(Math.min(hi, Math.max(lo, v)));
		const next = { ...this.aim, ...aim };
		this.aim = {
			at: keep(next.at, -100, 100),
			dir: keep(next.dir, -MAX_DIR, MAX_DIR),
			power: keep(next.power, 1, MAX_POWER),
		};
		this.aiming = drawing;
		this.#picture = null;
	}

	/** Draws back no more, without shooting. */
	letBe(): void {
		this.aiming = false;
		this.#picture = null;
	}

	shoot(): void {
		this.letBe();
		if (!this.ready) return;
		const shot = this.aim;
		const { side } = this;
		if (this.table.phase === 'playing') {
			this.#sent = shot;
			this.#options.say({ t: 'play', shot });
			this.#glide(this.table.state.pucks, side, shot, HOLD_MS, () => {
				if (this.#queue.length > 0) this.#next();
				else this.#waiting = true;
			});
			return;
		}
		// practice: four pucks, then a clean board
		const before = this.#thrown % PUCKS_EACH === 0 ? [] : this.practice;
		this.#thrown++;
		this.practice = before;
		const rest = shoot(before, side, shot);
		this.#glide(before, side, shot, HOLD_MS, () => {
			this.practice = rest;
			this.gliding = false;
			this.#picture = null;
			this.#next();
		});
	}

	/** The board as it looks now; the same object as long as nothing changed. */
	picture(now: number): BoardPicture {
		if (this.#film) {
			const { frames, from } = this.#film;
			const i = Math.min(frames.length - 1, Math.max(0, Math.floor(((now - from) / 1000) * FRAMES_PER_SECOND)));
			if (i === frames.length - 1 && this.#picture) return this.#picture;
			const picture: BoardPicture = { pucks: frames[i], next: null, aim: null };
			this.#picture = i === frames.length - 1 ? picture : null;
			return picture;
		}
		if (this.#picture) return this.#picture;
		const { table } = this;
		const on = 'state' in table;
		const pucks = (
			on && !(table.phase === 'over' && this.practice.length > 0) ? table.state.pucks : this.practice
		).map((p) => ({ ...p, drop: 0 }));
		const mine = this.ready;
		const next = mine
			? startOf(this.side, this.aim.at)
			: table.phase === 'playing' && table.state.turn !== null
				? startOf(table.state.turn, 0)
				: null;
		this.#picture = { pucks, next, aim: mine && this.aiming ? this.aim : null };
		return this.#picture;
	}

	/** The guest took a place at the table, or left it. */
	setHere(here: boolean): void {
		if (here === this.here) return;
		this.here = here;
		this.aiming = false;
		if (!here && this.table.phase !== 'playing') {
			this.practice = [];
			this.#thrown = 0;
		}
		this.#picture = null;
	}

	dispose(): void {
		this.#stop();
	}

	#asTable(): BoardTable {
		const { table } = this;
		return 'ago' in table ? { ...table, since: 0 } : table;
	}

	#stop(): void {
		clearTimeout(this.#timer);
		this.#film = null;
		this.gliding = false;
		this.#sent = null;
		this.#waiting = false;
		// what was still to be shown is caught up with at once
		const last = this.#queue.at(-1);
		this.#queue.length = 0;
		if (last) this.#show({ ...last, event: null });
		this.#picture = null;
	}

	#next(): void {
		this.#waiting = false;
		const say = this.#queue.shift();
		if (!say) {
			// nothing more to show: the board as it is, with the next puck, and no longer the shot's last picture
			this.#film = null;
			this.gliding = false;
			this.#picture = null;
			return;
		}
		const { event } = say;
		const done = (): void => {
			this.#show(say);
			this.#next();
		};
		if (!event) {
			done();
			return;
		}
		// a round's last shot stays on the board for a while before it is cleared
		const hold = event.scored ? ROUND_MS : HOLD_MS;
		if ('players' in say.table && say.table.players[event.player] === this.you && this.#film)
			this.#timer = setTimeout(done, hold - HOLD_MS);
		else this.#glide(event.before, event.side, event.shot, hold, done);
	}

	#glide(before: readonly Puck[], side: number, shot: Shot, hold: number, done: () => void): void {
		const all = film(before, side, shot);
		const frames = this.#options.reduced ? all.slice(-1) : all;
		this.gliding = true;
		this.#picture = null;
		this.#film = { frames, from: performance.now() };
		this.#timer = setTimeout(
			() => {
				done();
			},
			(frames.length / FRAMES_PER_SECOND) * 1000 + hold,
		);
	}

	#show(say: BoardSays): void {
		const before = this.table;
		this.#film = null;
		this.#picture = null;
		this.table = say.table;
		this.#since = performance.now();
		if (say.table.phase === 'playing') {
			this.practice = [];
			this.#thrown = 0;
		}
		this.#options.onShown(say.table, say.event, before);
	}
}
