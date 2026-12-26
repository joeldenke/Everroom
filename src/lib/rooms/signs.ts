// The part of the protocol the picture needs before the guest is among others: gestures, phrases and the invitation
// link. Apart from protocol.ts, which brings the games' rules, so the page starts without them (ADR 0007).

/** How many copies of a room can be open at once before the place counts as full. */
export const COPIES = 8;
/** The copy an invitation link leads to (`/cafe?room=2`), or null. It says nothing about who sent it. */
export function invitedTo(search: string): number | null {
	const copy = Number(new URLSearchParams(search).get('room'));
	return Number.isInteger(copy) && copy >= 1 && copy <= COPIES ? copy : null;
}

export const GESTURES = ['wave', 'nod', 'raise', 'clap', 'think'] as const;
export type Gesture = (typeof GESTURES)[number];
export const PHRASES = ['hi', 'yourTurn', 'wellPlayed', 'oneMore', 'thanks', 'bye'] as const;
export type Phrase = (typeof PHRASES)[number];
export type Sign = Gesture | Phrase;

export const isGesture = (x: unknown): x is Gesture => (GESTURES as readonly unknown[]).includes(x);
export const isPhrase = (x: unknown): x is Phrase => (PHRASES as readonly unknown[]).includes(x);
