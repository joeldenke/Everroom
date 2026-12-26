// The desk: where reports are kept until the owner has read them (spec, *Safety from day one*). Pure rules; the
// storage is src/rooms/desk-object.ts.
import { isReason, isRoomPlace, type Reason, type RoomPlace, type Sign } from './protocol.js';
import { parseLook, type GuestLook } from '../world/look.js';
import type { Report } from './room.js';

export const KEPT_MS = 90 * 24 * 60 * 60_000;
/** More than this and the desk takes no more: a flood of reports must not push the real ones out. */
export const MAX_REPORTS = 2000;
export const WRONG_PASSWORDS_PER_HOUR = 20;

/** A report as the owner reads it. Guests are told apart by the start of their fingerprints, nothing more. */
export interface ReportRead {
	readonly at: number;
	readonly place: RoomPlace;
	readonly copy: number;
	readonly reason: Reason;
	readonly reporter: { readonly mark: string; readonly look: GuestLook };
	readonly reported: { readonly mark: string; readonly look: GuestLook; readonly signs: readonly Sign[] };
}

export type DeskAnswer = { readonly state: 'open'; readonly reports: readonly ReportRead[] } | Locked;

/** Why the owner's pages stay shut. */
export type Locked =
	/** No password is set in Cloudflare yet. */
	| { readonly state: 'closed' }
	| { readonly state: 'wrong' }
	/** Too many wrong passwords this hour. */
	| { readonly state: 'wait' };

export type Unlocked = { readonly state: 'open' } | Locked;

const mark = (tag: string): string => tag.slice(0, 6);

export function readOut(report: Report): ReportRead {
	const { at, place, copy, reason, reporter, reported } = report;
	return {
		at,
		place,
		copy,
		reason,
		reporter: { mark: mark(reporter.tag), look: reporter.look },
		reported: { mark: mark(reported.tag), look: reported.look, signs: reported.signs.map((s) => s.sign) },
	};
}

/** The wrong passwords that still count, given when they were tried. */
export function recentTries(tries: readonly number[], now: number): number[] {
	return tries.filter((t) => now - t < 60 * 60_000);
}

type Raw = Record<string, unknown>;
const isRaw = (x: unknown): x is Raw => typeof x === 'object' && x !== null;

function parseGuest(x: unknown): { mark: string; look: GuestLook; signs: Sign[] } | null {
	if (!isRaw(x) || typeof x.mark !== 'string') return null;
	const look = parseLook(x.look);
	return look && { mark: x.mark, look, signs: Array.isArray(x.signs) ? (x.signs as Sign[]) : [] };
}

/** The desk's answer as the page reads it, or null when it is not one. */
export function parseDesk(x: unknown): DeskAnswer | null {
	if (!isRaw(x)) return null;
	if (x.state === 'closed' || x.state === 'wrong' || x.state === 'wait') return { state: x.state };
	if (x.state !== 'open' || !Array.isArray(x.reports)) return null;
	const reports = x.reports.flatMap((r: unknown): ReportRead[] => {
		if (!isRaw(r) || typeof r.at !== 'number' || typeof r.copy !== 'number') return [];
		const reporter = parseGuest(r.reporter);
		const reported = parseGuest(r.reported);
		if (!isRoomPlace(r.place) || !isReason(r.reason) || !reporter || !reported) return [];
		return [{ at: r.at, place: r.place, copy: r.copy, reason: r.reason, reporter, reported }];
	});
	return { state: 'open', reports };
}
