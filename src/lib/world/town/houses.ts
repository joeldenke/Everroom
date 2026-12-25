// The town's houses from townplan.ts: plinth, plastered or boarded walls, a cornice, a tiled or slate gable roof
// with a chimney, and on the street front windows with white frames, cross bars and sills, and a door with its step.
// Some windows are lit in the evening; roses, flower boxes and the sign come from dressing.ts. The café's house has
// shop windows, an awning, a lamp, a sign and the orchid; the games hall's front is in hallfront.ts.
import * as THREE from 'three';
import { frontWindows, roseOf } from '../fronts';
import { CAFE_HOUSE, HALL_HOUSE, HOUSES, type House } from '../townplan';
import { climbingRose, cupSign, flowerBox, litSign } from './dressing';
import { hallFront } from './hallfront';
import { type At, Kit, matrix, seeded, SHAPES } from './kit';

const STOREY = 2.9;
const PLINTH = 0.4;
const PITCH = THREE.MathUtils.degToRad(38);
const EAVE = 0.45;
const DOORS = ['#2f4a3a', '#2d4a6b', '#5e2028', '#6b4428', '#3d3a36'];

/** The wall height under the eaves. */
export const wallHeight = (h: House): number => PLINTH + h.storeys * STOREY;

/** A triangle (two-sided) in the house's frame, for the gable ends. */
function gable(w: number, d: number, rise: number): THREE.BufferGeometry {
	const p: number[] = [];
	const n: number[] = [];
	for (const side of [-1, 1]) {
		const x = (side * w) / 2;
		const tri = [x, 0, -d / 2, x, 0, d / 2, x, rise, 0];
		// wind each face to point outward
		if (side > 0) p.push(...tri);
		else p.push(tri[0], tri[1], tri[2], tri[6], tri[7], tri[8], tri[3], tri[4], tri[5]);
		for (let i = 0; i < 3; i++) n.push(side, 0, 0);
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
	g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
	return g;
}

/** The café's flower boxes leave room for the sign over its door. */
const CAFE_DOOR_X = CAFE_HOUSE.door ?? 0;

/** Other houses' windows are dimmer than the café's, so the café is what a guest walks towards. */
const HOME_GLOW = 0.2;

/** Window tints, seeded so every guest sees the same windows lit. */
let hue = seeded(61);

export function buildHouses(kit: Kit, glassFaces: { dark: number; lit: number }): void {
	const rnd = seeded(97);
	/** The flowers' own dice, so they never change which windows are lit. */
	const grow = seeded(131);
	hue = seeded(61);
	const lit = new THREE.Color();
	for (const h of HOUSES) {
		const frame = matrix({ p: [h.x, 0, h.z], r: [0, h.ry, 0] });
		const at = (a: At): THREE.Matrix4 => matrix(a, frame);
		const H = wallHeight(h);
		const rise = (h.d / 2) * Math.tan(PITCH);
		const wall = h.cladding === 'boards' ? 'boards' : 'plaster';
		const tone = new THREE.Color(h.wall);

		// body, plinth and cornice
		kit.put(wall, SHAPES.box, at({ p: [0, H / 2, 0], s: [h.w, H, h.d] }), tone, h.cladding === 'boards' ? 2.56 : 3);
		kit.put('stone', SHAPES.box, at({ p: [0, PLINTH / 2, 0], s: [h.w + 0.08, PLINTH, h.d + 0.08] }), '#8d8a84', 3);
		kit.put('trim', SHAPES.box, at({ p: [0, H + 0.06, 0], s: [h.w + 0.24, 0.2, h.d + 0.24] }), h.trim);
		if (h.cladding === 'boards')
			for (const sx of [-1, 1])
				for (const sz of [-1, 1])
					kit.put(
						'trim',
						SHAPES.box,
						at({ p: [(sx * h.w) / 2, H / 2, (sz * h.d) / 2], s: [0.16, H, 0.16] }),
						h.trim,
					);

		// the roof: two planes meeting at a ridge along the street, gables closing the ends, a chimney
		const g = gable(h.w, h.d, rise);
		kit.put(wall, g, at({ p: [0, H, 0] }), tone, 3);
		g.dispose();
		const span = h.d / 2 + EAVE;
		const slant = span / Math.cos(PITCH);
		const ridge = H + rise;
		const eaveY = H - EAVE * Math.tan(PITCH);
		const roof = h.roof === 'tile' ? 'tile' : 'slate';
		const roofTone = h.roof === 'tile' ? new THREE.Color().setHSL(0.03 + rnd() * 0.02, 0.5, 0.33) : '#4b5057';
		for (const side of [-1, 1])
			kit.put(
				roof,
				SHAPES.box,
				at({
					p: [0, (ridge + eaveY) / 2 + 0.07, (side * span) / 2],
					r: [side * PITCH, 0, 0],
					s: [h.w + 0.5, 0.14, slant],
				}),
				roofTone,
				2,
			);
		kit.put('trim', SHAPES.box, at({ p: [0, ridge + 0.1, 0], s: [h.w + 0.52, 0.12, 0.2] }), '#3b3633');
		kit.put(
			'stone',
			SHAPES.box,
			at({ p: [h.w * 0.28, ridge - 0.2, -h.d * 0.12], s: [0.6, 1.6, 0.6] }),
			'#8a4a3a',
			3,
		);

		// windows on the street front, flower boxes under most upper ones, a rose by a red house's door
		const front = h.d / 2;
		const cafe = h === CAFE_HOUSE;
		const glow = cafe ? 1 : HOME_GLOW;
		const facade = (a: At): THREE.Matrix4 => matrix(a, at({ p: [0, 0, front] }));
		for (const { x, storey } of frontWindows(h)) {
			const y = PLINTH + storey * STOREY + 1.45;
			window(kit, at, x, y, front, 0.9, 1.35, h.trim, rnd() < 0.55 ? glow : 0, glassFaces, lit);
			if (storey > 0 && (cafe ? Math.abs(x - CAFE_DOOR_X) > 1.6 : grow() < 0.75))
				flowerBox(kit, facade, x, y - 0.8, 1.0, h.wall, grow);
		}
		const rose = roseOf(h);
		if (rose) climbingRose(kit, facade, rose, 3.1, grow);
		// one small window high in each gable
		for (const side of [-1, 1]) {
			const gableAt = (a: At): THREE.Matrix4 =>
				matrix(
					a,
					frame.clone().multiply(matrix({ p: [(side * h.w) / 2, 0, 0], r: [0, (side * Math.PI) / 2, 0] })),
				);
			if (h.ends)
				for (let k = 0; k < h.storeys; k++)
					for (const x of [-0.3, 0, 0.3])
						window(
							kit,
							gableAt,
							x * h.d,
							PLINTH + k * STOREY + 1.45,
							0,
							0.9,
							1.35,
							h.trim,
							rnd() < 0.55 ? glow : 0,
							glassFaces,
							lit,
						);
			window(kit, gableAt, 0, H + rise * 0.35, 0, 0.6, 0.75, h.trim, rnd() < 0.4 ? glow : 0, glassFaces, lit);
		}

		if (cafe) cafeFront(kit, at, h, glassFaces, lit);
		else if (h === HALL_HOUSE) hallFront(kit, facade, h);
		else if (h.door !== null) door(kit, at, h.door, front, DOORS[Math.floor(rnd() * DOORS.length)], h.trim);
	}
}

/** A window: glass (lit or dark), a white frame with a cross bar, a sill and a lintel. */
function window(
	kit: Kit,
	at: (a: At) => THREE.Matrix4,
	x: number,
	y: number,
	front: number,
	w: number,
	h: number,
	trim: string,
	/** How brightly it is lit; 0 is dark. */
	glow: number,
	count: { dark: number; lit: number },
	lit: THREE.Color,
): void {
	if (glow > 0) {
		lit.setHSL(0.09 + hue() * 0.03, 0.85, 0.45 + hue() * 0.2).multiplyScalar(glow);
		kit.put('lit', SHAPES.box, at({ p: [x, y, front + 0.005], s: [w, h, 0.02] }), lit);
		// drawn curtains either side, the room's light through them
		const veil = lit.clone().multiplyScalar(0.62);
		for (const s of [-1, 1])
			kit.put('lit', SHAPES.box, at({ p: [x + s * w * 0.4, y, front + 0.018], s: [w * 0.2, h, 0.01] }), veil);
		count.lit++;
	} else {
		kit.put('glass', SHAPES.box, at({ p: [x, y, front + 0.005], s: [w, h, 0.02] }), '#ffffff');
		count.dark++;
	}
	const t = 0.08;
	kit.put('trim', SHAPES.box, at({ p: [x, y + h / 2, front + 0.04], s: [w + t * 2, t, 0.08] }), trim);
	kit.put('trim', SHAPES.box, at({ p: [x, y - h / 2, front + 0.04], s: [w + t * 2, t, 0.08] }), trim);
	for (const s of [-1, 1])
		kit.put('trim', SHAPES.box, at({ p: [x + (s * (w + t)) / 2, y, front + 0.04], s: [t, h, 0.08] }), trim);
	kit.put('trim', SHAPES.box, at({ p: [x, y, front + 0.035], s: [0.05, h, 0.05] }), trim);
	kit.put('trim', SHAPES.box, at({ p: [x, y + h * 0.12, front + 0.035], s: [w, 0.05, 0.05] }), trim);
	kit.put('trim', SHAPES.box, at({ p: [x, y - h / 2 - 0.07, front + 0.08], s: [w + 0.3, 0.06, 0.18] }), trim);
	kit.put('trim', SHAPES.box, at({ p: [x, y + h / 2 + 0.12, front + 0.05], s: [w + 0.32, 0.12, 0.1] }), trim);
}

/** A panelled street door with a fanlight above and a stone step. */
function door(kit: Kit, at: (a: At) => THREE.Matrix4, x: number, front: number, paint: string, trim: string): void {
	// frame first, flat on the wall; the door stands in front of it, its panels in front of that
	kit.put('trim', SHAPES.box, at({ p: [x, 1.42, front + 0.01], s: [1.3, 2.6, 0.02] }), trim);
	kit.put('door', SHAPES.box, at({ p: [x, 1.25, front + 0.03], s: [1.05, 2.2, 0.04] }), paint);
	for (const py of [0.75, 1.75])
		kit.put(
			'door',
			SHAPES.box,
			at({ p: [x, py, front + 0.06], s: [0.8, 0.75, 0.03] }),
			new THREE.Color(paint).multiplyScalar(1.25),
		);
	kit.put(
		'lit',
		SHAPES.box,
		at({ p: [x, 2.62, front + 0.03], s: [1.0, 0.36, 0.02] }),
		new THREE.Color('#ffc982').multiplyScalar(HOME_GLOW),
	);
	kit.put('stone', SHAPES.box, at({ p: [x, 0.07, front + 0.35], s: [1.5, 0.14, 0.7] }), '#9a968f', 2);
}

/** The café: big lit shop windows either side of a glazed door, an awning, a lamp, a hanging sign, the orchid. */
function cafeFront(
	kit: Kit,
	at: (a: At) => THREE.Matrix4,
	h: House,
	count: { dark: number; lit: number },
	lit: THREE.Color,
): void {
	const front = h.d / 2;
	const doorX = h.door ?? 0;
	for (const [x, w] of [
		[-3.3, 4.2],
		[4.2, 2.4],
	] as const) {
		// a dark frame round the glass, the warm room showing through it
		lit.set('#ffc06a');
		kit.put('trim', SHAPES.box, at({ p: [x, 1.55, front + 0.02], s: [w + 0.2, 2.1, 0.04] }), '#2b3a26');
		kit.put('lit', SHAPES.box, at({ p: [x, 1.55, front + 0.05], s: [w, 1.9, 0.02] }), (_x, py) =>
			new THREE.Color(lit).multiplyScalar(py > 1.55 ? 0.95 : 0.42),
		);
		count.lit++;
		// the room behind the glass: a counter, bottles and cups on a shelf, and hanging lamps
		const inside = front + 0.062;
		kit.put('lit', SHAPES.box, at({ p: [x, 0.86, inside], s: [w * 0.86, 0.5, 0.004] }), '#5b3418');
		kit.put('lit', SHAPES.box, at({ p: [x, 1.72, inside], s: [w * 0.7, 0.035, 0.004] }), '#6d431f');
		const things = Math.round(w * 3);
		for (let i = 0; i < things; i++) {
			const tall = 0.1 + ((i * 7) % 5) * 0.035;
			kit.put(
				'lit',
				SHAPES.box,
				at({ p: [x + ((i + 0.5) / things - 0.5) * w * 0.66, 1.74 + tall / 2, inside], s: [0.09, tall, 0.004] }),
				['#8a4a2a', '#5f6b3a', '#a86a35'][i % 3],
			);
		}
		for (const k of w > 3 ? [-0.3, 0, 0.3] : [-0.2, 0.2]) {
			kit.put('lit', SHAPES.box, at({ p: [x + k * w, 2.36, inside], s: [0.015, 0.26, 0.004] }), '#4a2c14');
			kit.put('lit', SHAPES.box, at({ p: [x + k * w, 2.18, inside], s: [0.3, 0.13, 0.006] }), '#fff0cf');
		}
		for (let i = 1; i < 3; i++)
			kit.put(
				'trim',
				SHAPES.box,
				at({ p: [x - w / 2 + (i * w) / 3, 1.55, front + 0.07], s: [0.06, 1.9, 0.05] }),
				h.trim,
			);
		kit.put('trim', SHAPES.box, at({ p: [x, 0.52, front + 0.1], s: [w + 0.3, 0.08, 0.22] }), h.trim);
		// the awning, moss and linen stripes
		kit.put(
			'cloth',
			SHAPES.box,
			at({ p: [x, 3.0, front + 0.55], r: [0.42, 0, 0], s: [w + 0.4, 0.04, 1.25] }),
			(px, _py, pz) => new THREE.Color(Math.floor((px + pz) / 0.32) % 2 ? '#4f6b45' : '#efe7d8'),
		);
	}
	// the orchid in the big window: a dark pot and pink blooms behind the glass
	kit.put('door', SHAPES.cylinder, at({ p: [-4.6, 0.75, front + 0.09], s: [0.22, 0.24, 0.22] }), '#2b2b2b');
	for (let i = 0; i < 6; i++)
		kit.put(
			'bloom',
			SHAPES.sphere,
			at({ p: [-4.6 + Math.sin(i * 2.4) * 0.16, 1.05 + i * 0.07, front + 0.1], s: [0.07, 0.06, 0.03] }),
			'#e08ab5',
		);
	// the glazed door, its frame and step
	kit.put('trim', SHAPES.box, at({ p: [doorX, 1.45, front + 0.01], s: [1.35, 2.75, 0.02] }), h.trim);
	kit.put('door', SHAPES.box, at({ p: [doorX, 1.25, front + 0.03], s: [1.1, 2.3, 0.04] }), '#24321f');
	kit.put('lit', SHAPES.box, at({ p: [doorX, 1.6, front + 0.06], s: [0.75, 1.2, 0.02] }), '#ffc06a');
	kit.put('stone', SHAPES.box, at({ p: [doorX, 0.07, front + 0.4], s: [1.7, 0.14, 0.8] }), '#9a968f', 2);
	// the lamp over the door
	kit.put('iron', SHAPES.box, at({ p: [doorX, 3.15, front + 0.2], s: [0.05, 0.05, 0.4] }), '#1d1c1a');
	kit.put('lamp', SHAPES.box, at({ p: [doorX, 2.98, front + 0.38], s: [0.2, 0.28, 0.2] }), '#ffd28a');
	litSign(kit, (a) => matrix(a, at({ p: [0, 0, front] })), doorX, 3.7);
	cupSign(kit, (a) => matrix(a, at({ p: [0, 0, front] })), doorX + 1.2, 3.85, '#4f6b45');
}
