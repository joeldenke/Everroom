import { describe, expect, it } from 'vitest';
import { BOARD } from '../../games/shuffleboard/board';
import { framing } from '../camera';
import { arrive, sitDown, step, type Guest } from '../guest';
import { AIR, fromBoard, HALL_GROUND, HALL_SEATS } from '../hallplan';
import { createHallStage } from './stage';

function hasWebGL2(): boolean {
	try {
		return document.createElement('canvas').getContext('webgl2') !== null;
	} catch {
		return false;
	}
}

describe('createHallStage', () => {
	// skipped, not failed, where the test browser has no WebGL 2
	it.skipIf(!hasWebGL2())(
		'draws the hall within the phone budget and finds taps on the board',
		{ timeout: 60_000 },
		() => {
			const canvas = document.createElement('canvas');
			canvas.width = 360;
			canvas.height = 640;
			document.body.append(canvas);
			const stage = createHallStage(canvas, { reduced: true, preset: 'day' });
			stage.resize(360, 640);
			const look = (guest: Guest): void => {
				const pose = framing(guest);
				stage.camera.position.set(pose.x, pose.y, pose.z);
				stage.camera.lookAt(pose.tx, pose.ty, pose.tz);
			};
			look(arrive(HALL_GROUND));
			stage.board?.({ pucks: [{ side: 1, x: 0, y: 2, drop: 0 }], next: { side: 0, x: 0, y: 0.3 }, aim: null });
			expect(stage.render(performance.now(), true)).toBe(true);
			expect(stage.stats().triangles).toBeGreaterThan(10_000);
			expect(stage.stats().triangles).toBeLessThan(150_000);
			expect(stage.stats().calls).toBeLessThan(60);

			// over the board, the players' end is at the bottom and the middle of the picture is on it
			let guest = sitDown(arrive(HALL_GROUND), HALL_SEATS[0]);
			for (let t = 0; t < 15; t += 1 / 30) guest = step(guest, 1 / 30);
			look(guest);
			const near = stage.pick(0, -0.45);
			const far = stage.pick(0, 0.3);
			expect(near && far).not.toBeNull();
			if (near && far) {
				expect(Math.abs(fromBoard(near).x)).toBeLessThan(0.02);
				expect(fromBoard(near).y).toBeLessThan(fromBoard(far).y);
				expect(fromBoard(far).y).toBeLessThan(BOARD.l);
			}
			// over the air hockey table nothing hangs in the way
			stage.rink?.({
				puck: { x: 0, y: 0.9 },
				gone: false,
				mallets: [
					{ x: 0, y: 0.2 },
					{ x: 0, y: 1.7 },
				],
				wall: false,
			});
			for (const id of ['airhockey-1', 'airhockey-2']) {
				const seat = HALL_SEATS.find((s) => s.id === id);
				if (!seat) throw new Error(id);
				let player = sitDown(arrive(HALL_GROUND), seat);
				for (let t = 0; t < 15; t += 1 / 30) player = step(player, 1 / 30);
				look(player);
				for (const [x, y] of [
					[0, 0],
					[0.3, 0.4],
					[-0.3, 0.4],
					[0.3, -0.4],
					[-0.3, -0.4],
				] as const) {
					const hit = stage.pick(x, y);
					expect(hit?.y, `${id} ${String(x)} ${String(y)}`).toBeCloseTo(AIR.top, 2);
				}
			}
			stage.setPreset('evening');
			expect(stage.render(performance.now(), true)).toBe(true);
			stage.dispose();
			canvas.remove();
		},
	);
});
