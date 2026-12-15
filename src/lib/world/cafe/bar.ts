// The coffee bar: a panelled oak counter with a marble top and a brass foot rail, a back bar with a mirror and
// shelves, a lever espresso machine with a domed boiler, a grinder, cups and saucers, jars, bottles and a cake dome.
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
	frustum,
	occluder,
	type AddOptions,
	type Batch,
	type CafeRecord,
} from './kit';
import { oakTint } from './room';

const tint = (): THREE.Color => new THREE.Color(...oakTint(0.6));

/** Counter in local space: runs along x, customer side faces +z. */
export function counter(b: Batch, X: CafeRecord, L = 5.2, D = 0.62, H = 1.07): void {
	const t = (ax: 0 | 1 | 2 = 0): AddOptions => ({ color: tint(), axis: ax });
	// carcass, recessed kick plinth and a front of stiles, rails and raised panels
	b.add('oak', box(L, H - 0.04, D - 0.06, 10, 4, 2), M(0, (H - 0.04) / 2, -0.03), t());
	b.add('paint', box(L - 0.04, 0.12, 0.02), M(0, 0.06, D / 2 - 0.05), { color: '#1c140e' });
	const fz = D / 2 - 0.02;
	b.add('oak', cbox(L, 0.03, 0.05, 0.006), M(0, 0.135, fz + 0.005), t());
	b.add('oak', cbox(L, 0.09, 0.03, 0.004), M(0, 0.195, fz), t());
	b.add('oak', cbox(L, 0.1, 0.03, 0.004), M(0, H - 0.1, fz), t());
	b.add('oak', cbox(L + 0.02, 0.05, 0.06, 0.012), M(0, H - 0.055, fz + 0.012), t());
	const n = 7;
	const pitch = (L - 0.1) / n;
	const y0 = 0.24;
	const y1 = H - 0.15;
	for (let i = 0; i <= n; i++)
		b.add('oak', cbox(0.1, y1 - y0, 0.03, 0.004), M(-L / 2 + 0.05 + i * pitch, (y0 + y1) / 2, fz), t(1));
	for (let i = 0; i < n; i++) {
		const cx = -L / 2 + 0.1 + i * pitch + (pitch - 0.1) / 2;
		b.add(
			'oak',
			frustum(pitch - 0.12, 0.02, y1 - y0 - 0.02, 0.05),
			M(cx, (y0 + y1) / 2, fz - 0.002, Math.PI / 2),
			t(1),
		);
	}
	// end panels
	for (const s of [-1, 1])
		b.add('oak', cbox(0.04, H - 0.06, D, 0.006), M(s * (L / 2 + 0.01), (H - 0.06) / 2 + 0.01, 0), t(1));
	// marble top with a rounded front nosing
	b.add('marble', box(L + 0.1, 0.035, D + 0.06, 40, 1, 4), M(0, H - 0.0175, 0.02), { ao: 1 });
	occluder(X, b, [-L / 2 - 0.05, 0, -D / 2], [L / 2 + 0.05, H, D / 2 + 0.05]);
	// brass foot rail on brackets
	b.add('brass', cyl(0.025, 0.025, L - 0.1, 20), M(0, 0.2, D / 2 + 0.2, 0, 0, Math.PI / 2));
	for (let i = 0; i < 5; i++) {
		const x = -L / 2 + 0.15 + (i * (L - 0.3)) / 4;
		b.add(
			'brass',
			tube(
				[
					[x, 0.26, fz + 0.02],
					[x, 0.26, D / 2 + 0.12],
					[x, 0.215, D / 2 + 0.2],
				],
				0.012,
				12,
				8,
			),
		);
		b.add('brass', cyl(0.035, 0.035, 0.01, 16), M(x, 0.26, fz + 0.02, Math.PI / 2));
	}
	for (const s of [-1, 1]) b.add('brass', sphere(0.032, 16, 12), M(s * ((L - 0.1) / 2 + 0.02), 0.2, D / 2 + 0.2));
	X.decals.push({ m: b.top.clone(), w: L + 0.3, d: D + 0.3, a: 0.55 });
}

/** Back bar against the wall: low cabinet with a marble top, mirror and open shelves above. Front faces +z. */
export function backBar(b: Batch, X: CafeRecord, L = 5.2): void {
	const D = 0.55;
	const H = 0.92;
	const t = (ax: 0 | 1 | 2 = 0): AddOptions => ({ color: tint(), axis: ax });
	b.add('oak', box(L, H - 0.03, D, 10, 4, 2), M(0, (H - 0.03) / 2, 0), t());
	b.add('paint', box(L - 0.04, 0.1, 0.02), M(0, 0.05, D / 2 + 0.002), { color: '#1c140e' });
	// cupboard doors with raised panels and brass knobs
	const n = 8;
	const w = (L - 0.06) / n;
	for (let i = 0; i < n; i++) {
		const cx = -L / 2 + 0.03 + w * (i + 0.5);
		b.add('oak', cbox(w - 0.012, H - 0.17, 0.022, 0.004), M(cx, 0.1 + (H - 0.17) / 2 + 0.01, D / 2 + 0.011), t(1));
		b.add(
			'oak',
			frustum(w - 0.1, 0.014, H - 0.3, 0.04),
			M(cx, 0.1 + (H - 0.17) / 2 + 0.01, D / 2 + 0.02, Math.PI / 2),
			t(1),
		);
		b.add('brass', sphere(0.014, 12, 10), M(cx + (i % 2 ? -1 : 1) * (w / 2 - 0.05), 0.62, D / 2 + 0.04));
	}
	b.add('marble', box(L + 0.04, 0.03, D + 0.04, 40, 1, 4), M(0, H - 0.015, 0.01), { ao: 1 });
	occluder(X, b, [-L / 2, 0, -D / 2], [L / 2, H, D / 2]);
	// mirror in a moulded oak frame
	const my0 = H + 0.1;
	const my1 = 1.86;
	const mw = L - 0.3;
	b.add('mirror', box(mw, my1 - my0, 0.01), M(0, (my0 + my1) / 2, -D / 2 + 0.03));
	for (const s of [-1, 1])
		b.add(
			'oak',
			cbox(0.08, my1 - my0 + 0.16, 0.04, 0.008),
			M(s * (mw / 2 + 0.04), (my0 + my1) / 2, -D / 2 + 0.04),
			t(1),
		);
	b.add('oak', cbox(mw + 0.16, 0.08, 0.04, 0.008), M(0, my0 - 0.04, -D / 2 + 0.04), t());
	b.add('oak', cbox(mw + 0.16, 0.08, 0.04, 0.008), M(0, my1 + 0.04, -D / 2 + 0.04), t());
	// open shelves on carved brackets
	const shelves = [2.02, 2.42, 2.82];
	for (const y of shelves) {
		b.add('oak', cbox(L - 0.1, 0.035, 0.3, 0.006), M(0, y, -D / 2 + 0.15), t());
		b.add('oak', cbox(L - 0.1, 0.05, 0.02, 0.004), M(0, y - 0.04, -D / 2 + 0.29), t());
		for (let i = 0; i < 5; i++)
			b.add(
				'oak',
				frustum(0.24, 0.03, 0.2, 0.06),
				M(-L / 2 + 0.2 + (i * (L - 0.4)) / 4, y - 0.12, -D / 2 + 0.13, 0, 0, Math.PI / 2),
				t(1),
			);
	}
	X.backShelves = shelves.map((y) => y + 0.0175);
	X.decals.push({ m: b.top.clone(), w: L + 0.2, d: D + 0.2, a: 0.5 });
}

/** Lever espresso machine with a domed vertical boiler, two groups with tall levers and a pressure gauge. */
export function espressoMachine(b: Batch): void {
	// plinth, drip tray and grate
	b.add('brass', cbox(0.78, 0.05, 0.5, 0.012), M(0, 0.025, 0));
	b.add('chrome', cbox(0.74, 0.07, 0.46, 0.02), M(0, 0.085, 0));
	b.add('chrome', cbox(0.66, 0.035, 0.2, 0.008), M(0, 0.135, 0.13));
	for (let i = 0; i < 9; i++) b.add('iron', box(0.62, 0.004, 0.006), M(0, 0.154, 0.05 + i * 0.019));
	// boiler: a chrome column with brass bands, crowned by a brass dome and a finial
	const by = 0.15;
	b.add(
		'chrome',
		lathe(
			[
				[0, by],
				[0.2, by],
				[0.205, by + 0.01],
				[0.205, by + 0.46],
				[0.2, by + 0.47],
				[0, by + 0.47],
			],
			32,
		),
	);
	for (const y of [by + 0.02, by + 0.24, by + 0.45])
		b.add('brass', torus(0.208, 0.009, 10, 32), M(0, y, 0, Math.PI / 2));
	const dy = by + 0.47;
	b.add(
		'brass',
		lathe(
			[
				[0, dy],
				[0.212, dy],
				[0.212, dy + 0.02],
				[0.2, dy + 0.05],
				[0.17, dy + 0.11],
				[0.12, dy + 0.16],
				[0.06, dy + 0.19],
				[0.035, dy + 0.2],
				[0, dy + 0.2],
			],
			32,
		),
	);
	b.add(
		'brass',
		lathe(
			[
				[0, dy + 0.2],
				[0.03, dy + 0.2],
				[0.036, dy + 0.215],
				[0.02, dy + 0.24],
				[0.026, dy + 0.27],
				[0.03, dy + 0.3],
				[0.02, dy + 0.33],
				[0, dy + 0.335],
			],
			24,
		),
	);
	b.add('brass', sphere(0.028, 18, 14), M(0, dy + 0.34, 0));
	// cup rail around the dome
	b.add('chrome', torus(0.26, 0.006, 8, 32), M(0, dy + 0.025, 0, Math.PI / 2));
	for (let k = 0; k < 8; k++) {
		const a = (k / 8) * Math.PI * 2;
		b.add(
			'chrome',
			cyl(0.004, 0.004, 0.06, 8),
			M(Math.cos(a) * 0.235, dy + 0.025, Math.sin(a) * 0.235, 0, -a, Math.PI / 2),
		);
	}
	// two groups facing +z, angled out from the boiler
	for (const s of [-1, 1]) {
		const a = s * 0.62;
		b.push(M(0, by + 0.18, 0, 0, a, 0));
		b.add('chrome', cyl(0.05, 0.06, 0.16, 24), M(0, 0.02, 0.25, Math.PI / 2));
		b.add('brass', torus(0.06, 0.008, 8, 28), M(0, 0.02, 0.19));
		// group head: a fluted chrome cylinder hanging down
		b.add(
			'chrome',
			lathe(
				[
					[0, -0.12],
					[0.05, -0.12],
					[0.055, -0.1],
					[0.055, 0.02],
					[0.065, 0.05],
					[0.06, 0.1],
					[0.03, 0.13],
					[0, 0.13],
				],
				32,
			),
			M(0, 0.0, 0.34),
		);
		// lever: pivot, a long chrome arm raised high, black grip with a brass ferrule
		b.add('chrome', cyl(0.022, 0.022, 0.09, 16), M(0, 0.1, 0.34, 0, 0, Math.PI / 2));
		b.add(
			'chrome',
			tube(
				[
					[0, 0.1, 0.34],
					[0, 0.22, 0.36],
					[0, 0.42, 0.4],
				],
				0.013,
				16,
				10,
			),
		);
		b.add('brass', cyl(0.018, 0.018, 0.03, 16), M(0, 0.43, 0.402, -0.2));
		b.add(
			'wood',
			lathe(
				[
					[0, 0],
					[0.018, 0],
					[0.024, 0.03],
					[0.026, 0.11],
					[0.02, 0.16],
					[0, 0.165],
				],
				16,
			),
			M(0, 0.445, 0.405, -0.2),
			{ color: '#2a1a12' },
		);
		// portafilter with a turned wooden handle
		b.add(
			'chrome',
			lathe(
				[
					[0, -0.2],
					[0.045, -0.2],
					[0.05, -0.175],
					[0.05, -0.13],
					[0, -0.13],
				],
				28,
			),
			M(0, 0, 0.34),
		);
		b.add('chrome', cyl(0.012, 0.012, 0.08, 12), M(0, -0.165, 0.41, Math.PI / 2 - 0.15));
		b.add(
			'wood',
			lathe(
				[
					[0, 0],
					[0.016, 0],
					[0.02, 0.03],
					[0.02, 0.1],
					[0.012, 0.12],
					[0, 0.12],
				],
				14,
			),
			M(0, -0.16, 0.44, Math.PI / 2 - 0.15),
			{ color: '#2a1a12' },
		);
		// spouts
		b.add('chrome', cyl(0.008, 0.006, 0.03, 8), M(0.018, -0.215, 0.34));
		b.add('chrome', cyl(0.008, 0.006, 0.03, 8), M(-0.018, -0.215, 0.34));
		b.pop();
	}
	// pressure gauge on the boiler front: brass bezel, ivory face, black needle, glass
	b.push(M(0, by + 0.34, 0.205));
	b.add('brass', cyl(0.07, 0.07, 0.03, 32), M(0, 0, 0.012, Math.PI / 2));
	b.add('brass', torus(0.068, 0.009, 10, 40), M(0, 0, 0.028));
	b.add('ceramic', cyl(0.06, 0.06, 0.004, 32), M(0, 0, 0.028, Math.PI / 2), { color: '#f1e8d4' });
	for (let k = 0; k < 11; k++) {
		const a = -2.2 + (k * 4.4) / 10;
		b.add('iron', box(0.002, 0.009, 0.002), M(Math.sin(a) * 0.05, Math.cos(a) * 0.05, 0.031, 0, 0, -a));
	}
	b.add('orchidLip', box(0.003, 0.012, 0.002), M(Math.sin(1.4) * 0.05, Math.cos(1.4) * 0.05, 0.031, 0, 0, -1.4));
	b.add('iron', box(0.003, 0.045, 0.002), M(0.012, 0.016, 0.033, 0, 0, -0.75));
	b.add('brass', cyl(0.006, 0.006, 0.006, 10), M(0, 0, 0.034, Math.PI / 2));
	b.add('glass', sphere(0.1, 24, 8, 0, Math.PI * 2, 0, 0.6435), M(0, 0, -0.05, Math.PI / 2));
	b.pop();
	// steam wand and hot water tap on the sides, each with a brass valve knob
	for (const s of [-1, 1]) {
		b.add('chrome', cyl(0.026, 0.026, 0.07, 16), M(s * 0.23, by + 0.4, 0.04, 0, 0, Math.PI / 2));
		b.add(
			'brass',
			lathe(
				[
					[0, 0],
					[0.03, 0],
					[0.034, 0.02],
					[0.03, 0.04],
					[0.012, 0.05],
					[0, 0.05],
				],
				18,
			),
			M(s * 0.26, by + 0.43, 0.04),
		);
		b.add(
			'chrome',
			tube(
				[
					[s * 0.26, by + 0.4, 0.04],
					[s * 0.31, by + 0.38, 0.08],
					[s * 0.33, by + 0.25, 0.14],
					[s * 0.33, by + 0.05, 0.16],
				],
				s > 0 ? 0.008 : 0.011,
				24,
				8,
			),
		);
	}
	// cups warming on the dome rail
	for (let k = 0; k < 5; k++) {
		const a = 0.6 + k * 1.1;
		cup(b, Math.cos(a) * 0.255, dy + 0.03, Math.sin(a) * 0.255, a, true);
	}
}

/** Grinder: an iron body on a square base, a glass hopper with beans and a chrome doser. */
export function grinder(b: Batch): void {
	b.add('iron', cbox(0.2, 0.06, 0.26, 0.012), M(0, 0.03, 0));
	b.add(
		'iron',
		lathe(
			[
				[0.075, 0.06],
				[0.07, 0.12],
				[0.062, 0.3],
				[0.07, 0.34],
				[0, 0.34],
			],
			32,
		),
		M(0, 0, -0.04),
	);
	b.add(
		'chrome',
		lathe(
			[
				[0, 0.18],
				[0.085, 0.18],
				[0.09, 0.2],
				[0.09, 0.3],
				[0.08, 0.32],
				[0, 0.32],
			],
			32,
		),
		M(0, 0, 0.05),
	);
	b.add('glass', cyl(0.088, 0.088, 0.1, 32, true), M(0, 0.25, 0.05));
	b.add(
		'chrome',
		lathe(
			[
				[0, 0.12],
				[0.03, 0.12],
				[0.03, 0.18],
				[0, 0.18],
			],
			16,
		),
		M(0, 0, 0.05),
	);
	b.add('chrome', box(0.012, 0.012, 0.09), M(0.08, 0.28, 0.1, 0, 0.3));
	b.add('chrome', cyl(0.03, 0.03, 0.04, 16), M(0, 0.34, -0.04));
	// hopper: a tall glass cone, beans heaped inside, an iron lid
	b.add(
		'glass',
		lathe(
			[
				[0.03, 0.36],
				[0.05, 0.4],
				[0.1, 0.56],
				[0.105, 0.6],
				[0.1, 0.61],
			],
			36,
		),
		M(0, 0, -0.04),
	);
	b.add(
		'beans',
		lathe(
			[
				[0, 0.37],
				[0.028, 0.37],
				[0.045, 0.4],
				[0.088, 0.53],
				[0.06, 0.55],
				[0, 0.56],
			],
			32,
		),
		M(0, 0, -0.04),
		{ ao: 0.8, color: '#3a2214' },
	);
	b.add(
		'iron',
		lathe(
			[
				[0, 0.61],
				[0.108, 0.61],
				[0.1, 0.63],
				[0.05, 0.645],
				[0.015, 0.66],
				[0.02, 0.68],
				[0, 0.69],
			],
			32,
		),
		M(0, 0, -0.04),
	);
}

/** Cup and saucer (or a cup alone). */
export function cup(b: Batch, x: number, y: number, z: number, ry = 0, alone = false, coffee = false): void {
	b.push(M(x, y, z, 0, ry, 0));
	if (!alone)
		b.add(
			'ceramic',
			lathe(
				[
					[0, 0],
					[0.055, 0.0],
					[0.068, 0.008],
					[0.072, 0.013],
					[0.068, 0.014],
					[0.05, 0.008],
					[0, 0.009],
				],
				12,
			),
		);
	const by = alone ? 0 : 0.008;
	b.add(
		'ceramic',
		lathe(
			[
				[0, by],
				[0.025, by],
				[0.028, by + 0.006],
				[0.034, by + 0.012],
				[0.04, by + 0.03],
				[0.042, by + 0.055],
				[0.04, by + 0.056],
				[0.036, by + 0.032],
				[0.03, by + 0.014],
				[0, by + 0.012],
			],
			12,
		),
	);
	b.add('ceramic', torus(0.016, 0.0045, 6, 12, Math.PI * 1.3), M(0.046, by + 0.034, 0, 0, 0, -Math.PI * 0.65));
	if (coffee) b.add('coffee', cyl(0.037, 0.037, 0.002, 24), M(0, by + 0.046, 0), { color: '#2a160c' });
	b.pop();
}

/** Glass cake dome on a footed stand with a cut cake under it. */
export function cakeDome(b: Batch): void {
	b.add(
		'ceramic',
		lathe(
			[
				[0, 0],
				[0.07, 0],
				[0.075, 0.01],
				[0.03, 0.03],
				[0.028, 0.08],
				[0.15, 0.09],
				[0.16, 0.1],
				[0.155, 0.105],
				[0, 0.1],
			],
			48,
		),
	);
	// cake: sponge with a cream top, a slice cut out
	b.add('cake', cyl(0.11, 0.11, 0.07, 40), M(0, 0.135, 0, 0, 0, 0), { color: '#e7c48a' });
	b.add('cake', cyl(0.112, 0.112, 0.012, 40), M(0, 0.176, 0), { color: '#f4ecdc' });
	b.add('cake', cyl(0.113, 0.113, 0.008, 40), M(0, 0.135, 0), { color: '#7a2f2f' });
	for (let k = 0; k < 8; k++) {
		const a = (k / 8) * Math.PI * 2 + 0.2;
		b.add('cake', sphere(0.011, 10, 8), M(Math.cos(a) * 0.08, 0.188, Math.sin(a) * 0.08), { color: '#6e1426' });
	}
	b.add(
		'glass',
		lathe(
			[
				[0.155, 0.1],
				[0.155, 0.2],
				[0.148, 0.26],
				[0.125, 0.31],
				[0.08, 0.345],
				[0.03, 0.36],
				[0, 0.362],
			],
			48,
		),
	);
	b.add('glass', sphere(0.02, 14, 10), M(0, 0.375, 0));
}

/** Storage jar with contents (beans, sugar, biscuits), a glass body and an oak lid. */
export function jar(b: Batch, x: number, y: number, z: number, h = 0.2, r = 0.06, fill = '#3a2416'): void {
	b.add(
		'glass',
		lathe(
			[
				[0, 0],
				[r, 0],
				[r, h * 0.85],
				[r * 0.85, h * 0.92],
				[r * 0.85, h],
				[0, h],
			],
			12,
		),
		M(x, y, z),
	);
	b.add('fill', cyl(r - 0.006, r - 0.006, h * 0.62, 10), M(x, y + h * 0.31 + 0.004, z), { color: fill, ao: 0.75 });
	b.add(
		'oak',
		lathe(
			[
				[0, h],
				[r * 0.9, h],
				[r * 0.92, h + 0.02],
				[r * 0.5, h + 0.03],
				[r * 0.3, h + 0.045],
				[0, h + 0.05],
			],
			10,
		),
		M(x, y, z),
		{ color: tint() },
	);
}
/** Bottle in dark coloured glass (shown opaque and glossy, which reads truer than thin transparency). */
export function bottle(b: Batch, x: number, y: number, z: number, h = 0.3, r = 0.038, color = '#1f3a24'): void {
	b.add(
		'bottle',
		lathe(
			[
				[0, 0],
				[r, 0.002],
				[r, h * 0.6],
				[r * 0.9, h * 0.68],
				[r * 0.4, h * 0.78],
				[r * 0.34, h * 0.95],
				[r * 0.38, h * 0.97],
				[r * 0.36, h],
				[0, h],
			],
			12,
		),
		M(x, y, z),
		{ color },
	);
	b.add('cork', cyl(r * 0.3, r * 0.3, 0.025, 12), M(x, y + h + 0.01, z), { color: '#9a7a52' });
}
