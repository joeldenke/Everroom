// What a guest at the game table can choose in the action sheet, the main thing first.
import { MAX_PLAYERS, MIN_PLAYERS, type TableAct } from '../games/table.js';
import { m } from '../paraglide/messages.js';
import type { Company } from './company.svelte.js';

export interface GameChoice {
	readonly label: string;
	readonly act: TableAct;
}

export function gameChoices(company: Company): GameChoice[] {
	const { match } = company;
	if (!match?.here) return [];
	const { table, you } = match;
	switch (table.phase) {
		case 'open':
			return [{ label: m.game_propose(), act: 'propose' }];
		case 'proposed': {
			const { joined } = table;
			if (!joined.includes(you))
				return joined.length < MAX_PLAYERS ? [{ label: m.game_join(), act: 'join' }] : [];
			const quit: GameChoice = { label: m.game_quit(), act: 'quit' };
			const mayStart = joined[0] === you && joined.length >= MIN_PLAYERS;
			return mayStart ? [{ label: m.game_start(), act: 'start' }, quit] : [quit];
		}
		case 'playing': {
			const { turn } = match;
			return match.quiet() && turn !== null
				? [{ label: m.game_sit_out({ guest: company.who(turn).toLowerCase() }), act: 'sitOut' }]
				: [];
		}
		case 'over':
			return table.players.includes(you)
				? [{ label: m.game_again(), act: 'again' }]
				: [{ label: m.game_propose(), act: 'propose' }];
	}
}
