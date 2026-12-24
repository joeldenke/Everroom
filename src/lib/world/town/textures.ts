// The town's surfaces, painted on canvases at load (no image files): setts, slabs, boards, plaster and roof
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

function canvas(n = N): { ctx: CanvasRenderingContext2D; el: HTMLCanvasElement } {
	const el = document.createElement('canvas');
	el.width = n;
	el.height = n;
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
function speckle(ctx: CanvasRenderingContext2D, rnd: () => number, amount: number, alpha: number, n = N): void {
	for (let i = 0; i < amount; i++) {
		ctx.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${String(alpha)})` : `rgba(255,255,255,${String(alpha)})`;
		ctx.fillRect(rnd() * n, rnd() * n, 1 + rnd() * 2, 1 + rnd() * 2);
	}
}

/** Metres per repeat of the setts: two arcs side by side, 28 courses deep. */
export const SETTS = 3.08;

/** Granite setts laid in arcs side by side, as in the pictures (clearing/square.ts, setts), with dark joints. */
export function setts(): Surface {
	const n = 1024;
	const { ctx, el } = canvas(n);
	const rnd = seeded(11);
	const px = n / SETTS;
	ctx.fillStyle = grey(0.2);
	ctx.fillRect(0, 0, n, n);
	const [courses, stones] = [28, 26];
	const [course, step] = [n / courses, n / stones];
	/** Half an arc's width, and how far its middle bows out. */
	const [half, bow] = [SETTS / 4, 0.25];
	for (let r = 0; r < courses; r++)
		for (let i = 0; i < stones; i++) {
			const x = (i + 0.5) * step;
			const u = ((x / px / half + 1) % 2) - 1;
			const y = (r + 0.5) * course - bow * px * (1 - u * u);
			const turn = Math.atan((2 * bow * u) / half);
			const w = (step / Math.cos(turn)) * (0.9 + rnd() * 0.05);
			const h = course * Math.cos(turn) * (0.88 + rnd() * 0.06);
			// grey granite, some stones a little red or brown
			const kind = rnd();
			const hue = kind < 0.2 ? '12, 12%' : kind < 0.5 ? '35, 8%' : '210, 5%';
			const light = 54 + rnd() * 26;
			// each stone again where it crosses the edge, so the repeat has no seam
			for (const dx of [-n, 0, n])
				for (const dy of [0, n]) {
					if (x + dx < -step || x + dx > n + step || y + dy < -course || y + dy > n + course) continue;
					ctx.save();
					ctx.translate(x + dx, y + dy);
					ctx.rotate(turn);
					const g = ctx.createRadialGradient(0, 0, 1, 0, 0, w * 0.7);
					g.addColorStop(0, `hsl(${hue}, ${String(light + 6)}%)`);
					g.addColorStop(1, `hsl(${hue}, ${String(light - 14)}%)`);
					ctx.fillStyle = g;
					ctx.beginPath();
					ctx.roundRect(-w / 2, -h / 2, w, h, h * 0.24);
					ctx.fill();
					ctx.restore();
				}
		}
	speckle(ctx, rnd, 24000, 0.1, n);
	return { map: texture(el), size: SETTS };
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

/** Upright painted boards, 0.16 m wide: grain under the paint, a knot here and there, rounded edges. 2.56 m per repeat. */
export function boards(): Surface {
	const n = 1024;
	const { ctx, el } = canvas(n);
	const rnd = seeded(5);
	const count = 16;
	const w = n / count;
	for (let i = 0; i < count; i++) {
		const x = i * w;
		const tone = 0.82 + rnd() * 0.13;
		const edge = ctx.createLinearGradient(x, 0, x + w, 0);
		edge.addColorStop(0, grey(0.34));
		edge.addColorStop(0.06, grey(tone * 0.86));
		edge.addColorStop(0.14, grey(tone + 0.05));
		edge.addColorStop(0.88, grey(tone));
		edge.addColorStop(1, grey(tone * 0.72));
		ctx.fillStyle = edge;
		ctx.fillRect(x, 0, w, n);
		// grain: long thin lines that wander a little and meet themselves at the repeat
		for (let k = 0; k < 14; k++) {
			const gx = x + 6 + rnd() * (w - 12);
			const sway = (rnd() - 0.5) * 5;
			ctx.strokeStyle = `rgba(${rnd() < 0.65 ? '0,0,0' : '255,255,255'},${String(0.05 + rnd() * 0.12)})`;
			ctx.lineWidth = 0.6 + rnd() * 1.4;
			ctx.beginPath();
			ctx.moveTo(gx, 0);
			ctx.bezierCurveTo(gx + sway, n * 0.33, gx - sway, n * 0.66, gx, n);
			ctx.stroke();
		}
		if (rnd() < 0.6) {
			const [kx, ky] = [x + w * (0.3 + rnd() * 0.4), 40 + rnd() * (n - 80)];
			for (let k = 3; k > 0; k--) {
				ctx.strokeStyle = `rgba(0,0,0,${String(0.1 + (3 - k) * 0.07)})`;
				ctx.lineWidth = 1.5;
				ctx.beginPath();
				ctx.ellipse(kx, ky, k * 2.6, k * 5, 0, 0, Math.PI * 2);
				ctx.stroke();
			}
		}
	}
	speckle(ctx, rnd, 6000, 0.05, n);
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
			`rgba(${String(Math.round(v * 255))},${String(Math.round(v * 255))},${String(Math.round(v * 255))},0.13)`,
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

/** One pointed leaf with its vein. */
function leaf(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, turn: number, fill: string): void {
	ctx.save();
	ctx.translate(x, y);
	ctx.rotate(turn);
	ctx.fillStyle = fill;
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

/** A round cluster of `count` leaves on a clear ground, for a card. */
function cluster(count: number, rnd: () => number, fill: () => string) {
	const n = 256;
	const { ctx, el } = canvas(n);
	/** A random point within `reach` (a share of the card) of its middle. */
	const spot = (reach: number): readonly [number, number] => {
		const a = rnd() * Math.PI * 2;
		const d = Math.sqrt(rnd()) * n * reach;
		return [n / 2 + Math.cos(a) * d, n / 2 + Math.sin(a) * d];
	};
	for (let i = 0; i < count; i++) leaf(ctx, ...spot(0.4), 14 + rnd() * 12, rnd() * Math.PI * 2, fill());
	const finish = (): THREE.CanvasTexture => {
		const t = new THREE.CanvasTexture(el);
		t.colorSpace = THREE.SRGBColorSpace;
		t.anisotropy = 4;
		return t;
	};
	return { ctx, spot, finish };
}

/** Leaves for the cards of a tree's crown: grey, tinted per card. */
export function leaves(): THREE.CanvasTexture {
	const rnd = seeded(53);
	return cluster(150, rnd, () => grey(0.55 + rnd() * 0.45)).finish();
}

/** Rose leaves with pink and cream blooms, in their own colours: the climbing roses and the flower boxes. */
export function roses(): THREE.CanvasTexture {
	const rnd = seeded(67);
	const { ctx, spot, finish } = cluster(
		130,
		rnd,
		() => `hsl(${String(92 + rnd() * 22)}, 34%, ${String(22 + rnd() * 18)}%)`,
	);
	for (let i = 0; i < 9; i++) {
		const [x, y] = spot(0.34);
		const r = 13 + rnd() * 7;
		const hue = rnd() < 0.7 ? '343, 52%' : '34, 50%';
		const light = hue.startsWith('343') ? 52 : 84;
		// petals in two rings, darker towards the heart
		for (const [ring, petals] of [
			[1, 7],
			[0.55, 5],
		] as const)
			for (let k = 0; k < petals; k++) {
				const a = (k / petals) * Math.PI * 2 + ring;
				ctx.fillStyle = `hsl(${hue}, ${String(light - 12 * (1 - ring) + rnd() * 8 - 4)}%)`;
				ctx.beginPath();
				ctx.arc(x + Math.cos(a) * r * ring * 0.6, y + Math.sin(a) * r * ring * 0.6, r * 0.45, 0, Math.PI * 2);
				ctx.fill();
			}
		ctx.fillStyle = `hsl(${hue}, ${String(light - 22)}%)`;
		ctx.beginPath();
		ctx.arc(x, y, r * 0.2, 0, Math.PI * 2);
		ctx.fill();
	}
	return finish();
}
