import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createFoxHost, createGuestFigure, type Figure, type FigurePose } from './figures';

const pose = (o: Partial<FigurePose> = {}): FigurePose => ({
	walking: false,
	stride: 0,
	sitting: false,
	seatHeight: 0.46,
	reduced: false,
	...o,
});

const stats = (figure: Figure) => {
	let triangles = 0;
	let draws = 0;
	figure.object.traverse((o) => {
		if (!(o instanceof THREE.Mesh)) return;
		const g = (o as THREE.Mesh).geometry;
		triangles += (g.index ? g.index.count : g.getAttribute('position').count) / 3;
		draws++;
	});
	return { triangles, draws };
};

const box = (o: THREE.Object3D) => {
	o.updateWorldMatrix(true, true);
	return new THREE.Box3().setFromObject(o);
};

const meshNamed = (figure: Figure, name: string) => {
	const found = figure.object.getObjectByName(name);
	if (!found) throw new Error(`no ${name}`);
	return found;
};

describe('figures', () => {
	it('stay under the triangle and draw-call budget', () => {
		for (const figure of [createGuestFigure('#4f6b45'), createFoxHost()]) {
			const { triangles, draws } = stats(figure);
			expect(triangles).toBeLessThan(6000);
			expect(draws).toBeLessThanOrEqual(8);
			figure.dispose();
		}
	});

	it('a standing guest is about 1.2 m tall with feet on the floor', () => {
		const guest = createGuestFigure('#4f6b45');
		guest.update(pose());
		const b = box(guest.object);
		expect(b.min.y).toBeCloseTo(0, 1);
		expect(b.max.y).toBeGreaterThan(1.1);
		expect(b.max.y).toBeLessThan(1.3);
	});

	it('a sitting guest rests its body on the seat', () => {
		const guest = createGuestFigure('#4f6b45');
		guest.update(pose({ sitting: true, seatHeight: 0.46 }));
		expect(box(meshNamed(guest, 'body-fur')).min.y).toBeCloseTo(0.46, 2);
		expect(box(guest.object).min.y).toBeGreaterThan(0.38);
	});

	it('walking moves the legs, reduced motion keeps the body still', () => {
		const guest = createGuestFigure('#4f6b45');
		const at = (stride: number, reduced: boolean) => {
			guest.update(pose({ walking: true, stride, reduced }));
			const b = box(guest.object);
			return [b.min.z, b.max.y, box(meshNamed(guest, 'body-fur')).min.y];
		};
		expect(at(0.25, false)).not.toEqual(at(0, false));
		const still = at(0, true);
		for (const stride of [0.1, 0.25, 0.6, 0.9]) expect(at(stride, true)).toEqual(still);
	});

	it('the fox host shows its head and scarf above a 1.07 m counter', () => {
		const fox = createFoxHost();
		fox.update(pose());
		const b = box(fox.object);
		expect(b.min.y).toBeCloseTo(0, 1);
		// The chin meets the counter's edge; the scarf (at about 1.1 m) and the whole face show above it.
		expect(box(meshNamed(fox, 'fox-head-fur')).min.y).toBeGreaterThan(1.03);
		expect(b.max.y).toBeGreaterThan(1.5);
	});

	it('dispose frees everything without throwing', () => {
		for (const figure of [createGuestFigure('#b04a7f'), createFoxHost()]) {
			expect(() => {
				figure.dispose();
			}).not.toThrow();
		}
	});
});
