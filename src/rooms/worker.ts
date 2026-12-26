// The Worker's front door in builds with the world: /rooms/… goes to the rooms, everything else to the site.
import {
	CLOSED,
	COPIES,
	invitedTo,
	isRoomPlace,
	MAX_MESSAGE,
	parseOnlooker,
	toJson,
	type RoomPlace,
} from '../lib/rooms/protocol';
import { parseHang } from '../lib/news/edition';
import { DESK, NEWS, ownExports, type Env } from './env';
import site from './site.js';

export { DeskObject } from './desk-object';
export { NewsObject } from './news-object';
export { RoomObject } from './room-object';

/** A browser cannot read why a WebSocket was refused, so it is opened and closed with the reason. */
function turnAway(code: number): Response {
	const { 0: client, 1: server } = new WebSocketPair();
	server.accept();
	server.close(code);
	return new Response(null, { status: 101, webSocket: client });
}

async function enter(request: Request, url: URL, place: RoomPlace, ctx: ExecutionContext): Promise<Response> {
	// only our own pages open rooms
	if (request.headers.get('origin') !== url.origin) return new Response(null, { status: 403 });
	const back = Number(url.searchParams.get('copy'));
	const isBack = Number.isInteger(back) && back >= 1 && back <= COPIES;
	const copies = Array.from({ length: COPIES }, (_, i) => i + 1);
	// first the copy the guest was just in or is invited to, then the fullest-first order that makes guests meet
	const first = isBack ? back : invitedTo(url.search);
	const order = first === null ? copies : [first, ...copies.filter((c) => c !== first)];
	try {
		for (const copy of order) {
			const to = new URL(url);
			to.search = '';
			to.searchParams.set('place', place);
			to.searchParams.set('copy', String(copy));
			if (isBack && copy === back) to.searchParams.set('back', '1');
			const room = ownExports(ctx).RoomObject.getByName(`${place}-${String(copy)}`);
			const answer = await room.fetch(to.href, { headers: { upgrade: 'websocket' } });
			if (answer.status !== 409) return answer;
		}
		return turnAway(CLOSED.full);
	} catch {
		// Cloudflare refuses the call when the free tier's daily share is used up
		return turnAway(CLOSED.resting);
	}
}

const PRIVATE_JSON = {
	'content-type': 'application/json',
	'cache-control': 'no-store',
	'x-content-type-options': 'nosniff',
} as const;

/** Looking in through the café's windows: the guests in the copy a newcomer would step into. */
async function lookIn(request: Request, url: URL, ctx: ExecutionContext): Promise<Response> {
	if (request.headers.get('origin') !== url.origin) return new Response(null, { status: 403 });
	if (Number(request.headers.get('content-length') ?? Infinity) > MAX_MESSAGE)
		return new Response(null, { status: 413 });
	const onlooker = parseOnlooker(await request.text());
	if (!onlooker) return new Response(null, { status: 400 });
	try {
		for (let copy = 1; copy <= COPIES; copy++) {
			const { fits, json } = await ownExports(ctx)
				.RoomObject.getByName(`cafe-${String(copy)}`)
				.lookIn(onlooker);
			if (fits || copy === COPIES) return new Response(json, { headers: PRIVATE_JSON });
		}
	} catch {
		// the free tier's daily share is used up: the window shows an empty room
	}
	return new Response(null, { status: 503 });
}

async function desk(request: Request, ctx: ExecutionContext): Promise<Response> {
	if (Number(request.headers.get('content-length') ?? Infinity) > 1000) return new Response(null, { status: 413 });
	const password = await request.text();
	return new Response(toJson(await ownExports(ctx).DeskObject.getByName(DESK).read(password)), {
		headers: PRIVATE_JSON,
	});
}

/** What hangs on the square, for everyone; the same for five minutes, so that walking in and out costs nothing. */
async function news(ctx: ExecutionContext): Promise<Response> {
	try {
		const hung = await ownExports(ctx).NewsObject.getByName(NEWS).hung();
		return new Response(toJson({ hung }), {
			headers: { ...PRIVATE_JSON, 'cache-control': 'public, max-age=300' },
		});
	} catch {
		return new Response(null, { status: 503 });
	}
}

/** The owner's news desk: what there is to choose from, or five chosen to hang. */
async function newsdesk(request: Request, url: URL, ctx: ExecutionContext): Promise<Response> {
	if (request.headers.get('origin') !== url.origin) return new Response(null, { status: 403 });
	if (Number(request.headers.get('content-length') ?? Infinity) > 10_000) return new Response(null, { status: 413 });
	const asked = parseHang(await request.text());
	if (!asked) return new Response(null, { status: 400 });
	const lock = await ownExports(ctx).DeskObject.getByName(DESK).unlock(asked.password);
	const desk = ownExports(ctx).NewsObject.getByName(NEWS);
	const answer = lock.state !== 'open' ? lock : asked.picks ? await desk.hang(asked.picks) : await desk.choices();
	return new Response(toJson(answer), { headers: PRIVATE_JSON });
}

export default {
	async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
		const url = new URL(request.url);
		if (!url.pathname.startsWith('/rooms/'))
			return site.fetch(request as Parameters<typeof site.fetch>[0], env, ctx);
		const at = url.pathname.slice('/rooms/'.length);
		if (at === 'desk' && request.method === 'POST') return desk(request, ctx);
		if (at === 'news' && request.method === 'GET') return news(ctx);
		if (at === 'news' && request.method === 'POST') return newsdesk(request, url, ctx);
		if (at === 'cafe' && request.method === 'POST') return lookIn(request, url, ctx);
		if (isRoomPlace(at) && request.headers.get('upgrade') === 'websocket') return enter(request, url, at, ctx);
		return new Response(null, { status: 404 });
	},
};
