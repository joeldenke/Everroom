// The air hockey table drawn: a painted fairground cabinet with a pale, shining top, a puck, a red and a teal mallet, and
// the board across the middle for whoever practises alone (games/airhockey/picture.ts).
import * as THREE from 'three';
import type { RinkPicture } from '../../games/airhockey/picture';
import { guardOf, MALLET, PUCK, RINK, servedTo } from '../../games/airhockey/rink';
import { AIR, onRink } from '../hallplan';
import { type Kit, matrix, SHAPES } from '../town/kit';
import { BRASS, CREAM, RED, TEAL } from './room';

/** The mallets by side, as in games/airhockey/AirHockey.svelte. */
const SIDES = ['#b3261e', '#1f7a76'];
const WALNUT = '#5a321e';
const RAIL_HIGH = 0.05;
const REST: RinkPicture = { puck: servedTo(0), gone: false, mallets: [guardOf(0), guardOf(1)], wall: false };

/** The top from above: air holes, the middle line and circle, and a half circle before each goal. */
function face(): THREE.CanvasTexture {
	const px = 480;
	const el = document.createElement('canvas');
	el.width = Math.round(RINK.w * px);
	el.height = Math.round(RINK.l * px);
	const ctx = el.getContext('2d');
	if (!ctx) throw new Error('no 2D canvas');
	const [w, h] = [el.width, el.height];
	ctx.fillStyle = '#f1eadb';
	ctx.fillRect(0, 0, w, h);
	ctx.fillStyle = 'rgba(60,70,80,0.32)';
	const gap = 0.05 * px;
	for (let x = gap / 2; x < w; x += gap) for (let y = gap / 2; y < h; y += gap) ctx.fillRect(x - 1, y - 1, 2, 2);
	ctx.lineWidth = 7;
	ctx.strokeStyle = SIDES[0];
	ctx.beginPath();
	ctx.moveTo(0, h / 2);
	ctx.lineTo(w, h / 2);
	ctx.stroke();
	ctx.strokeStyle = TEAL;
	const ring = (y: number, r: number): void => {
		ctx.beginPath();
		ctx.arc(w / 2, y, r * px, 0, Math.PI * 2);
		ctx.stroke();
	};
	ring(h / 2, 0.16);
	ring(0, 0.26);
	ring(h, 0.26);
	const map = new THREE.CanvasTexture(el);
	map.colorSpace = THREE.SRGBColorSpace;
	map.anisotropy = 8;
	return map;
}

/** The cabinet, its rails and legs, merged with the rest of the hall. */
export function buildCabinet(kit: Kit): void {
	const from = matrix({ p: [AIR.x, 0, AIR.z] });
	const box = (
		bucket: string,
		p: readonly [number, number, number],
		s: readonly [number, number, number],
		tint: string,
	): void => {
		kit.put(bucket, SHAPES.box, matrix({ p, s }, from), tint);
	};
	const wide = RINK.w + AIR.rail * 2;
	const long = RINK.l + AIR.rail * 2;
	const top = AIR.top + RAIL_HIGH;
	box('paint', [0, AIR.top - 0.17, 0], [wide - 0.04, 0.3, long - 0.04], RED);
	const beside = (wide - RINK.goal) / 2;
	for (const s of [-1, 1]) {
		box('wood', [(s * (RINK.w + AIR.rail)) / 2, top - 0.05, 0], [AIR.rail, 0.1, long], WALNUT);
		box('brass', [s * (RINK.w / 2 + 0.006), top + 0.002, 0], [0.012, 0.006, RINK.l], BRASS);
		// at the ends the rail leaves the goal open
		const z = (s * (RINK.l + AIR.rail)) / 2;
		for (const x of [-1, 1])
			box('wood', [(x * (RINK.goal + beside)) / 2, top - 0.05, z], [beside, 0.1, AIR.rail], WALNUT);
		box('felt', [0, AIR.top - 0.045, z], [RINK.goal, 0.02, AIR.rail], '#120c0a');
		box('brass', [0, top + 0.002, z + (s * AIR.rail) / 2 - s * 0.008], [RINK.goal + 0.02, 0.012, 0.016], BRASS);
		// painted panels, and a leg at each corner
		for (let i = 0; i < 4; i++)
			box(
				'paint',
				[(s * (wide - 0.034)) / 2, AIR.top - 0.17, ((i + 0.5) / 4 - 0.5) * (long - 0.2)],
				[0.012, 0.18, (long - 0.2) / 4 - 0.07],
				i % 2 ? TEAL : CREAM,
			);
		box('paint', [0, AIR.top - 0.17, (s * (long - 0.034)) / 2], [wide - 0.3, 0.18, 0.012], CREAM);
		for (const x of [-1, 1])
			box('wood', [(x * (wide - 0.22)) / 2, 0.24, (s * (long - 0.24)) / 2], [0.12, 0.48, 0.12], WALNUT);
	}
}

export interface DrawnRink {
	readonly object: THREE.Group;
	/** Seen by taps. */
	readonly face: THREE.Mesh;
	/** Null puts everything back in its place. */
	show(picture: RinkPicture | null): void;
	dispose(): void;
}

export function createRink(): DrawnRink {
	const object = new THREE.Group();
	object.name = 'airhockey';
	const map = face();
	const shine = new THREE.MeshPhysicalMaterial({ map, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.08 });
	const sheet = new THREE.PlaneGeometry(RINK.w, RINK.l).rotateX(-Math.PI / 2);
	const mesh = new THREE.Mesh(sheet, shine);
	mesh.position.set(AIR.x, AIR.top, AIR.z);
	mesh.receiveShadow = true;
	object.add(mesh);

	const gloss = (color: string): THREE.MeshPhysicalMaterial =>
		new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.1 });
	const tones = SIDES.map(gloss);
	const dark = gloss('#1c1a1d');
	const wood = gloss('#8a5a34');
	const disc = new THREE.CylinderGeometry(PUCK, PUCK, 0.016, 32).translate(0, 0.009, 0);
	// turned on a lathe: a brim, a dip and a knob to hold
	const profile = [
		[0, 0.002],
		[MALLET, 0.002],
		[MALLET, 0.022],
		[MALLET * 0.86, 0.03],
		[MALLET * 0.5, 0.032],
		[MALLET * 0.36, 0.045],
		[MALLET * 0.42, 0.068],
		[MALLET * 0.28, 0.082],
		[0, 0.086],
	].map(([r, y]) => new THREE.Vector2(r, y));
	const grip = new THREE.LatheGeometry(profile, 32);
	const plank = new THREE.BoxGeometry(RINK.w, 0.05, 0.02).translate(0, 0.026, 0);
	const put = (shape: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh => {
		const m = new THREE.Mesh(shape, material);
		m.castShadow = true;
		m.position.y = AIR.top;
		object.add(m);
		return m;
	};
	const puck = put(disc, dark);
	const mallets = tones.map((tone) => put(grip, tone));
	const wall = put(plank, wood);
	wall.position.set(AIR.x, AIR.top, AIR.z);

	const move = (m: THREE.Mesh, p: { readonly x: number; readonly y: number }): void => {
		const at = onRink(p);
		m.position.x = at.x;
		m.position.z = at.z;
	};
	const show = (picture: RinkPicture | null): void => {
		const now = picture ?? REST;
		move(puck, now.puck);
		puck.visible = !now.gone;
		mallets.forEach((m, i) => {
			move(m, now.mallets[i]);
		});
		wall.visible = now.wall;
	};
	show(null);
	return {
		object,
		face: mesh,
		show,
		dispose() {
			for (const g of [sheet, disc, grip, plank]) g.dispose();
			for (const x of [shine, dark, wood, ...tones]) x.dispose();
			map.dispose();
		},
	};
}
