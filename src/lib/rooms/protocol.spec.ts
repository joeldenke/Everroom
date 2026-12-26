import { expect, it } from 'vitest';
import { SHUFFLEBOARD } from '../games/shuffleboard/rules.js';
import { SEATS } from '../world/layout.js';
import { TOWN_SEATS } from '../world/townplan.js';
import {
	invitedTo,
	parseGuestSays,
	parseInside,
	parseOnlooker,
	parseRoomSays,
	tableOf,
	toJson,
	write,
	type GuestSays,
	type RoomSays,
} from './protocol.js';

const key = 'ab'.repeat(16);
const look = { animal: 'hare', scarf: 'fjord' } as const;

it('reads back what a guest writes', () => {
	const says: GuestSays[] = [
		{ t: 'hello', key, look, blocks: [key], move: { do: 'be', from: [0, 1, 2] }, cup: true },
		{ t: 'cup', cup: true },
		{ t: 'sign', sign: 'raise' },
		{ t: 'move', move: { do: 'go', from: [0, 0, 0], to: [1, 2] } },
		{ t: 'move', move: { do: 'sit', from: [0, 0, 0], seat: SEATS[0].id } },
		{ t: 'move', move: { do: 'steer', from: [0, 0, 0], dir: [0.6, -0.8] } },
		{ t: 'look', look },
		{ t: 'sign', sign: 'wave' },
		{ t: 'sign', sign: 'hi' },
		{ t: 'ask', ask: { do: 'propose', game: 'vandtia' } },
		{ t: 'ask', ask: { do: 'start' } },
		{ t: 'ask', ask: { do: 'sitOut', id: 7 } },
		{ t: 'ask', ask: { do: 'move', move: { do: 'play', cards: [5, 18] } } },
		{ t: 'block', id: 7 },
		{ t: 'unblock', tag: key },
		{ t: 'report', id: 7, reason: 'signs' },
		{ t: 'board', act: 'propose' },
		{ t: 'play', shot: { at: -20, dir: 7, power: 640 } },
	];
	for (const say of says) expect(parseGuestSays(write(say), 'cafe')).toEqual(say);
});

it('reads a look through the window, and nothing that is not one', () => {
	const guest = { id: 3, look, move: { do: 'be', from: [0, 0, 0] }, cup: true, ago: 12 } as const;
	expect(parseOnlooker(JSON.stringify({ key, blocks: [key] }))).toEqual({ key, blocks: [key] });
	for (const bad of ['', '{}', JSON.stringify({ key, blocks: ['x'] }), JSON.stringify({ key: 'x', blocks: [] })])
		expect(parseOnlooker(bad)).toBeNull();
	expect(parseInside(toJson({ guests: [guest, { id: 4 }] }))).toEqual([guest]);
	expect(parseInside('[]')).toBeNull();
});

it('reads back what a room writes', () => {
	const played = SHUFFLEBOARD.apply(SHUFFLEBOARD.setup(2), 0, { at: 0, dir: 0, power: 600 });
	const guest = { id: 3, look, move: { do: 'be', from: [0, 0, 0] }, cup: true, ago: 12 } as const;
	const says: RoomSays[] = [
		{ t: 'room', you: 1, copy: 2, move: null, cup: true, guests: [guest], closed: ['x'] },
		{ t: 'came', guest },
		{ t: 'gone', id: 3, lost: true },
		{ t: 'move', id: 3, move: guest.move },
		{ t: 'look', id: 3, look },
		{ t: 'cup', id: 3, cup: false },
		{ t: 'sign', id: 3, sign: 'dots' },
		{ t: 'closed', seats: [] },
		{ t: 'taken', seat: 'x' },
		{ t: 'up' },
		{ t: 'blocked', id: 3, tag: key },
		{ t: 'reported', ok: true },
		{ t: 'board', at: 'shuffleboard', table: { phase: 'open' }, event: null },
		{ t: 'board', at: 'shuffleboard', table: { phase: 'proposed', joined: [3] }, event: null },
		{
			t: 'board',
			at: 'shuffleboard',
			table: { phase: 'playing', players: [3, 9], state: played.state, ago: 5 },
			event: played.event,
		},
	];
	for (const say of says) expect(parseRoomSays(write(say), 'cafe')).toEqual(say);
});

it('refuses what is not from the fixed lists, out of the room or too long', () => {
	const bad = [
		'',
		'[]',
		'null',
		'{"t":"sign","sign":"you are ugly"}',
		'{"t":"sign","sign":"dots"}',
		'{"t":"report","id":1,"reason":"free text"}',
		'{"t":"move","move":{"do":"go","from":[0,0,0],"to":[999,0]}}',
		'{"t":"move","move":{"do":"go","from":[0,0,null],"to":[0,0]}}',
		'{"t":"move","move":{"do":"sit","from":[0,0,0],"seat":"throne"}}',
		'{"t":"move","move":{"do":"steer","from":[0,0,0],"dir":[5,0]}}',
		'{"t":"table","act":"cheat"}',
		'{"t":"play","shot":{"at":0,"dir":0,"power":5000}}',
		'{"t":"play","shot":{"at":0,"dir":0.5,"power":500}}',
		'{"t":"look","look":{"v":1,"animal":"dragon","scarf":"moss"}}',
		`{"t":"hello","v":1,"key":"${key}","look":{"v":1,"animal":"fox","scarf":"moss"},"blocks":[]}`,
		JSON.stringify({ t: 'sign', sign: 'wave', pad: 'x'.repeat(20_000) }),
	];
	for (const text of bad) expect(parseGuestSays(text, 'cafe'), text.slice(0, 80)).toBeNull();
});

it('knows which seats share a table', () => {
	const seat = (place: string) => [...SEATS, ...TOWN_SEATS].find((s) => s.place === place)?.id ?? null;
	expect(tableOf('cafe', seat('doorTable'))).toBe('doorTable');
	expect(tableOf('town', seat('terraceEast'))).toBe('terraceEast');
	expect(tableOf('cafe', seat('armchairs'))).toBeNull();
	expect(tableOf('town', seat('fountain'))).toBeNull();
	expect(tableOf('cafe', null)).toBeNull();
});

it('reads which copy an invitation leads to', () => {
	expect(invitedTo('?room=3')).toBe(3);
	for (const search of ['', '?room=', '?room=0', '?room=9', '?room=1.5', '?room=x'])
		expect(invitedTo(search)).toBeNull();
});
