import { describe, expect, it } from 'vitest';
import { ROOM } from '../layout';
import { createCafeStage } from './stage';

function hasWebGL2(): boolean {
	try {
		return document.createElement('canvas').getContext('webgl2') !== null;
	} catch {
		return false;
	}
}

describe('createCafeStage', () => {
	// skipped, not failed, where the test browser has no WebGL 2 (the stage needs it)
	it.skipIf(!hasWebGL2())('draws the café within budget and picks a point in the room', { timeout: 60_000 }, () => {
		const canvas = document.createElement('canvas');
		canvas.width = 360;
		canvas.height = 640;
		document.body.append(canvas);
		const stage = createCafeStage(canvas, { reduced: true, preset: 'evening' });
		stage.resize(360, 640);
		expect(stage.render(performance.now(), true)).toBe(true);
		const { calls, triangles } = stage.stats();
		// a narrow portrait view from the door culls the sofa corner: about 94k here, ~150k in a wide view
		expect(triangles).toBeGreaterThan(60_000);
		expect(triangles).toBeLessThan(200_000);
		expect(calls).toBeLessThan(100);

		const hit = stage.pick(0, 0);
		expect(hit).not.toBeNull();
		if (hit) {
			expect(Math.abs(hit.x)).toBeLessThanOrEqual(ROOM.x);
			expect(Math.abs(hit.z)).toBeLessThanOrEqual(ROOM.z);
			expect(hit.y).toBeGreaterThanOrEqual(0);
			expect(hit.y).toBeLessThanOrEqual(ROOM.h);
		}

		stage.setPreset('day');
		expect(stage.render(performance.now(), true)).toBe(true);
		expect(() => {
			stage.dispose();
		}).not.toThrow();
		canvas.remove();
	});
});
