// The shimmer in the clearing's air: soft halos round the lantern glass, a sparse drift of warm fireflies near the
// lanterns and the glasshouse, and a few warm glints on the glasshouse panes. All additive, in the scene's light units
// (multiplied by the camera's exposure `e`), so the bloom picks up only the brightest of them.
import * as THREE from 'three';
import type { LightRec } from '../cafe/kit';
import { softDot } from './fox';
import { GLASSHOUSE } from './glasshouse';
import { HOUSE } from './house';
import { groundY } from './nature';

/** A small seeded generator of its own, so the shimmer never shifts the scene's shared seed. */
function seeded(seed: number): () => number {
	let s = seed >>> 0;
	return () => {
		s = (s + 0x6d2b79f5) >>> 0;
		let t = s;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const inHouse = (p: THREE.Vector3): boolean =>
	Math.abs(p.x - HOUSE.x) < HOUSE.w / 2 - 0.05 && Math.abs(p.z - HOUSE.z) < HOUSE.d / 2 - 0.05;

/** Adds the halos, fireflies and glints for the lamps in `lights` to `scene`. */
export function addSparkle(scene: THREE.Scene, lights: readonly LightRec[], warm: THREE.Color, e: number): void {
	const halo = softDot(128, 2.2);
	const dot = softDot(32, 1.4);

	// halos: a soft round glow round each lantern's glass, larger and fainter for the brighter lamps
	for (const L of lights) {
		if (L.type !== 'point' || inHouse(L.pos)) continue;
		const strong = L.cd >= 50;
		const sprite = new THREE.Sprite(
			new THREE.SpriteMaterial({
				map: halo,
				color: warm.clone().multiplyScalar((strong ? 2.6 : 2) * e),
				blending: THREE.AdditiveBlending,
				transparent: true,
				depthWrite: false,
			}),
		);
		sprite.position.copy(L.pos);
		sprite.scale.setScalar(strong ? 0.75 : 0.55);
		sprite.renderOrder = 3;
		scene.add(sprite);
	}

	// fireflies: a sparse scatter in the garden air, gathered near the lanterns and round the glasshouse
	const rand = seeded(23);
	const pos: number[] = [];
	const col: number[] = [];
	const c = new THREE.Color();
	const lamps = lights.filter((L) => L.type === 'point' && !inHouse(L.pos) && L.pos.z > HOUSE.z + HOUSE.d / 2);
	const add = (x: number, y: number, z: number, k: number) => {
		pos.push(x, y, z);
		c.copy(warm).lerp(new THREE.Color(1, 0.95, 0.6), rand() * 0.6);
		c.multiplyScalar(k * e);
		col.push(c.r, c.g, c.b);
	};
	for (let i = 0; i < (lamps.length > 0 ? 26 : 0); i++) {
		const L = lamps[Math.floor(rand() * lamps.length) % lamps.length];
		const a = rand() * Math.PI * 2;
		const r = 0.5 + rand() * 1.8;
		const x = L.pos.x + Math.cos(a) * r;
		const z = L.pos.z + Math.sin(a) * r * 0.8;
		add(x, groundY(x, z) + 0.35 + rand() * 1.9, z, 12 + rand() * 30);
	}
	for (let i = 0; i < 18; i++) {
		const x = GLASSHOUSE.x + (rand() - 0.5) * 6;
		const z = GLASSHOUSE.z + 1 + rand() * 4.5;
		add(x, groundY(x, z) + 0.4 + rand() * 2.4, z, 10 + rand() * 26);
	}
	for (let i = 0; i < 14; i++) {
		const x = HOUSE.x + (rand() - 0.5) * 16;
		const z = 6 + rand() * 9;
		add(x, groundY(x, z) + 0.3 + rand() * 1.6, z, 6 + rand() * 16);
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
	g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
	const flies = new THREE.Points(
		g,
		new THREE.PointsMaterial({
			map: dot,
			size: 0.2,
			vertexColors: true,
			blending: THREE.AdditiveBlending,
			transparent: true,
			depthWrite: false,
		}),
	);
	flies.renderOrder = 4;
	scene.add(flies);

	// glints: small warm highlights where lamplight catches the glasshouse's front panes (its frame turns by -0.12)
	const gp: number[] = [];
	const gc: number[] = [];
	const turn = new THREE.Matrix4().makeRotationY(-0.12).setPosition(GLASSHOUSE.x, 0, GLASSHOUSE.z);
	const v = new THREE.Vector3();
	for (let i = 0; i < 6; i++) {
		v.set(
			(rand() - 0.5) * (GLASSHOUSE.w - 0.6),
			GLASSHOUSE.plinth + 0.25 + rand() * (GLASSHOUSE.eave - GLASSHOUSE.plinth - 0.35),
			GLASSHOUSE.l / 2 - 0.06,
		).applyMatrix4(turn);
		gp.push(v.x, v.y, v.z);
		c.copy(warm).multiplyScalar((22 + rand() * 30) * e);
		gc.push(c.r, c.g, c.b);
	}
	const gg = new THREE.BufferGeometry();
	gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
	gg.setAttribute('color', new THREE.Float32BufferAttribute(gc, 3));
	const glints = new THREE.Points(
		gg,
		new THREE.PointsMaterial({
			map: dot,
			size: 0.22,
			vertexColors: true,
			blending: THREE.AdditiveBlending,
			transparent: true,
			depthWrite: false,
		}),
	);
	glints.renderOrder = 4;
	scene.add(glints);
}
