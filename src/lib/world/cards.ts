// A card game drawn on the table in the world. Loaded only when a game starts (world.ts). Where each card lies comes
// from cardplaces.ts; here they are one small mesh with every face in one texture, and slide to their new places.
import * as THREE from 'three';
import { suitOf } from '../games/cards.js';
import { isRed, SUIT_PATHS } from '../games/suits.js';
import type { VandtiaView } from '../games/vandtia/rules.js';
import { cardIndex } from '../games/words.js';
import type { CameraPose, Swing } from './camera.js';
import { glide, overTable, type Lens } from './cardcamera.js';
import { BACK, CARD, layCards, layTable, type Laid, type Places } from './cardplaces.js';
import type { Ground } from './ground.js';
import type { Guest } from './guest.js';

export interface GameShown {
	/** The guest's own seat, at the table where the game is. */
	readonly seat: string;
	/** The players' seats, by their numbers in the room. */
	readonly seats: ReadonlyMap<number, string>;
	readonly view: VandtiaView;
}

export interface TableCards {
	/** Lays the table for those who sit there, and the cards as they lie now. */
	show(game: GameShown): void;
	/** One frame of the camera above the table, on its way from `pose`; null at a table where nothing can lie. */
	look(pose: CameraPose, guest: Guest, lens: Lens, dt: number, swing: Swing): CameraPose | null;
	/** Moves the cards on; true when something changed. */
	frame(dt: number): boolean;
	dispose(): void;
}

const COLS = 8;
const ROWS = 7;
const CELL = { w: 126, h: 176 } as const;
const MOVE_S = 0.35;
/** Room for every card that can lie open or hidden on the table at once. */
const MOST = 64;
/** From a player's row to the edge where its hand is. */
const HAND = 0.12;

function facesTexture(): THREE.CanvasTexture {
	const canvas = document.createElement('canvas');
	canvas.width = COLS * CELL.w;
	canvas.height = ROWS * CELL.h;
	const g = canvas.getContext('2d');
	if (!g) throw new Error('no 2D canvas');
	g.textAlign = 'center';
	g.textBaseline = 'middle';
	for (let face = 0; face <= BACK; face++) {
		g.save();
		g.translate((face % COLS) * CELL.w, Math.floor(face / COLS) * CELL.h);
		g.beginPath();
		g.roundRect(1, 1, CELL.w - 2, CELL.h - 2, 12);
		g.fillStyle = face === BACK ? '#4f6b45' : '#efe7d8';
		g.fill();
		g.lineWidth = 2;
		g.strokeStyle = '#8a5a3b';
		g.stroke();
		if (face === BACK) {
			g.beginPath();
			g.roundRect(10, 10, CELL.w - 20, CELL.h - 20, 6);
			g.strokeStyle = '#efe7d8';
			g.lineWidth = 3;
			g.stroke();
		} else {
			const suit = suitOf(face);
			g.fillStyle = isRed(suit) ? '#9a2a4d' : '#0f1813';
			// big enough to read from a phone, above the table
			g.font = "700 86px 'Literata Variable', Georgia, serif";
			g.fillText(cardIndex(face), CELL.w / 2, 56, CELL.w - 14);
			g.translate(CELL.w / 2 - 33, 98);
			g.scale(2.75, 2.75);
			g.fill(new Path2D(SUIT_PATHS[suit]));
		}
		g.restore();
	}
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	texture.anisotropy = 8;
	return texture;
}

interface Moving {
	from: Laid;
	to: Laid;
	t: number;
}
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

export function createTableCards(scene: THREE.Scene, ground: Ground, reduced: boolean): TableCards {
	const map = facesTexture();
	const position = new THREE.BufferAttribute(new Float32Array(MOST * 12), 3).setUsage(THREE.DynamicDrawUsage);
	const uv = new THREE.BufferAttribute(new Float32Array(MOST * 8), 2).setUsage(THREE.DynamicDrawUsage);
	const normal = new THREE.BufferAttribute(new Float32Array(MOST * 12), 3);
	for (let i = 0; i < MOST * 4; i++) normal.setXYZ(i, 0, 1, 0);
	const index: number[] = [];
	for (let i = 0; i < MOST; i++) index.push(...[0, 1, 2, 0, 2, 3].map((k) => i * 4 + k));
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute('position', position);
	geometry.setAttribute('uv', uv);
	geometry.setAttribute('normal', normal);
	geometry.setIndex(index);
	const material = new THREE.MeshStandardMaterial({
		map,
		roughness: 0.55,
		alphaTest: 0.5,
		// a little light of their own, so that they can be read by lantern light
		emissive: '#ffffff',
		emissiveMap: map,
		emissiveIntensity: 0.22,
	});
	const mesh = new THREE.Mesh(geometry, material);
	mesh.frustumCulled = false;
	mesh.receiveShadow = true;
	scene.add(mesh);

	const cards = new Map<string, Moving>();
	let turn: number | null = null;
	let dirty = false;
	let places: Places | null = null;
	/** Who sits where when the table was laid: it is laid anew when that changes. */
	let laidFor = '';

	const at = ({ from, to, t }: Moving): Laid => {
		const k = t * t * (3 - 2 * t);
		return {
			...to,
			x: mix(from.x, to.x, k),
			y: mix(from.y, to.y, k) + (t < 1 ? Math.sin(Math.PI * t) * 0.04 : 0),
			z: mix(from.z, to.z, k),
			facing: from.facing + Math.atan2(Math.sin(to.facing - from.facing), Math.cos(to.facing - from.facing)) * k,
		};
	};

	const write = (): void => {
		let i = 0;
		for (const card of cards.values()) {
			if (i >= MOST) break;
			const { x, y, z, facing, face } = at(card);
			const ux = (Math.sin(facing) * CARD.h) / 2;
			const uz = (Math.cos(facing) * CARD.h) / 2;
			const rx = (-Math.cos(facing) * CARD.w) / 2;
			const rz = (Math.sin(facing) * CARD.w) / 2;
			const u = (face % COLS) / COLS;
			const v = 1 - Math.floor(face / COLS) / ROWS;
			const corners = [
				[-1, -1],
				[1, -1],
				[1, 1],
				[-1, 1],
			] as const;
			corners.forEach(([r, up], k) => {
				position.setXYZ(i * 4 + k, x + rx * r + ux * up, y, z + rz * r + uz * up);
				uv.setXY(i * 4 + k, u + (r > 0 ? 1 / COLS : 0), v - (up > 0 ? 0 : 1 / ROWS));
			});
			i++;
		}
		geometry.setDrawRange(0, i * 6);
		position.needsUpdate = true;
		uv.needsUpdate = true;
	};

	return {
		show({ seat, seats, view }) {
			const seated = [...seats.values()].sort();
			const key = JSON.stringify([seat, seated]);
			if (key !== laidFor) {
				places = layTable(ground, ground.seats.find((s) => s.id === seat)?.place ?? '', seated, seat);
				laidFor = key;
			}
			if (!places) return;
			const seatOf = (id: number): string | null => seats.get(id) ?? null;
			const next = layCards(places, view, seatOf);
			const player = places.rows.get(seatOf(turn ?? 0) ?? '');
			const keys = new Set(next.map((c) => c.key));
			const first = cards.size === 0;
			for (const key of [...cards.keys()]) if (!keys.has(key)) cards.delete(key);
			for (const to of next) {
				const known = cards.get(to.key);
				// a card nobody has seen comes from the hand of whoever was on turn
				const hand = player && {
					...to,
					x: player.x - Math.sin(player.facing) * HAND,
					z: player.z - Math.cos(player.facing) * HAND,
					y: to.y + 0.06,
				};
				const from = known ? at(known) : first ? to : (hand ?? to);
				const still = from.x === to.x && from.z === to.z && from.facing === to.facing;
				cards.set(to.key, { from, to, t: reduced || still ? 1 : 0 });
			}
			turn = view.turn;
			dirty = true;
		},
		look: (pose, guest, lens, dt, swing) =>
			places && glide(pose, overTable(guest, places.top, lens, swing), dt, reduced, swing.held),
		frame(dt) {
			let moving = dirty;
			for (const card of cards.values())
				if (card.t < 1) {
					card.t = Math.min(1, card.t + dt / MOVE_S);
					moving = true;
				}
			if (moving) write();
			dirty = false;
			return moving;
		},
		dispose() {
			scene.remove(mesh);
			geometry.dispose();
			material.dispose();
			map.dispose();
		},
	};
}
