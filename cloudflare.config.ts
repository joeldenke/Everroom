// The Worker as Cloudflare runs it (ADR 0002, 0005). The rooms are Durable Objects in the site's own Worker, only in
// builds that include the world (ADR 0008): the sandbox and each preview then get rooms of their own, and production
// has none. scripts/rooms-worker.mjs puts their classes in the built Worker.
import { worldIsOn } from './src/lib/sandbox.ts';

// Only the end-to-end checks set this. In the sandbox the password is a secret in Cloudflare (docs/specs/world.md).
const testPassword = process.env.EVERROOM_E2E_DESK_PASSWORD;

export default {
	worker: {
		name: 'everroom',
		compatibilityDate: '2026-12-08',
		...(worldIsOn(process.env) && {
			exports: {
				RoomObject: { type: 'durable-object', storage: 'sqlite' },
				DeskObject: { type: 'durable-object', storage: 'sqlite' },
			},
			...(testPassword && { env: { EVERROOM_DESK_PASSWORD: { type: 'text', value: testPassword } } }),
		}),
	},
};
