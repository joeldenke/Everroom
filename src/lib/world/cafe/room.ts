// The room shell: plank floor, plaster walls with oak wainscot (raised panels), tall windows with sashes, a glazed
// door, a coffered oak ceiling and velvet curtains. Room: x −6..6 (windows on −x), z −4.5..4.5 (bar on −z, door on
// +z), y 0..3.6.
import * as THREE from 'three';
import {
	M,
	box,
	cbox,
	cyl,
	sphere,
	torus,
	frustum,
	rnd,
	rr,
	roomAO,
	ROOM,
	type AddOptions,
	type Batch,
	type CafeRecord,
	type Opening,
	type WallName,
} from './kit';

const H = ROOM.h;

/** A slightly varied oak tint per piece (some boards a touch redder, some paler). */
export function oakTint(spread = 1): [number, number, number] {
	const r = 1 + rr(-0.08, 0.08) * spread;
	return [r, r * (1 + rr(-0.07, 0.03) * spread), r * (1 + rr(-0.14, 0.05) * spread)];
}
const tint = (s = 1): THREE.Color => new THREE.Color(...oakTint(s));

type Axis = 0 | 1 | 2;
export interface Wall {
	/** Frame: local x along the wall, local z into the room, origin on the wall's inner face. */
	readonly m: THREE.Matrix4;
	readonly len: number;
	readonly ax: Axis;
	readonly openings: readonly Opening[];
}

export const WALLS: Readonly<Record<WallName, Wall>> = {
	back: { m: M(0, 0, -ROOM.z), len: 12, ax: 0, openings: [] },
	front: {
		m: M(0, 0, ROOM.z, 0, Math.PI),
		len: 12,
		ax: 0,
		openings: [
			{ c: -1.6, w: 1.1, y0: 0, y1: 2.45, door: true }, // world x = 1.6
			{ c: 3.4, w: 1.3, y0: 0.85, y1: 3.0 }, // world x = −3.4
			{ c: -4.4, w: 1.2, y0: 0.85, y1: 3.0 }, // world x = 4.4
		],
	},
	left: {
		m: M(-ROOM.x, 0, 0, 0, Math.PI / 2),
		len: 9,
		ax: 2,
		openings: [
			{ c: 2.6, w: 1.3, y0: 0.85, y1: 3.0 }, // world z = −2.6
			{ c: 0, w: 1.3, y0: 0.85, y1: 3.0, orchid: true },
			{ c: -2.6, w: 1.3, y0: 0.85, y1: 3.0 },
		],
	},
	right: { m: M(ROOM.x, 0, 0, 0, -Math.PI / 2), len: 9, ax: 2, openings: [] },
};
const WALL_ORDER: readonly WallName[] = ['back', 'front', 'left', 'right'];

export function buildRoom(b: Batch, X: CafeRecord): void {
	floor(b);
	ceiling(b);
	for (const name of WALL_ORDER) {
		const w = WALLS[name];
		b.at(w.m, () => {
			wall(b, X, w, name);
		});
	}
}

function floor(b: Batch): void {
	// dark sub-floor shows in the seams between planks
	{
		const u = new THREE.PlaneGeometry(12.2, 9.2);
		u.rotateX(-Math.PI / 2);
		b.add('paint', u, M(0, -0.004, 0), { color: '#140d08', ao: 0.4 });
	}
	const W = 0.145;
	const gap = 0.0035;
	const tones = ['#ffffff', '#f4e2cf', '#ffe9cf', '#ead2b6', '#fff3e3', '#e6c9a8', '#f7dcc0'] as const;
	for (let z = -ROOM.z; z < ROOM.z - 0.001; z += W + gap) {
		const wz = Math.min(W, ROOM.z - z);
		let x = -ROOM.x - rr(0, 1.4);
		while (x < ROOM.x) {
			const L = rr(0.8, 2.3);
			const x0 = Math.max(x, -ROOM.x);
			const x1 = Math.min(x + L, ROOM.x);
			if (x1 - x0 > 0.05) {
				const c = new THREE.Color(tones[Math.floor(rnd() * tones.length)]).multiplyScalar(rr(0.9, 1.06));
				const pl = new THREE.PlaneGeometry(x1 - x0 - gap, wz, Math.max(1, Math.ceil((x1 - x0) / 0.35)), 1);
				pl.rotateX(-Math.PI / 2);
				b.add('oakFloor', pl, M((x0 + x1) / 2, 0, z + wz / 2), { color: c, axis: 0, ao: (p) => roomAO(p) });
			}
			x += L;
		}
	}
}

function ceiling(b: Batch): void {
	{
		const c = new THREE.PlaneGeometry(12, 9, 40, 30);
		c.rotateX(Math.PI / 2);
		b.add('ceiling', c, M(0, H, 0), { ao: (p) => roomAO(p) });
	}
	// coffers: deep beams across the room (along x) and shallower joists between them (along z)
	const beamZ = [-2.25, 0, 2.25];
	for (const z of beamZ) b.add('oak', cbox(12, 0.24, 0.22, 0.01), M(0, H - 0.12, z), { color: tint(0.5), axis: 0 });
	const bands = [-ROOM.z, ...beamZ, ROOM.z];
	for (const x of [-3, 0, 3]) {
		for (let i = 0; i < bands.length - 1; i++) {
			const z0 = bands[i] + (i ? 0.11 : 0);
			const z1 = bands[i + 1] - (i < bands.length - 2 ? 0.11 : 0);
			b.add('oak', cbox(0.16, 0.16, z1 - z0, 0.01), M(x, H - 0.08, (z0 + z1) / 2), { color: tint(0.5), axis: 2 });
		}
	}
	// crown: a deep oak cornice where walls meet the ceiling
	const crown: readonly (readonly [number, number, number, number, Axis])[] = [
		[0, -ROOM.z + 0.07, 12, 0.14, 0],
		[0, ROOM.z - 0.07, 12, 0.14, 0],
		[-ROOM.x + 0.07, 0, 0.14, 9, 2],
		[ROOM.x - 0.07, 0, 0.14, 9, 2],
	];
	for (const [x, z, w, d, ax] of crown) {
		b.add('oak', cbox(w, 0.16, d, 0.01), M(x, H - 0.08, z), { color: tint(0.5), axis: ax });
		b.add('oak', cbox(w === 12 ? 12 : 0.2, 0.035, d === 9 ? 9 : 0.2), M(x, H - 0.175, z), {
			color: tint(0.5),
			axis: ax,
		});
	}
}

function wall(b: Batch, X: CafeRecord, w: Wall, name: WallName): void {
	const half = w.len / 2;
	const ops = [...w.openings].sort((a, c) => a.c - c.c);
	const T = 0.3;
	const plaster = (x0: number, x1: number, y0: number, y1: number): void => {
		if (x1 - x0 < 1e-3 || y1 - y0 < 1e-3) return;
		// the room-facing plaster is finely divided for the light bake; the body behind it is a plain dark box
		b.add(
			'plaster',
			new THREE.PlaneGeometry(x1 - x0, y1 - y0, Math.ceil((x1 - x0) / 0.35), Math.ceil((y1 - y0) / 0.3)),
			M((x0 + x1) / 2, (y0 + y1) / 2, 0),
			{ ao: (p) => roomAO(p) },
		);
		b.add(
			'paint',
			new THREE.BoxGeometry(x1 - x0, y1 - y0, T - 0.01),
			M((x0 + x1) / 2, (y0 + y1) / 2, -T / 2 - 0.006),
			{
				color: '#2a2018',
			},
		);
	};
	// solid spans between openings, and plaster above/below each opening
	let x = -half;
	const spans: [number, number, number][] = [];
	for (const o of ops) {
		const a = o.c - o.w / 2;
		const c = o.c + o.w / 2;
		plaster(x, a, 0, H);
		spans.push([x, a, 1.0]);
		plaster(a, c, o.y1, H);
		if (o.y0 > 0) {
			plaster(a, c, 0, o.y0);
			spans.push([a, c, o.y0 - 0.03]);
		}
		x = c;
	}
	plaster(x, half, 0, H);
	spans.push([x, half, 1.0]);
	// wainscot: one continuous run per span; under windows it stops below the sill
	for (const [a, c, h] of spans) if (c - a > 0.05) wainscot(b, w.ax, a, c, h);
	for (const o of ops) {
		if (o.door) door(b, X, w, o);
		else windowUnit(b, X, w, o, name);
	}
}

function wainscot(b: Batch, ax: Axis, a: number, c: number, Hh: number): void {
	const len = c - a;
	const mid = (a + c) / 2;
	// casings around openings overlap the ends a little, so the run stops short of them
	const t = (): AddOptions => ({ color: tint(), axis: ax });
	b.add('oak', box(len, Hh, 0.018, Math.ceil(len / 0.5), 3, 1), M(mid, Hh / 2, 0.009), { color: tint(0.3), axis: 1 });
	b.add('oak', cbox(len, 0.17, 0.034, 0.004), M(mid, 0.085, 0.017), t()); // skirting
	b.add('oak', cbox(len, 0.018, 0.04, 0.006), M(mid, 0.175, 0.02), t()); // skirting bead
	b.add('oak', cbox(len + 0.01, 0.05, 0.055, 0.01), M(mid, Hh - 0.02, 0.027), t()); // cap rail
	b.add('oak', cbox(len, 0.022, 0.04, 0.008), M(mid, Hh - 0.058, 0.02), t()); // bead under the cap
	const y0 = 0.19;
	const y1 = Hh - 0.07;
	if (y1 - y0 < 0.18) return;
	b.add('oak', cbox(len, 0.075, 0.014, 0.003), M(mid, y0 + 0.0375, 0.025), t()); // bottom rail
	b.add('oak', cbox(len, 0.075, 0.014, 0.003), M(mid, y1 - 0.0375, 0.025), t()); // top rail
	const fy0 = y0 + 0.075;
	const fy1 = y1 - 0.075;
	const fh = fy1 - fy0;
	const n = Math.max(1, Math.round((len - 0.09) / 0.62));
	const pitch = (len - 0.09) / n;
	for (let i = 0; i <= n; i++)
		b.add('oak', cbox(0.09, fh, 0.014, 0.003), M(a + 0.045 + i * pitch, (fy0 + fy1) / 2, 0.025), {
			color: tint(),
			axis: 1,
		});
	for (let i = 0; i < n; i++) {
		const cx = a + 0.09 + i * pitch + (pitch - 0.09) / 2;
		const pw = pitch - 0.09 - 0.016;
		const ph = fh - 0.016;
		if (pw < 0.08) continue;
		// raised panel: a flat field with wide bevels, proud of the frame
		b.add('oak', frustum(pw, 0.014, ph, Math.min(0.045, pw / 4)), M(cx, (fy0 + fy1) / 2, 0.025, Math.PI / 2), {
			color: tint(),
			axis: 1,
		});
	}
}

function casing(b: Batch, o: Opening, ax: Axis, withSillUnder: boolean): void {
	const t = (): AddOptions => ({ color: tint(), axis: 1 });
	const top = o.y1 + 0.1;
	for (const s of [-1, 1]) {
		b.add('oak', cbox(0.1, top - o.y0, 0.028, 0.006), M(o.c + s * (o.w / 2 + 0.05), (top + o.y0) / 2, 0.014), t());
		b.add('oak', cbox(0.02, top - o.y0, 0.036, 0.006), M(o.c + s * (o.w / 2 + 0.01), (top + o.y0) / 2, 0.018), t());
	}
	b.add('oak', cbox(o.w + 0.26, 0.14, 0.032, 0.006), M(o.c, o.y1 + 0.07, 0.016), { color: tint(), axis: ax });
	b.add('oak', cbox(o.w + 0.34, 0.035, 0.06, 0.01), M(o.c, o.y1 + 0.155, 0.03), { color: tint(), axis: ax });
	b.add('oak', cbox(o.w + 0.3, 0.025, 0.045, 0.008), M(o.c, o.y1 + 0.185, 0.022), { color: tint(), axis: ax });
	if (withSillUnder)
		b.add('oak', cbox(o.w + 0.2, 0.06, 0.03, 0.006), M(o.c, o.y0 - 0.05, 0.015), { color: tint(), axis: ax });
}

function reveal(b: Batch, o: Opening, ax: Axis, T = 0.3): void {
	const h = o.y1 - o.y0;
	for (const s of [-1, 1])
		b.add('oak', cbox(0.03, h, T, 0.004), M(o.c + s * (o.w / 2 - 0.015), o.y0 + h / 2, -T / 2), {
			color: tint(),
			axis: 1,
		});
	b.add('oak', cbox(o.w, 0.03, T, 0.004), M(o.c, o.y1 - 0.015, -T / 2), { color: tint(), axis: ax });
}

function windowUnit(b: Batch, X: CafeRecord, w: Wall, o: Opening, name: WallName): void {
	const ax = w.ax;
	const gz = -0.17;
	reveal(b, o, ax);
	casing(b, o, ax, true);
	// sill (stool) proud of the wall, where the orchid sits
	b.add('oak', cbox(o.w + 0.2, 0.045, 0.36, 0.008), M(o.c, o.y0 + 0.0, -0.02), { color: tint(), axis: ax });
	// sash frame: two casements and a transom light above, divided by glazing bars
	const t = (a: Axis = ax): AddOptions => ({ color: tint(), axis: a });
	const iw = o.w - 0.06;
	const x0 = o.c - iw / 2;
	const x1 = o.c + iw / 2;
	const y0 = o.y0 + 0.025;
	const y1 = o.y1 - 0.03;
	const tr = y1 - 0.5;
	for (const xx of [x0 + 0.035, x1 - 0.035])
		b.add('oak', cbox(0.07, y1 - y0, 0.06, 0.004), M(xx, (y0 + y1) / 2, gz), t(1));
	b.add('oak', cbox(0.08, tr - y0, 0.065, 0.004), M(o.c, (y0 + tr) / 2, gz), t(1));
	b.add('oak', cbox(iw, 0.09, 0.06, 0.004), M(o.c, y0 + 0.045, gz), t());
	b.add('oak', cbox(iw, 0.07, 0.06, 0.004), M(o.c, y1 - 0.035, gz), t());
	b.add('oak', cbox(iw, 0.08, 0.07, 0.004), M(o.c, tr, gz), t());
	// glazing bars: three panes high per casement, three across the transom
	for (let k = 1; k < 3; k++) {
		const yy = y0 + 0.09 + ((tr - 0.04 - y0 - 0.09) * k) / 3;
		b.add('oak', cbox(iw - 0.1, 0.025, 0.035, 0.003), M(o.c, yy, gz), t());
	}
	for (const s of [-1, 1])
		b.add('oak', cbox(0.025, y1 - tr - 0.1, 0.035, 0.003), M(o.c + s * (iw / 6), (tr + y1) / 2, gz), t(1));
	b.add('glass', box(iw, y1 - y0, 0.006), M(o.c, (y0 + y1) / 2, gz));
	// brass casement handles
	b.add('brass', cbox(0.016, 0.12, 0.018, 0.006), M(o.c + 0.02, o.y0 + 0.9, gz + 0.045));
	b.add('brass', cbox(0.016, 0.12, 0.018, 0.006), M(o.c - 0.02, o.y0 + 0.9, gz + 0.045));
	curtains(b, o);
	X.windows.push({ wall: name, o, m: b.top.clone() });
}

function door(b: Batch, X: CafeRecord, w: Wall, o: Opening): void {
	const ax = w.ax;
	const dz = -0.12;
	reveal(b, o, ax);
	casing(b, o, ax, false);
	const t = (a: Axis = ax): AddOptions => ({ color: tint(), axis: a });
	const x0 = o.c - o.w / 2 + 0.03;
	const x1 = o.c + o.w / 2 - 0.03;
	const top = o.y1 - 0.03;
	const iw = x1 - x0;
	// a glazed oak door: stiles, rails, a raised panel below and nine panes above
	for (const xx of [x0 + 0.06, x1 - 0.06]) b.add('oak', cbox(0.12, top, 0.05, 0.004), M(xx, top / 2, dz), t(1));
	b.add('oak', cbox(iw - 0.24, 0.22, 0.05, 0.004), M(o.c, 0.11, dz), t());
	b.add('oak', cbox(iw - 0.24, 0.14, 0.05, 0.004), M(o.c, 0.95, dz), t());
	b.add('oak', cbox(iw - 0.24, 0.12, 0.05, 0.004), M(o.c, top - 0.06, dz), t());
	b.add('oak', frustum(iw - 0.28, 0.018, 0.64, 0.05), M(o.c, 0.22 + 0.32 + 0.01, dz + 0.012, Math.PI / 2), t(1));
	const gy0 = 1.02;
	const gy1 = top - 0.12;
	for (let k = 1; k < 3; k++) {
		b.add('oak', cbox(iw - 0.24, 0.022, 0.03, 0.003), M(o.c, gy0 + ((gy1 - gy0) * k) / 3, dz), t());
		b.add(
			'oak',
			cbox(0.022, gy1 - gy0, 0.03, 0.003),
			M(x0 + 0.12 + ((iw - 0.24) * k) / 3, (gy0 + gy1) / 2, dz),
			t(1),
		);
	}
	b.add('glass', box(iw - 0.24, gy1 - gy0, 0.006), M(o.c, (gy0 + gy1) / 2, dz));
	// brass knob and backplate, kick plate
	b.add('brass', cbox(0.05, 0.2, 0.008, 0.003), M(x1 - 0.08, 1.0, dz + 0.029));
	b.add('brass', sphere(0.028, 16, 12), M(x1 - 0.08, 1.0, dz + 0.07));
	b.add('brass', cyl(0.01, 0.012, 0.04, 12), M(x1 - 0.08, 1.0, dz + 0.045, Math.PI / 2));
	b.add('brass', cbox(iw - 0.02, 0.16, 0.004, 0.002), M(o.c, 0.1, dz + 0.027));
	// a coir doormat inside
	b.add('rugPlain', cbox(1.0, 0.012, 0.6, 0.004), M(o.c, 0.006, 0.45), { color: '#6b4e2e' });
	X.decals.push({ m: b.top.clone().multiply(M(o.c, 0, 0.45)), w: 1.1, d: 0.7, a: 0.25 });
}

// ------------------------------------------------------------------ velvet curtains with pleats and tie-backs
function curtains(b: Batch, o: Opening): void {
	const rodY = o.y1 + 0.3;
	const rodZ = 0.13;
	const span = o.w / 2 + 0.42;
	// brass rod with ball finials, brackets and rings
	const rodLen = span * 2 + 0.12;
	b.add('brass', cyl(0.016, 0.016, rodLen, 16), M(o.c, rodY, rodZ, 0, 0, Math.PI / 2));
	for (const s of [-1, 1]) {
		b.add('brass', sphere(0.034, 18, 14), M(o.c + s * (rodLen / 2 + 0.025), rodY, rodZ));
		b.add('brass', cyl(0.018, 0.024, 0.02, 14), M(o.c + s * (rodLen / 2 + 0.002), rodY, rodZ, 0, 0, Math.PI / 2));
		b.add('brass', cyl(0.009, 0.009, rodZ, 10), M(o.c + s * (span - 0.06), rodY, rodZ / 2, Math.PI / 2));
		b.add('brass', cyl(0.035, 0.035, 0.012, 18), M(o.c + s * (span - 0.06), rodY, 0.006, Math.PI / 2));
	}
	for (const s of [-1, 1]) {
		const outer = o.c + s * span;
		const inner = o.c + s * (o.w / 2 - 0.22);
		curtainPanel(b, { outer, inner, s, top: rodY - 0.03, bottom: 0.015, tieY: o.y0 + 0.28, z: rodZ });
	}
}

interface PanelSpec {
	outer: number;
	inner: number;
	s: number;
	top: number;
	bottom: number;
	tieY: number;
	z: number;
}

function curtainPanel(b: Batch, { outer, inner, s, top, bottom, tieY, z }: PanelSpec): void {
	const NU = 30;
	const NV = 16;
	const L = 2.4;
	const folds = 7;
	const thick = 0.007;
	const topW = Math.abs(inner - outer);
	const tieW = 0.2;
	const footW = 0.42;
	const ph = rnd() * 6;
	// width and centre of the hanging cloth at height y: spread under the rod, gathered at the tie-back, flaring below
	const prof = (y: number): { w: number; edge: number } => {
		if (y >= tieY) {
			const t = (y - tieY) / (top - tieY);
			const k = Math.pow(t, 1.6);
			return { w: tieW + (topW - tieW) * k, edge: outer };
		}
		const t = (tieY - y) / (tieY - bottom);
		return { w: tieW + (footW - tieW) * Math.pow(t, 0.8), edge: outer };
	};
	const P: THREE.Vector3[] = [];
	for (let j = 0; j <= NV; j++) {
		const v = j / NV;
		const y = top - v * (top - bottom);
		const { w, edge } = prof(y);
		const fold = Math.sqrt(Math.max(L * L - w * w, 0)) / (4 * folds);
		const gather = 1 - Math.min(Math.abs(y - tieY) / 0.5, 1);
		for (let i = 0; i <= NU; i++) {
			const u = i / NU;
			// u = 0 at the outer edge; the fold count stays the same top to bottom, so pleats run down the whole drop
			const ang = u * folds * Math.PI * 2 + ph + 0.4 * Math.sin(u * 7 + v * 3);
			const amp = fold * (0.75 + 0.35 * Math.sin(u * 13.1 + ph)) * (1 + 0.25 * gather);
			const lx = edge - s * u * w;
			const depth =
				amp * (1 - Math.cos(ang)) + 0.05 * gather * Math.sin(Math.PI * u) + (y < 0.06 ? (0.06 - y) * 0.8 : 0);
			P.push(new THREE.Vector3(lx, y, z - 0.005 + depth - 0.02));
		}
	}
	const idx = (i: number, j: number): number => j * (NU + 1) + i;
	// front sheet, then a back sheet offset inwards, then the edges stitched closed: velvet with real body
	const front = new THREE.BufferGeometry();
	const arr = new Float32Array(P.length * 3);
	P.forEach((p, k) => p.toArray(arr, k * 3));
	front.setAttribute('position', new THREE.BufferAttribute(arr, 3));
	const fi: number[] = [];
	for (let j = 0; j < NV; j++)
		for (let i = 0; i < NU; i++) {
			const a = idx(i, j);
			const c = idx(i + 1, j);
			const d = idx(i, j + 1);
			const e = idx(i + 1, j + 1);
			if (s < 0) fi.push(a, d, c, c, d, e);
			else fi.push(a, c, d, c, e, d);
		}
	front.setIndex(fi);
	front.computeVertexNormals();
	const N = front.getAttribute('normal');
	const n = P.length;
	// back sheet offset along the normal, and edges with their own vertices (the material is double sided)
	const ring: number[] = [];
	for (let i = 0; i <= NU; i++) ring.push(idx(i, 0));
	for (let j = 1; j <= NV; j++) ring.push(idx(NU, j));
	for (let i = NU - 1; i >= 0; i--) ring.push(idx(i, NV));
	for (let j = NV - 1; j > 0; j--) ring.push(idx(0, j));
	const all = new Float32Array((n * 2 + ring.length * 4) * 3);
	const back = (k: number): number[] => [
		P[k].x - N.getX(k) * thick,
		P[k].y - N.getY(k) * thick,
		P[k].z - N.getZ(k) * thick,
	];
	for (let k = 0; k < n; k++) {
		P[k].toArray(all, k * 3);
		all.set(back(k), (n + k) * 3);
	}
	const ind = [...fi];
	let o = n * 2;
	for (let k = 0; k < ring.length; k++) {
		const a = ring[k];
		const c = ring[(k + 1) % ring.length];
		P[a].toArray(all, o * 3);
		P[c].toArray(all, (o + 1) * 3);
		all.set(back(a), (o + 2) * 3);
		all.set(back(c), (o + 3) * 3);
		ind.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
		o += 4;
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.BufferAttribute(all, 3));
	g.setIndex(ind);
	g.computeVertexNormals();
	// pleats deeper in shade: AO from the fold phase
	b.add('curtain', g, null, { ao: (p) => 0.75 + 0.25 * THREE.MathUtils.smoothstep(p.y, 0, 0.6) });
	// tie-back: a braided cord around the gathered cloth, hooked to a brass rosette on the wall
	const tieX = outer - (s * tieW) / 2;
	b.add('cord', torus(0.15, 0.014, 6, 24), M(tieX, tieY, z + 0.075, Math.PI / 2, 0, 0, 1, 0.85, 1), {
		ao: 0.8,
		color: '#7d6236',
	});
	b.add('cord', cyl(0.03, 0.045, 0.11, 14), M(tieX - s * 0.13, tieY - 0.08, z + 0.13), { color: '#7d6236' });
	b.add('cord', sphere(0.032, 14, 10), M(tieX - s * 0.13, tieY - 0.01, z + 0.13), { color: '#7d6236' });
	b.add('brass', cyl(0.04, 0.04, 0.025, 20), M(outer + s * 0.04, tieY, 0.012, Math.PI / 2));
	b.add('brass', sphere(0.022, 14, 10), M(outer + s * 0.04, tieY, 0.035));
}
