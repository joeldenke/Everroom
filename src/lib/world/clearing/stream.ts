// The stream at dusk, the town's second picture, taken in the studio like the square: from the south quay along the
// water to the café terrace on its posts, the stone bridge and the wooden houses, all mirrored in the stream. Where
// everything stands comes from townplan.ts. Used by scripts/render-town.mjs (ADR 0007).
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { M, cyl, rr, softBox, sphere, tube, type Batch } from '../cafe/kit';
import { lantern } from '../cafe/decor';
import { bentwoodChair, cafeTable } from '../cafe/furniture';
import {
	BENCHES,
	BRIDGE,
	HOUSES,
	LAMPS,
	STREAM,
	TERRACE,
	TERRACE_SEATS,
	TERRACE_TABLES,
	TREES,
	type TerraceTableId,
} from '../townplan';
import { buildFoxHost } from './fox';
import { birch, spruce } from './nature';
import { K, outdoors, put, slab, type ClearingRecord } from './parts';
import { awning, bench, built, bunch, fieldstone, guest, halos, house, setts, streetLamp, verges } from './square';
import { renderStill, viewCamera, type ViewSpec } from './studio';

/** At a guest's eye height on the south quay, looking up the stream. */
const EYE: THREE.Vector3Tuple = [15.2, 2.3, 33.1];
const VIEWS: Readonly<Record<'wide' | 'tall', ViewSpec>> = {
	wide: { pos: EYE, target: [4.2, 0.75, 27.9], fov: 46, rise: 0.02, moon: [0.14, 0.1], aspect: 16 / 9 },
	tall: { pos: EYE, target: [4.2, 0.6, 27.3], fov: 58, rise: 0.02, moon: [0.2, 0.1], aspect: 3 / 4 },
};

/** The north quay, Kyrkogatan up to the square, and the houses across the water. */
const SEEN = HOUSES.filter((h) => h.z > 9 && Math.abs(h.x) < 20);
const WHITE = { color: '#ffffff' };
const REACH = 60;

/** A wall of dressed granite along the stream, course on course, with a coping. `out` is towards the land. */
function quay(b: Batch, z: number, out: number): void {
	const face = z + out * 0.16;
	slab(b, K.stone, [-REACH, REACH], [STREAM.bed, -0.12], [Math.min(z, z + out * 0.3), Math.max(z, z + out * 0.3)], {
		color: '#3c3934',
		ao: 1,
	});
	const course = 0.33;
	for (let k = 0; k < 4; k++)
		for (let x = -26 + (k % 2) * 0.4; x < 20;) {
			const l = rr(0.6, 1.1);
			put(
				b,
				K.stone,
				softBox(l - 0.02, course - 0.02, 0.4, 0.03, [4, 2, 2]),
				M(x + l / 2, -0.3 - k * course, face),
				{
					// darker and greener towards the water
					color: new THREE.Color('#6b665e').offsetHSL(k * 0.03, k * 0.02, rr(-0.05, 0.04) - k * 0.035),
					ao: 1,
				},
			);
			x += l;
		}
	for (let x = -26; x < 20; x += 1.2)
		put(b, K.stone, softBox(1.185, 0.17, 0.48, 0.03, [4, 2, 3]), M(x + 0.6, -0.055, z + out * 0.19), {
			color: new THREE.Color('#8b867c').offsetHSL(0, 0, rr(-0.04, 0.04)),
			ao: 1,
		});
	// ferns and moss in the joints
	for (let i = 0; i < 26; i++) bunch(b, [rr(-20, 18), rr(-0.95, -0.3), z - out * 0.08], [0.4, 0.22, 0.14], 26, []);
}

/** A wrought-iron rail along x at z, posts with round heads. */
function rail(b: Batch, x0: number, x1: number, z: number): void {
	const n = Math.max(1, Math.round((x1 - x0) / 1.5));
	for (let i = 0; i <= n; i++) {
		const x = x0 + ((x1 - x0) * i) / n;
		put(b, K.iron, cyl(0.025, 0.032, 1, 10), M(x, 0.5, z), WHITE);
		put(b, K.iron, sphere(0.045, 12, 8), M(x, 1.03, z), WHITE);
	}
	for (const [y, r] of [
		[0.94, 0.02],
		[0.5, 0.012],
		[0.14, 0.012],
	] as const)
		put(b, K.iron, cyl(r, r, x1 - x0, 8), M((x0 + x1) / 2, y, z, 0, 0, Math.PI / 2), WHITE);
}

/** The bridge of rough stone: an arch of wedge stones on each side, parapets with a coping. */
function bridge(b: Batch): void {
	const { minZ, maxZ, bed } = STREAM;
	const middle = (minZ + maxZ) / 2;
	const half = (maxZ - minZ) / 2;
	const [rx, ry, y0] = [half - 0.35, 1.15, bed + 0.45];
	const side = new THREE.Shape();
	side.moveTo(-half, bed);
	side.lineTo(-half + 0.35, bed);
	side.absellipse(0, y0, rx, ry, Math.PI, 0, true);
	side.lineTo(half - 0.35, bed);
	side.lineTo(half, bed);
	side.lineTo(half, 0);
	side.lineTo(-half, 0);
	side.closePath();
	const g = new THREE.ExtrudeGeometry(side, { depth: BRIDGE.w - 0.1, bevelEnabled: false, curveSegments: 48 });
	g.rotateY(-Math.PI / 2);
	put(b, K.stone, g, M(BRIDGE.x + BRIDGE.w / 2 - 0.05, 0, middle), { color: '#57524b', ao: 1 });
	for (const s of [-1, 1]) {
		const x = BRIDGE.x + (s * BRIDGE.w) / 2;
		const n = 25;
		for (let i = 0; i < n; i++) {
			const a = Math.PI * ((i + 0.5) / n);
			const [dz, dy] = [Math.cos(a) * (rx + 0.13), Math.sin(a) * (ry + 0.13)];
			put(
				b,
				K.stone,
				softBox(0.16, 0.3, 0.285, 0.025, [2, 3, 3]),
				M(x, y0 + dy, middle + dz, -Math.atan2(dz / (rx * rx), dy / (ry * ry)) * -1, 0, 0),
				{ color: new THREE.Color('#837d73').offsetHSL(0, 0, rr(-0.05, 0.05)), ao: 1 },
			);
		}
		const inner = x - s * (BRIDGE.parapet / 2);
		for (let k = 0; k < 3; k++)
			for (let z = minZ - 0.45 - (k % 2) * 0.25; z < maxZ + 0.4;) {
				const l = rr(0.45, 0.85);
				put(
					b,
					K.stone,
					softBox(BRIDGE.parapet, 0.25, l - 0.02, 0.035, [2, 2, 4]),
					M(inner, 0.12 + k * 0.26, z + l / 2),
					{
						color: new THREE.Color('#767067').offsetHSL(rr(-0.01, 0.03), 0, rr(-0.06, 0.05)),
						ao: 1,
					},
				);
				z += l;
			}
		for (let z = minZ - 0.6; z < maxZ + 0.5; z += 0.9)
			put(b, K.stone, softBox(BRIDGE.parapet + 0.12, 0.12, 0.885, 0.03, [2, 2, 4]), M(inner, 0.83, z + 0.45), {
				color: new THREE.Color('#938d82').offsetHSL(0, 0, rr(-0.04, 0.04)),
				ao: 1,
			});
	}
}

/** The café terrace: planks on posts, a rail with flower boxes, strings of small lamps, tables with candles. */
function terrace(b: Batch, C: ClearingRecord): void {
	const { minX, maxX, minZ, maxZ } = TERRACE;
	for (let z = minZ + 0.02; z < maxZ - 0.05; z += 0.142)
		for (let x = minX; x < maxX - 0.01;) {
			const l = Math.min(maxX - x, rr(1.8, 3.4));
			put(b, K.wood, softBox(l - 0.006, 0.045, 0.134, 0.008, [6, 1, 2]), M(x + l / 2, -0.005, z + 0.07), {
				color: new THREE.Color('#7d6148').offsetHSL(0, -0.05, rr(-0.05, 0.04)),
				axis: 0,
				ao: 1,
			});
			x += l;
		}
	const beam = { color: '#4c392a', ao: 1, axis: 0 as const };
	for (const z of [minZ + 0.35, (minZ + maxZ) / 2, maxZ - 0.12])
		slab(b, K.wood, [minX, maxX], [-0.24, -0.03], [z - 0.07, z + 0.07], beam);
	for (let i = 0; i <= 5; i++) {
		const x = minX + 0.15 + ((maxX - minX - 0.3) * i) / 5;
		put(b, K.wood, cyl(0.1, 0.11, 1.9, 14), M(x, -1.05, maxZ - 0.12), { color: '#43342a', ao: 1 });
	}
	const [w, e, s] = [minX + 0.05, maxX - 0.05, maxZ - 0.05];
	const paint = { color: '#e9e2d2' };
	const side = (from: readonly [number, number], to: readonly [number, number]): void => {
		const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
		const turn = Math.atan2(-(to[1] - from[1]), to[0] - from[0]);
		b.at(M((from[0] + to[0]) / 2, 0, (from[1] + to[1]) / 2, 0, turn, 0), () => {
			for (const y of [0.92, 0.12]) put(b, K.trim, softBox(long, 0.06, 0.07, 0.01, [6, 1, 1]), M(0, y, 0), paint);
			const n = Math.round(long / 1.5);
			for (let i = 0; i <= n; i++)
				put(
					b,
					K.trim,
					softBox(0.085, 0.98, 0.085, 0.01, [1, 3, 1]),
					M(-long / 2 + (long * i) / n, 0.49, 0),
					paint,
				);
			// slim bars, so the water and its lights show between them
			for (let x = -long / 2 + 0.14; x < long / 2; x += 0.14)
				put(b, K.trim, cyl(0.011, 0.011, 0.78, 6), M(x, 0.52, 0), paint);
		});
	};
	side([w, s], [e, s]);
	side([w, minZ + 0.05], [w, s]);
	side([e, s], [e, minZ + 0.05]);
	for (const x of [4.7, 7.95, 11.2]) {
		put(b, K.wood, softBox(1.3, 0.18, 0.2, 0.012, [6, 2, 2]), M(x, 0.8, s + 0.13), { color: '#4f6b45', axis: 0 });
		bunch(b, [x, 0.98, s + 0.14], [1.3, 0.28, 0.3], 210, ['#c2486a', '#f0e8dc', '#7a6bb0']);
	}

	// lamps strung from pole to pole
	const poles = [
		[w, minZ + 0.1],
		[w, s],
		[(w + e) / 2, s],
		[e, s],
		[e, minZ + 0.1],
		[(w + e) / 2, minZ + 0.1],
	] as const;
	for (const [x, z] of poles) put(b, K.wood, cyl(0.035, 0.045, 2.9, 12), M(x, 1.45, z), { color: '#4c392a' });
	for (const [i, j] of [
		[0, 1],
		[1, 2],
		[2, 3],
		[3, 4],
		[4, 5],
		[5, 0],
		[5, 2],
	] as const) {
		const [a, z] = [poles[i], poles[j]];
		const long = Math.hypot(z[0] - a[0], z[1] - a[1]);
		const at = (t: number) =>
			[a[0] + (z[0] - a[0]) * t, 2.84 - Math.sin(t * Math.PI) * long * 0.09, a[1] + (z[1] - a[1]) * t] as const;
		put(b, K.iron, tube([0, 0.2, 0.4, 0.6, 0.8, 1].map(at), 0.006, 40, 5), null, { ...WHITE, ao: 1 });
		const n = Math.round(long / 0.42);
		for (let k = 1; k < n; k++) {
			const [x, y, zz] = at(k / n);
			put(b, K.iron, cyl(0.012, 0.012, 0.04, 8), M(x, y - 0.025, zz), { ...WHITE, ao: 1 });
			put(b, K.glow, sphere(0.021, 12, 8), M(x, y - 0.062, zz), { color: '#8a6a48', ao: 1 });
		}
		C.X.lights.push({ type: 'point', cd: 4, k: 2200, pos: new THREE.Vector3(...at(0.5)).setY(at(0.5)[1] - 0.12) });
	}

	for (const t of TERRACE_TABLES)
		b.at(M(t.x, 0.02, t.z), () => {
			outdoors(b, () => {
				cafeTable(b, C.X);
				b.at(M(0.02, 0.75, 0), () => {
					lantern(b, C.X, {
						r: 0.06,
						h: 0.15,
						metal: K.iron,
						candle: true,
						light: { type: 'point', cd: 6, k: 2000 },
					});
				});
			});
			for (let i = 0; i < t.chairs; i++) {
				const a = t.turn + (i * 2 * Math.PI) / t.chairs + 0.35;
				const [x, z] = [Math.sin(a) * 0.24, Math.cos(a) * 0.24];
				put(b, 'ceramic', cyl(0.04, 0.028, 0.07, 18), M(x, 0.79, z), { color: '#efe7d8', ao: 1 });
				put(b, 'ceramic', cyl(0.07, 0.05, 0.012, 22), M(x, 0.757, z), { color: '#efe7d8', ao: 1 });
			}
		});
	for (const c of TERRACE_SEATS)
		b.at(M(c.x, 0.02, c.z, 0, c.facing, 0), () => {
			outdoors(b, () => {
				bentwoodChair(b, C.X, 'bottle');
			});
		});
}

/** The still water: the scene mirrored, broken by small waves, deep green where one looks down into it. */
function water(width: number, height: number, e: number): THREE.Mesh {
	const shader = {
		name: 'StreamWater',
		uniforms: {
			color: { value: null },
			tDiffuse: { value: null },
			textureMatrix: { value: null },
			uDeep: { value: new THREE.Color(0.05, 0.085, 0.075).multiplyScalar(e) },
		},
		vertexShader: /* glsl */ `
uniform mat4 textureMatrix;
varying vec4 vUv;
varying vec3 vAt;
void main() {
	vUv = textureMatrix * vec4(position, 1.0);
	vAt = (modelMatrix * vec4(position, 1.0)).xyz;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
		fragmentShader: /* glsl */ `
uniform vec3 color;
uniform vec3 uDeep;
uniform sampler2D tDiffuse;
varying vec4 vUv;
varying vec3 vAt;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
	return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float waves(vec2 p) {
	return n2(p * vec2(0.9, 2.2)) * 0.028 + n2(p * vec2(2.6, 5.5) + 7.0) * 0.011 + n2(p * vec2(7.0, 13.0) + 3.0) * 0.0035;
}
void main() {
	vec2 p = vAt.xz;
	float d = 0.02;
	float h = waves(p);
	vec3 n = normalize(vec3(h - waves(p + vec2(d, 0.0)), d, h - waves(p + vec2(0.0, d))));
	vec3 toEye = cameraPosition - vAt;
	float far = length(toEye);
	vec3 v = toEye / far;
	// a wave tips the mirrored ray: mostly up and down in the picture, which draws lamps out into streaks
	vec2 uv = vUv.xy / vUv.w + vec2(n.x * 0.05, dot(n.xz, normalize(v.xz)) * 0.16);
	vec3 seen = vec3(0.0);
	for (int i = -2; i <= 2; i++) seen += texture2D(tDiffuse, uv + vec2(0.0, float(i) * 0.0028)).rgb;
	float facing = max(dot(n, v), 0.0);
	float mirror = 0.06 + 0.94 * pow(1.0 - facing, 2.6);
	gl_FragColor = vec4(mix(uDeep, seen / 5.0, mirror) * color, 1.0);
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,
	};
	const mesh = new Reflector(new THREE.PlaneGeometry(REACH * 2, STREAM.maxZ - STREAM.minZ), {
		color: 0xffffff,
		textureWidth: width,
		textureHeight: height,
		clipBias: 0.002,
		shader,
	});
	mesh.rotation.x = -Math.PI / 2;
	mesh.position.set(0, STREAM.surface, (STREAM.minZ + STREAM.maxZ) / 2);
	return mesh;
}

function build(b: Batch, C: ClearingRecord): void {
	// the ground either side, open where the water runs
	for (const [z0, z1] of [
		[-30, STREAM.minZ + 0.02],
		[STREAM.maxZ - 0.02, 80],
	] as const)
		slab(b, K.moss, [-90, 60], [-0.05, 0], [z0, z1], { color: '#1d1915', ao: 1 });
	verges(b, SEEN);
	SEEN.forEach((h, i) => {
		house(b, C, h, i);
		// the red house serves the terrace: an awning along its front
		if (h.door === 0.9)
			b.at(M(h.x, 0, h.z + h.d / 2), () => {
				awning(b, -1.95, 3.6);
			});
	});
	quay(b, STREAM.minZ, -1);
	quay(b, STREAM.maxZ, 1);
	const half = BRIDGE.w / 2;
	const [north, south] = [STREAM.minZ - 0.2, STREAM.maxZ + 0.2];
	rail(b, -18, BRIDGE.x - half - 0.1, north);
	rail(b, BRIDGE.x + half + 0.1, TERRACE.minX, north);
	rail(b, TERRACE.maxX, 18, north);
	rail(b, -18, BRIDGE.x - half - 0.1, south);
	bridge(b);
	terrace(b, C);
	for (const l of LAMPS) if (l.z > 9) streetLamp(b, C, l.x, l.z);
	for (const s of BENCHES) if (s.place === 'quay') bench(b, s);
	for (const t of TREES)
		if (t.z > 22 && t.x < 0) {
			if (t.kind === 'birch') birch(b, t.x, t.z, t.h);
			else spruce(b, t.x, t.z, t.h, 0.8);
		}
	// reeds and stones where the quays end
	for (let i = 0; i < 40; i++) {
		const bank = i % 2 ? STREAM.minZ + 0.2 : STREAM.maxZ - 0.2;
		fieldstone(b, rr(-34, -19), bank + rr(-0.3, 0.3), rr(0.15, 0.35), STREAM.surface + 0.1);
	}
	// the forest over the roofs and up the stream
	for (let i = 0; i < 90; i++) {
		const a = rr(0.3, 1.75);
		const d = rr(46, 80);
		const [x, z] = [EYE[0] - Math.sin(a) * d, EYE[2] - Math.cos(a) * d];
		if (z > STREAM.minZ - 1 && z < STREAM.maxZ + 1) continue;
		spruce(b, x, z, rr(10, 17), 0.55);
	}
}

/** The guest's place in a terrace chair, sitting. */
function seated(table: TerraceTableId, chair: number, look: Parameters<typeof guest>[0]): THREE.Group[] {
	const s = TERRACE_SEATS.filter((c) => c.table === table).at(chair);
	return s ? [guest(look, s.x, s.z, s.facing, s.height)] : [];
}

/** Builds the stream, renders it once into `canvas` at width × height (pixel ratio 1) and resolves. */
export function renderStream(
	canvas: HTMLCanvasElement,
	{ width, height, view }: { width: number; height: number; view: 'wide' | 'tall' },
): Promise<void> {
	const V = VIEWS[view];
	const camera = viewCamera(V, width / height);
	return renderStill(
		canvas,
		{ width, height },
		{
			seed: 31,
			camera,
			moon: V.moon,
			centre: [0, 28],
			build,
			people(scene, lights, warm, e) {
				const bare = (x: number, z: number): boolean => built(SEEN, x, z);
				const onBridge = BRIDGE.w / 2 - BRIDGE.parapet - 0.04;
				scene.add(
					setts({ minX: -20, maxX: 19, minZ: 22.8, maxZ: STREAM.minZ - 0.5 }, bare),
					setts({ minX: -3, maxX: 3, minZ: 9, maxZ: 22.8 }, bare),
					setts(
						{ minX: -onBridge, maxX: onBridge, minZ: STREAM.minZ - 0.5, maxZ: STREAM.maxZ + 0.3 },
						() => false,
					),
				);
				// the host by the tables; two guests at the middle one with chairs to spare; one on the bridge
				scene.add(buildFoxHost(new THREE.Vector3(9.4, 0, 28.3), camera.position, 0.02));
				scene.add(...seated('terraceMiddle', 2, { animal: 'badger', scarf: 'lamplight' }));
				scene.add(...seated('terraceMiddle', 3, { animal: 'hare', scarf: 'orchid' }));
				scene.add(guest({ animal: 'hare', scarf: 'fjord' }, 1.1, 30.6, 1.35));
				halos(scene, lights, warm, e);
				scene.add(water(width, height, e));
			},
		},
	);
}
