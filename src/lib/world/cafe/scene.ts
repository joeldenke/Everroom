// Places everything in the room. World: x −6..6 (windows on −x), z −4.5..4.5 (bar on −z, door at x 1.6 on +z).
// Tables, chairs, stools, sofas, club chairs and coffee tables stand where `../layout` says; the seeded jitter the
// study used to place them is still drawn (and dropped), so the rest of the sequence (bottles, jars, cushions) is the
// study's own.
import * as THREE from 'three';
import {
	Batch,
	M,
	rr,
	rnd,
	cyl,
	cbox,
	box,
	lathe,
	ROOM,
	resetSeed,
	newRecord,
	type CafeRecord,
	type LightSpec,
	type PlacedKind,
} from './kit';
import { buildRoom, WALLS, oakTint } from './room';
import {
	chesterfield,
	rolledSofa,
	clubChair,
	coffeeTable,
	cafeTable,
	bentwoodChair,
	barStool,
	bookcase,
	bookRow,
	bookStack,
	rug,
} from './furniture';
import { counter, backBar, espressoMachine, grinder, cup, cakeDome, jar, bottle } from './bar';
import { lantern, sconce, fern, palm, ivy, orchid } from './decor';
import {
	BAR_STOOLS,
	CAFE_TABLES,
	CLUB_CHAIR,
	CLUB_CHAIRS,
	COFFEE_TABLES,
	COUNTER,
	SOFAS,
	type Placed,
	type Sofa,
} from '../layout';

const ROOM_H = ROOM.h;
export const RUG = { x: 4.2, z: 0.3, w: 3.0, d: 2.4 } as const;

// light records: cd = candela, k = colour temperature
const LANTERN = 2650;
const SCONCE = 2850;

function pick<T>(list: readonly T[], i: number): T {
	const v = list.at(i);
	if (v === undefined) throw new Error(`layout has no item ${String(i)}`);
	return v;
}

export interface Cafe {
	readonly b: Batch;
	readonly X: CafeRecord;
}

export function buildCafe(): Cafe {
	resetSeed();
	const b = new Batch();
	const X = newRecord();
	const place = (kind: PlacedKind, p: Placed): THREE.Matrix4 => {
		X.placed.push({ kind, x: p.x, z: p.z, ry: p.ry });
		return M(p.x, 0, p.z, 0, p.ry);
	};
	buildRoom(b, X);

	// ---------------------------------------------------------------- bar
	b.at(M(COUNTER.x, 0, COUNTER.z), () => {
		counter(b, X, COUNTER.length, COUNTER.depth, COUNTER.height);
	});
	b.at(M(-0.8, 0, -4.5 + 0.275), () => {
		backBar(b, X);
	});
	const top = 0.92;
	b.at(M(-1.5, top, -4.2), () => {
		espressoMachine(b);
	});
	b.at(M(-0.55, top, -4.24, 0, -0.15), () => {
		grinder(b);
	});
	// knock box, tamper, milk jugs
	const knock = cbox(0.14, 0.1, 0.14, 0.01);
	const knockM = M(-0.2, top + 0.05, -4.15);
	oakTint(); // the study passed this tint as an array, which three ignores (the box is drawn untinted); kept for the seed
	b.add('oak', knock, knockM, { color: '#ffffff' });
	b.add(
		'chrome',
		lathe(
			[
				[0, 0],
				[0.04, 0],
				[0.042, 0.06],
				[0.036, 0.1],
				[0.04, 0.105],
				[0, 0.1],
			],
			20,
		),
		M(-2.15, top, -4.05),
	);
	b.add(
		'chrome',
		lathe(
			[
				[0, 0],
				[0.032, 0],
				[0.034, 0.05],
				[0.03, 0.08],
				[0.033, 0.085],
				[0, 0.08],
			],
			20,
		),
		M(-2.28, top, -4.1),
	);
	// stacked cups and saucers by the machine
	for (let i = 0; i < 4; i++)
		cup(b, -2.5 - (i % 2) * 0.16, top + Math.floor(i / 2) * 0.075, -4.18 + (i % 2) * 0.05, rnd() * 6);
	for (let k = 0; k < 5; k++)
		b.add(
			'ceramic',
			lathe(
				[
					[0, 0],
					[0.055, 0],
					[0.068, 0.008],
					[0.072, 0.013],
					[0.05, 0.009],
					[0, 0.009],
				],
				28,
			),
			M(-2.85, top + k * 0.011, -4.15),
		);
	jar(b, 0.2, top, -4.25, 0.24, 0.07, '#3a2416');
	jar(b, 0.4, top, -4.25, 0.2, 0.065, '#efe7d8');
	jar(b, 0.6, top, -4.25, 0.22, 0.07, '#b8874f');
	b.at(M(1.3, top, -4.25), () => {
		fern(b, X, 0.75, '#4f6b45');
	});
	// on the counter: the cake dome, cups of coffee, a small table lantern
	const ct = COUNTER.height;
	b.at(M(1.2, ct, -2.85), () => {
		cakeDome(b);
	});
	b.at(M(0.75, ct, -2.85), () => {
		cakeDome(b);
	});
	cup(b, -0.4, ct, -2.75, 0.6, false, true);
	cup(b, -2.4, ct, -2.72, 2.2, false, true);
	b.at(M(-3.1, ct, -2.85), () => {
		lantern(b, X, { r: 0.06, h: 0.15, candle: true });
	});
	for (const s of BAR_STOOLS) {
		rr(-0.4, 0.4); // the study's stool turn; the plan's ry already holds it
		b.at(place('stool', s), () => {
			barStool(b, X);
		});
	}
	// back-bar shelves: jars, bottles, cups, a few books and trailing ivy
	const sz = -4.5 + 0.13;
	const BOTTLES = ['#1f3a24', '#4a2a10', '#2a2416', '#3a1a12', '#5a4a20'] as const;
	const FILLS = ['#3a2416', '#efe7d8', '#b8874f', '#6b3a1a', '#c9a060'] as const;
	X.backShelves.forEach((y, i) => {
		let x = -3.2;
		while (x < 1.55) {
			const r = rnd();
			if (r < 0.35) {
				const h = rr(0.24, 0.33);
				const rad = rr(0.03, 0.042);
				bottle(b, x, y, sz, h, rad, pick(BOTTLES, Math.floor(rnd() * 5)));
				x += 0.1;
			} else if (r < 0.6) {
				const h = rr(0.14, 0.22);
				const rad = rr(0.05, 0.07);
				jar(b, x, y, sz, h, rad, pick(FILLS, Math.floor(rnd() * 5)));
				x += 0.16;
			} else if (r < 0.75) {
				for (let k = 0; k < 2; k++) cup(b, x, y + k * 0.07, sz, rnd() * 6, true);
				x += 0.12;
			} else if (r < 0.88 && i > 0) {
				bookRow(b, x, x + 0.3, y, sz - 0.02, 0.18);
				x += 0.34;
			} else x += 0.12;
		}
	});
	const shelf = (i: number): number => pick(X.backShelves, i);
	b.at(M(-2.9, shelf(2), sz + 0.02), () => {
		ivy(b, 6, 1.0);
	});
	b.at(M(0.9, shelf(2), sz + 0.02), () => {
		ivy(b, 5, 0.8);
	});
	b.at(M(-0.6, shelf(1), sz + 0.02), () => {
		ivy(b, 3, 0.5);
	});

	// ---------------------------------------------------------------- café tables and bentwood chairs
	CAFE_TABLES.forEach((t, ti) => {
		rnd(); // the study's table turn
		b.at(place('table', t), () => {
			cafeTable(b, X);
		});
		for (const c of t.chairs) {
			// the study's distance, angle and turn jitter
			rr(0.55, 0.62);
			rr(-0.12, 0.12);
			rr(-0.25, 0.25);
			b.at(place('chair', c), () => {
				bentwoodChair(b, X);
			});
		}
		const ty = 0.745;
		if (t.lantern)
			b.at(M(t.x + 0.08, ty, t.z - 0.06), () => {
				lantern(b, X, { r: 0.06, h: 0.15, candle: true });
			});
		if (ti % 2 === 0) cup(b, t.x - 0.15, ty, t.z + 0.12, rnd() * 6, false, true);
		if (ti === 1 || ti === 4) cup(b, t.x + 0.1, ty, t.z + 0.2, rnd() * 6, false, true);
		if (ti === 3) bookStack(b, t.x + 0.05, ty, t.z + 0.12, 2);
	});

	// ---------------------------------------------------------------- the sofa corner
	const chester = pick(SOFAS, 0);
	const oxSofa = pick(SOFAS, 1);
	const mossSofa = pick(SOFAS, 2);
	const coffee1 = pick(COFFEE_TABLES, 0);
	const coffee2 = pick(COFFEE_TABLES, 1);
	const sofa = (s: Sofa): THREE.Matrix4 => place('sofa', s);
	b.at(M(RUG.x, 0, RUG.z), () => {
		rug(b, RUG.w, RUG.d);
	});
	b.at(sofa(chester), () => {
		chesterfield(b, X, 'leather', chester.width, chester.depth, chester.seats);
	});
	b.at(sofa(oxSofa), () => {
		rolledSofa(b, X, 'velvetOx', oxSofa.width, oxSofa.depth, oxSofa.seats, 'velvetMoss');
	});
	b.at(place('clubChair', pick(CLUB_CHAIRS, 0)), () => {
		clubChair(b, X, 'velvetMoss', CLUB_CHAIR.width, CLUB_CHAIR.depth);
	});
	b.at(place('clubChair', pick(CLUB_CHAIRS, 1)), () => {
		clubChair(b, X, 'velvetMoss', CLUB_CHAIR.width, CLUB_CHAIR.depth);
	});
	b.at(place('coffeeTable', coffee1), () => {
		coffeeTable(b, X, coffee1.width, coffee1.depth);
	});
	const ctY = 0.45;
	bookStack(b, 4.05, ctY, 0.0, 3);
	cup(b, 4.35, ctY, 0.7, 1.2, false, true);
	cup(b, 4.15, ctY, 0.85, 2.6, false, true);
	b.at(M(4.35, ctY, 0.25), () => {
		lantern(b, X, { r: 0.065, h: 0.16, candle: true });
	});
	b.at(M(4.4, 0, -4.5 + 0.18), () => {
		bookcase(b, X);
	});
	X.shelves.forEach((y, i) => {
		bookRow(b, 4.4 - 1.05, 4.4 - 0.05, y, -4.5 + 0.2, 0.22);
		if (i !== 2) bookRow(b, 4.4 + 0.05, 4.4 + 1.05, y, -4.5 + 0.2, 0.22);
		else
			b.at(M(4.9, y, -4.5 + 0.2), () => {
				fern(b, X, 0.6, '#efe7d8');
			});
	});
	b.at(M(4.4, 2.43, -4.5 + 0.2), () => {
		ivy(b, 6, 1.1);
	});
	// sconces on the right wall either side of the Chesterfield
	for (const z of [-0.9, 1.5])
		b.at(WALLS.right.m.clone().multiply(M(z, 1.72, 0)), () => {
			sconce(b, X, { type: 'point', cd: 26, k: SCONCE });
		});

	// ---------------------------------------------------------------- the window sofa
	b.at(sofa(mossSofa), () => {
		rolledSofa(b, X, 'velvetMoss', mossSofa.width, mossSofa.depth, mossSofa.seats, 'velvetOx');
	});
	b.at(place('coffeeTable', coffee2), () => {
		coffeeTable(b, X, coffee2.width, coffee2.depth);
	});
	bookStack(b, -3.6, 0.45, 3.05, 2);
	cup(b, -3.2, 0.45, 3.1, 0.4, false, true);
	b.at(place('clubChair', pick(CLUB_CHAIRS, 2)), () => {
		clubChair(b, X, 'leather', CLUB_CHAIR.width, CLUB_CHAIR.depth);
	});

	// ---------------------------------------------------------------- plants by the door
	b.at(M(0.35, 0, 3.95), () => {
		palm(b, X);
	});
	b.at(M(3.0, 0, 4.15), () => {
		// a turned oak plant stand with a fern
		const stand = lathe(
			[
				[0, 0],
				[0.18, 0],
				[0.18, 0.03],
				[0.05, 0.06],
				[0.035, 0.2],
				[0.045, 0.4],
				[0.03, 0.62],
				[0.16, 0.66],
				[0.16, 0.69],
				[0, 0.69],
			],
			32,
		);
		oakTint(); // drawn untinted in the study, as the knock box; kept for the seed
		b.add('oak', stand, null, { color: '#ffffff' });
		b.at(M(0, 0.69, 0), () => {
			fern(b, X, 1);
		});
	});
	// ---------------------------------------------------------------- the orchid on the middle left window sill
	b.at(WALLS.left.m.clone().multiply(M(0.12, 0.85 + 0.0225, -0.05, 0, -0.3)), () => {
		orchid(b);
	});
	// a small book pile on the next sill
	b.at(WALLS.left.m.clone().multiply(M(2.75, 0.8725, -0.05)), () => bookStack(b, 0, 0, 0, 3));

	// ---------------------------------------------------------------- hanging lanterns
	const hang = (x: number, z: number, bottom: number, light: LightSpec): void => {
		b.at(M(x, bottom, z), () => {
			lantern(b, X, { chain: ROOM_H - bottom - 0.54, light, metal: 'brass' });
		});
	};
	hang(-2.2, -2.9, 2.05, { type: 'spot', cd: 70, k: LANTERN, shadow: true });
	hang(0.6, -2.9, 2.05, { type: 'point', cd: 30, k: LANTERN });
	hang(-2.4, 0.45, 2.1, { type: 'spot', cd: 70, k: LANTERN, shadow: true, up: 22, real: true });
	hang(4.2, 0.35, 2.05, { type: 'spot', cd: 60, k: LANTERN, shadow: true, up: 18 });
	hang(1.6, 3.0, 2.35, { type: 'point', cd: 30, k: LANTERN });
	hang(-4.6, -1.3, 2.25, { type: 'point', cd: 22, k: LANTERN });
	// ---------------------------------------------------------------- framed landscapes on the plaster
	const painting = (wallM: THREE.Matrix4, u: number, y: number, w: number, h: number, i: number): void => {
		b.at(wallM.clone().multiply(M(u, y, 0.03)), () => {
			const p = new THREE.PlaneGeometry(w, h);
			const uv = p.getAttribute('uv');
			for (let k = 0; k < uv.count; k++) uv.setX(k, (i + 0.02 + uv.getX(k) * 0.96) / 3);
			b.add('painting', p, M(0, 0, 0.012), { keepUv: true, ao: 1 });
			const f = 0.075;
			for (const s of [-1, 1]) {
				b.add('brass', cbox(w + 2 * f, f, 0.045, 0.012, 2), M(0, s * (h / 2 + f / 2), 0.0), {
					color: '#b08a58',
				});
				b.add('brass', cbox(f, h, 0.045, 0.012, 2), M(s * (w / 2 + f / 2), 0, 0.0), { color: '#b08a58' });
			}
			b.add('matte', box(w + 0.02, h + 0.02, 0.02), M(0, 0, -0.005), { color: '#2a1d14' });
			// picture wire from the rail
			b.add(
				'brass',
				cyl(0.0015, 0.0015, ROOM_H - 0.2 - y - h / 2, 4),
				M(0, (ROOM_H - 0.2 + y + h / 2) / 2 - y, -0.012),
			);
		});
	};
	painting(WALLS.right.m, 0.3, 2.15, 1.25, 0.85, 0);
	painting(WALLS.back.m, -4.75, 1.95, 0.9, 0.7, 1);
	painting(WALLS.front.m, -3.0, 2.0, 0.8, 0.6, 2);
	return { b, X };
}
