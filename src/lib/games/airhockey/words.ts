// What happened in air hockey, for the live region and the line by the score.
import { m } from '../../paraglide/messages.js';
import type { AirHockeyEvent, AirHockeyView } from './rules.js';

/** How it stands, one's own goals first; for a watcher the red side's. */
export function standing(players: readonly number[], points: readonly number[], me: number): string {
	const [a, b] = players[1] === me ? [points[1], points[0]] : points;
	return m.airhockey_score({ a: String(a), b: String(b) });
}

export function airhockeyNews(
	event: AirHockeyEvent,
	nameOf: (id: number) => string,
	players: AirHockeyView['players'] | null,
	me: number,
): string {
	const guest = nameOf(event.id);
	switch (event.e) {
		case 'goal':
			return m.airhockey_news_goal({ guest, score: standing(players ?? [], event.points, me) });
		case 'drop':
			return m.airhockey_news_drop({ guest });
		case 'left':
			return m.airhockey_news_left({ guest });
	}
}
