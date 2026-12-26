// The Worker as Cloudflare runs it (ADR 0002, 0005). The rooms are Durable Objects in the site's own Worker, only in
// builds that include the world (ADR 0008): the sandbox and each preview then get rooms of their own, and production
// has none. scripts/rooms-worker.mjs puts their classes in the built Worker.
import { worldIsOn } from './src/lib/sandbox.ts';

// Only the end-to-end checks set this. In the sandbox the password is a secret in Cloudflare (docs/specs/world.md).
const testPassword = process.env.EVERROOM_E2E_DESK_PASSWORD;

/** News for the checks, which never reach the sources: six good stories and one that is not, dated now. */
function testFeed(): string {
	const titles = [
		'Uttern är tillbaka i Mälaren',
		'Färre dör i trafikolyckor',
		'Nytt naturreservat i Värmland',
		'Ny behandling mot cancer ger bättre livskvalitet',
		'Rekord för havsörnen',
		'Biblioteket i Kiruna firar hundra år',
		'Man död efter skottlossning',
	];
	const items = titles.map(
		(title, i) =>
			`<item><title>${title}</title><link>https://www.forskning.se/prov/${String(i)}</link><pubDate>${new Date().toUTCString()}</pubDate></item>`,
	);
	return `<rss><channel>${items.join('')}</channel></rss>`;
}

export default {
	worker: {
		name: 'everroom',
		compatibilityDate: '2026-12-08',
		...(worldIsOn(process.env) && {
			exports: {
				RoomObject: { type: 'durable-object', storage: 'sqlite' },
				DeskObject: { type: 'durable-object', storage: 'sqlite' },
				NewsObject: { type: 'durable-object', storage: 'sqlite' },
			},
			...(testPassword && {
				env: {
					EVERROOM_DESK_PASSWORD: { type: 'text', value: testPassword },
					EVERROOM_E2E_FEED: { type: 'text', value: testFeed() },
				},
			}),
		}),
	},
};
