import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { CAFE_GROUND } from './ground.js';
import { createOthers } from './others.js';

const look = { animal: 'fox', scarf: 'moss' } as const;
const seen = (x: number, z: number) =>
	({ id: 7, look, move: { do: 'be', from: [x, z, 0] }, cup: false, ago: 0 }) as const;

it('draws a guest who comes, finds it under a tap, walks it on and lets it fade when it goes', async () => {
	const scene = new THREE.Scene();
	const others = createOthers(scene, CAFE_GROUND, false);
	others.hear({ t: 'came', guest: seen(1, 2) });
	await vi.waitFor(() => {
		expect(scene.children).toHaveLength(1);
	});
	let now = 1000;
	const run = (ms: number): void => {
		for (const end = now + ms; now < end; now += 16) others.frame(now);
	};
	run(600);
	scene.updateMatrixWorld(true);
	const [figure] = scene.children;
	expect(figure.visible).toBe(true);
	expect(figure.position.toArray()).toEqual([1, 0, 2]);

	const ray = new THREE.Raycaster(new THREE.Vector3(1, 0.5, 8), new THREE.Vector3(0, 0, -1));
	expect(others.at(ray)?.id).toBe(7);
	expect(others.at(new THREE.Raycaster(new THREE.Vector3(4, 0.5, 8), new THREE.Vector3(0, 0, -1)))).toBeNull();
	const over = new THREE.Vector3();
	expect(others.over(7, over)).toBe(true);
	expect(over.y).toBeGreaterThan(0.8);

	others.hear({ t: 'move', id: 7, move: { do: 'be', from: [1.2, 2, 0] } });
	run(1500);
	expect(figure.position.x).toBeCloseTo(1.2, 2);
	// nobody moves: nothing to draw again
	expect(others.frame(now)).toBe(false);

	others.hear({ t: 'gone', id: 7, lost: false });
	run(1000);
	expect(scene.children).toHaveLength(0);
	expect(others.over(7, over)).toBe(false);
	others.dispose();
});
