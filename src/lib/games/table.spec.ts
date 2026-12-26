import { expect, it } from 'vitest';
import { choose, isIn, left, onTurn, OPEN, play, QUIET_MS, type BoardTable, type BoardAct } from './table';

const shot = { at: 0, dir: 0, power: 50 };
const all = (table: BoardTable | null, ...acts: [number, BoardAct][]): BoardTable | null =>
	acts.reduce<BoardTable | null>((t, [guest, act]) => t && choose(t, guest, act, [7, 8, 9], 0), table);
const started = (): BoardTable => {
	const t = all(OPEN, [7, 'propose'], [8, 'join'], [7, 'start']);
	if (!t) throw new Error('did not start');
	return t;
};

it('is proposed, joined and started by the one who proposed it', () => {
	const t = all(OPEN, [7, 'propose']);
	expect(t).toEqual({ phase: 'proposed', joined: [7] });
	expect(all(t, [7, 'start'])).toBeNull();
	expect(all(t, [8, 'join'], [8, 'start'])).toBeNull();
	expect(all(t, [8, 'join'], [8, 'join'])).toBeNull();
	expect(all(t, [8, 'propose'])).toBeNull();
	const s = started();
	expect(s.phase).toBe('playing');
	expect(onTurn(s)).toBe(7);
	expect([isIn(s, 7), isIn(s, 8), isIn(s, 9)]).toEqual([true, true, false]);
	expect(choose(s, 9, 'join', [7, 8, 9], 0)).toBeNull();
});

it('passes a proposal on when its guest leaves, and opens the table when nobody is left', () => {
	const t = all(OPEN, [7, 'propose'], [8, 'join'], [7, 'quit']);
	expect(t).toEqual({ phase: 'proposed', joined: [8] });
	expect(all(t, [8, 'quit'])).toEqual(OPEN);
});

it('lets only the player whose turn it is shoot', () => {
	const s = started();
	expect(play(s, 8, shot, 5)).toBeNull();
	expect(play(s, 9, shot, 5)).toBeNull();
	const done = play(s, 7, shot, 5);
	expect(done && onTurn(done.table)).toBe(8);
	expect(done?.table).toMatchObject({ since: 5 });
});

it('ends when one of two gets up, and starts again with those still there', () => {
	const over = left(started(), 8, 1);
	expect(over.phase).toBe('over');
	expect(choose(over, 7, 'again', [7], 2)).toEqual({ phase: 'proposed', joined: [7] });
	const again = choose(over, 7, 'again', [7, 8], 2);
	expect(again?.phase).toBe('playing');
	// the other one begins this time
	expect(again && onTurn(again)).toBe(8);
	expect(choose(over, 9, 'again', [7, 8, 9], 2)).toBeNull();
});

it('lets a quiet player be let out only after three minutes', () => {
	const s = started();
	expect(choose(s, 8, 'sitOut', [7, 8], QUIET_MS - 1)).toBeNull();
	expect(choose(s, 7, 'sitOut', [7, 8], QUIET_MS)).toBeNull();
	expect(choose(s, 9, 'sitOut', [7, 8, 9], QUIET_MS)).toBeNull();
	expect(choose(s, 8, 'sitOut', [7, 8], QUIET_MS)?.phase).toBe('over');
});
