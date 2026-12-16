// The on-screen thumb stick: a drag from its centre becomes a direction and a strength, and that becomes a direction
// on the café floor as the camera sees it (up on the stick walks away from the camera).

export interface StickInput {
	/** −1..1, to the right on screen. */
	readonly right: number;
	/** −1..1, up on screen: away from the camera. */
	readonly forward: number;
}

/** Below this share of the stick's reach, a touch is a wobble, not a walk. */
const DEAD_ZONE = 0.15;

/** A drag of (dx, dy) screen pixels from the stick's centre, with `reach` pixels for full strength. */
export function stickVector(dx: number, dy: number, reach: number): StickInput {
	const d = Math.hypot(dx, dy);
	if (reach <= 0 || d / reach < DEAD_ZONE) return { right: 0, forward: 0 };
	const k = Math.min(d, reach) / reach / d;
	return { right: dx * k, forward: -dy * k };
}

/** The stick as a direction on the floor (length = strength), for a camera looking along `yaw`. */
export function stickToWorld(stick: StickInput, yaw: number): { x: number; z: number } {
	const fx = Math.sin(yaw);
	const fz = Math.cos(yaw);
	// the camera's right on the floor
	const rx = -fz;
	const rz = fx;
	return { x: fx * stick.forward + rx * stick.right, z: fz * stick.forward + rz * stick.right };
}
