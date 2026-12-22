// The café in the clearing at dusk, rendered once in the studio (studio.ts): the house, the glasshouse and the garden,
// with the fox host waving on the path, halos round the lanterns and a few fireflies. The lens rise keeps the top of
// each framing calm sky for the home page's title. Used by /render/clearing (ADR 0007).
import * as THREE from 'three';
import { buildHouse } from './house';
import { buildGlasshouse } from './glasshouse';
import { buildNature, groundY, type TreeCap } from './nature';
import { buildFoxHost, foxSpot } from './fox';
import { addSparkle } from './sparkle';
import { renderStill, viewCamera, type ViewSpec } from './studio';

export type ClearingView = 'wide' | 'tall';

/** Where the camera stands and looks, per framing. The top ~30% of both is kept for the title over the sky. */
const VIEWS: Readonly<Record<ClearingView, ViewSpec>> = {
	wide: { pos: [1.6, 4.0, 27], target: [1.2, 3.4, 0], fov: 40, rise: 0.17, moon: [0.87, 0.12], aspect: 16 / 9 },
	tall: { pos: [-0.4, 4.0, 25.5], target: [-1.6, 3.9, 0], fov: 47, rise: 0.12, moon: [0.8, 0.1], aspect: 3 / 4 },
};
/** The share of each picture's height, from the top, where no tree may reach (except at the sides). */
const TITLE_BAND = 0.34;

/** Caps trees so their tops stay below the title band in both framings; at the sides they may rise into it. */
function treeCap(): TreeCap {
	const cams = (['wide', 'tall'] as const).map((v) => viewCamera(VIEWS[v]));
	const p = new THREE.Vector3();
	const top = (cam: THREE.PerspectiveCamera, x: number, y: number, z: number): [number, number, boolean] => {
		p.set(x, y, z).project(cam);
		return [(p.x + 1) / 2, (1 - p.y) / 2, p.z < 1];
	};
	return (x, y0, z) => {
		let cap = Infinity;
		for (const cam of cams) {
			const [sx, , front] = top(cam, x, y0, z);
			if (!front || sx < -0.05 || sx > 1.05) continue;
			// the band's floor: full depth across the middle, rising to nothing at the sides
			const edge = Math.min(sx, 1 - sx);
			const limit = TITLE_BAND * THREE.MathUtils.smoothstep(edge, 0.04, 0.2);
			if (limit <= 0) continue;
			if (top(cam, x, y0 + 40, z)[1] >= limit) continue;
			let lo = 0;
			let hi = 40;
			for (let i = 0; i < 24; i++) {
				const mid = (lo + hi) / 2;
				if (top(cam, x, y0 + mid, z)[1] >= limit) lo = mid;
				else hi = mid;
			}
			cap = Math.min(cap, lo);
		}
		return cap;
	};
}

/** Builds the clearing, renders it once into `canvas` at width × height (pixel ratio 1) and resolves. */
export function renderClearing(
	canvas: HTMLCanvasElement,
	{ width, height, view }: { width: number; height: number; view: ClearingView },
): Promise<void> {
	const camera = viewCamera(VIEWS[view], width / height);
	return renderStill(
		canvas,
		{ width, height },
		{
			seed: 11,
			camera,
			moon: VIEWS[view].moon,
			build(b, C) {
				buildHouse(b, C);
				buildGlasshouse(b, C);
				buildNature(b, C, treeCap());
			},
			people(scene, lights, warm, e) {
				const spot = foxSpot();
				scene.add(buildFoxHost(spot, camera.position, groundY(spot.x, spot.z) + 0.03));
				addSparkle(scene, lights, warm, e);
			},
		},
	);
}
