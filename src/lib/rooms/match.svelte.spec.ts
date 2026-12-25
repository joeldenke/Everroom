import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { shoot } from '../games/shuffleboard/board.js';
import { choose, OPEN, play, type BoardTable } from '../games/table.js';
import { Match } from './match.svelte.js';
import type { GuestSays, RoomSays, BoardSeen } from './protocol.js';

const ME = 7;
const OTHER = 8;
const shot = { at: 0, dir: 0, power: 560 };

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
});
afterEach(() => {
	vi.useRealTimers();
});

const seen = (table: BoardTable): BoardSeen => {
	if (table.phase === 'open' || table.phase === 'proposed') return table;
	const { phase, players, state } = table;
	return { phase, players, state, ago: 0 };
};
const tableSays = (table: BoardTable, event: Extract<RoomSays, { t: 'board' }>['event'] = null) =>
	({ t: 'board', at: 'shuffleboard', table: seen(table), event }) as const;
function game(first = ME, second = OTHER): BoardTable {
	const proposed = choose(OPEN, first, 'propose', [first, second], 0);
	const joined = proposed && choose(proposed, second, 'join', [first, second], 0);
	const table = joined && choose(joined, first, 'start', [first, second], 0);
	if (!table) throw new Error('no game');
	return table;
}
function sit(): { match: Match; said: GuestSays[] } {
	const said: GuestSays[] = [];
	const match = new Match({ say: (s) => said.push(s), reduced: false, onShown: () => undefined });
	match.enter(ME);
	match.setHere(true);
	return { match, said };
}
const after = (table: BoardTable, guest: number) => {
	const done = play(table, guest, shot, 0);
	if (!done) throw new Error('not allowed');
	return done;
};

it('shows the next puck, and the way it is aimed, after a practice shot', () => {
	const { match } = sit();
	for (let thrown = 1; thrown <= 5; thrown++) {
		match.shoot();
		expect(match.picture(performance.now()).next).toBeNull();
		vi.advanceTimersByTime(10_000);
		expect(match.picture(performance.now()).next).not.toBeNull();
		match.take({ dir: 40 }, true);
		expect(match.picture(performance.now()).aim).toMatchObject({ dir: 40 });
		match.letBe();
	}
});

it('lets a guest practise alone, without telling the room', () => {
	const { match, said } = sit();
	expect(match.ready).toBe(true);
	match.shoot();
	expect(match.ready).toBe(false);
	vi.advanceTimersByTime(10_000);
	expect(match.practice).toEqual(shoot([], 0, shot));
	expect(match.ready).toBe(true);
	expect(said).toEqual([]);
	// the fifth puck starts on a clean board
	for (let i = 0; i < 4; i++) {
		match.shoot();
		vi.advanceTimersByTime(10_000);
	}
	expect(match.practice).toHaveLength(1);
});

it("shows the guest's own shot at once, and only once, when the room's answer comes late", () => {
	const { match, said } = sit();
	const table = game();
	match.hear(tableSays(table));
	match.shoot();
	expect(said).toEqual([{ t: 'play', shot }]);
	expect(match.gliding).toBe(true);
	vi.advanceTimersByTime(10_000);
	const { table: next, event } = after(table, ME);
	match.hear(tableSays(next, event));
	vi.advanceTimersByTime(50);
	expect(match.gliding).toBe(false);
	expect(match.turn).toBe(OTHER);
	expect(match.ready).toBe(false);
});

it('shows the same shot once when the answer comes while it glides', () => {
	const { match } = sit();
	const table = game();
	match.hear(tableSays(table));
	match.shoot();
	const { table: next, event } = after(table, ME);
	match.hear(tableSays(next, event));
	expect(match.turn).toBe(ME);
	vi.advanceTimersByTime(4500);
	expect(match.gliding).toBe(false);
	expect(match.turn).toBe(OTHER);
});

it("lets the other's shot glide before the turn passes on", () => {
	const { match } = sit();
	const table = game(OTHER, ME);
	match.hear(tableSays(table));
	expect(match.ready).toBe(false);
	const { table: next, event } = after(table, OTHER);
	match.hear(tableSays(next, event));
	expect(match.gliding).toBe(true);
	expect(match.ready).toBe(false);
	expect(match.picture(performance.now() + 500).pucks[0].y).toBeGreaterThan(0.3);
	vi.advanceTimersByTime(10_000);
	expect(match.ready).toBe(true);
	expect(match.picture(performance.now()).pucks).toMatchObject(event.rest);
	expect(match.picture(performance.now())).toBe(match.picture(performance.now() + 100));
});

it('takes the shot back when the room does not accept it', () => {
	const { match } = sit();
	const table = game();
	match.hear(tableSays(table));
	match.shoot();
	match.hear(tableSays(table));
	expect(match.gliding).toBe(false);
	expect(match.ready).toBe(true);
});

it('keeps the aim within reach, in whole numbers', () => {
	const { match } = sit();
	match.take({ at: -300, dir: 12.4, power: 0 });
	expect(match.aim).toEqual({ at: -100, dir: 12, power: 1 });
});
