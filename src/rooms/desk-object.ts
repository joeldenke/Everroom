// Keeps the reports for 90 days, in one Durable Object for the whole Worker (or preview).
import { DurableObject } from 'cloudflare:workers';
import {
	KEPT_MS,
	MAX_REPORTS,
	readOut,
	recentTries,
	WRONG_PASSWORDS_PER_HOUR,
	type DeskAnswer,
	type Unlocked,
} from '../lib/rooms/desk';
import type { Report } from '../lib/rooms/room';
import { fingerprint, type Env } from './env';

export class DeskObject extends DurableObject<Env> {
	constructor(ctx: DurableObjectState, env: Env) {
		super(ctx, env);
		ctx.storage.sql.exec(
			'CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY, at INTEGER NOT NULL, report TEXT NOT NULL)',
		);
	}

	/** Keeps a report; false when the desk is full. */
	async keep(report: Report): Promise<boolean> {
		const { sql } = this.ctx.storage;
		if (sql.exec<{ n: number }>('SELECT count(*) AS n FROM reports').one().n >= MAX_REPORTS) return false;
		sql.exec('INSERT INTO reports (at, report) VALUES (?, ?)', report.at, JSON.stringify(report));
		if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(report.at + KEPT_MS);
		return true;
	}

	/** Whether the owner's password is right: one count of wrong tries for every page it opens. */
	async unlock(password: string): Promise<Unlocked> {
		const right = this.env.EVERROOM_DESK_PASSWORD;
		if (!right) return { state: 'closed' };
		const now = Date.now();
		const tries = recentTries((await this.ctx.storage.get<number[]>('tries')) ?? [], now);
		if (tries.length >= WRONG_PASSWORDS_PER_HOUR) return { state: 'wait' };
		// comparing fingerprints takes the same time however much of the password is right
		if ((await fingerprint(password)) !== (await fingerprint(right))) {
			await this.ctx.storage.put('tries', [...tries, now]);
			return { state: 'wrong' };
		}
		return { state: 'open' };
	}

	/** The reports, newest first, for whoever knows the password. */
	async read(password: string): Promise<DeskAnswer> {
		const lock = await this.unlock(password);
		if (lock.state !== 'open') return lock;
		const rows = this.ctx.storage.sql
			.exec<{ report: string }>('SELECT report FROM reports ORDER BY at DESC LIMIT 200')
			.toArray();
		return { state: 'open', reports: rows.map((r) => readOut(JSON.parse(r.report) as Report)) };
	}

	async alarm(): Promise<void> {
		const { sql } = this.ctx.storage;
		sql.exec('DELETE FROM reports WHERE at <= ?', Date.now() - KEPT_MS);
		const oldest = sql.exec<{ at: number | null }>('SELECT min(at) AS at FROM reports').one().at;
		if (oldest !== null) await this.ctx.storage.setAlarm(oldest + KEPT_MS);
	}
}
