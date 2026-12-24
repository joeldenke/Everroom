// The town's houses from townplan.ts: plinth, plastered or boarded walls, a cornice, a tiled or slate gable roof
// with a chimney, and on the street the windows, doors and gutters from
// joinery.ts.
// Some windows are lit in the evening; roses, flower boxes and the sign come from dressing.ts. The café's house has shop windows, an awning, a lamp, a sign and the orchid.
import * as THREE from 'three';
import { frontWindows, lampSide, roseOf } from '../fronts';
import { CAFE_HOUSE, HOUSES, type House } from '../townplan';
import { climbingRose, cupSign, flowerBox, litSign } from './dressing';
import {
	awning,
	battens,
	casement,
	doorOpening,
	frontDoor,
	gutter,
	shopFront,
	windowOpening,
	type Opening,
	type Place,
} from './joinery';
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
const HOME_GLOW = 0.3;

/** A wall in bands, so its paint can darken near the ground and under the eaves. */
const WALL = new THREE.BoxGeometry(1, 1, 1, 1, 8, 1);
const weathered =
	(tone: THREE.Color, height: number) =>
	(_x: number, y: number): THREE.Color => {
		const foot = Math.min(1, 0.68 + y * 0.28);
		const eaves = Math.min(1, 0.72 + (height - y) * 0.3);
		return tone.clone().multiplyScalar(Math.min(foot, eaves));
	};

/** Dressed stones up both corners of a plastered house, long and short by turns. */
function quoins(kit: Kit, at: Place, w: number, height: number): void {
	const tall = 0.34;
	for (let i = 0; PLINTH + (i + 1) * tall < height - 0.2; i++)
		for (const s of [-1, 1]) {
			const long = i % 2 ? 0.32 : 0.5;
			kit.put(
				'stone',
				SHAPES.box,
				at({ p: [s * (w / 2 - long / 2 + 0.02), PLINTH + (i + 0.5) * tall, 0], s: [long, tall - 0.03, 0.07] }),
				i % 2 ? '#d8d0bf' : '#e2dac9',
				3,
			);
		}
}

/** Window tints, seeded so every guest sees the same windows lit. */
let hue = seeded(61);

export function buildHouses(kit: Kit): void {
	const rnd = seeded(97);
	/** The flowers' own dice, so they never change which windows are lit. */
	const grow = seeded(131);
	hue = seeded(61);
	for (const h of HOUSES) {
		const frame = matrix({ p: [h.x, 0, h.z], r: [0, h.ry, 0] });
		const at = (a: At): THREE.Matrix4 => matrix(a, frame);
		const H = wallHeight(h);
		const rise = (h.d / 2) * Math.tan(PITCH);
		const wall = h.cladding === 'boards' ? 'boards' : 'plaster';
		const tone = new THREE.Color(h.wall);

		// body, plinth and cornice
		kit.put(
			wall,
			WALL,
			at({ p: [0, H / 2, 0], s: [h.w, H, h.d] }),
			weathered(tone, H),
			h.cladding === 'boards' ? 2.56 : 3,
		);
		kit.put('slab', SHAPES.box, at({ p: [0, PLINTH / 2, 0], s: [h.w + 0.1, PLINTH, h.d + 0.1] }), '#8d8a84', 2.4);
		kit.put('stone', SHAPES.box, at({ p: [0, PLINTH - 0.02, 0], s: [h.w + 0.16, 0.06, h.d + 0.16] }), '#a19d95', 3);
		kit.put('trim', SHAPES.box, at({ p: [0, H + 0.06, 0], s: [h.w + 0.24, 0.2, h.d + 0.24] }), h.trim);
		kit.put('trim', SHAPES.box, at({ p: [0, H - 0.12, 0], s: [h.w + 0.1, 0.2, h.d + 0.1] }), h.trim);
		// a moulded board between the storeys
		for (const [dy, tall, out] of [
			[0, 0.18, 0.07],
			[0.1, 0.04, 0.16],
		] as const)
			kit.put(
				'trim',
				SHAPES.box,
				at({ p: [0, PLINTH + STOREY + dy, 0], s: [h.w + out, tall, h.d + out] }),
				h.trim,
			);
		if (h.cladding === 'boards')
			for (const sx of [-1, 1])
				for (const sz of [-1, 1])
					kit.put(
						'trim',
						SHAPES.box,
						at({ p: [(sx * h.w) / 2, H / 2, (sz * h.d) / 2], s: [0.2, H, 0.2] }),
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
		const openings: Opening[] = [];
		for (const { x, storey } of frontWindows(h)) {
			const y = PLINTH + storey * STOREY + 1.45;
			casement(kit, facade, x, y, 0.9, 1.35, {
				trim: h.trim,
				light: roomLight(rnd, 0.55, glow),
				plant: grow() < 0.5,
			});
			openings.push(windowOpening(x, y, 0.9, 1.35));
			if (storey > 0 && (cafe ? Math.abs(x - CAFE_DOOR_X) > 1.6 : grow() < 0.75))
				flowerBox(kit, facade, x, y - 0.86, 1.0, h.wall, grow);
		}
		gutter(kit, facade, h.w, eaveY - 0.02, EAVE + 0.04);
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
						casement(kit, gableAt, x * h.d, PLINTH + k * STOREY + 1.45, 0.9, 1.35, {
							trim: h.trim,
							light: roomLight(rnd, 0.55, glow),
							plant: false,
						});
			casement(kit, gableAt, 0, H + rise * 0.35, 0.6, 0.75, {
				trim: h.trim,
				light: roomLight(rnd, 0.4, glow),
				plant: false,
			});
		}

		if (cafe) {
			cafeFront(kit, at, h);
			openings.push({ x0: -h.w / 2, x1: h.w / 2, y0: 0, y1: PLINTH + STOREY + 0.1 });
		} else if (h.door !== null) {
			frontDoor(kit, facade, h.door, {
				paint: DOORS[Math.floor(rnd() * DOORS.length)],
				trim: h.trim,
				light: new THREE.Color('#ffc07a').multiplyScalar(HOME_GLOW),
				roof: !rose,
				lantern: lampSide(h),
			});
			openings.push(doorOpening(h.door));
		}
		if (h.cladding === 'boards') {
			const belt = { x0: -h.w / 2, x1: h.w / 2, y0: PLINTH + STOREY - 0.09, y1: PLINTH + STOREY + 0.12 };
			battens(kit, facade, h.w, [PLINTH, H - 0.2], tone, [...openings, belt]);
		} else quoins(kit, facade, h.w, H);
	}
}

/** A window's light, or null for a dark room; warm, and a little different in every room. */
function roomLight(rnd: () => number, share: number, glow: number): THREE.Color | null {
	if (rnd() >= share) return null;
	return new THREE.Color().setHSL(0.075 + hue() * 0.025, 0.85, 0.5 + hue() * 0.16).multiplyScalar(glow);
}

/** The café: big lit shop windows either side of a glazed door, an awning, a lamp, a hanging sign, the orchid. */
function cafeFront(kit: Kit, at: Place, h: House): void {
	const front = h.d / 2;
	const doorX = h.door ?? 0;
	for (const [x, w] of [
		[-3.3, 4.2],
		[4.2, 2.4],
	] as const) {
		// a dark frame round the glass, the warm room showing through it
		const lit = new THREE.Color('#ffc06a');
		kit.put('trim', SHAPES.box, at({ p: [x, 1.55, front + 0.02], s: [w + 0.2, 2.1, 0.04] }), '#2b3a26');
		kit.put('lit', SHAPES.box, at({ p: [x, 1.55, front + 0.05], s: [w, 1.9, 0.02] }), (_x, py) =>
			new THREE.Color(lit).multiplyScalar(py > 1.55 ? 0.95 : 0.42),
		);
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
		const facade = (a: At): THREE.Matrix4 => matrix(a, at({ p: [0, 0, front] }));
		shopFront(kit, facade, x, w, h.trim, '#2b3a26');
		awning(kit, facade, x, w + 0.4, ['#4f6b45', '#efe7d8']);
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
	frontDoor(kit, (a) => matrix(a, at({ p: [0, 0, front] })), doorX, {
		paint: '#2c4027',
		trim: h.trim,
		light: new THREE.Color('#ffc06a'),
		shop: true,
		roof: false,
		lantern: null,
	});
	// the lamp over the door
	kit.put('iron', SHAPES.box, at({ p: [doorX, 3.17, front + 0.2], s: [0.05, 0.05, 0.4] }), '#1d1c1a');
	kit.put('lamp', SHAPES.box, at({ p: [doorX, 2.98, front + 0.38], s: [0.2, 0.28, 0.2] }), '#ffd28a');
	litSign(kit, (a) => matrix(a, at({ p: [0, 0, front] })), doorX, 3.7);
	cupSign(kit, (a) => matrix(a, at({ p: [0, 0, front] })), doorX + 1.2, 3.85, '#4f6b45');
}
