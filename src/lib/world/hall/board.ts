// The shuffleboard drawn: a long waxed maple board in a walnut cradle, its lines and figures painted on, and the pucks
// where the game says they are (games/shuffleboard/picture.ts).
import * as THREE from 'three';
import { BOARD, MAX_POWER, PUCK } from '../../games/shuffleboard/board';
import type { BoardPicture } from '../../games/shuffleboard/picture';
import { onBoard, TABLE } from '../hallplan';
import { type Kit, matrix, seeded, SHAPES } from '../town/kit';
import { BRASS, RED, TEAL } from './room';

/** The pucks' caps by side, as in rooms/Score.svelte. */
const SIDES = ['#b3261e', '#f3ead6', '#2b6ca8'];
const MOST = 14;
const PUCK_HEIGHT = 0.024;
const WALNUT = '#5a321e';
const THICK = 0.09;

/** The board from above, the players' end at the bottom: staves, lines and figures. */
function face(): THREE.CanvasTexture {
	const px = 440;
	const el = document.createElement('canvas');
	el.width = Math.round(BOARD.w * px);
	el.height = Math.round(BOARD.l * px);
	const ctx = el.getContext('2d');
	if (!ctx) throw new Error('no 2D canvas');
	const rnd = seeded(41);
	const staves = 12;
	const w = el.width / staves;
	for (let i = 0; i < staves; i++) {
		const l = 66 + rnd() * 9;
		ctx.fillStyle = `hsl(${String(33 + rnd() * 5)} 55% ${String(l)}%)`;
		ctx.fillRect(i * w, 0, w + 1, el.height);
		// the grain runs along the board
		for (let k = 0; k < 14; k++) {
			ctx.fillStyle = `rgba(110,62,24,${String(0.03 + rnd() * 0.07)})`;
			const y = rnd() * el.height;
			ctx.fillRect(i * w + rnd() * w, y, 1 + rnd() * 1.5, 150 + rnd() * 700);
		}
		ctx.fillStyle = 'rgba(70,36,14,0.35)';
		ctx.fillRect(i * w, 0, 1, el.height);
	}
	const y = (along: number): number => el.height - along * px;
	const zones = [
		[BOARD.one, BOARD.two, '1', 'rgba(29,85,83,0.16)'],
		[BOARD.two, BOARD.three, '2', 'rgba(217,154,52,0.26)'],
		[BOARD.three, BOARD.l, '3', 'rgba(156,42,36,0.3)'],
	] as const;
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	for (const [from, to, figure, wash] of zones) {
		ctx.fillStyle = wash;
		ctx.fillRect(0, y(to), el.width, (to - from) * px);
		ctx.fillStyle = 'rgba(58,28,14,0.82)';
		ctx.fillRect(0, y(from) - 3, el.width, 6);
		ctx.font = `700 ${String(Math.round(0.24 * px))}px Georgia, serif`;
		ctx.fillText(figure, el.width / 2, y((from + to) / 2));
	}
	// where the pucks are let go
	ctx.strokeStyle = 'rgba(58,28,14,0.5)';
	ctx.lineWidth = 3;
	ctx.setLineDash([14, 10]);
	ctx.beginPath();
	ctx.moveTo(0, y(BOARD.start));
	ctx.lineTo(el.width, y(BOARD.start));
	ctx.stroke();
	const map = new THREE.CanvasTexture(el);
	map.colorSpace = THREE.SRGBColorSpace;
	map.anisotropy = 8;
	return map;
}

/** The cradle and its legs, merged with the rest of the hall. */
export function buildCradle(kit: Kit): void {
	const at = (p: readonly [number, number, number], s: readonly [number, number, number]): THREE.Matrix4 =>
		matrix({ p, s }, matrix({ p: [TABLE.x, 0, TABLE.z] }));
	const long = BOARD.l + TABLE.rim * 2;
	const wide = BOARD.w + TABLE.rim * 2;
	const top = TABLE.top + 0.045;
	const box = (
		bucket: string,
		p: readonly [number, number, number],
		s: readonly [number, number, number],
		tint: string,
	): void => {
		kit.put(bucket, SHAPES.box, at(p, s), tint);
	};
	// the gutter's felt, and the rim round it
	box('felt', [0, TABLE.top - 0.1, 0], [long - 0.04, 0.02, wide - 0.04], '#1c4a3c');
	for (const s of [-1, 1]) {
		box('wood', [0, top - 0.13, (s * (wide - 0.035)) / 2], [long, 0.26, 0.035], WALNUT);
		box('brass', [0, top + 0.003, (s * (wide - 0.035)) / 2], [long, 0.006, 0.036], BRASS);
		box('wood', [(s * (long - 0.035)) / 2, top - 0.13, 0], [0.035, 0.26, wide], WALNUT);
		box('brass', [(s * (long - 0.035)) / 2, top + 0.003, 0], [0.036, 0.006, wide], BRASS);
		// painted panels along the sides
		for (let i = 0; i < 6; i++)
			box(
				'paint',
				[((i + 0.5) / 6 - 0.5) * (long - 0.2), top - 0.14, (s * (wide + 0.006)) / 2],
				[(long - 0.2) / 6 - 0.06, 0.15, 0.006],
				i % 2 ? TEAL : RED,
			);
		// a pair of turned legs at either end
		for (const z of [-1, 1])
			for (const [y, r, h] of [
				[0.05, 0.13, 0.1],
				[0.28, 0.08, 0.4],
				[0.5, 0.12, 0.08],
			] as const)
				kit.put(
					'wood',
					SHAPES.cylinder,
					at([(s * (long - 0.5)) / 2, y, (z * (wide - 0.3)) / 2], [r, h, r]),
					WALNUT,
				);
	}
	box('wood', [0, 0.52, 0], [long - 0.3, 0.06, wide - 0.2], '#3f2315');
}

export interface DrawnBoard {
	readonly object: THREE.Group;
	/** Seen by taps. */
	readonly face: THREE.Mesh;
	show(picture: BoardPicture): void;
	dispose(): void;
}

export function createBoard(): DrawnBoard {
	const object = new THREE.Group();
	object.name = 'shuffleboard';
	const map = face();
	const waxed = new THREE.MeshPhysicalMaterial({ map, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.12 });
	const side = new THREE.MeshStandardMaterial({ color: 0xb98a55, roughness: 0.6 });
	const slab = new THREE.BoxGeometry(BOARD.w, THICK, BOARD.l);
	const mesh = new THREE.Mesh(slab, [side, side, waxed, side, side, side]);
	mesh.position.set(TABLE.x, TABLE.top - THICK / 2, TABLE.z);
	// the top's picture has the players' end at the bottom: the board's far end lies towards +x
	mesh.rotation.y = -Math.PI / 2;
	mesh.receiveShadow = true;
	mesh.castShadow = true;
	object.add(mesh);

	const steel = new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.22, metalness: 0.9 });
	const cap = new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.1 });
	const baseShape = new THREE.CylinderGeometry(PUCK, PUCK * 0.96, PUCK_HEIGHT * 0.6, 28);
	const capShape = new THREE.CylinderGeometry(PUCK * 0.74, PUCK * 0.86, PUCK_HEIGHT * 0.5, 28);
	const bases = new THREE.InstancedMesh(baseShape, steel, MOST);
	const caps = new THREE.InstancedMesh(capShape, cap, MOST);
	for (const m of [bases, caps]) {
		m.castShadow = true;
		m.receiveShadow = true;
		m.frustumCulled = false;
		m.count = 0;
		object.add(m);
	}
	const tones = SIDES.map((c) => new THREE.Color(c));

	// which way, and roughly how hard: a line of light on the board with an arrow's head
	const light = new THREE.MeshBasicMaterial({ color: 0xffe2a6, transparent: true, opacity: 0.85, depthWrite: false });
	const lineShape = new THREE.PlaneGeometry(1, 0.022).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
	const headShape = new THREE.CircleGeometry(0.045, 3).rotateX(-Math.PI / 2);
	const line = new THREE.Mesh(lineShape, light);
	const head = new THREE.Mesh(headShape, light);
	const aim = new THREE.Group();
	aim.add(line, head);
	aim.visible = false;
	object.add(aim);

	const m = new THREE.Matrix4();
	return {
		object,
		face: mesh,
		show({ pucks, next, aim: shot }) {
			const all = next ? [...pucks, { ...next, drop: 0 }] : pucks;
			const n = Math.min(MOST, all.length);
			for (let i = 0; i < n; i++) {
				const p = all[i];
				const { x, z } = onBoard(p.x, p.y);
				const y = TABLE.top - p.drop;
				bases.setMatrixAt(i, m.makeTranslation(x, y + PUCK_HEIGHT * 0.3, z));
				caps.setMatrixAt(i, m.makeTranslation(x, y + PUCK_HEIGHT * 0.8, z));
				caps.setColorAt(i, tones[p.side % tones.length]);
			}
			for (const mesh of [bases, caps]) {
				mesh.count = n;
				mesh.instanceMatrix.needsUpdate = true;
			}
			if (caps.instanceColor) caps.instanceColor.needsUpdate = true;
			aim.visible = shot !== null && next !== null;
			if (!shot || !next) return;
			const at = onBoard(next.x, next.y);
			const length = 0.12 + (shot.power / MAX_POWER) * 1.5;
			aim.position.set(at.x, TABLE.top + 0.004, at.z);
			aim.rotation.y = -Math.atan2(shot.dir, 1000);
			line.position.x = PUCK + 0.02;
			line.scale.x = length;
			head.position.x = PUCK + 0.04 + length;
		},
		dispose() {
			for (const g of [slab, baseShape, capShape, lineShape, headShape]) g.dispose();
			for (const x of [waxed, side, steel, cap, light]) x.dispose();
			bases.dispose();
			caps.dispose();
			map.dispose();
		},
	};
}
