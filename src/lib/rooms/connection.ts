// The browser's line to a room: opens it, says hello, keeps it alive and opens it again when it breaks.
import { CLOSED, parseRoomSays, PING, write, type GuestSays, type RoomPlace, type RoomSays } from './protocol.js';

/**
 * joining: on the way in for the first time; in: here; back: the line broke, trying again; full, resting (the free
 * tier is used up), elsewhere (the guest is here in another tab) and away (could not be reached) wait for `retry`.
 */
export type LineState = 'joining' | 'in' | 'back' | 'full' | 'resting' | 'elsewhere' | 'away';

const PING_MS = 25_000;
/** No pong for this long: the line is dead although nobody said so. */
const SILENT_MS = 10_000;
/** Waits between tries. After the last one the guest is told the room cannot be reached, and tries go on slowly. */
const WAITS = [500, 1000, 2000, 4000, 8000, 15_000];
const SLOW_MS = 60_000;

export interface LineOptions {
	readonly place: RoomPlace;
	readonly origin: string;
	/** The copy an invitation leads to: tried first, the first time. */
	readonly invited?: number | null;
	/** The copy the guest was in just before its page was loaded again: its place there is held. */
	readonly left?: number | null;
	/** The greeting, made anew each time: the guest may have moved or changed animal since. */
	readonly hello: (again: boolean) => Extract<GuestSays, { t: 'hello' }>;
	readonly onSay: (say: RoomSays) => void;
	readonly onState: (state: LineState) => void;
	readonly open?: (url: string) => WebSocket;
}

export interface Line {
	say(say: GuestSays): void;
	/** Tries again at once: the guest asked, or the page woke up. */
	retry(): void;
	leave(): void;
}

export function openLine(options: LineOptions): Line {
	const { place, onSay } = options;
	const open = options.open ?? ((url) => new WebSocket(url));
	let socket: WebSocket | null = null;
	let state: LineState = 'joining';
	let copy: number | null = null;
	let tries = 0;
	let left = false;
	let next: ReturnType<typeof setTimeout> | undefined;
	let beat: ReturnType<typeof setInterval> | undefined;
	let silence: ReturnType<typeof setTimeout> | undefined;

	const become = (s: LineState): void => {
		if (s === state) return;
		state = s;
		options.onState(s);
	};
	const quiet = (): void => {
		clearInterval(beat);
		clearTimeout(silence);
	};

	const connect = (): void => {
		clearTimeout(next);
		const url = new URL(`/rooms/${place}`, options.origin);
		url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
		const back = copy ?? options.left;
		if (back) url.searchParams.set('copy', String(back));
		else if (options.invited) url.searchParams.set('room', String(options.invited));
		const s = open(url.href);
		socket = s;
		s.onopen = () => {
			s.send(write(options.hello(copy !== null)));
			beat = setInterval(() => {
				s.send(PING);
				clearTimeout(silence);
				silence = setTimeout(() => {
					broken(s, 0);
				}, SILENT_MS);
			}, PING_MS);
		};
		s.onmessage = (e: MessageEvent<unknown>) => {
			if (s !== socket) return;
			clearTimeout(silence);
			const say = typeof e.data === 'string' ? parseRoomSays(e.data, place) : null;
			if (!say) return;
			if (say.t === 'room') {
				copy = say.copy;
				tries = 0;
				become('in');
			}
			onSay(say);
		};
		s.onclose = (e) => {
			broken(s, e.code);
		};
	};

	const broken = (s: WebSocket, code: number): void => {
		if (s !== socket || left) return;
		socket = null;
		quiet();
		s.close();
		if (code === CLOSED.full || code === CLOSED.resting || code === CLOSED.elsewhere) {
			become(code === CLOSED.full ? 'full' : code === CLOSED.resting ? 'resting' : 'elsewhere');
			return;
		}
		const wait = WAITS.at(tries);
		tries++;
		become(wait === undefined ? 'away' : copy === null ? 'joining' : 'back');
		next = setTimeout(connect, wait ?? SLOW_MS);
	};

	connect();
	return {
		say(say) {
			// what is said while the line is down is not kept: the next hello tells where the guest is
			if (state === 'in' && socket?.readyState === 1) socket.send(write(say));
		},
		retry() {
			if (left || socket) return;
			tries = 0;
			become(copy === null ? 'joining' : 'back');
			connect();
		},
		leave() {
			left = true;
			clearTimeout(next);
			quiet();
			socket?.close(CLOSED.left);
			socket = null;
		},
	};
}
