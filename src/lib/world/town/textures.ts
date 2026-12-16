// The town's surfaces, painted on canvases at load (no image files): cobbles, slabs, boards, plaster and roof
// tiles. Each is grey, multiplied by the vertex colour, and doubles as its own bump map. One repeat is `size`
// metres, matching the world-space UVs from kit.ts.
import * as THREE from 'three';
import { seeded } from './kit';

export interface Surface {
	readonly map: THREE.CanvasTexture;
	/** Metres per repeat. */
	readonly size: number;
}

const N = 512;

function canvas(): { ctx: CanvasRenderingContext2D; el: HTMLCanvasElement } {
	const el = document.createElement('canvas');
	el.width = N;
	el.height = N;
	const ctx = el.getContext('2d');
	if (!ctx) throw new Error('no 2D canvas');
	return { ctx, el };
}

function texture(el: HTMLCanvasElement): THREE.CanvasTexture {
	const t = new THREE.CanvasTexture(el);
	t.wrapS = THREE.RepeatWrapping;
	t.wrapT = THREE.RepeatWrapping;
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 4;
	return t;
}

const grey = (v: number): string => {
	const g = Math.round(Math.min(255, Math.max(0, v * 255)));
	return `rgb(${String(g)},${String(g)},${String(g)})`;
};

/** Fine speckle over the whole canvas, for grit. */
function speckle(ctx: CanvasRenderingContext2D, rnd: () => number, amount: number, alpha: number): void {
	for (let i = 0; i < amount; i++) {
		ctx.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${String(alpha)})` : `rgba(255,255,255,${String(alpha)})`;
		ctx.fillRect(rnd() * N, rnd() * N, 1 + rnd() * 2, 1 + rnd() * 2);
	}
}

/** Granite setts in offset rows, worn round, with dark joints. 2.4 m per repeat. */
export function cobbles(): Surface {
	const { ctx, el } = canvas();
	const rnd = seeded(11);
	ctx.fillStyle = grey(0.22);
	ctx.fillRect(0, 0, N, N);
	const rows = 20;
	const h = N / rows;
	for (let r = 0; r < rows; r++) {
		let x = r % 2 ? -h * 0.5 : 0;
		while (x < N) {
			const w = h * (0.85 + rnd() * 0.5);
			const v = 0.52 + rnd() * 0.28;
			for (const dx of [0, N, -N]) {
				const g = ctx.createRadialGradient(
					x + dx + w / 2,
					r * h + h / 2,
					1,
					x + dx + w / 2,
					r * h + h / 2,
					w * 0.7,
				);
				g.addColorStop(0, grey(v + 0.08));
				g.addColorStop(1, grey(v - 0.12));
				ctx.fillStyle = g;
				ctx.beginPath();
				ctx.roundRect(x + dx + 1.5, r * h + 1.5, w - 3, h - 3, h * 0.35);
				ctx.fill();
			}
			x += w;
		}
	}
	speckle(ctx, rnd, 9000, 0.12);
	return { map: texture(el), size: 2.4 };
}

/** Pale stone slabs for the pavements, 0.6 m square. 2.4 m per repeat. */
export function slabs(): Surface {
	const { ctx, el } = canvas();
	const rnd = seeded(23);
	const n = 4;
	const s = N / n;
	for (let j = 0; j < n; j++)
		for (let i = 0; i < n; i++) {
			ctx.fillStyle = grey(0.72 + rnd() * 0.12);
			ctx.fillRect(i * s, j * s, s, s);
			ctx.strokeStyle = grey(0.42);
			ctx.lineWidth = 3;
			ctx.strokeRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3);
		}
	speckle(ctx, rnd, 7000, 0.1);
	return { map: texture(el), size: 2.4 };
}

/** Upright painted boards with shadowed grooves, 0.16 m wide. 2.56 m per repeat. */
export function boards(): Surface {
	const { ctx, el } = canvas();
	const rnd = seeded(5);
	const n = 16;
	const w = N / n;
	for (let i = 0; i < n; i++) {
		ctx.fillStyle = grey(0.9 + rnd() * 0.06);
		ctx.fillRect(i * w, 0, w, N);
		ctx.fillStyle = grey(0.55);
		ctx.fillRect(i * w, 0, 2, N);
		ctx.fillStyle = grey(0.97);
		ctx.fillRect(i * w + 2, 0, 2, N);
	}
	speckle(ctx, rnd, 2500, 0.05);
	return { map: texture(el), size: 2.56 };
}

/** Lime plaster: soft blotches and grit. 3 m per repeat. */
export function plaster(): Surface {
	const { ctx, el } = canvas();
	const rnd = seeded(31);
	ctx.fillStyle = grey(0.93);
	ctx.fillRect(0, 0, N, N);
	for (let i = 0; i < 220; i++) {
		const x = rnd() * N;
		const y = rnd() * N;
		const r = 10 + rnd() * 60;
		const g = ctx.createRadialGradient(x, y, 0, x, y, r);
		const v = rnd() < 0.5 ? 0.86 : 1;
		g.addColorStop(
			0,
			`rgba(${String(Math.round(v * 255))},${String(Math.round(v * 255))},${String(Math.round(v * 255))},0.35)`,
		);
		g.addColorStop(1, 'rgba(0,0,0,0)');
		ctx.fillStyle = g;
		ctx.fillRect(x - r, y - r, r * 2, r * 2);
	}
	speckle(ctx, rnd, 14000, 0.07);
	return { map: texture(el), size: 3 };
}

/** Rows of roof tiles (or slates): a wave across each row and a shadow under its edge. 2 m per repeat. */
export function tiles(): Surface {
	const { ctx, el } = canvas();
	const rnd = seeded(43);
	const rows = 12;
	const h = N / rows;
	for (let r = 0; r < rows; r++) {
		const g = ctx.createLinearGradient(0, r * h, 0, r * h + h);
		g.addColorStop(0, grey(0.62));
		g.addColorStop(0.8, grey(0.95));
		g.addColorStop(1, grey(0.35));
		ctx.fillStyle = g;
		ctx.fillRect(0, r * h, N, h);
		const cols = 16;
		for (let c = 0; c < cols; c++) {
			const x = c * (N / cols) + (r % 2 ? N / cols / 2 : 0);
			ctx.fillStyle = 'rgba(0,0,0,0.25)';
			ctx.fillRect(x % N, r * h, 2, h);
			ctx.fillStyle = `rgba(255,255,255,${String(rnd() * 0.12)})`;
			ctx.fillRect((x + 3) % N, r * h + 2, N / cols - 5, h - 4);
		}
	}
	speckle(ctx, rnd, 5000, 0.06);
	return { map: texture(el), size: 2 };
}

/** A cluster of leaves on a clear ground, for the cards of a tree's crown: grey, tinted per card. */
export function leaves(): THREE.CanvasTexture {
	const n = 256;
	const el = document.createElement('canvas');
	el.width = n;
	el.height = n;
	const ctx = el.getContext('2d');
	if (!ctx) throw new Error('no 2D canvas');
	const rnd = seeded(53);
	for (let i = 0; i < 150; i++) {
		const a = rnd() * Math.PI * 2;
		const d = Math.sqrt(rnd()) * n * 0.4;
		const x = n / 2 + Math.cos(a) * d;
		const y = n / 2 + Math.sin(a) * d;
		const len = 14 + rnd() * 12;
		ctx.save();
		ctx.translate(x, y);
		ctx.rotate(rnd() * Math.PI * 2);
		ctx.fillStyle = grey(0.55 + rnd() * 0.45);
		ctx.beginPath();
		ctx.moveTo(0, -len / 2);
		ctx.quadraticCurveTo(len * 0.45, 0, 0, len / 2);
		ctx.quadraticCurveTo(-len * 0.45, 0, 0, -len / 2);
		ctx.fill();
		ctx.strokeStyle = 'rgba(0,0,0,0.25)';
		ctx.lineWidth = 1;
		ctx.beginPath();
		ctx.moveTo(0, -len / 2);
		ctx.lineTo(0, len / 2);
		ctx.stroke();
		ctx.restore();
	}
	const t = new THREE.CanvasTexture(el);
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 4;
	return t;
}
