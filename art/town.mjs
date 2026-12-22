// The town at dusk: the square seen from the south, the café with its lamp lit, a guest on a bench with room for one
// more. Hand-written SVG in the grainy gouache technique (skill illustration-grainy-gouache), in Everroom's palette
// (docs/brand.md). Houses, lamps, lindens, benches and the fountain stand where the walkable town has them
// (src/lib/world/townplan.ts), put into perspective here. No image models.
//
//   node art/town.mjs            # writes docs/art/town.svg
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as G from '../.claude/skills/illustration-grainy-gouache/scripts/gouache.mjs';
import { BENCH, BENCHES, CAFE_HOUSE, FOUNTAIN, HOUSES, LAMPS, TREES } from '../src/lib/world/townplan.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, '..', 'docs', 'art', 'town.svg');
const p = 'et-';
const { f, tube, smooth } = G;
const rnd = G.rng(11);

// ---------- the view ----------
const W = 1200;
const H = 750;
const HORIZON = 330;
const FOCAL = 900;
const EYE = { x: 0, y: 4.6, z: 17 };
/** Pixels per metre at a depth. */
const per = (z) => FOCAL / Math.max(EYE.z - z, 0.5);
const at = (x, y, z) => [W / 2 + (x - EYE.x) * per(z), HORIZON + (EYE.y - y) * per(z)];
const poly = (pts) => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;
const shape = (d, fill, more = '') => `<path d="${d}" fill="${fill}"${more}/>`;

// ---------- colour ----------
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => {
	const [A, B] = [hex(a), hex(b)];
	return `#${A.map((v, i) =>
		Math.round(v + (B[i] - v) * t)
			.toString(16)
			.padStart(2, '0'),
	).join('')}`;
};
const DUSK = '#1f2f3a';
const LAMPLIGHT = '#f2c46d';
const INK = '#17191a';
const pick = (list) => list[Math.floor(rnd() * list.length)];

const defs = [];
const gradient = (id, stops, [x1, y1, x2, y2] = [0, 0, 0, 1]) => {
	defs.push(
		`<linearGradient id="${p}${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`,
	);
	return `url(#${p}${id})`;
};
const radial = (id, stops, [cx, cy, r] = [0.5, 0.5, 0.5]) => {
	defs.push(
		`<radialGradient id="${p}${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`,
	);
	return `url(#${p}${id})`;
};
const GLOW = radial('glow', [
	[0, '#ffe2a0', 0.95],
	[0.14, '#ffcf7a', 0.55],
	[0.45, '#f2a850', 0.17],
	[1, '#f2a850', 0],
]);
const POOL = radial('pool', [
	[0, '#ffd486', 0.5],
	[0.5, '#f2b25c', 0.2],
	[1, '#f2b25c', 0],
]);
/** What glows is gathered here and laid over the drawing with a screen blend. */
const glows = [];
const glow = (x, y, r, a = 1) =>
	glows.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${GLOW}" opacity="${a}"/>`);

// ---------- sky, hills, church ----------
const sky = () => {
	const base = gradient('sky', [
		[0, '#14222e'],
		[0.35, '#2a4353'],
		[0.68, '#7d6f70'],
		[0.88, '#d99a62'],
		[1, '#efb877'],
	]);
	const west = radial('west', [
		[0, '#ffcb85', 0.75],
		[0.5, '#e58f5a', 0.25],
		[1, '#e58f5a', 0],
	]);
	let s = `<rect width="${W}" height="${HORIZON + 60}" fill="${base}"/><ellipse cx="60" cy="330" rx="620" ry="290" fill="${west}"/>`;
	for (let i = 0; i < 70; i++) {
		const y = rnd() * 170;
		s += `<circle cx="${f(rnd() * W)}" cy="${f(y)}" r="${f(0.6 + rnd() * 1.1)}" fill="#fdf0d2" opacity="${f(0.85 - y / 260)}"/>`;
	}
	// clouds: long thin strokes with the last light under them
	for (const [x, y, len, c, a] of [
		[210, 118, 250, '#c98a72', 0.5],
		[60, 156, 210, '#e0a070', 0.55],
		[690, 60, 260, '#6d7480', 0.45],
		[1010, 128, 250, '#a37f7c', 0.45],
		[420, 48, 150, '#5d6b79', 0.45],
	]) {
		const line = [
			[x - len / 2, y + 3],
			[x - len / 6, y - 3],
			[x + len / 6, y + 2],
			[x + len / 2, y - 2],
		];
		s += shape(tube(line, [1, 11, 8, 1]), c, ` opacity="${a}"`);
	}
	// a thin moon
	s += shape('M1086 54 A25 25 0 1 0 1108 92 A21 21 0 0 1 1086 54Z', '#fbe7bd');
	glows.push(`<circle cx="1090" cy="78" r="95" fill="${GLOW}" opacity="0.28"/>`);
	return s;
};

const spruce = (x, base, h, w) => {
	const tiers = 5;
	let l = '';
	let r = '';
	for (let i = 0; i < tiers; i++) {
		const y = base - h + (h * (i + 1)) / tiers;
		const half = (w / 2) * ((i + 1) / tiers);
		l += `L${f(x - half)} ${f(y)}L${f(x - half * 0.55)} ${f(y - h * 0.03)}`;
		r = `L${f(x + half * 0.55)} ${f(y - h * 0.03)}L${f(x + half)} ${f(y)}${r}`;
	}
	return `M${f(x)} ${f(base - h)}${l}L${f(x)} ${f(base)}${r}Z`;
};
const hills = () => {
	let s = '';
	for (const [top, swing, c, h, step] of [
		[205, 22, '#4b5a5c', 46, 13],
		[245, 16, '#2c3f3c', 72, 19],
	]) {
		let d = '';
		for (let x = -20; x < W + 30; x += step * (0.7 + rnd() * 0.6)) {
			const y = top + Math.sin(x / 170 + top) * swing;
			d += spruce(x, y + h, h * (0.75 + rnd() * 0.6), h * 0.5);
		}
		const ridge = [];
		for (let x = -20; x <= W + 20; x += 40) ridge.push([x, top + Math.sin(x / 170 + top) * swing + h * 0.6]);
		s += shape(d + poly([...ridge, [W + 20, 420], [-20, 420]]), c);
	}
	return s;
};
const church = () => {
	const x = 902;
	const stone = gradient(
		'church',
		[
			[0, '#a58f80'],
			[1, '#57606a'],
		],
		[0, 0, 1, 0],
	);
	return [
		shape(`M${x - 17} 300V136H${x + 17}V300Z`, stone),
		shape(`M${x - 21} 138L${x - 9} 116L${x} 44L${x + 9} 116L${x + 21} 138Z`, '#33474b'),
		shape(`M${x} 44L${x + 9} 116L${x + 21} 138H${x}Z`, '#26373c'),
		`<path d="M${x} 45V29M${x - 5} 35H${x + 5}" stroke="#c9a15a" stroke-width="2" fill="none"/>`,
		shape(`M${x - 5} 168V156A5 5 0 0 1 ${x + 5} 156V168Z`, '#ffd27c'),
	].join('');
};

// ---------- houses ----------
const EAVES = 0.55;
const STOREY = 2.85;
const eaves = (h) => h.storeys * STOREY + EAVES;
const ROOF_RISE = 3.1;

/** A point on a house: `u` along the façade (right as seen from the street), `v` up, `o` out from the façade. */
const on =
	(h) =>
	(u, v, o = 0) => {
		const c = Math.cos(h.ry);
		const s = Math.sin(h.ry);
		const k = h.d / 2 + o;
		return at(h.x + c * u + s * k, v, h.z - s * u + c * k);
	};

function windowAt(P, u, v, w, h, trim, { lit, arch = false, box = false } = {}) {
	const outline = (grow, o) => {
		const [a, b, y0, y1] = [u - w / 2 - grow, u + w / 2 + grow, v - grow, v + h + grow];
		if (!arch) return poly([P(a, y0, o), P(b, y0, o), P(b, y1, o), P(a, y1, o)]);
		const r = (b - a) / 2;
		const top = Array.from({ length: 13 }, (_, i) => {
			const t = (Math.PI * i) / 12;
			return P(u + Math.cos(t) * r, y1 - r * 0.7 + Math.sin(t) * r * 0.7, o);
		});
		return poly([P(a, y0, o), P(b, y0, o), ...top]);
	};
	const glass = lit ? `url(#${p}${lit})` : `url(#${p}dark)`;
	let s = shape(outline(0.13, 0.04), trim) + shape(outline(0, 0.04), glass);
	const bar = (a, b, c, d) => shape(poly([P(a, c, 0.05), P(b, c, 0.05), P(b, d, 0.05), P(a, d, 0.05)]), trim);
	if (lit && !arch) {
		// curtains drawn aside
		for (const side of [-1, 1]) {
			const e = u + (side * w) / 2;
			s += shape(
				poly([
					P(e, v, 0.04),
					P(e - side * w * 0.13, v, 0.04),
					P(e - side * w * 0.3, v + h, 0.04),
					P(e, v + h, 0.04),
				]),
				'#fff0cf',
				' opacity="0.55"',
			);
		}
	}
	s += bar(u - 0.035, u + 0.035, v, v + h) + bar(u - w / 2, u + w / 2, v + h * 0.62, v + h * 0.62 + 0.07);
	if (arch) for (const k of [-0.25, 0.25]) s += bar(u + w * k - 0.025, u + w * k + 0.025, v, v + h * 0.88);
	// the sill
	s += shape(
		poly([
			P(u - w / 2 - 0.2, v - 0.24, 0.12),
			P(u + w / 2 + 0.2, v - 0.24, 0.12),
			P(u + w / 2 + 0.2, v - 0.1, 0.12),
			P(u - w / 2 - 0.2, v - 0.1, 0.12),
		]),
		mix(trim, INK, 0.25),
	);
	if (box) {
		for (let i = 0; i < 9; i++) {
			const [x, y] = P(u - w / 2 + (w * i) / 8, v + 0.02 + rnd() * 0.12, 0.2);
			s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(2.6 + rnd() * 1.6)}" fill="${pick(['#4f6b45', '#3c5537', '#6d8a5b', '#b04a7f', '#e08ab5'])}"/>`;
		}
	}
	if (lit) {
		const [x, y] = P(u, v + h / 2);
		glow(x, y, arch ? 85 : 42, arch ? 0.6 : 0.4);
	}
	return s;
}

function door(P, u, trim, colour) {
	const quad = (a, b, c, d, o = 0.05) => poly([P(a, c, o), P(b, c, o), P(b, d, o), P(a, d, o)]);
	return (
		shape(quad(u - 0.68, u + 0.68, 0.18, 2.62), trim) +
		shape(quad(u - 0.52, u + 0.52, 0.18, 2.0), colour) +
		shape(quad(u - 0.52, u + 0.52, 2.08, 2.48), `url(#${p}lit1)`) +
		shape(quad(u - 0.36, u - 0.06, 0.45, 1.8), mix(colour, INK, 0.3)) +
		shape(quad(u + 0.06, u + 0.36, 0.45, 1.8), mix(colour, INK, 0.3)) +
		shape(quad(u - 0.95, u + 0.95, 0, 0.18, 0.4), '#7f7a72')
	);
}

function house(h, n) {
	const P = on(h);
	const top = eaves(h);
	const cafe = h === CAFE_HOUSE;
	const half = h.w / 2;
	const wall = mix(h.wall, DUSK, cafe ? 0.14 : 0.36);
	const trim = mix(h.trim, DUSK, 0.18);
	const roof = h.roof === 'tile' ? '#83432f' : '#46525a';
	let s = '';
	// the end walls the eye can see
	for (const side of [-1, 1]) {
		const nx = Math.cos(h.ry) * side;
		const nz = -Math.sin(h.ry) * side;
		if (nx * (EYE.x - (h.x + nx * half)) + nz * (EYE.z - (h.z + nz * half)) <= 0) continue;
		const u = side * half;
		const end = [P(u, 0), P(u, top), P(u, top + ROOF_RISE, -h.d / 2), P(u, top, -h.d), P(u, 0, -h.d)];
		s += shape(poly(end), mix(wall, INK, 0.28));
	}
	// the roof's street side, with its courses of tiles
	const course = (t, spread = 0.25) => {
		const o = 0.4 - (h.d / 2 + 0.4) * t;
		const v = top - 0.1 + (ROOF_RISE + 0.1) * t;
		return [P(-half - spread, v, o), P(half + spread, v, o)];
	};
	const [a, b] = course(0);
	const [c, d] = course(1);
	s += shape(
		poly([a, b, d, c]),
		gradient(`roof${n}`, [
			[0, mix(roof, DUSK, 0.35)],
			[1, mix(roof, DUSK, 0.1)],
		]),
	);
	for (let i = 1; i < 14; i++) {
		const [l, r] = course(i / 14);
		s += `<path d="M${f(l[0])} ${f(l[1])}L${f(r[0])} ${f(r[1])}" stroke="${mix(roof, INK, 0.5)}" stroke-width="1.3" opacity="0.6"/>`;
	}
	for (let i = 0; i < h.w * 5; i++) {
		const t = Math.floor(rnd() * 13) / 14;
		const u = -half + rnd() * (h.w - 0.5);
		const q = (k, e) => P(u + e, top - 0.1 + (ROOF_RISE + 0.1) * k, 0.4 - (h.d / 2 + 0.4) * k);
		s += shape(
			poly([q(t, 0), q(t, 0.45), q(t + 1 / 14, 0.45), q(t + 1 / 14, 0)]),
			pick(['#c07850', '#1d2226']),
			' opacity="0.2"',
		);
	}
	// the façade
	const front = poly([P(-half, 0), P(half, 0), P(half, top), P(-half, top)]);
	s += shape(
		front,
		gradient(`wall${n}`, [
			[0, mix(wall, DUSK, 0.3)],
			[0.55, wall],
			[1, mix(wall, LAMPLIGHT, 0.2)],
		]),
	);
	if (h.cladding === 'boards') {
		let lines = '';
		for (let u = -half + 0.3; u < half; u += 0.3) {
			const [l, r] = [P(u, 0), P(u, top)];
			lines += `M${f(l[0])} ${f(l[1])}L${f(r[0])} ${f(r[1])}`;
		}
		s += `<path d="${lines}" stroke="${mix(wall, INK, 0.45)}" stroke-width="1" opacity="0.5" fill="none"/>`;
	}
	const band = (v0, v1, o, colour) =>
		shape(poly([P(-half, v0, o), P(half, v0, o), P(half, v1, o), P(-half, v1, o)]), colour);
	s +=
		band(0, 0.45, 0.05, '#5f5b57') +
		band(top - 0.28, top, 0.2, trim) +
		band(STOREY + 0.28, STOREY + 0.4, 0.08, trim);
	for (const side of [-1, 1]) {
		const [u0, u1] = side < 0 ? [-half, -half + 0.22] : [half - 0.22, half];
		s += shape(poly([P(u0, 0.45, 0.03), P(u1, 0.45, 0.03), P(u1, top, 0.03), P(u0, top, 0.03)]), trim);
	}
	// windows, storey by storey
	const columns = Math.max(2, Math.floor(h.w / 1.95));
	for (let floor = cafe ? 1 : 0; floor < h.storeys; floor++) {
		for (let i = 0; i < columns; i++) {
			const u = -half + (h.w * (i + 0.5)) / columns;
			if (floor === 0 && h.door !== null && Math.abs(u - h.door) < 1.25) continue;
			const lit = rnd() < 0.55 ? pick(['lit1', 'lit2', 'lit3']) : null;
			s += windowAt(P, u, floor * STOREY + 1.05, 0.95, 1.4, trim, { lit, box: floor === 1 && rnd() < 0.6 });
		}
	}
	if (cafe) s += cafeFront(P, trim);
	else if (h.door !== null) s += door(P, h.door, trim, pick(['#2f4a45', '#5b2f2a', '#3b4a2f']));
	// a chimney on the ridge, its smoke going straight up
	const cu = half * (n % 2 ? 0.45 : -0.5);
	const [x, y] = P(cu, top + ROOF_RISE, -h.d / 2);
	s += shape(`M${f(x - 10)} ${f(y + 14)}V${f(y - 24)}H${f(x + 10)}V${f(y + 14)}Z`, '#6b4438');
	s += shape(`M${f(x - 13)} ${f(y - 24)}V${f(y - 30)}H${f(x + 13)}V${f(y - 24)}Z`, '#4c332d');
	const smoke = [
		[x, y - 32],
		[x + 7, y - 52],
		[x - 3, y - 74],
		[x + 12, y - 100],
	];
	return (
		G.grained(p, s, 'grainL') +
		shape(tube(smoke, [5, 11, 15, 3]), '#d8c3b4', ` opacity="0.26" filter="url(#${p}soft)"`)
	);
}

/** The café's ground floor: two arched windows, the open door with the fox host in it, the sign and the orchid. */
function cafeFront(P, trim) {
	const u = CAFE_HOUSE.door;
	let s = '';
	for (const [wu, w] of [
		[-4.1, 2.3],
		[-1.2, 2.3],
		[4.3, 2.3],
	]) {
		s += windowAt(P, wu, 0.85, w, 2.05, trim, { lit: 'lit1', arch: true });
		// hanging lamp and a table inside
		const [lx, ly] = P(wu, 2.35);
		const [, topY] = P(wu, 2.75);
		s += `<path d="M${f(lx)} ${f(topY)}V${f(ly)}" stroke="#4a2c1a" stroke-width="1.5"/>`;
		s += shape(`M${f(lx - 9)} ${f(ly + 7)}Q${f(lx)} ${f(ly - 9)} ${f(lx + 9)} ${f(ly + 7)}Z`, '#5c3820');
	}
	// guests by the window, only as shapes against the light
	for (const [gu, ears] of [
		[-4.7, 'round'],
		[-3.5, 'long'],
	]) {
		const [x, y] = P(gu, 1.45);
		const e =
			ears === 'long'
				? `M${f(x - 5)} ${f(y - 5)}Q${f(x - 8)} ${f(y - 23)} ${f(x - 3)} ${f(y - 22)}Q${f(x - 1)} ${f(y - 14)} ${f(x)} ${f(y - 7)}Q${f(x + 2)} ${f(y - 20)} ${f(x + 6)} ${f(y - 21)}Q${f(x + 8)} ${f(y - 14)} ${f(x + 5)} ${f(y - 4)}Z`
				: `M${f(x - 9)} ${f(y - 4)}a4 4 0 1 1 8 -3a4 4 0 0 1 9 2Z`;
		s += shape(e, '#6a3a1c');
		s += `<circle cx="${f(x)}" cy="${f(y)}" r="8" fill="#6a3a1c"/>`;
		const [, sill] = P(gu, 0.85);
		s += shape(
			`M${f(x - 12)} ${f(sill)}Q${f(x - 11)} ${f(y + 6)} ${f(x)} ${f(y + 6)}Q${f(x + 11)} ${f(y + 6)} ${f(x + 12)} ${f(sill)}Z`,
			'#6a3a1c',
		);
	}
	// the orchid on the sill
	// clear of the lamp post in front
	const [ox, oy] = P(-0.55, 0.85);
	s += `<path d="M${f(ox)} ${f(oy - 9)}Q${f(ox - 2)} ${f(oy - 26)} ${f(ox + 11)} ${f(oy - 35)}" stroke="#3c5537" stroke-width="2" fill="none"/>`;
	s += shape(`M${f(ox - 7)} ${f(oy - 10)}H${f(ox + 7)}L${f(ox + 5)} ${f(oy)}H${f(ox - 5)}Z`, '#a8603a');
	for (const [dx, dy, r] of [
		[3, -30, 5],
		[11, -36, 5.5],
		[-1, -22, 4],
	]) {
		for (let i = 0; i < 5; i++) {
			const t = (i * 2 * Math.PI) / 5 - Math.PI / 2;
			s += `<circle cx="${f(ox + dx + Math.cos(t) * r * 0.55)}" cy="${f(oy + dy + Math.sin(t) * r * 0.55)}" r="${f(r * 0.5)}" fill="#b04a7f"/>`;
		}
		s += `<circle cx="${f(ox + dx)}" cy="${f(oy + dy)}" r="${f(r * 0.32)}" fill="#f2c46d"/>`;
	}
	// the open door
	s += windowAt(P, u, 0.18, 1.5, 2.72, trim, { lit: 'lit1', arch: true });
	const inner = [P(u - 0.75, 0.18), P(u + 0.75, 0.18), P(u + 0.75, 2.0), P(u - 0.75, 2.0)];
	s += shape(poly(inner), `url(#${p}lit2)`);
	const step = (o, v) =>
		shape(
			poly([P(u - 1.1 - o, v - 0.1, o), P(u + 1.1 + o, v - 0.1, o), P(u + 1.1 + o, v, o), P(u - 1.1 - o, v, o)]),
			'#a08a6c',
		);
	s += step(0.1, 0.18) + step(0.4, 0.1);
	const [hx, hy] = P(u, 0.16);
	s += foxHost(hx, hy, 0.62);
	// the sign: a board over the door with the mark's arch, and a lantern either side
	const sign = [P(u - 1.5, 3.32, 0.12), P(u + 1.5, 3.32, 0.12), P(u + 1.5, 3.98, 0.12), P(u - 1.5, 3.98, 0.12)];
	s += shape(poly(sign), '#5a3823', ' stroke="#b98a66" stroke-width="2.5"');
	const [sx, sy] = P(u, 3.65, 0.12);
	s += `<text x="${f(sx)}" y="${f(sy + 5)}" text-anchor="middle" font-family="'Cormorant Garamond', Georgia, serif" font-weight="600" font-size="17" fill="#f2c46d" letter-spacing="1">Everroom</text>`;
	for (const k of [-1.25, 1.25]) {
		const [x, y] = P(u + k, 2.35, 0.2);
		s += shape(
			`M${f(x - 4)} ${f(y - 6)}H${f(x + 4)}L${f(x + 3)} ${f(y + 6)}H${f(x - 3)}Z`,
			'#ffe0a0',
			' stroke="#1b1512" stroke-width="1.6"',
		);
		glow(x, y, 52, 0.9);
	}
	return s;
}

// ---------- the animals ----------
const place = (x, y, s, inner) => `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})">${inner}</g>`;
const EYES = (y, gap, r = 3.4) =>
	[-gap, gap]
		.map(
			(x) =>
				`<circle cx="${x}" cy="${y}" r="${r}" fill="#0d0809"/><circle cx="${x + 1}" cy="${y - 1.2}" r="1.1" fill="#fff3e2"/>`,
		)
		.join('');

/** The fox host, feet at the origin, about 74 tall, one paw raised. */
function foxHost(x, y, s) {
	return place(
		x,
		y,
		s,
		[
			shape('M12 -8C34 -4 38 -26 28 -36C26 -24 20 -18 10 -18Z', '#d23e0e'),
			shape('M28 -36C34 -30 34 -22 30 -16C27 -22 26 -28 28 -36Z', '#ffe6c4'),
			shape('M-15 0C-19 -22 -12 -42 0 -42C12 -42 19 -22 15 0Z', `url(#${p}fox)`),
			shape('M-10 -1C-12 -16 -9 -30 0 -30C9 -30 12 -16 10 -1Z', '#efe7d8'),
			shape(
				tube(
					[
						[-10, -34],
						[-20, -40],
						[-23, -54],
					],
					[8, 7, 7],
				),
				'#d23e0e',
			),
			shape('M-19 -62L-17 -82L-4 -72Z M19 -62L17 -82L4 -72Z', '#7a2a0c'),
			shape('M-21 -60C-19 -76 19 -76 21 -60C18 -48 8 -42 0 -40C-8 -42 -18 -48 -21 -60Z', `url(#${p}fox)`),
			shape(
				'M-20 -58C-12 -58 -5 -56 0 -50C5 -56 12 -58 20 -58C17 -48 8 -42 0 -40C-8 -42 -17 -48 -20 -58Z',
				'#ffe6c4',
			),
			EYES(-60, 8.5),
			'<ellipse cx="0" cy="-46" rx="3.2" ry="2.4" fill="#0d0809"/>',
			shape('M-14 -41Q0 -33 14 -41L13 -35Q0 -27 -13 -35Z', '#4f6b45'),
		].join(''),
	);
}

function badger(x, y, s) {
	return place(
		x,
		y,
		s,
		[
			shape('M-20 0C-26 -26 -16 -50 0 -50C16 -50 26 -26 20 0Z', `url(#${p}badger)`),
			shape('M-13 0C-15 -18 -10 -34 0 -34C10 -34 15 -18 13 0Z', '#3a3738'),
			'<ellipse cx="-9" cy="0" rx="8" ry="4" fill="#191516"/><ellipse cx="9" cy="0" rx="8" ry="4" fill="#191516"/>',
			// a board game under the arm
			shape('M10 -34L36 -30L34 -14L8 -18Z', '#8a5a3b'),
			shape('M13 -31L33 -28L32 -17L11 -21Z', '#efe7d8'),
			shape('M13 -31L23 -29.5L22 -24.5L12 -26Z M22 -24.5L32.5 -23L32 -17L21 -19Z', '#4f6b45'),
			shape(
				tube(
					[
						[16, -40],
						[27, -30],
						[22, -20],
					],
					[9, 9, 8],
				),
				'#2b2829',
			),
			'<circle cx="-17" cy="-80" r="6" fill="#efe7d8"/><circle cx="17" cy="-80" r="6" fill="#efe7d8"/><circle cx="-17" cy="-80" r="3.4" fill="#2b2829"/><circle cx="17" cy="-80" r="3.4" fill="#2b2829"/>',
			shape('M-22 -66C-22 -86 22 -86 22 -66C20 -54 9 -46 0 -46C-9 -46 -20 -54 -22 -66Z', '#f4e8d3'),
			shape(
				'M-16 -78C-8 -80 -5 -66 -5 -52C-13 -53 -18 -62 -16 -78Z M16 -78C8 -80 5 -66 5 -52C13 -53 18 -62 16 -78Z',
				'#2b2829',
			),
			[-10, 10]
				.map(
					(e) =>
						`<circle cx="${e}" cy="-65" r="3.6" fill="#f7d6a6"/><circle cx="${e}" cy="-65" r="2.7" fill="#0d0809"/>`,
				)
				.join(''),
			'<ellipse cx="0" cy="-51" rx="4" ry="3" fill="#0d0809"/>',
			shape('M-17 -47Q0 -36 17 -47L16 -39Q0 -29 -16 -39Z M-13 -40L-5 -37L-8 -18L-16 -21Z', '#b04a7f'),
		].join(''),
	);
}

function owl(x, y, s) {
	return place(
		x,
		y,
		s,
		[
			'<path d="M-8 0V-6M8 0V-6" stroke="#d88a1e" stroke-width="5" stroke-linecap="round"/>',
			shape(
				'M-24 -34C-26 -68 -14 -76 0 -76C14 -76 26 -68 24 -34C22 -10 10 -4 0 -4C-10 -4 -22 -10 -24 -34Z',
				`url(#${p}owl)`,
			),
			shape('M-22 -72L-18 -86L-7 -74Z M22 -72L18 -86L7 -74Z', '#a9531a'),
			shape('M-13 -28C-13 -42 13 -42 13 -28C13 -14 6 -8 0 -8C-6 -8 -13 -14 -13 -28Z', '#f6d8ab'),
			'<path d="M-7 -28q3 4 6 0M1 -28q3 4 6 0M-3 -20q3 4 6 0" stroke="#a9531a" stroke-width="1.8" fill="none"/>',
			shape(
				'M-24 -46C-32 -34 -30 -16 -20 -10C-18 -22 -18 -36 -24 -46Z M24 -46C32 -34 30 -16 20 -10C18 -22 18 -36 24 -46Z',
				'#7a3510',
			),
			'<circle cx="-9" cy="-61" r="10" fill="#ffe6c4"/><circle cx="9" cy="-61" r="10" fill="#ffe6c4"/>',
			EYES(-61, 8.5, 5),
			shape('M-3.5 -56H3.5L0 -49Z', '#d88a1e'),
			shape('M-20 -49Q0 -38 20 -49L19 -40Q0 -30 -19 -40Z M8 -41L16 -44L19 -24L11 -22Z', '#6d8fa3'),
		].join(''),
	);
}

/** A hare from behind on a bench, the seat at the origin: long ears against the lit café. */
function hareBack(x, y, s) {
	return place(
		x,
		y,
		s,
		[
			shape('M-24 6C-27 -26 -16 -46 0 -46C16 -46 27 -26 24 6Z', `url(#${p}hare)`),
			shape('M-13 -74C-24 -100 -22 -124 -13 -124C-4 -122 -2 -98 -3 -76Z', '#a97b55'),
			shape('M4 -76C6 -100 14 -120 23 -118C30 -114 24 -92 13 -73Z', '#96694a'),
			'<ellipse cx="0" cy="-64" rx="20" ry="19" fill="url(#et-hare)"/>',
			shape('M-19 -50Q0 -40 19 -50L20 -39Q0 -28 -20 -39Z', '#f2c46d'),
			shape('M6 -39L16 -42L20 -14L9 -12Z', '#d9a648'),
			'<path d="M-18 -43Q0 -33 18 -43" stroke="#c08c35" stroke-width="1.6" fill="none"/>',
		].join(''),
	);
}

// ---------- the square ----------
/** How much lamplight falls on a spot of ground, 0 to 1. */
const lights = [
	...LAMPS.map((l) => ({ ...l, k: 1 })),
	{ x: CAFE_HOUSE.x + CAFE_HOUSE.door, z: -8, k: 1.7 },
	{ x: -9, z: -8.4, k: 0.8 },
	{ x: -1.8, z: -8.4, k: 0.8 },
];
const lightAt = (x, z) =>
	Math.min(
		1,
		lights.reduce((sum, l) => sum + l.k / (1 + ((x - l.x) ** 2 + (z - l.z) ** 2) / 5), 0),
	);

function ground() {
	let s = `<rect y="${HORIZON + 40}" width="${W}" height="${H - HORIZON - 40}" fill="#262c2f"/>`;
	const stones = new Map();
	for (let z = -8.9; z < 9; z += 0.42) {
		const m = per(z);
		const reach = W / 2 / m + 0.6;
		const shift = rnd() * 0.5;
		for (let x = -reach + shift; x < reach; x += 0.56) {
			const pavement = z < -7.7;
			const [sx, sy] = at(x, 0, z);
			// arcs round the fountain: the light catches every other ring
			const ring = Math.sin(Math.hypot(x, z) * 2.6) * 0.06;
			const light = Math.round((lightAt(x, z) * 0.85 + ring + rnd() * 0.14) * 11) / 11;
			const c = mix(
				pavement ? '#5f6262' : '#434b50',
				pavement ? '#e6bd84' : '#c99a64',
				Math.max(0, Math.min(1, light)),
			);
			const rx = m * (0.235 + rnd() * 0.035);
			const ry = ((m * m) / FOCAL) * EYE.y * 0.185;
			const d = `M${f(sx - rx)} ${f(sy)}a${f(rx)} ${f(ry)} 0 1 0 ${f(rx * 2)} 0a${f(rx)} ${f(ry)} 0 1 0 ${f(-rx * 2)} 0`;
			stones.set(c, (stones.get(c) ?? '') + d);
		}
	}
	for (const [c, d] of stones) s += shape(d, c);
	return s;
}

/** A pool of light on the ground, flattened as the ground is. */
const pool = (x, z, r, a = 1) => {
	const [sx, sy] = at(x, 0, z);
	const [, far] = at(x, 0, z - r);
	const [, near] = at(x, 0, Math.min(z + r, EYE.z - 6));
	glows.push(
		`<ellipse cx="${f(sx)}" cy="${f(sy)}" rx="${f(r * per(z))}" ry="${f((near - far) / 2)}" fill="${POOL}" opacity="${a}"/>`,
	);
};
const shade = (x, z, r, a = 0.45) => {
	const [sx, sy] = at(x, 0, z);
	return `<ellipse cx="${f(sx)}" cy="${f(sy)}" rx="${f(r * per(z))}" ry="${f(((r * per(z) ** 2) / FOCAL) * EYE.y)}" fill="#0c1216" opacity="${a}" filter="url(#${p}soft)"/>`;
};

function lamp({ x, z }) {
	const m = per(z);
	const [sx, base] = at(x, 0, z);
	const [, y] = at(x, 3.7, z);
	const w = m * 0.19;
	glow(sx, y - w * 1.2, m * 3.2);
	pool(x, z, 3.6);
	return (
		shade(x, z, 0.4) +
		shape(
			`M${f(sx - m * 0.05)} ${f(y)}H${f(sx + m * 0.05)}L${f(sx + m * 0.07)} ${f(base - m * 0.7)}L${f(sx + m * 0.17)} ${f(base)}H${f(sx - m * 0.17)}L${f(sx - m * 0.07)} ${f(base - m * 0.7)}Z`,
			INK,
		) +
		shape(
			`M${f(sx - w * 0.75)} ${f(y)}L${f(sx - w * 1.15)} ${f(y - w * 2.5)}H${f(sx + w * 1.15)}L${f(sx + w * 0.75)} ${f(y)}Z`,
			'#ffe7ac',
			` stroke="${INK}" stroke-width="2.2"`,
		) +
		shape(
			`M${f(sx - w * 1.5)} ${f(y - w * 2.5)}L${f(sx)} ${f(y - w * 3.9)}L${f(sx + w * 1.5)} ${f(y - w * 2.5)}Z`,
			INK,
		)
	);
}

function linden({ x, z, h }) {
	const m = per(z);
	const [sx, base] = at(x, 0, z);
	const height = h * 0.8 * m;
	const r = 1.75 * m;
	const cy = base - height + r;
	const trunk = tube(
		[
			[sx, base],
			[sx - 2, base - height * 0.3],
			[sx + 1, cy],
		],
		[m * 0.42, m * 0.27, m * 0.16],
	);
	let s = shape(trunk, '#3a2a20');
	const rim = Array.from({ length: 14 }, (_, i) => {
		const t = (i / 14) * 2 * Math.PI;
		const k = r * (0.9 + rnd() * 0.2);
		return [sx + Math.cos(t) * k, cy + Math.sin(t) * k * 1.15];
	});
	s += shape(smooth(rim, true), `url(#${p}crown)`);
	for (let i = 0; i < 170; i++) {
		const t = rnd() * 2 * Math.PI;
		const k = Math.sqrt(rnd()) * r;
		const [lx, ly] = [sx + Math.cos(t) * k, cy + Math.sin(t) * k * 1.15];
		// lit from the lamps below, dark at the top
		const low = (ly - cy) / r;
		const c =
			low > 0.35 ? pick(['#a08a45', '#7f8a4a', '#c79a4c']) : pick(['#3b5539', '#4f6b45', '#2b4130', '#5f7a4d']);
		s += `<ellipse cx="${f(lx)}" cy="${f(ly)}" rx="${f(3 + rnd() * 3)}" ry="${f(2 + rnd() * 1.6)}" transform="rotate(${f(rnd() * 180)} ${f(lx)} ${f(ly)})" fill="${c}"/>`;
	}
	return shade(x, z, 1.3, 0.35) + G.grained(p, s, 'grainL');
}

/** A box turned by `ry` round a point: only the sides facing the eye, far ones first. */
function box(at0, ry, [x0, x1], [y0, y1], [z0, z1], colour) {
	const c = Math.cos(ry);
	const s = Math.sin(ry);
	const w = (x, z) => [at0.x + c * x + s * z, at0.z - s * x + c * z];
	const sides = [
		[[x0, z1], [x1, z1], 0.12, [0, 1]],
		[[x1, z0], [x0, z0], 0.12, [0, -1]],
		[[x1, z1], [x1, z0], 0.35, [1, 0]],
		[[x0, z0], [x0, z1], 0.35, [-1, 0]],
	];
	let d = '';
	for (const [a, b, dark, [nx, nz]] of sides) {
		const [ax, az] = w(...a);
		const [bx, bz] = w(...b);
		const n = [c * nx + s * nz, -s * nx + c * nz];
		if (n[0] * (EYE.x - ax) + n[1] * (EYE.z - az) <= 0) continue;
		d += shape(poly([at(ax, y0, az), at(bx, y0, bz), at(bx, y1, bz), at(ax, y1, az)]), mix(colour, INK, dark));
	}
	const lid = [w(x0, z0), w(x1, z0), w(x1, z1), w(x0, z1)].map(([x, z]) => at(x, y1, z));
	return d + shape(poly(lid), mix(colour, LAMPLIGHT, 0.25));
}

function bench(b, sitter = '') {
	const half = BENCH.width / 2;
	const wood = '#8a5a3b';
	const part = (xs, ys, zs, c = wood) => box(b, b.ry, xs, ys, zs, c);
	const legs = [-half + 0.12, half - 0.2]
		.map((x) => part([x, x + 0.08], [0, BENCH.seat], [-0.24, 0.24], '#2b2d2e'))
		.join('');
	const seat = part([-half, half], [BENCH.seat, BENCH.seat + 0.06], [-0.28, 0.28]);
	const back =
		[-half + 0.12, half - 0.2]
			.map((x) => part([x, x + 0.08], [BENCH.seat, 0.98], [-0.34, -0.29], '#2b2d2e'))
			.join('') +
		part([-half, half], [0.58, 0.72], [-0.3, -0.26]) +
		part([-half, half], [0.8, 0.96], [-0.32, -0.28]);
	// facing the eye the back is behind whoever sits there; facing away it is in front
	const facing = Math.cos(b.ry) > -0.01;
	return shade(b.x, b.z, 1.05, 0.5) + legs + (facing ? back + seat + sitter : seat + sitter + back);
}

function fountain() {
	const { x, z, r } = FOUNTAIN;
	const m = per(z);
	const flat = (m * EYE.y) / FOCAL;
	const ring = (v, k, fill) => {
		const [sx, sy] = at(x, v, z);
		return `<ellipse cx="${f(sx)}" cy="${f(sy)}" rx="${f(k * m)}" ry="${f(k * m * flat)}" fill="${fill}"/>`;
	};
	const drum = (k0, v0, k1, v1, fill) => {
		const [sx, y0] = at(x, v0, z);
		const [, y1] = at(x, v1, z);
		const [a, b] = [k0 * m, k1 * m];
		return shape(
			`M${f(sx - b)} ${f(y1)}L${f(sx - a)} ${f(y0)}A${f(a)} ${f(a * flat)} 0 0 0 ${f(sx + a)} ${f(y0)}L${f(sx + b)} ${f(y1)}Z`,
			fill,
		);
	};
	const stone = `url(#${p}stone)`;
	const [sx, bowl] = at(x, 1.55, z);
	const [, water] = at(x, 0.5, z);
	let s = shade(x, z, r * 1.25, 0.5);
	s += drum(r, 0, r, 0.58, stone) + ring(0.58, r, '#a99c88') + ring(0.55, r - 0.2, '#2c4b57');
	s += ring(0.52, r - 0.55, '#4b7480') + drum(0.28, 0.5, 0.18, 1.4, stone) + drum(0.2, 1.3, 0.75, 1.6, stone);
	s += ring(1.6, 0.75, '#b8aa93') + ring(1.59, 0.62, '#6f9aa3') + drum(0.1, 1.55, 0.07, 2.05, stone);
	let jets = '';
	for (const k of [-1, -0.55, 0.55, 1]) {
		const e = sx + k * 0.72 * m;
		jets += `M${f(e)} ${f(bowl)}Q${f(e + k * 13)} ${f(bowl + 6)} ${f(e + k * 15)} ${f(water + 3)}`;
	}
	for (const k of [-1, 1])
		jets += `M${f(sx)} ${f(bowl - 28)}Q${f(sx + k * 14)} ${f(bowl - 40)} ${f(sx + k * 20)} ${f(bowl)}`;
	s += `<path d="${jets}" fill="none" stroke="#e8f0e6" stroke-width="2.4" stroke-linecap="round" opacity="0.7"/>`;
	// the café's light in the water
	s += `<ellipse cx="${f(sx - 48)}" cy="${f(water - 3)}" rx="20" ry="3" fill="#f2c46d" opacity="0.7"/><ellipse cx="${f(sx + 50)}" cy="${f(water + 1)}" rx="13" ry="2.4" fill="#f2c46d" opacity="0.5"/>`;
	return G.grained(p, s, 'grainL');
}

/** Small lamps on a line between the two lamp posts in front of the houses. */
function garland() {
	const [x0, y0] = at(-7, 4.5, -8.2);
	const [x1, y1] = at(7, 4.5, -8.2);
	const dip = (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(Math.PI * t) * 14];
	let s = `<path d="${Array.from(
		{ length: 31 },
		(_, i) =>
			`${i ? 'L' : 'M'}${dip(i / 30)
				.map(f)
				.join(' ')}`,
	).join('')}" fill="none" stroke="${INK}" stroke-width="1.6"/>`;
	for (let i = 1; i < 18; i++) {
		const [x, y] = dip(i / 18);
		s += `<circle cx="${f(x)}" cy="${f(y + 4)}" r="3.4" fill="#ffe3a2"/>`;
		glow(x, y + 4, 20, 0.7);
	}
	return s;
}

// ---------- put together, far things first ----------
gradient('lit1', [
	[0, '#ffe3a0'],
	[1, '#eda24a'],
]);
gradient('lit2', [
	[0, '#f8cb78'],
	[1, '#d98a3c'],
]);
gradient('lit3', [
	[0, '#ffedc2'],
	[1, '#f2c46d'],
]);
gradient('dark', [
	[0, '#4a6270'],
	[1, '#1d2b34'],
]);
gradient(
	'stone',
	[
		[0, '#a88f70'],
		[0.45, '#8d8578'],
		[1, '#494d4f'],
	],
	[0, 0, 1, 0],
);
radial('crown', [
	[0, '#4f6b45'],
	[0.7, '#34503a'],
	[1, '#22372b'],
]);
radial('fox', [
	[0, '#ff6a30'],
	[0.6, '#e64a14'],
	[1, '#9c2406'],
]);
radial('badger', [
	[0, '#8c857d'],
	[0.7, '#5e5854'],
	[1, '#37322f'],
]);
radial('owl', [
	[0, '#f0962e'],
	[0.6, '#cf7426'],
	[1, '#8a3e04'],
]);
radial('hare', [
	[0, '#c79a70'],
	[0.65, '#a97b55'],
	[1, '#6e4a31'],
]);
defs.push(
	`<filter id="${p}soft" x="-50%" y="-100%" width="200%" height="300%"><feGaussianBlur stdDeviation="4"/></filter>`,
);
defs.push(
	`<filter id="${p}paper" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4"/><feColorMatrix type="matrix" values="0 0 0 0 0.12  0 0 0 0 0.08  0 0 0 0 0.08  0 -1.6 0 0 0.95"/></filter>`,
);
// the corners fall away into evening
const vignette = radial(
	'vignette',
	[
		[0.55, '#0d1518', 0],
		[1, '#0d1518', 0.6],
	],
	[0.45, 0.55, 0.75],
);

/** In front of the eye and inside the frame. */
const seen = ({ x, z }, margin = 0) => z < 8 && Math.abs(x) * per(z) < W / 2 + margin;
const houses = HOUSES.filter((h) => h.z < -4 && Math.abs(h.x) < 18).sort((a, b) => a.z - b.z);

const things = [];
const put = (z, s) => things.push({ z, s });
for (const t of TREES) if (t.kind === 'linden' && seen(t, 80)) put(t.z, linden(t));
for (const l of LAMPS) if (seen(l)) put(l.z, lamp(l));
put(-8.1, garland());
put(FOUNTAIN.z, fountain());
let guests = 0;
for (const b of BENCHES) {
	if (!seen(b)) continue;
	let sitter = '';
	if (b.place === 'cafeView') {
		// on the left half; the right half is free
		const [x, y] = at(b.x - 0.42, BENCH.seat + 0.05, b.z);
		sitter = G.grained(p, hareBack(x, y, 0.8), 'grainL');
		guests++;
	}
	put(b.z, bench(b, sitter));
}
for (const [draw, x, z] of [
	[badger, 5.3, 3.4],
	[owl, 6.35, 3.0],
]) {
	const [sx, sy] = at(x, 0, z);
	put(z, shade(x, z, 0.6, 0.5) + G.grained(p, draw(sx, sy, per(z) / 66), 'grainL'));
	guests++;
}
pool(CAFE_HOUSE.x + CAFE_HOUSE.door, -7.2, 4.6);
things.sort((a, b) => a.z - b.z);

const body = [
	sky(),
	hills(),
	church(),
	ground(),
	...houses.map(house),
	...things.map((t) => t.s),
	`<g style="mix-blend-mode:screen">${glows.join('')}</g>`,
	`<rect width="${W}" height="${H}" fill="${vignette}"/>`,
	`<rect width="${W}" height="${H}" filter="url(#${p}paper)" opacity="0.4"/>`,
].join('\n');

const label =
	"Everroom's town at dusk: the café with its door open on the square, a hare on a bench with room for one more";
const svg = `<svg role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">
<defs>${G.defs(p)}
${defs.join('\n')}
</defs>
${body}
</svg>
`;
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, svg);
console.log(
	`wrote ${path.relative(process.cwd(), out)}: ${houses.length} houses, ${guests} guests, ${Math.round(svg.length / 1024)} KB`,
);
