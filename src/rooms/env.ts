import type { DeskObject } from './desk-object';
import type { NewsObject } from './news-object';
import type { RoomObject } from './room-object';

export interface Env {
	/** Opens the page where the owner reads reports. A secret in Cloudflare; without it the page stays closed. */
	readonly EVERROOM_DESK_PASSWORD?: string;
	/** Only the end-to-end checks: a feed to read instead of fetching the sources. */
	readonly EVERROOM_E2E_FEED?: string;
}

/** The Worker's own classes, reached through `ctx.exports` so every preview has rooms of its own. */
export interface OwnExports {
	readonly RoomObject: DurableObjectNamespace<RoomObject>;
	readonly DeskObject: DurableObjectNamespace<DeskObject>;
	readonly NewsObject: DurableObjectNamespace<NewsObject>;
}

export const ownExports = (ctx: object): OwnExports => (ctx as { exports: OwnExports }).exports;
export const DESK = 'desk';
export const NEWS = 'news';

/** The first 128 bits of the SHA-256 of `text`, in hex. */
export async function fingerprint(text: string): Promise<string> {
	const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
	return [...hash.subarray(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
