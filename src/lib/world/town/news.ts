// The good news in the town: a placard in an iron stand by the café's door and a notice board with a little roof on
// the square. All the papers are painted on one canvas and share one material, so they cost one draw.
import * as THREE from 'three';
import type { Edition } from '../news';
import { fitText } from '../poster';
import { NOTICE_BOARD, PLACARD, type NewsStand } from '../townplan';
import { type At, type Kit, matrix, SHAPES } from './kit';

const IRON = '#1d1c1a';
const GREEN = '#40543c';
const INK = '#1c1a17';
const PAPER = '#f4ecdb';

/** A paper's place on the canvas, in pixels from its upper left corner. */
interface Sheet {
	readonly x: number;
	readonly y: number;
	readonly w: number;
	readonly h: number;
}
const CANVAS = { w: 1536, h: 768 } as const;
const LEAD: Sheet = { x: 0, y: 0, w: 512, h: 768 };
const TITLE: Sheet = { x: 512, y: 0, w: 1024, h: 128 };
const NOTES: readonly Sheet[] = [0, 1, 2, 3].map((i) => ({
	x: 512 + (i % 2) * 512,
	y: 128 + Math.floor(i / 2) * 320,
	w: 512,
	h: 320,
}));
const NOTE_PAPERS = [PAPER, '#efe0bd', '#e6ead9', '#f3e2da'] as const;
/** Each note's middle on the board, and how crookedly it hangs. */
const HUNG = [
	[-0.41, 1.63, 0.03],
	[0.42, 1.61, -0.035],
	[-0.4, 1.1, -0.025],
	[0.41, 1.09, 0.04],
] as const;

const FONT = `'Cormorant Garamond', Georgia, serif`;

/** The papers: blank until the news and the site's own font are here, when `changed` asks for a new picture. */
export function createPapers(
	news: Promise<Edition>,
	changed: () => void,
): { texture: THREE.Texture; dispose: () => void } {
	const el = document.createElement('canvas');
	el.width = CANVAS.w;
	el.height = CANVAS.h;
	const ctx = el.getContext('2d');
	if (!ctx) throw new Error('no 2D canvas');
	blank(ctx);
	const texture = new THREE.CanvasTexture(el);
	texture.colorSpace = THREE.SRGBColorSpace;
	texture.anisotropy = 8;
	let disposed = false;
	// without the font the papers get the fallback's letters
	const font = document.fonts.load(`600 40px ${FONT}`).catch(() => []);
	void Promise.all([news, font]).then(([words]) => {
		if (disposed) return;
		paint(ctx, words);
		texture.needsUpdate = true;
		changed();
	});
	return {
		texture,
		dispose: () => {
			disposed = true;
			texture.dispose();
		},
	};
}

function blank(ctx: CanvasRenderingContext2D): void {
	sheet(ctx, LEAD, PAPER);
	sheet(ctx, TITLE, GREEN);
	NOTES.forEach((s, i) => {
		sheet(ctx, s, NOTE_PAPERS[i]);
	});
}

function paint(ctx: CanvasRenderingContext2D, news: Edition): void {
	ctx.textAlign = 'center';
	ctx.textBaseline = 'alphabetic';
	const middle = LEAD.w / 2;
	sheet(ctx, LEAD, PAPER);
	line(ctx, news.title, middle, 74, 58, LEAD.w - 60);
	ctx.fillRect(32, 98, LEAD.w - 64, 5);
	headline(ctx, news.lead.headline, { x: 28, y: 118, w: LEAD.w - 56, h: 560 }, 150);
	ctx.fillRect(32, 694, LEAD.w - 64, 2);
	line(ctx, news.lead.mark, middle, 736, 34, LEAD.w - 60);

	sheet(ctx, TITLE, GREEN);
	ctx.fillStyle = PAPER;
	line(ctx, news.title, TITLE.x + TITLE.w / 2, 94, 96, TITLE.w - 80);

	NOTES.forEach((s, i) => {
		sheet(ctx, s, NOTE_PAPERS[i]);
		headline(ctx, news.notes[i].headline, { x: s.x + 28, y: s.y + 36, w: s.w - 56, h: 214 }, 84);
		line(ctx, news.notes[i].mark, s.x + s.w / 2, s.y + 292, 30, s.w - 60);
	});
}

function sheet(ctx: CanvasRenderingContext2D, s: Sheet, colour: string): void {
	ctx.fillStyle = colour;
	ctx.fillRect(s.x, s.y, s.w, s.h);
	ctx.fillStyle = INK;
}

/** One line in the current colour, smaller if it would not fit. */
function line(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, width: number): void {
	ctx.font = `600 ${String(size)}px ${FONT}`;
	ctx.fillText(text, x, y, width);
}

function headline(ctx: CanvasRenderingContext2D, text: string, box: Sheet, max: number): void {
	const leading = 0.92;
	const { size, lines } = fitText(text, { w: box.w, h: box.h, min: 24, max, leading }, (words, px) => {
		ctx.font = `600 ${String(px)}px ${FONT}`;
		return ctx.measureText(words).width;
	});
	const top = box.y + (box.h - lines.length * size * leading) / 2;
	lines.forEach((words, i) => {
		line(ctx, words, box.x + box.w / 2, top + size * (0.75 + i * leading), size, box.w);
	});
}

/** A paper of `w` × `h` metres showing its part of the canvas. */
function paper(kit: Kit, s: Sheet, w: number, h: number, m: THREE.Matrix4): void {
	const g = new THREE.PlaneGeometry(w, h);
	const uv = g.getAttribute('uv');
	for (let i = 0; i < uv.count; i++)
		uv.setXY(i, (s.x + uv.getX(i) * s.w) / CANVAS.w, 1 - (s.y + (1 - uv.getY(i)) * s.h) / CANVAS.h);
	kit.put('paper', g, m, '#ffffff', 0);
	g.dispose();
}

const placeAt = (stand: NewsStand): ((a: At) => THREE.Matrix4) => {
	const frame = matrix({ p: [stand.x, 0, stand.z], r: [0, stand.ry, 0] });
	return (a) => matrix(a, frame);
};

export function buildNews(kit: Kit): void {
	placard(kit);
	board(kit);
}

/** The placard: a sheet behind wire in a leaning iron frame, on two legs. */
function placard(kit: Kit): void {
	const at = placeAt(PLACARD);
	const lean = matrix({ p: [0, 0.62, 0], r: [-0.17, 0, 0] }, at({}));
	const on = (a: At): THREE.Matrix4 => matrix(a, lean);
	kit.put('iron', SHAPES.box, on({ s: [0.7, 1.02, 0.025] }), IRON);
	paper(kit, LEAD, 0.62, 0.93, on({ p: [0, 0, 0.016] }));
	for (const x of [-0.35, 0.35]) {
		kit.put('iron', SHAPES.box, on({ p: [x, -0.04, 0.01], s: [0.035, 1.16, 0.05] }), IRON);
		kit.put('iron', SHAPES.box, at({ p: [x, 0.53, -0.21], r: [0.2, 0, 0], s: [0.03, 1.1, 0.03] }), IRON);
	}
	for (const y of [-0.51, 0.51]) kit.put('iron', SHAPES.box, on({ p: [0, y, 0.01], s: [0.73, 0.035, 0.05] }), IRON);
}

/** The notice board: a painted frame on two posts, notes pinned to it, a lamp under its roof. */
function board(kit: Kit): void {
	const at = placeAt(NOTICE_BOARD);
	for (const x of [-0.92, 0.92]) kit.put('wood', SHAPES.box, at({ p: [x, 1.1, 0], s: [0.1, 2.2, 0.1] }), GREEN);
	kit.put('wood', SHAPES.box, at({ p: [0, 1.46, -0.01], s: [1.76, 1.4, 0.04] }), '#a98058');
	for (const y of [0.78, 2.14]) kit.put('wood', SHAPES.box, at({ p: [0, y, 0.01], s: [1.76, 0.08, 0.08] }), GREEN);
	paper(kit, TITLE, 1.4, 0.175, at({ p: [0, 1.985, 0.02] }));
	NOTES.forEach((s, i) => {
		const [x, y, turn] = HUNG[i];
		paper(kit, s, 0.75, 0.469, at({ p: [x, y, 0.018], r: [0, 0, turn] }));
		kit.put('bloom', SHAPES.sphere, at({ p: [x, y + 0.205, 0.025], s: [0.014, 0.014, 0.014] }), '#b3392e');
	});
	for (const side of [-1, 1])
		kit.put(
			'slate',
			SHAPES.box,
			at({ p: [0, 2.3, side * 0.13], r: [side * 0.6, 0, 0], s: [2.1, 0.04, 0.34] }),
			'#5a5c60',
		);
	kit.put('iron', SHAPES.box, at({ p: [0, 2.2, 0.14], s: [0.3, 0.03, 0.06] }), IRON);
	kit.put('lamp', SHAPES.box, at({ p: [0, 2.175, 0.14], s: [0.26, 0.03, 0.04] }), '#ffd59a');
}
