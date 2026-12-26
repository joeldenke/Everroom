import { describe, expect, it } from 'vitest';
import { examples } from '../news';
import { createTownStage } from './stage';

function hasWebGL2(): boolean {
	try {
		return document.createElement('canvas').getContext('webgl2') !== null;
	} catch {
		return false;
	}
}

describe('createTownStage', () => {
	// skipped, not failed, where the test browser has no WebGL 2
	it.skipIf(!hasWebGL2())('draws the town within the phone budget, day and evening', { timeout: 120_000 }, () => {
		const canvas = document.createElement('canvas');
		canvas.width = 360;
		canvas.height = 640;
		document.body.append(canvas);
		const stage = createTownStage(canvas, { reduced: true, preset: 'day', news: Promise.resolve(examples()) });
		stage.resize(360, 640);
		// standing on the square, looking north at the café
		stage.camera.position.set(-4, 2.6, -2);
		stage.camera.lookAt(-4, 1.2, -9);
		expect(stage.render(performance.now(), true)).toBe(true);
		const day = stage.stats();
		expect(day.triangles).toBeGreaterThan(20_000);
		expect(day.triangles).toBeLessThan(400_000);
		// the whole town is a few dozen draws (shadow pass included in three's count)
		expect(day.calls).toBeLessThan(60);

		// a tap in the middle of the view lands on the café's front or the cobbles before it
		const hit = stage.pick(0, -0.2);
		expect(hit).not.toBeNull();
		if (hit) {
			expect(hit.z).toBeGreaterThan(-9.6);
			expect(hit.z).toBeLessThan(-1);
		}

		// a tap on the café's shop window lands on its pane, not on the room behind it
		stage.camera.position.set(-9, 1.6, -5);
		stage.camera.lookAt(-8.9, 1.5, -9);
		expect(stage.pick(0, 0)?.z).toBeCloseTo(-9.03, 1);

		// on the quay across the stream, looking at the terrace, the town mirrored in the water
		stage.camera.position.set(12, 2.6, 35.6);
		stage.camera.lookAt(4, 0.6, 27);
		expect(stage.render(performance.now(), true)).toBe(true);
		expect(stage.stats().triangles).toBeLessThan(600_000);
		expect(stage.stats().calls).toBeLessThan(80);
		// a tap on the water lands on its surface, for the guest to walk as near as it can
		stage.camera.lookAt(9, -1.05, 31.4);
		expect(stage.pick(0, 0)?.y).toBeCloseTo(-1.05, 1);

		stage.setPreset('evening');
		expect(stage.render(performance.now(), true)).toBe(true);
		expect(stage.stats().calls).toBeLessThan(60);
		expect(() => {
			stage.dispose();
		}).not.toThrow();
		canvas.remove();
	});
});
