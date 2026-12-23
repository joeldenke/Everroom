import type { DeskObject } from './desk-object';
import type { RoomObject } from './room-object';

export interface Env {
	/** Opens the page where the owner reads reports. A secret in Cloudflare; without it the page stays closed. */
	readonly EVERROOM_DESK_PASSWORD?: string;
}

/** The Worker's own classes, reached through `ctx.exports` so every preview has rooms of its own. */
export interface OwnExports {
	readonly RoomObject: DurableObjectNamespace<RoomObject>;
	readonly DeskObject: DurableObjectNamespace<DeskObject>;
}

export const ownExports = (ctx: object): OwnExports => (ctx as { exports: OwnExports }).exports;
export const DESK = 'desk';

/** The first 128 bits of the SHA-256 of `text`, in hex. */
export async function fingerprint(text: string): Promise<string> {
	const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
	return [...hash.subarray(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
