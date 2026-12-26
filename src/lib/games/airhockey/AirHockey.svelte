<script lang="ts">
	// The guest's place at the air hockey table: the mallet under its finger, how it stands, and, where there is no 3D
	// picture, the table from above. The match itself is proposed and ended in GameTable.svelte and the action sheet.
	import type { Attachment } from 'svelte/attachments';
	import { m } from '../../paraglide/messages.js';
	import type { Company } from '../../rooms/company.svelte.js';
	import { Duel } from './duel.js';
	import { HALF, MALLET, PUCK, RINK, turned, type Point, type Side } from './rink.js';
	import { GOALS } from './rules.js';
	import { standing } from './words.js';

	interface Props {
		company: Company;
		/** Which end the guest stands at; null on a stool, to watch. */
		side: Side | null;
		/** The spot on the table under a point of the 3D picture, or null when there is no such picture. */
		spot: ((x: number, y: number) => Point | null) | null;
	}
	let { company, side, spot }: Props = $props();

	/** The mallet is this far ahead of a finger, so that the finger does not hide it (metres). */
	const AHEAD = 0.1;
	const EDGE = 0.05;
	const [WIDE, LONG] = [RINK.w + EDGE * 2, RINK.l + EDGE * 2];

	// a guest who changes places gets a new one of these (World.svelte)
	// svelte-ignore state_referenced_locally
	const duel = new Duel({
		side,
		say: (live) => {
			company.live(live);
		},
	});
	const table = $derived(company.table?.game === 'airhockey' ? company.table : null);
	const view = $derived(table?.view ?? null);
	const away = $derived(view ? table?.players.find((p) => !p.here && p.id !== company.me) : undefined);
	const says = $derived.by(() => {
		if (company.line === 'back') return m.room_back();
		if (away) return m.airhockey_away({ guest: company.nameOf(away.id) });
		if (view) return company.told;
		if (side === null) return m.airhockey_watch();
		return m.airhockey_practice();
	});

	$effect(() => {
		company.rink = duel;
		return () => {
			company.rink = null;
		};
	});
	$effect(() => {
		duel.show(view, away !== undefined || company.line !== 'in');
	});

	/** Seen from the guest's own end, as the flat picture is. */
	const own = (p: Point): Point => (side === 1 ? turned(p) : p);
	let flat: HTMLCanvasElement | undefined;

	function under(e: PointerEvent): Point | null {
		if (spot) return spot(e.clientX, e.clientY);
		if (!flat) return null;
		const r = flat.getBoundingClientRect();
		return own({
			x: ((e.clientX - r.left) / r.width - 0.5) * WIDE,
			y: (1 - (e.clientY - r.top) / r.height) * LONG - EDGE,
		});
	}

	let finger: number | null = null;
	function down(e: PointerEvent & { currentTarget: HTMLElement }): void {
		if (finger !== null || side === null) return;
		finger = e.pointerId;
		e.currentTarget.setPointerCapture(e.pointerId);
		move(e);
	}
	function move(e: PointerEvent): void {
		// a mouse needs no button held
		if (side === null || (e.pointerType !== 'mouse' && finger !== e.pointerId)) return;
		const at = under(e);
		if (!at) return;
		const ahead = e.pointerType === 'mouse' ? 0 : AHEAD;
		duel.aim({ x: at.x, y: side === 1 ? at.y - ahead : at.y + ahead });
	}
	function up(e: PointerEvent): void {
		if (finger === e.pointerId) finger = null;
	}

	const KEYS: Readonly<Record<string, readonly [number, number]>> = {
		ArrowLeft: [-1, 0],
		ArrowRight: [1, 0],
		ArrowUp: [0, 1],
		ArrowDown: [0, -1],
	};
	let held: readonly string[] = [];
	function steer(keys: readonly string[]): void {
		held = keys;
		duel.steer(
			keys.reduce((sum, k) => sum + KEYS[k][0], 0),
			keys.reduce((sum, k) => sum + KEYS[k][1], 0),
		);
	}
	function keydown(e: KeyboardEvent): void {
		if (side === null || !(e.key in KEYS) || e.altKey || e.ctrlKey || e.metaKey) return;
		// an open dialog, and anything the arrows change, have them first
		if (e.target instanceof Element && e.target.closest('dialog, input, select, textarea')) return;
		e.preventDefault();
		if (!held.includes(e.key)) steer([...held, e.key]);
	}
	function keyup(e: KeyboardEvent): void {
		if (held.includes(e.key)) steer(held.filter((k) => k !== e.key));
	}

	/** The table from above, the guest's own goal at the bottom. */
	const drawFlat: Attachment<HTMLCanvasElement> = (canvas) => {
		flat = canvas;
		const ctx = canvas.getContext('2d');
		const style = getComputedStyle(canvas);
		const [red, teal, ice, ink] = ['--red', '--teal', '--ice', '--ink'].map((v) => style.getPropertyValue(v));
		let frame = 0;
		const draw = (now: number): void => {
			frame = requestAnimationFrame(draw);
			const picture = duel.picture(now);
			if (!ctx) return;
			const wide = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2));
			const high = Math.round((wide * LONG) / WIDE);
			if (canvas.width !== wide || canvas.height !== high) {
				canvas.width = wide;
				canvas.height = high;
			}
			const k = wide / WIDE;
			const at = (p: Point): [number, number] => [wide / 2 + p.x * k, high - (p.y + EDGE) * k];
			const disc = (p: Point, r: number, fill: string, ring = false): void => {
				ctx.beginPath();
				ctx.arc(...at(p), r * k, 0, Math.PI * 2);
				if (ring) {
					ctx.strokeStyle = fill;
					ctx.stroke();
				} else {
					ctx.fillStyle = fill;
					ctx.fill();
				}
			};
			ctx.clearRect(0, 0, wide, high);
			ctx.fillStyle = ice;
			ctx.fillRect(EDGE * k, EDGE * k, RINK.w * k, RINK.l * k);
			ctx.fillStyle = ink;
			for (const y of [0, high - EDGE * k]) ctx.fillRect((wide - RINK.goal * k) / 2, y, RINK.goal * k, EDGE * k);
			ctx.lineWidth = 0.012 * k;
			disc({ x: 0, y: HALF }, 0.16, teal, true);
			ctx.fillStyle = picture.wall ? ink : red;
			const thick = (picture.wall ? 0.03 : 0.012) * k;
			ctx.fillRect(EDGE * k, high / 2 - thick / 2, RINK.w * k, thick);
			if (!picture.gone) disc(own(picture.puck), PUCK, ink);
			picture.mallets.forEach((p, i) => {
				disc(own(p), MALLET, i === 0 ? red : teal);
				disc(own(p), MALLET * 0.45, ice, true);
			});
		};
		frame = requestAnimationFrame(draw);
		return () => {
			cancelAnimationFrame(frame);
			flat = undefined;
		};
	};
</script>

<svelte:window
	onkeydown={keydown}
	onkeyup={keyup}
	onblur={() => {
		steer([]);
	}}
/>

{#snippet bar()}
	<div class="bar">
		<!-- For the eye; the live region tells every goal. -->
		<div aria-hidden="true">
			{#if view}
				<p class="points">
					<span class="mallet" class:teal={side === 1}></span>
					<b>{standing(view.players, view.points, company.me)}</b>
					<span class="mallet" class:teal={side !== 1}></span>
				</p>
			{/if}
			<p>{says || m.airhockey_first_to({ goals: String(GOALS) })}</p>
		</div>
		{#if away && side !== null}
			<button
				type="button"
				onclick={() => {
					company.ask({ do: 'leave' });
				}}
			>
				{m.airhockey_end()}
			</button>
		{/if}
	</div>
{/snippet}

{#if spot}
	<div
		class="reach"
		aria-hidden="true"
		onpointerdown={down}
		onpointermove={move}
		onpointerup={up}
		onpointercancel={up}
	></div>
	<div class="over">{@render bar()}</div>
{:else}
	{@render bar()}
	<div class="table" role="img" aria-label={m.airhockey_table()}>
		<canvas onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} {@attach drawFlat}
		></canvas>
	</div>
{/if}

<style>
	.reach {
		position: absolute;
		inset: 0;
		touch-action: none;
	}

	/* beside the way to the action sheet, which is at the top right */
	.over {
		position: absolute;
		inset: 0.75rem 11rem auto 0.75rem;
		pointer-events: none;
	}

	.bar {
		inline-size: fit-content;
		padding: 0.5rem 0.9rem;
		border-radius: 1rem;
		background: rgb(15 24 19 / 0.82);
		color: var(--linen);
		font-size: 0.95rem;
		line-height: 1.35;
	}

	p {
		margin: 0;
	}

	.points {
		display: flex;
		gap: 0.6rem;
		align-items: center;
		font-size: 1.5rem;
	}

	b {
		font-variant-numeric: lining-nums tabular-nums;
	}

	.mallet {
		inline-size: 0.9rem;
		block-size: 0.9rem;
		border: 2px solid var(--linen);
		border-radius: 50%;
		background: #b3261e;
		box-sizing: border-box;
	}

	.teal {
		background: #1f7a76;
	}

	button {
		min-block-size: 44px;
		margin-block-start: 0.4rem;
		padding: 0.5rem 1rem;
		border: 1px solid var(--linen-soft);
		border-radius: 0.5rem;
		background: var(--night);
		color: var(--linen);
		font: inherit;
		cursor: pointer;
		pointer-events: auto;
	}

	.table {
		--red: #b3261e;
		--teal: #1f7a76;
		--ice: #f1eadb;
		--ink: #1c1a1d;

		inline-size: min(100%, 34svh);
		margin: 0.75rem auto;
		border-radius: 0.75rem;
		background: #5a321e;
	}

	canvas {
		display: block;
		inline-size: 100%;
		aspect-ratio: 1.1 / 2;
		touch-action: none;
	}
</style>
