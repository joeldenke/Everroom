// Furniture: Chesterfield and rolled-arm sofas, club armchairs, round café tables, bentwood chairs and stools, a low
// coffee table, a bookcase with books, the rug. Each builder works in local space (front = +z, floor = y 0).
import * as THREE from 'three';
import {
	M,
	box,
	cbox,
	cyl,
	sphere,
	torus,
	lathe,
	tube,
	softBox,
	rnd,
	rr,
	occluder,
	type AddOptions,
	type Batch,
	type CafeRecord,
	type Deform,
	type PieceKey,
	type Vec2,
	type Vec3,
} from './kit';
import { oakTint } from './room';

const tint = (): THREE.Color => new THREE.Color(...oakTint(0.6));

/** Pillow bulge for cushions: the top and bottom faces dome, the sides belly out a little. */
const pillow =
	(top: number, side: number): Deform =>
	(v, n, h) => {
		const fx = 1 - Math.min((v.x / h.x) ** 2, 1);
		const fz = 1 - Math.min((v.z / h.z) ** 2, 1);
		const fy = 1 - Math.min((v.y / h.y) ** 2, 1);
		return top * fx * fz * Math.abs(n.y) ** 2 + side * fy * (Math.abs(n.x) * fz + Math.abs(n.z) * fx);
	};
/** Tufting: deep dimples at the buttons on the face pointing along `axis` (+z by default). */
function tufted(
	buttons: readonly Vec2[],
	depth = 0.024,
	sigma = 0.032,
	axis: 'x' | 'z' = 'z',
	sign = 1,
	bulge = 0.012,
): Deform {
	return (v, n) => {
		const nn = n[axis] * sign;
		if (nn < 0.3) return 0;
		let d = 0;
		for (const [a, c] of buttons) {
			const da = axis === 'z' ? v.x - a : v.z - a;
			const dc = v.y - c;
			d -= depth * Math.exp(-(da * da + dc * dc) / (sigma * sigma));
		}
		return (d + bulge) * nn;
	};
}
function diamond(x0: number, x1: number, y0: number, y1: number, nx: number, ny: number): Vec2[] {
	const out: Vec2[] = [];
	for (let j = 0; j < ny; j++) {
		const off = j % 2 ? 0.5 : 0;
		const cols = j % 2 ? nx - 1 : nx;
		for (let i = 0; i < cols; i++)
			out.push([x0 + ((i + off + 0.5) * (x1 - x0)) / nx, y0 + ((j + 0.5) * (y1 - y0)) / ny]);
	}
	return out;
}

function bunFeet(b: Batch, W: number, D: number, h = 0.09): void {
	const prof: Vec2[] = [
		[0, 0],
		[0.03, 0.002],
		[0.04, 0.02],
		[0.042, 0.045],
		[0.035, 0.07],
		[0.03, h],
		[0, h],
	];
	for (const sx of [-1, 1])
		for (const sz of [-1, 1])
			b.add('oak', lathe(prof, 10), M(sx * (W / 2 - 0.08), 0, sz * (D / 2 - 0.08)), { color: tint() });
}

/** Chesterfield: arms as high as the back, both rolled and deep-buttoned. */
export function chesterfield(b: Batch, X: CafeRecord, mat: PieceKey, W = 2.15, D = 0.95, seats = 3): void {
	const H = 0.76;
	const armW = 0.25;
	const backD = 0.24;
	bunFeet(b, W, D);
	b.add(mat, softBox(W, 0.26, D, 0.035, [8, 2, 4]), M(0, 0.09 + 0.13, 0));
	// back: deep-buttoned on its front face, crowned by a roll
	const bw = W - 2 * armW + 0.1;
	const bh = H - 0.35 - 0.08;
	const backBtn = diamond(-bw / 2 + 0.05, bw / 2 - 0.05, -bh / 2 + 0.05, bh / 2 - 0.03, 8, 3);
	b.add(mat, softBox(bw, bh, backD, 0.05, [30, 9, 2], tufted(backBtn)), M(0, 0.35 + bh / 2, -D / 2 + backD / 2));
	for (const [x, y] of backBtn)
		b.add(mat, sphere(0.012, 6, 4), M(x, 0.35 + bh / 2 + y, -D / 2 + backD + 0.002 - 0.017));
	b.add(
		mat,
		softBox(W - 0.04, 0.17, backD + 0.06, 0.08, [10, 3, 3], pillow(0.01, 0.004)),
		M(0, H - 0.085, -D / 2 + backD / 2 - 0.02),
	);
	// arms: buttoned inner face and a rolled top that overhangs outwards
	for (const s of [-1, 1]) {
		const ah = H - 0.35 - 0.08;
		const btn = diamond(-D / 2 + backD + 0.04, D / 2 - 0.08, -ah / 2 + 0.05, ah / 2 - 0.03, 4, 3);
		b.add(
			mat,
			softBox(armW, ah, D - 0.02, 0.05, [2, 9, 14], tufted(btn, 0.022, 0.03, 'x', -s)),
			M(s * (W / 2 - armW / 2), 0.35 + ah / 2, 0),
		);
		for (const [z, y] of btn)
			b.add(mat, sphere(0.012, 6, 4), M(s * (W / 2 - armW) + s * 0.006, 0.35 + ah / 2 + y, z));
		b.add(
			mat,
			softBox(armW + 0.07, 0.17, D + 0.02, 0.082, [4, 3, 9], pillow(0.008, 0.004)),
			M(s * (W / 2 - armW / 2 + 0.025), H - 0.09, 0.0),
		);
	}
	// loose seat cushions
	const cw = (W - 2 * armW) / seats;
	const cd = D - backD - 0.02;
	for (let i = 0; i < seats; i++) {
		const x = -W / 2 + armW + cw * (i + 0.5);
		b.add(
			mat,
			softBox(cw - 0.012, 0.14, cd, 0.05, [8, 3, 8], pillow(0.022, 0.012)),
			M(x, 0.35 + 0.07, -D / 2 + backD + cd / 2 + 0.01, 0, rr(-0.01, 0.01)),
		);
	}
	X.decals.push({ m: b.top.clone(), w: W + 0.25, d: D + 0.25, a: 0.55 });
	occluder(X, b, [-W / 2, 0.05, -D / 2], [W / 2, 0.5, D / 2]);
	occluder(X, b, [-W / 2, 0.05, -D / 2], [W / 2, H, -D / 2 + backD]);
}

/** Rolled-arm (Lawson) sofa: lower scroll arms, a plain back with loose back cushions. */
export function rolledSofa(
	b: Batch,
	X: CafeRecord,
	mat: PieceKey,
	W = 2.0,
	D = 0.92,
	seats = 2,
	scatter: PieceKey | null = null,
): void {
	const armH = 0.64;
	const backH = 0.82;
	const armW = 0.2;
	const backD = 0.18;
	bunFeet(b, W, D, 0.1);
	b.add(mat, softBox(W, 0.25, D, 0.03, [8, 2, 4]), M(0, 0.1 + 0.125, 0));
	b.add(
		mat,
		softBox(W - 0.02, backH - 0.35, backD, 0.07, [12, 5, 2], pillow(0, 0.008)),
		M(0, 0.35 + (backH - 0.35) / 2, -D / 2 + backD / 2),
	);
	for (const s of [-1, 1]) {
		b.add(
			mat,
			softBox(armW, armH - 0.35, D, 0.04, [2, 4, 6]),
			M(s * (W / 2 - armW / 2), 0.35 + (armH - 0.35) / 2 - 0.04, 0),
		);
		// the scroll: a fat roll overhanging outwards, with a pleated front fan
		b.add(
			mat,
			softBox(armW + 0.08, 0.15, D + 0.02, 0.074, [4, 3, 8], pillow(0.006, 0.004)),
			M(s * (W / 2 - armW / 2 + 0.035), armH - 0.08, 0),
		);
	}
	const cw = (W - 2 * armW) / seats;
	const cd = D - backD - 0.03;
	for (let i = 0; i < seats; i++) {
		const x = -W / 2 + armW + cw * (i + 0.5);
		b.add(
			mat,
			softBox(cw - 0.012, 0.15, cd, 0.06, [8, 3, 8], pillow(0.026, 0.014)),
			M(x, 0.35 + 0.075, -D / 2 + backD + cd / 2 + 0.02),
		);
		// back cushion leaning against the back
		b.add(
			mat,
			softBox(cw - 0.02, 0.44, 0.17, 0.07, [8, 8, 3], pillow(0, 0.03)),
			M(x, 0.5 + 0.2, -D / 2 + backD + 0.07, -0.2),
		);
	}
	if (scatter) {
		// scatter cushions in the corners
		for (const s of [-1, 1])
			b.add(
				scatter,
				softBox(0.4, 0.4, 0.12, 0.06, [6, 6, 2], pillow(0, 0.045)),
				M(s * (W / 2 - armW - 0.2), 0.68, -D / 2 + backD + 0.2, -0.3, s * 0.35, s * 0.12),
			);
	}
	X.decals.push({ m: b.top.clone(), w: W + 0.25, d: D + 0.25, a: 0.55 });
	occluder(X, b, [-W / 2, 0.05, -D / 2], [W / 2, 0.5, D / 2]);
	occluder(X, b, [-W / 2, 0.05, -D / 2], [W / 2, backH, -D / 2 + backD]);
}

/** Club armchair: a single-seat Chesterfield with a higher buttoned back. */
export function clubChair(b: Batch, X: CafeRecord, mat: PieceKey, W = 0.9, D = 0.88): void {
	const H = 0.86;
	const armW = 0.17;
	const backD = 0.22;
	bunFeet(b, W, D);
	b.add(mat, softBox(W, 0.26, D, 0.035, [5, 2, 4]), M(0, 0.22, 0));
	const bw = W - 2 * armW + 0.08;
	const bh = H - 0.35;
	const btn = diamond(-bw / 2 + 0.04, bw / 2 - 0.04, -bh / 2 + 0.06, bh / 2 - 0.06, 3, 4);
	b.add(mat, softBox(bw, bh, backD, 0.06, [12, 12, 2], tufted(btn)), M(0, 0.35 + bh / 2, -D / 2 + backD / 2));
	for (const [x, y] of btn) b.add(mat, sphere(0.012, 6, 4), M(x, 0.35 + bh / 2 + y, -D / 2 + backD - 0.015));
	b.add(
		mat,
		softBox(bw + 0.04, 0.16, backD + 0.04, 0.075, [8, 4, 3], pillow(0.01, 0.004)),
		M(0, H, -D / 2 + backD / 2 - 0.01),
	);
	for (const s of [-1, 1]) {
		b.add(mat, softBox(armW, 0.3, D - 0.02, 0.05, [2, 4, 5]), M(s * (W / 2 - armW / 2), 0.35 + 0.15, 0));
		b.add(
			mat,
			softBox(armW + 0.02, 0.12, D, 0.055, [4, 4, 10], pillow(0.004, 0.003)),
			M(s * (W / 2 - armW / 2 + 0.01), 0.62, 0),
		);
	}
	const cd = D - backD - 0.02;
	b.add(
		mat,
		softBox(W - 2 * armW - 0.01, 0.15, cd, 0.06, [8, 3, 8], pillow(0.026, 0.012)),
		M(0, 0.425, -D / 2 + backD + cd / 2 + 0.01),
	);
	X.decals.push({ m: b.top.clone(), w: W + 0.25, d: D + 0.25, a: 0.5 });
	occluder(X, b, [-W / 2, 0.05, -D / 2], [W / 2, 0.5, D / 2]);
	occluder(X, b, [-W / 2, 0.05, -D / 2], [W / 2, H, -D / 2 + backD]);
}

export function coffeeTable(b: Batch, X: CafeRecord, W = 1.15, D = 0.62): void {
	const h = 0.45;
	b.add('oak', cbox(W, 0.045, D, 0.012, 2), M(0, h - 0.0225, 0), { color: tint(), axis: 0 });
	b.add('oak', cbox(W - 0.14, 0.08, 0.025, 0.004), M(0, h - 0.085, D / 2 - 0.06), { color: tint(), axis: 0 });
	b.add('oak', cbox(W - 0.14, 0.08, 0.025, 0.004), M(0, h - 0.085, -D / 2 + 0.06), { color: tint(), axis: 0 });
	b.add('oak', cbox(0.025, 0.08, D - 0.14, 0.004), M(W / 2 - 0.06, h - 0.085, 0), { color: tint(), axis: 2 });
	b.add('oak', cbox(0.025, 0.08, D - 0.14, 0.004), M(-W / 2 + 0.06, h - 0.085, 0), { color: tint(), axis: 2 });
	b.add('oak', cbox(W - 0.12, 0.022, D - 0.12, 0.006), M(0, 0.12, 0), { color: tint(), axis: 0 });
	const leg: Vec2[] = [
		[0, 0],
		[0.022, 0],
		[0.026, 0.03],
		[0.02, 0.06],
		[0.03, 0.12],
		[0.022, 0.2],
		[0.02, 0.3],
		[0.026, 0.33],
		[0.026, h - 0.045],
		[0, h - 0.045],
	];
	for (const sx of [-1, 1])
		for (const sz of [-1, 1])
			b.add('oak', lathe(leg, 10), M(sx * (W / 2 - 0.055), 0, sz * (D / 2 - 0.055)), { color: tint() });
	X.decals.push({ m: b.top.clone(), w: W + 0.2, d: D + 0.2, a: 0.4 });
	occluder(X, b, [-W / 2, h - 0.05, -D / 2], [W / 2, h, D / 2]);
}

/** Round café table: an oak top with a moulded edge on a cast-iron pedestal. */
export function cafeTable(b: Batch, X: CafeRecord, r = 0.38): void {
	const h = 0.745;
	b.add(
		'oak',
		lathe(
			[
				[0, h - 0.034],
				[r - 0.012, h - 0.034],
				[r, h - 0.024],
				[r + 0.002, h - 0.012],
				[r - 0.006, h],
				[0, h],
			],
			32,
		),
		null,
		{ color: tint(), axis: 0 },
	);
	occluder(X, b, [-r, h - 0.06, -r], [r, h, r]);
	b.add('oak', cyl(r - 0.07, r - 0.07, 0.05, 20, true), M(0, h - 0.058, 0), { color: tint() });
	b.add(
		'iron',
		lathe(
			[
				[0, 0.06],
				[0.05, 0.06],
				[0.06, 0.09],
				[0.035, 0.13],
				[0.028, 0.2],
				[0.026, 0.55],
				[0.034, 0.62],
				[0.03, 0.66],
				[0.06, 0.69],
				[0.12, h - 0.034],
				[0, h - 0.034],
			],
			12,
		),
	);
	// four cast feet sweeping down to the floor
	for (let k = 0; k < 4; k++) {
		const a = (k * Math.PI) / 2 + Math.PI / 4;
		const p = (rad: number, y: number): Vec3 => [Math.cos(a) * rad, y, Math.sin(a) * rad];
		b.add('iron', tube([p(0.03, 0.12), p(0.12, 0.07), p(0.24, 0.025), p(0.29, 0.012)], 0.016, 8, 5));
		const [fx, fy, fz] = p(0.29, 0.006);
		b.add('iron', cyl(0.024, 0.026, 0.012, 8), M(fx, fy, fz));
	}
	X.decals.push({ m: b.top.clone(), w: 0.95, d: 0.95, a: 0.45, round: true });
}

/** Bentwood chair: steam-bent beech-like frame in dark oak, a back loop running down into the rear legs. */
export function bentwoodChair(b: Batch, X: CafeRecord, mat: PieceKey = 'oakDark'): void {
	const y = 0.46;
	const R = 0.205;
	b.add(mat, cyl(R - 0.004, R - 0.004, 0.012, 20), M(0, y - 0.004, 0), { axis: 0 });
	b.add(mat, torus(R, 0.017, 5, 24), M(0, y - 0.012, 0, Math.PI / 2));
	for (const s of [-1, 1])
		b.add(
			mat,
			tube(
				[
					[s * 0.13, y - 0.02, 0.14],
					[s * 0.15, 0.25, 0.165],
					[s * 0.17, 0, 0.19],
				],
				0.0145,
				5,
				5,
			),
		);
	const back: Vec3[] = [
		[-0.18, 0, -0.23],
		[-0.15, 0.25, -0.19],
		[-0.142, y - 0.01, -0.165],
		[-0.15, 0.62, -0.185],
		[-0.15, 0.78, -0.215],
		[-0.1, 0.88, -0.235],
		[0, 0.9, -0.24],
		[0.1, 0.88, -0.235],
		[0.15, 0.78, -0.215],
		[0.15, 0.62, -0.185],
		[0.142, y - 0.01, -0.165],
		[0.15, 0.25, -0.19],
		[0.18, 0, -0.23],
	];
	b.add(mat, tube(back, 0.0145, 40, 5));
	b.add(
		mat,
		tube(
			[
				[-0.11, y + 0.01, -0.175],
				[-0.11, 0.62, -0.19],
				[-0.07, 0.72, -0.205],
				[0, 0.745, -0.21],
				[0.07, 0.72, -0.205],
				[0.11, 0.62, -0.19],
				[0.11, y + 0.01, -0.175],
			],
			0.01,
			20,
			4,
		),
	);
	b.add(mat, torus(0.17, 0.009, 4, 20), M(0, 0.22, -0.01, Math.PI / 2, 0, 0, 1.0, 1.15, 1));
	X.decals.push({ m: b.top.clone(), w: 0.6, d: 0.62, a: 0.35, round: true });
}

export function barStool(b: Batch, X: CafeRecord, mat: PieceKey = 'oakDark'): void {
	const y = 0.76;
	b.add(
		'leatherOx',
		softBox(0.34, 0.05, 0.34, 0.024, [5, 2, 5], pillow(0.008, 0.002)),
		M(0, y + 0.02, 0, 0, Math.PI / 4),
	);
	b.add(mat, torus(0.17, 0.016, 5, 24), M(0, y - 0.01, 0, Math.PI / 2));
	b.add(mat, cyl(0.165, 0.165, 0.014, 20), M(0, y - 0.005, 0));
	for (let k = 0; k < 4; k++) {
		const a = (k * Math.PI) / 2 + Math.PI / 4;
		const c = Math.cos(a);
		const s = Math.sin(a);
		b.add(
			mat,
			tube(
				[
					[c * 0.13, y - 0.02, s * 0.13],
					[c * 0.17, 0.4, s * 0.17],
					[c * 0.22, 0, s * 0.22],
				],
				0.016,
				6,
				5,
			),
		);
	}
	b.add('brass', torus(0.19, 0.009, 4, 24), M(0, 0.3, 0, Math.PI / 2));
	X.decals.push({ m: b.top.clone(), w: 0.6, d: 0.6, a: 0.35, round: true });
}

/** Books: cloth bindings in muted colours, gilt-free (no text), with page edges showing on top. */
const BOOK = [
	'#5a2a26',
	'#2f4030',
	'#2b3346',
	'#6b4a2a',
	'#7a6a4a',
	'#3d2a33',
	'#4f6b45',
	'#8a5a3b',
	'#2c241d',
	'#6e2f3a',
	'#435a5c',
	'#9a7a52',
] as const;
const bookColor = (): string => BOOK[Math.floor(rnd() * BOOK.length)];

export function book(b: Batch, x: number, y: number, z: number, h: number, t: number, d: number, ry = 0, rz = 0): void {
	const c = bookColor();
	b.push(M(x, y, z, 0, ry, rz));
	b.add('books', box(t, h, d), M(0, h / 2, 0), { color: c });
	b.add('books', box(t - 0.006, 0.004, d - 0.008), M(0, h - 0.0035, -0.002), { color: '#e3d6bc' });
	b.pop();
}
/** A row of books standing on a shelf from x0 to x1 (spines facing +z). */
export function bookRow(b: Batch, x0: number, x1: number, y: number, z: number, d = 0.2): void {
	let x = x0;
	while (x < x1 - 0.03) {
		const t = rr(0.022, 0.05);
		const h = rr(0.17, 0.27);
		if (x + t > x1) break;
		if (rnd() < 0.08 && x + 0.1 < x1) {
			// a book leaning on its neighbour
			book(b, x + 0.03, y, z, h * 0.95, t, d * 0.9, 0, -0.25);
			x += 0.07;
			continue;
		}
		book(b, x + t / 2, y, z, h, t, rr(d * 0.75, d));
		x += t + 0.001;
	}
}
export function bookStack(b: Batch, x: number, y: number, z: number, n = 3): number {
	let yy = y;
	for (let i = 0; i < n; i++) {
		const t = rr(0.025, 0.045);
		b.push(M(x + rr(-0.01, 0.01), yy, z, 0, rr(-0.25, 0.25), 0));
		const g = box(rr(0.16, 0.2), t, rr(0.22, 0.27));
		b.add('books', g, M(0, t / 2, 0), { color: bookColor() });
		b.pop();
		yy += t;
	}
	return yy;
}

export function bookcase(b: Batch, X: CafeRecord, W = 2.2, H = 2.35, D = 0.36): void {
	const t = (): AddOptions => ({ color: tint(), axis: 1 });
	for (const s of [-1, 1]) b.add('oak', cbox(0.035, H, D, 0.004), M(s * (W / 2 - 0.0175), H / 2, 0), t());
	b.add('oak', cbox(W + 0.06, 0.05, D + 0.04, 0.008), M(0, H + 0.025, 0.01), { color: tint(), axis: 0 });
	b.add('oak', cbox(W + 0.1, 0.03, D + 0.06, 0.008), M(0, H + 0.065, 0.015), { color: tint(), axis: 0 });
	b.add('oak', cbox(W, 0.1, 0.03, 0.004), M(0, 0.05, D / 2 - 0.02), { color: tint(), axis: 0 });
	b.add('oak', box(W - 0.04, H, 0.012, 8, 8, 1), M(0, H / 2, -D / 2 + 0.006), { color: tint(), axis: 1 });
	const shelves = [0.1, 0.52, 0.94, 1.36, 1.78];
	for (const y of shelves)
		b.add('oak', cbox(W - 0.07, 0.025, D - 0.02, 0.004), M(0, y + 0.0125, 0.0), { color: tint(), axis: 0 });
	b.add('oak', cbox(0.035, H - 0.1, D - 0.02, 0.004), M(0, H / 2 + 0.05, 0), t());
	X.shelves = shelves.map((y) => y + 0.025);
	X.decals.push({ m: b.top.clone(), w: W + 0.2, d: D + 0.2, a: 0.5 });
	occluder(X, b, [-W / 2, 0, -D / 2], [W / 2, H, D / 2]);
}

export function rug(b: Batch, W: number, D: number): void {
	const top = new THREE.PlaneGeometry(W, D, 16, 12);
	top.rotateX(-Math.PI / 2);
	b.add('rug', top, M(0, 0.012, 0), { keepUv: true, ao: 1 });
	// a fringe at both short ends
	for (const s of [-1, 1])
		for (let i = 0; i < 30; i++) {
			const z = -D / 2 + 0.03 + (i * (D - 0.06)) / 29;
			b.add('rugPlain', box(0.07, 0.004, 0.03), M(s * (W / 2 + 0.03), 0.003, z, 0, rr(-0.15, 0.15)), {
				color: '#d8ccb2',
				ao: 0.9,
			});
		}
}
