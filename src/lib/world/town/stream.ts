// The stream at Kyrkogatan's end, from townplan.ts: stone quays with an iron rail, the arched bridge, the café's
// terrace on posts over the water with its tables, chairs and a string of lamps, and the water itself.
import * as THREE from 'three';
import { BRIDGE, HOUSES, STREAM, TERRACE, TERRACE_SEATS, TERRACE_TABLES } from '../townplan';
import { type At, Kit, matrix, SHAPES, type Vec3 } from './kit';
import { SETTS } from './textures';

const IRON = '#1d1c1a';
/** How far the stream runs to either side: past what the fog lets a guest see. */
const REACH = 55;

/** A box from its edges. */
function block(kit: Kit, bucket: string, [x0, x1, y0, y1, z0, z1]: readonly number[], tint: string, uv = 2): void {
	kit.put(
		bucket,
		SHAPES.box,
		matrix({ p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], s: [x1 - x0, y1 - y0, z1 - z0] }),
		tint,
		uv,
	);
}

/** A thin bar between two points. */
function bar(kit: Kit, bucket: string, a: Vec3, b: Vec3, t: number, tint: string): void {
	const from = new THREE.Vector3(...a);
	const way = new THREE.Vector3(...b).sub(from);
	const m = new THREE.Matrix4().compose(
		from.clone().addScaledVector(way, 0.5),
		new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()),
		new THREE.Vector3(t, way.length(), t),
	);
	kit.put(bucket, SHAPES.box, m, tint);
}

/** An iron rail along x or z, with a post about every 1.4 m. */
function rail(kit: Kit, a: readonly [number, number], b: readonly [number, number]): void {
	const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.4));
	for (let i = 0; i <= n; i++) {
		const x = a[0] + ((b[0] - a[0]) * i) / n;
		const z = a[1] + ((b[1] - a[1]) * i) / n;
		bar(kit, 'iron', [x, 0, z], [x, 0.98, z], 0.05, IRON);
	}
	for (const y of [0.5, 0.95]) bar(kit, 'iron', [a[0], y, a[1]], [b[0], y, b[1]], 0.04, IRON);
}

export function buildStream(kit: Kit): void {
	const { minZ, maxZ, bed } = STREAM;
	const half = BRIDGE.w / 2;
	// quay walls of granite with a paler coping
	for (const [z, out] of [
		[minZ, -1],
		[maxZ, 1],
	] as const) {
		const edge = [z, z + out * 0.4].sort((p, q) => p - q);
		block(kit, 'stone', [-REACH, REACH, bed, -0.02, ...edge], '#6f6b65');
		block(kit, 'stone', [-REACH, REACH, -0.1, 0.05, ...edge], '#9a968e');
	}
	const north = minZ - 0.12;
	const south = maxZ + 0.12;
	rail(kit, [-18, north], [-half, north]);
	rail(kit, [half, north], [TERRACE.minX, north]);
	rail(kit, [TERRACE.maxX, north], [18, north]);
	rail(kit, [-18, south], [-half, south]);
	rail(kit, [half, south], [18, south]);
	bridge(kit);
	terrace(kit);
}

function bridge(kit: Kit): void {
	const { minZ, maxZ, bed } = STREAM;
	const half = BRIDGE.w / 2;
	const middle = (minZ + maxZ) / 2;
	const span = (maxZ - minZ) / 2;
	// the side seen from the quays: stone with an arch cut out, drawn across the stream and pushed out along x
	const side = new THREE.Shape();
	side.moveTo(-span, bed);
	side.lineTo(-span + 0.35, bed);
	side.absellipse(0, bed + 0.45, span - 0.35, 1.15, Math.PI, 0, true);
	side.lineTo(span - 0.35, bed);
	side.lineTo(span, bed);
	side.lineTo(span, 0);
	side.lineTo(-span, 0);
	side.closePath();
	const arch = new THREE.ExtrudeGeometry(side, { depth: BRIDGE.w, bevelEnabled: false, curveSegments: 20 });
	arch.rotateY(-Math.PI / 2);
	kit.put('stone', arch, matrix({ p: [BRIDGE.x + half, 0, middle] }), '#8b867d', 2);
	arch.dispose();
	const paving = new THREE.PlaneGeometry(BRIDGE.w, maxZ - minZ);
	kit.put('cobble', paving, matrix({ p: [BRIDGE.x, 0.01, middle], r: [-Math.PI / 2, 0, 0] }), '#a39d92', SETTS);
	paving.dispose();
	for (const s of [-1, 1]) {
		const xs = [BRIDGE.x + s * half, BRIDGE.x + s * (half - BRIDGE.parapet)].sort((p, q) => p - q);
		block(kit, 'stone', [...xs, 0, BRIDGE.height - 0.1, minZ - 0.4, maxZ + 0.4], '#89847b');
		block(
			kit,
			'stone',
			[xs[0] - 0.05, xs[1] + 0.05, BRIDGE.height - 0.1, BRIDGE.height, minZ - 0.5, maxZ + 0.5],
			'#aaa59b',
		);
	}
}

function terrace(kit: Kit): void {
	const { minX, maxX, minZ, maxZ } = TERRACE;
	const wood = new THREE.Color('#8b6849');
	const plank = 0.17;
	for (let z = minZ, i = 0; z < maxZ - 0.01; z += plank, i++)
		block(
			kit,
			'wood',
			[minX, maxX, -0.03, 0.02, z, Math.min(maxZ, z + plank - 0.012)],
			`#${wood
				.clone()
				.offsetHSL(0, 0, ((i * 7) % 5) * 0.012 - 0.024)
				.getHexString()}`,
		);
	for (const z of [minZ + 0.3, maxZ - 0.12])
		block(kit, 'wood', [minX, maxX, -0.25, -0.03, z - 0.08, z + 0.08], '#5b4330');
	for (let x = minX + 0.15; x <= maxX; x += (maxX - minX - 0.3) / 4)
		block(kit, 'wood', [x - 0.09, x + 0.09, STREAM.bed, -0.03, maxZ - 0.21, maxZ - 0.03], '#4d392a');
	rail(kit, [minX + 0.05, minZ], [minX + 0.05, maxZ - 0.05]);
	rail(kit, [minX + 0.05, maxZ - 0.05], [maxX - 0.05, maxZ - 0.05]);
	rail(kit, [maxX - 0.05, maxZ - 0.05], [maxX - 0.05, minZ]);

	// strings of small lamps between four poles
	const poles = [
		[minX + 0.05, minZ + 0.1],
		[minX + 0.05, maxZ - 0.05],
		[maxX - 0.05, maxZ - 0.05],
		[maxX - 0.05, minZ + 0.1],
	] as const;
	for (const [x, z] of poles) bar(kit, 'wood', [x, 0, z], [x, 2.75, z], 0.08, '#5b4330');
	poles.forEach(([x, z], i) => {
		const [tx, tz] = poles[(i + 1) % poles.length];
		const n = Math.round(Math.hypot(tx - x, tz - z) / 0.55);
		let last: Vec3 = [x, 2.7, z];
		for (let k = 1; k <= n; k++) {
			const t = k / n;
			const p: Vec3 = [x + (tx - x) * t, 2.7 - Math.sin(t * Math.PI) * 0.06 * n * 0.45, z + (tz - z) * t];
			bar(kit, 'iron', last, p, 0.012, IRON);
			if (k < n)
				kit.put('lamp', bulb, matrix({ p: [p[0], p[1] - 0.06, p[2]], s: [0.05, 0.06, 0.05] }), '#ffd59a');
			last = p;
		}
	});

	for (const t of TERRACE_TABLES) {
		const at = (a: At): THREE.Matrix4 => matrix(a, matrix({ p: [t.x, 0.02, t.z] }));
		kit.put('wood', disc, at({ p: [0, 0.73, 0], s: [0.76, 0.03, 0.76] }), '#7a5233');
		kit.put('iron', SHAPES.cylinder, at({ p: [0, 0.37, 0], s: [0.07, 0.72, 0.07] }), IRON);
		kit.put('iron', SHAPES.cylinder, at({ p: [0, 0.02, 0], s: [0.44, 0.03, 0.44] }), IRON);
		kit.put('lamp', bulb, at({ p: [0, 0.82, 0], s: [0.04, 0.06, 0.04] }), '#ffcf8a');
	}
	for (const c of TERRACE_SEATS) {
		const frame = matrix({ p: [c.x, 0.02, c.z], r: [0, c.facing, 0] });
		const at = (a: At): THREE.Matrix4 => matrix(a, frame);
		const seat = c.height - 0.02;
		kit.put('door', disc, at({ p: [0, seat - 0.02, 0], s: [0.4, 0.035, 0.4] }), '#2f4a3a');
		for (const x of [-0.14, 0.14])
			for (const z of [-0.14, 0.14])
				kit.put('door', SHAPES.box, at({ p: [x, seat / 2, z], s: [0.03, seat, 0.03] }), '#2f4a3a');
		for (const x of [-0.16, 0, 0.16])
			kit.put('door', SHAPES.box, at({ p: [x, seat + 0.21, -0.18], s: [0.025, 0.42, 0.025] }), '#2f4a3a');
		kit.put('door', SHAPES.box, at({ p: [0, seat + 0.42, -0.18], s: [0.38, 0.06, 0.03] }), '#2f4a3a');
	}

	// the awning along the red house that serves the terrace
	const red = HOUSES.find((h) => h.z > 9 && h.x > TERRACE.minX && h.x < TERRACE.maxX && h.door === 0.9);
	if (red)
		kit.put(
			'cloth',
			SHAPES.box,
			matrix({ p: [red.x, 3.05, red.z + red.d / 2 + 0.62], r: [0.4, 0, 0], s: [red.w - 0.6, 0.04, 1.4] }),
			(x) => new THREE.Color(Math.floor(x / 0.32) % 2 ? '#4f6b45' : '#efe7d8'),
		);
}

const disc = new THREE.CylinderGeometry(0.5, 0.5, 1, 20);
const bulb = new THREE.SphereGeometry(1, 8, 6);
export function disposeStream(): void {
	disc.dispose();
	bulb.dispose();
}

/** Small waves as a normal map that repeats without a seam. */
function ripples(): THREE.DataTexture {
	const n = 128;
	const data = new Uint8Array(n * n * 4);
	const waves = [
		[2, 5, 1.0, 0.4],
		[-3, 7, 0.8, 2.1],
		[5, 4, 0.5, 4.4],
		[1, 13, 0.45, 1.2],
		[-7, 9, 0.35, 5.3],
	] as const;
	for (let j = 0; j < n; j++)
		for (let i = 0; i < n; i++) {
			let dx = 0;
			let dy = 0;
			for (const [kx, ky, a, p] of waves) {
				const c = Math.cos(((i * kx + j * ky) / n) * 2 * Math.PI + p) * a;
				dx += (c * kx) / 12;
				dy += (c * ky) / 12;
			}
			const v = new THREE.Vector3(-dx, -dy, 3).normalize();
			data.set([(v.x * 0.5 + 0.5) * 255, (v.y * 0.5 + 0.5) * 255, (v.z * 0.5 + 0.5) * 255, 255], (i + j * n) * 4);
		}
	const t = new THREE.DataTexture(data, n, n);
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	t.repeat.set((REACH * 2) / 2.4, (STREAM.maxZ - STREAM.minZ) / 2.4);
	t.magFilter = THREE.LinearFilter;
	t.minFilter = THREE.LinearMipmapLinearFilter;
	t.generateMipmaps = true;
	t.needsUpdate = true;
	return t;
}

export interface Water {
	readonly mesh: THREE.Mesh;
	/** The town upside down under the surface, seen through the water: its reflection for the price of its meshes. */
	readonly mirror: THREE.Group;
	dispose(): void;
}

/** The water, and the reflection of `shown` in it (their geometry is shared, so it costs no memory). */
export function createWater(shown: Iterable<THREE.Mesh>): Water {
	const map = ripples();
	const material = new THREE.MeshStandardMaterial({
		color: 0x0d1c1e,
		roughness: 0.12,
		normalMap: map,
		normalScale: new THREE.Vector2(0.35, 0.35),
		transparent: true,
	});
	// clear towards the horizon, where water mirrors most, and dark straight down
	material.onBeforeCompile = (shader) => {
		shader.fragmentShader = shader.fragmentShader.replace(
			'#include <opaque_fragment>',
			`float grazing = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
			diffuseColor.a = mix(0.93, 0.35, pow(grazing, 1.5));
			#include <opaque_fragment>`,
		);
	};
	const mesh = new THREE.Mesh(new THREE.PlaneGeometry(REACH * 2, STREAM.maxZ - STREAM.minZ), material);
	mesh.name = 'stream';
	mesh.rotation.x = -Math.PI / 2;
	mesh.position.set(0, STREAM.surface, (STREAM.minZ + STREAM.maxZ) / 2);
	const mirror = new THREE.Group();
	mirror.name = 'stream-mirror';
	mirror.scale.y = -1;
	mirror.position.y = 2 * STREAM.surface;
	for (const m of shown) mirror.add(new THREE.Mesh(m.geometry, m.material));
	return {
		mesh,
		mirror,
		dispose() {
			map.dispose();
			material.dispose();
		},
	};
}
