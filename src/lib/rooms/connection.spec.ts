import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openLine, type LineState } from './connection.js';
import { CLOSED, PING, write, type RoomSays } from './protocol.js';

class FakeSocket {
	static all: FakeSocket[] = [];
	readyState = 0;
	sent: string[] = [];
	closedWith: number | undefined;
	onopen: (() => void) | null = null;
	onmessage: ((e: { data: string }) => void) | null = null;
	onclose: ((e: { code: number }) => void) | null = null;
	constructor(readonly url: string) {
		FakeSocket.all.push(this);
	}
	send(text: string): void {
		this.sent.push(text);
	}
	close(code?: number): void {
		this.closedWith = code;
	}
	hear(say: RoomSays): void {
		this.onmessage?.({ data: write(say) });
	}
	welcome(copy = 1): void {
		this.readyState = 1;
		this.onopen?.();
		this.hear({ t: 'room', you: 1, copy, move: null, cup: false, guests: [], closed: [] });
	}
	drop(code = 1006): void {
		this.onclose?.({ code });
	}
}
const last = (): FakeSocket => {
	const s = FakeSocket.all.at(-1);
	if (!s) throw new Error('no socket');
	return s;
};

let states: LineState[];
const start = (invited: number | null = null, left: number | null = null) =>
	openLine({
		invited,
		left,
		place: 'cafe',
		origin: 'https://sandbox.example',
		hello: () => ({
			t: 'hello',
			key: 'a'.repeat(32),
			look: { animal: 'fox', scarf: 'moss' },
			blocks: [],
			move: null,
			cup: false,
		}),
		onSay: () => undefined,
		onState: (s) => states.push(s),
		open: (url) => new FakeSocket(url) as unknown as WebSocket,
	});

beforeEach(() => {
	vi.useFakeTimers();
	FakeSocket.all = [];
	states = [];
});
afterEach(() => {
	vi.useRealTimers();
});

it('says hello and is in once the room answers', () => {
	start();
	expect(last().url).toBe('wss://sandbox.example/rooms/cafe');
	last().welcome();
	expect(last().sent[0]).toContain('"hello"');
	expect(states).toEqual(['in']);
});

it('comes back to the same copy after a lost connection', () => {
	start();
	last().welcome(3);
	last().drop();
	expect(states).toEqual(['in', 'back']);
	vi.advanceTimersByTime(500);
	expect(last().url).toContain('?copy=3');
	last().welcome(3);
	expect(states).toEqual(['in', 'back', 'in']);
});

it('goes to the copy it is invited to, then back to the one it got', () => {
	start(3);
	expect(last().url).toContain('?room=3');
	last().welcome(4);
	last().drop();
	vi.advanceTimersByTime(500);
	expect(last().url).toContain('?copy=4');
	expect(last().url).not.toContain('room=');
});

it('goes back to the copy it left when the page was loaded again', () => {
	start(2, 3);
	expect(last().url).toContain('?copy=3');
	last().welcome(3);
	expect(states).toEqual(['in']);
});

it('says the room is away after a few tries, and keeps trying slowly', () => {
	start();
	for (let i = 0; i < 7; i++) {
		last().drop();
		vi.advanceTimersByTime(15_000);
	}
	expect(states).toEqual(['away']);
	const before = FakeSocket.all.length;
	vi.advanceTimersByTime(60_000);
	expect(FakeSocket.all.length).toBe(before + 1);
});

it.each([
	['full', CLOSED.full],
	['resting', CLOSED.resting],
	['elsewhere', CLOSED.elsewhere],
] as const)('waits to be asked when the room is %s', (state, code) => {
	const line = start();
	last().drop(code);
	expect(states).toEqual([state]);
	vi.advanceTimersByTime(600_000);
	expect(FakeSocket.all).toHaveLength(1);
	line.retry();
	expect(FakeSocket.all).toHaveLength(2);
});

it('notices a dead line by its silence', () => {
	start();
	last().welcome();
	const first = last();
	vi.advanceTimersByTime(25_000);
	expect(first.sent.at(-1)).toBe(PING);
	first.onmessage?.({ data: 'pong' });
	vi.advanceTimersByTime(24_000);
	expect(states).toEqual(['in']);
	vi.advanceTimersByTime(12_000);
	expect(states).toEqual(['in', 'back']);
});

it('walks out for good', () => {
	const line = start();
	last().welcome();
	line.leave();
	expect(last().closedWith).toBe(CLOSED.left);
	last().drop(CLOSED.left);
	vi.advanceTimersByTime(600_000);
	expect(FakeSocket.all).toHaveLength(1);
});
