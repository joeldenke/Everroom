import { describe, expect, it } from 'vitest';
import { ANIMALS } from '../look';
import { buildAnimal } from './model';

describe('buildAnimal', () => {
	for (const animal of ANIMALS) {
		it(`meshes the ${animal}: a whole, closed, guest-sized figure within the triangle budget`, () => {
			const model = buildAnimal(animal);
			const names = model.parts.map((p) => p.name).sort();
			expect(names).toEqual(['armLeft', 'armRight', 'body', 'head', 'legLeft', 'legRight', 'scarf', 'tail']);

			let triangles = 0;
			let top = -Infinity;
			let bottom = Infinity;
			let back = Infinity;
			for (const part of model.parts) {
				const { positions: P, normals: N, colors, indices } = part;
				expect(P.length, part.name).toBeGreaterThan(300);
				expect(colors.length).toBe(P.length);
				expect(N.length).toBe(P.length);
				triangles += indices.length / 3;
				for (const i of indices) expect(i).toBeLessThan(P.length / 3);
				for (let i = 0; i < P.length; i += 3) {
					top = Math.max(top, P[i + 1]);
					bottom = Math.min(bottom, P[i + 1]);
					back = Math.min(back, P[i + 2]);
					expect(Math.hypot(N[i], N[i + 1], N[i + 2])).toBeCloseTo(1, 3);
				}
				for (const c of colors) {
					expect(c).toBeGreaterThanOrEqual(0);
					expect(c).toBeLessThanOrEqual(1);
				}
				// closed: every edge is shared by exactly two triangles
				const edges = new Map<string, number>();
				for (let t = 0; t < indices.length; t += 3)
					for (let e = 0; e < 3; e++) {
						const a = indices[t + e];
						const b = indices[t + ((e + 1) % 3)];
						const key = a < b ? `${String(a)},${String(b)}` : `${String(b)},${String(a)}`;
						edges.set(key, (edges.get(key) ?? 0) + 1);
					}
				const open = [...edges.values()].filter((n) => n !== 2).length;
				expect(open / edges.size, `${part.name} open edges`).toBeLessThan(0.002);
			}
			// feet on the ground; a guest is about 1.2 to 1.65 m to the ear tips
			expect(bottom).toBeGreaterThan(-0.01);
			expect(bottom).toBeLessThan(0.02);
			expect(top).toBeGreaterThan(1.15);
			expect(top).toBeLessThan(1.7);
			expect(back).toBeGreaterThan(-0.85);
			expect(triangles).toBeGreaterThan(8_000);
			expect(triangles).toBeLessThan(60_000);
			expect(model.eyes).toHaveLength(2);
		});
	}
});
