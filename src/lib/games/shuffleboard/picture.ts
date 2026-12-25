// What the 3D view needs to draw the shuffleboard at one moment (rooms/match.svelte.ts makes it, world/hall/ draws it).
import type { DrawnPuck, Puck, Shot } from './board.js';

export interface BoardPicture {
	readonly pucks: readonly DrawnPuck[];
	/** The puck waiting to be shot. */
	readonly next: Puck | null;
	/** Which way the guest is about to shoot, while it draws back. */
	readonly aim: Shot | null;
}
