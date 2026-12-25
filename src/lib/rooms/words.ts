// The rooms' fixed names (animals, gestures, phrases, reasons) in the guest's own language.
import { m } from '../paraglide/messages.js';
import type { Puck } from '../games/shuffleboard/board.js';
import { scoreOf } from '../games/shuffleboard/rules.js';
import type { Animal, GuestLook, Scarf } from '../world/look.js';
import { isPhrase, type Gesture, type Phrase, type Reason, type Sign } from './protocol.js';

const ANIMAL: Record<Animal, () => string> = { fox: m.guest_fox, badger: m.guest_badger, hare: m.guest_hare };
const SCARF: Record<Scarf, () => string> = {
	moss: m.guest_scarf_moss,
	orchid: m.guest_scarf_orchid,
	lamplight: m.guest_scarf_lamplight,
	wood: m.guest_scarf_wood,
	linen: m.guest_scarf_linen,
	fjord: m.guest_scarf_fjord,
};
export const GESTURE: Record<Gesture, () => string> = {
	wave: m.gesture_wave,
	nod: m.gesture_nod,
	raise: m.gesture_raise,
	clap: m.gesture_clap,
	think: m.gesture_think,
};
export const PHRASE: Record<Phrase, () => string> = {
	hi: m.phrase_hi,
	yourTurn: m.phrase_yourTurn,
	wellPlayed: m.phrase_wellPlayed,
	oneMore: m.phrase_oneMore,
	thanks: m.phrase_thanks,
	bye: m.phrase_bye,
};
export const REASON: Record<Reason, () => string> = {
	follows: m.reason_follows,
	pesters: m.reason_pesters,
	signs: m.reason_signs,
	other: m.reason_other,
};
const SIGNS: Record<Gesture, (to: { guest: string }) => string> = {
	wave: m.news_wave,
	nod: m.news_nod,
	raise: m.news_raise,
	clap: m.news_clap,
	think: m.news_think,
};

/** The sides of a game, by the colour of their pucks. */
export const SIDE = [m.board_side_red, m.board_side_white, m.board_side_blue] as const;

/** Points by side: "Red 4, White 2". */
export const scoreText = (points: readonly number[]): string =>
	points.map((p, i) => m.board_side_points({ side: SIDE[i](), points: String(p) })).join(', ');
/** What lies on the board now, by side. */
export const boardScore = (pucks: readonly Puck[], sides: number): string => scoreText(scoreOf(pucks, sides));

/** What is wrong with the line to the room, and what the guest can do meanwhile. */
export const TROUBLE = {
	back: m.room_back,
	full: m.room_full,
	resting: m.room_resting,
	elsewhere: m.room_elsewhere,
	away: m.room_away,
} as const;

/** A guest in words, to start a sentence or a row with: "A hare in a fjord blue scarf". */
export function describe(look: GuestLook): string {
	const text = m.guest_described({ animal: ANIMAL[look.animal](), scarf: SCARF[look.scarf]() });
	return text.charAt(0).toUpperCase() + text.slice(1);
}

export const signName = (sign: Sign): string => (isPhrase(sign) ? PHRASE[sign]() : GESTURE[sign]());

/** What the live region says when someone makes a gesture or says a kind phrase. */
export const signNews = (guest: string, sign: Sign): string =>
	isPhrase(sign) ? m.news_phrase({ guest, phrase: PHRASE[sign]() }) : SIGNS[sign]({ guest });
