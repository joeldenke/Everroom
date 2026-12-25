<script lang="ts">
	// Aiming in the picture itself (spec, *Shuffleboard*): a drag back and a release shoots, a tap beside the puck moves
	// it, and the arrow keys and Enter do the same. For the eye and the thumb; the action sheet has sliders for the same.
	import { BOARD, MAX_DIR, MAX_POWER, PUCK } from '../games/shuffleboard/board.js';
	import { fromBoard } from '../world/hallplan.js';
	import type { Match } from './match.svelte.js';

	interface Props {
		match: Match;
		/** The spot in the hall under a point of the screen. */
		spot: (x: number, y: number) => { readonly x: number; readonly z: number } | null;
	}
	let { match, spot }: Props = $props();

	/** A drag back shorter than this is no shot: let go near where it began to change one's mind. */
	const SLACK = 14;
	/** The share of the picture's height that is full power. */
	const REACH = 0.3;
	/** A tap this far up the board (metres) still moves the puck. */
	const NEAR = 0.9;
	let from: { x: number; y: number; reach: number; id: number } | null = null;

	function down(e: PointerEvent & { currentTarget: HTMLElement }): void {
		if (!e.isPrimary) return;
		e.currentTarget.setPointerCapture(e.pointerId);
		from = { x: e.clientX, y: e.clientY, reach: e.currentTarget.clientHeight * REACH, id: e.pointerId };
	}

	function move(e: PointerEvent): void {
		if (from?.id !== e.pointerId || !match.ready) return;
		const back = e.clientY - from.y;
		if (back < SLACK) {
			match.letBe();
			return;
		}
		// like a sling: drawn to the left it shoots to the right
		const dir = ((from.x - e.clientX) / from.reach) * MAX_DIR * 1.2;
		match.take({ dir, power: ((back - SLACK) / from.reach) * MAX_POWER }, true);
	}

	function up(e: PointerEvent): void {
		if (from?.id !== e.pointerId) return;
		const moved = Math.hypot(e.clientX - from.x, e.clientY - from.y);
		from = null;
		if (match.aiming) {
			match.shoot();
			return;
		}
		if (moved > SLACK || !match.ready) return;
		const at = spot(e.clientX, e.clientY);
		if (!at) return;
		const { x, y } = fromBoard(at);
		if (y < NEAR && Math.abs(x) < BOARD.w) match.take({ at: (x / (BOARD.w / 2 - PUCK)) * 100 });
	}

	function cancel(): void {
		from = null;
		match.letBe();
	}

	function key(e: KeyboardEvent): void {
		// a focused button or an open dialog has the keys first
		if (e.target !== document.body || e.altKey || e.ctrlKey || e.metaKey || !match.ready) return;
		const { at, dir, power } = match.aim;
		const across = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
		const ahead = e.key === 'ArrowDown' ? -1 : e.key === 'ArrowUp' ? 1 : 0;
		if (across !== 0) match.take(e.shiftKey ? { at: at + across * 5 } : { dir: dir + across * 2 }, true);
		else if (ahead !== 0) match.take({ power: power + ahead * 10 }, true);
		else if (e.key === 'Enter') match.shoot();
		else return;
		e.preventDefault();
	}
</script>

<svelte:window onkeydown={key} />
<div
	class="aimer"
	aria-hidden="true"
	onpointerdown={down}
	onpointermove={move}
	onpointerup={up}
	onpointercancel={cancel}
></div>

<style>
	.aimer {
		position: absolute;
		inset: 0;
		touch-action: none;
	}
</style>
