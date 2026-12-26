<script lang="ts">
	// The town from above, a drawn map on paper made from the same plan as the 3D view (townplan.ts), with the guest
	// and the places to go.
	import { m } from '#lib/paraglide/messages.js';
	import { onMount } from 'svelte';
	import LandmarkIcon from './LandmarkIcon.svelte';
	import { landmarkName } from './landmarks.js';
	import {
		BENCHES,
		BRIDGE,
		CAFE_HOUSE,
		FOUNTAIN,
		HOUSES,
		LAMPS,
		LANDMARKS,
		NOTICE_BOARD,
		STREAM,
		TERRACE,
		TERRACE_TABLES,
		TREES,
		type Landmark,
	} from './townplan.js';

	interface Props {
		/** Where the guest is now: x, z and the way it faces. */
		where: () => readonly [number, number, number];
		ongo: (landmark: Landmark) => void;
		onclose: () => void;
	}
	let { where, ongo, onclose }: Props = $props();

	// svelte-ignore state_referenced_locally
	let me = $state.raw(where());
	// the guest may still be walking while the map is open
	onMount(() => {
		const timer = setInterval(() => {
			me = where();
		}, 200);
		return () => {
			clearInterval(timer);
		};
	});

	// metres, x to the right and z down, as in the plan: north is up
	const VIEW = { x: -38, z: -20, w: 74, h: 67 };
	const across = (n: number): string => `${String(((n - VIEW.x) / VIEW.w) * 100)}%`;
	const down = (n: number): string => `${String(((n - VIEW.z) / VIEW.h) * 100)}%`;

	/** Roofs from above: a sunlit and a shaded slope meeting at the ridge, which runs along the street. */
	const houses = HOUSES.map((h) => {
		const turned = Math.abs(Math.sin(h.ry)) > 0.5;
		const w = turned ? h.d : h.w;
		const d = turned ? h.w : h.d;
		const x = h.x - w / 2;
		const z = h.z - d / 2;
		return {
			key: `${String(h.x)},${String(h.z)}`,
			x,
			z,
			w,
			d,
			shade: turned ? { x: x + w / 2, z, w: w / 2, d } : { x, z: z + d / 2, w, d: d / 2 },
			ridge: turned ? { x1: h.x, z1: z, x2: h.x, z2: z + d } : { x1: x, z1: h.z, x2: x + w, z2: h.z },
			chimney: turned ? { x: h.x - 0.4, z: h.z + d * 0.22 } : { x: h.x + w * 0.22, z: h.z - 0.4 },
			slate: h.roof === 'slate',
			cafe: h === CAFE_HOUSE,
		};
	});
	// back to front, so a tree nearer the reader stands before the one behind it
	const trees = [...TREES].sort((a, b) => a.z - b.z);
	const spruce = (x: number, z: number): string =>
		`M${String(x)} ${String(z - 2.6)}l1.1 1.5h-.5l1 1.4h-3.200l1-1.400h-.500Z`;
	const waves = [28.6, 30.2, 31.8].flatMap((z, row) =>
		Array.from({ length: 10 }, (_, i) => ({ x: VIEW.x + 2 + i * 7.6 + row * 2.4, z })),
	);
	/** Where a place's mark sits: the fountain's and the notice board's on the thing itself, the others' where the guest ends up. */
	const markAt = (l: Landmark): { x: number; z: number } =>
		l.id === 'fountain' ? FOUNTAIN : l.id === 'news' ? NOTICE_BOARD : l;
</script>

<h2 id="map-heading">{m.map_heading()}</h2>

<!-- For the eye and the thumb; the list below has the same places for the keyboard and screen readers. -->
<div class="map" aria-hidden="true">
	<svg viewBox="{VIEW.x} {VIEW.z} {VIEW.w} {VIEW.h}" focusable="false">
		<defs>
			<pattern id="map-setts" width="1.6" height="1.6" patternUnits="userSpaceOnUse">
				<path class="sett" d="M0 .8a.8.8 0 0 1 1.6 0M-.8 1.6a.8.8 0 0 1 1.6 0M.8 1.6a.8.8 0 0 1 1.6 0" />
			</pattern>
		</defs>
		<rect class="gardens" x={VIEW.x} y={VIEW.z} width={VIEW.w} height={VIEW.h} />
		<path class="woods" d="M-38-20h9q3 8 .5 15.500T-28 4q-3 5-1 10t-2 13h-7Zm0 53h7q2 5 0 14h-7Z" />

		<!-- the streets, the square and the quays -->
		<g class="street">
			<path d="M-38-3.500H-12V-9H12V-3.500H34V3.500H12V9H3V23H36V27H-38V23H-3V9H-12V3.500H-38Z" />
			<path d="M-38 33H36V36.500H-38Z" />
		</g>
		<rect class="setts" x="-12" y="-9" width="24" height="18" />

		<path class="water" d="M-38 27H36V33H-38Z" />
		{#each waves as w (`${String(w.x)},${String(w.z)}`)}
			<path class="wave" d="M{w.x} {w.z}q.6-.6 1.2 0t1.2 0" />
		{/each}
		<path class="bank" d="M-38 27H36M-38 33H36" />
		<rect
			class="bridge"
			x={BRIDGE.x - BRIDGE.w / 2}
			y={STREAM.minZ - 0.4}
			width={BRIDGE.w}
			height={STREAM.maxZ - STREAM.minZ + 0.8}
		/>
		<rect
			class="deck"
			x={TERRACE.minX}
			y={TERRACE.minZ}
			width={TERRACE.maxX - TERRACE.minX}
			height={TERRACE.maxZ - TERRACE.minZ}
		/>
		{#each TERRACE_TABLES as t (t.id)}
			<circle class="table" cx={t.x} cy={t.z} r="0.6" />
		{/each}

		{#each houses as h (h.key)}
			<rect class="shadow" x={h.x + 0.5} y={h.z + 0.6} width={h.w} height={h.d} />
		{/each}
		{#each houses as h (h.key)}
			<g class:slate={h.slate} class:cafe={h.cafe}>
				<rect class="roof" x={h.x} y={h.z} width={h.w} height={h.d} />
				<rect class="shade" x={h.shade.x} y={h.shade.z} width={h.shade.w} height={h.shade.d} />
				<line class="ridge" x1={h.ridge.x1} y1={h.ridge.z1} x2={h.ridge.x2} y2={h.ridge.z2} />
				<rect class="chimney" x={h.chimney.x} y={h.chimney.z} width="0.8" height="0.8" />
				<rect class="outline" x={h.x} y={h.z} width={h.w} height={h.d} />
			</g>
		{/each}

		<circle class="basin" cx={FOUNTAIN.x} cy={FOUNTAIN.z} r="3.3" />
		{#each BENCHES as b (`${String(b.x)},${String(b.z)}`)}
			<rect
				class="bench"
				x="-0.85"
				y="-0.3"
				width="1.7"
				height="0.6"
				transform="translate({b.x} {b.z}) rotate({(-b.ry * 180) / Math.PI})"
			/>
		{/each}
		{#each LAMPS as l (`${String(l.x)},${String(l.z)}`)}
			<circle class="lamp" cx={l.x} cy={l.z} r="0.42" />
		{/each}
		{#each trees as t (`${String(t.x)},${String(t.z)}`)}
			{#if t.kind === 'spruce'}
				<path class="spruce" d={spruce(t.x, t.z + 1.2)} />
			{:else}
				{@const r = t.kind === 'linden' ? 1.7 : 1.15}
				<circle class="tree" cx={t.x} cy={t.z} {r} />
				<circle class="sunlit" cx={t.x - r * 0.25} cy={t.z - r * 0.3} r={r * 0.55} />
			{/if}
		{/each}

		<g class="name">
			<text x="-18.6" y="0.7">{m.street_forest()}</text>
			<text x="22.5" y="0.7">{m.street_main()}</text>
			<text transform="translate(0.7 17.6) rotate(-90)">{m.street_church()}</text>
			<text class="river" x="-20" y="30.8">{m.map_stream()}</text>
		</g>
		<g class="compass" transform="translate(30.5 -13.5)">
			<circle r="2.9" />
			<path d="M0-2.7.75 0H-.75Z" />
			<path class="south" d="M0 2.7.75 0H-.75Z" />
			<text y="-3.5">{m.map_north()}</text>
		</g>
		<rect class="frame" x={VIEW.x + 0.8} y={VIEW.z + 0.8} width={VIEW.w - 1.6} height={VIEW.h - 1.6} />
	</svg>
	{#each LANDMARKS as l (l.id)}
		<button
			type="button"
			tabindex="-1"
			class="mark"
			class:mark-cafe={l.id === 'cafe'}
			class:named-beside={l.id === 'news'}
			class:named-above={l.id === 'cafe' || l.id === 'hall' || l.id === 'terrace'}
			class:named-west={l.id === 'cafe'}
			class:named-east={l.id === 'hall'}
			style:left={across(markAt(l).x)}
			style:top={down(markAt(l).z)}
			onclick={() => {
				ongo(l);
			}}
		>
			<span class="dot"><LandmarkIcon id={l.id} /></span>
			<span class="label">{landmarkName(l.id)}</span>
		</button>
	{/each}
	<svg class="me" viewBox="-12 -12 24 24" style:left={across(me[0])} style:top={down(me[1])}>
		<circle class="halo" r="11" />
		<path d="M0-8 6 7 0 3.5-6 7Z" transform="rotate({180 - (me[2] * 180) / Math.PI})" />
	</svg>
</div>

<p class="key">{m.map_hint()}</p>
<ul>
	{#each LANDMARKS as l (l.id)}
		<li>
			<button
				type="button"
				onclick={() => {
					ongo(l);
				}}
			>
				<LandmarkIcon id={l.id} />{landmarkName(l.id)}
			</button>
		</li>
	{/each}
</ul>
<button type="button" class="close" onclick={onclose}>{m.map_close()}</button>

<style>
	h2 {
		margin: 0 0 0.75rem;
		font-size: 1.75rem;
	}

	/* paper, ink and washes of colour: the map's own light, the same by day and in the evening */
	.map {
		--ink: #3a352c;
		--paper: #f3ebda;
		position: relative;
		overflow: hidden;
		border-radius: 0.75rem;
		background: var(--paper);
		color: var(--ink);
	}

	.map > svg:first-child {
		display: block;
		inline-size: 100%;
	}

	.gardens {
		fill: #d5dabb;
	}

	.woods {
		fill: #a9bb8d;
	}

	.street {
		fill: var(--paper);
		stroke: #b9ab8e;
		stroke-width: 0.25;
	}

	.setts {
		fill: url('#map-setts');
	}

	.sett {
		fill: none;
		stroke: #dccfb4;
		stroke-width: 0.16;
	}

	.water {
		fill: #9cc3c9;
	}

	.wave {
		fill: none;
		stroke: #f3ebda;
		stroke-linecap: round;
		stroke-width: 0.25;
	}

	.bank {
		fill: none;
		stroke: #6f8f93;
		stroke-width: 0.35;
	}

	.bridge {
		fill: #dccfb4;
		stroke: var(--ink);
		stroke-width: 0.3;
	}

	.deck {
		fill: #c08a5a;
		stroke: var(--ink);
		stroke-width: 0.25;
	}

	.table {
		fill: var(--paper);
	}

	.shadow {
		fill: #3a352c;
		opacity: 0.18;
	}

	.roof {
		fill: #cf7453;
	}

	.slate .roof {
		fill: #8d979c;
	}

	.cafe .roof {
		fill: #7d9a6c;
	}

	.shade {
		fill: #3a352c;
		opacity: 0.16;
	}

	.ridge {
		stroke: var(--paper);
		stroke-width: 0.25;
		opacity: 0.8;
	}

	.chimney {
		fill: #7a3f2d;
	}

	.outline {
		fill: none;
		stroke: var(--ink);
		stroke-width: 0.25;
	}

	.basin {
		fill: #e6dcc6;
		stroke: #b9ab8e;
		stroke-width: 0.25;
	}

	.bench {
		fill: #9a6b45;
	}

	.lamp {
		fill: #f0b84a;
		stroke: var(--ink);
		stroke-width: 0.12;
	}

	.tree {
		fill: #6f9160;
		stroke: #4c6a42;
		stroke-width: 0.2;
	}

	.sunlit {
		fill: #93b07e;
	}

	.spruce {
		fill: #4f7350;
		stroke: #35523a;
		stroke-linejoin: round;
		stroke-width: 0.15;
	}

	text {
		fill: var(--ink);
		font-size: 2.3px;
		font-style: italic;
		text-anchor: middle;
	}

	.river {
		fill: #2f5a62;
	}

	.compass circle {
		fill: var(--paper);
		stroke: var(--ink);
		stroke-width: 0.2;
	}

	.compass path {
		fill: #b04a35;
	}

	.compass .south {
		fill: var(--ink);
	}

	.frame {
		fill: none;
		stroke: var(--ink);
		stroke-width: 0.25;
	}

	.key {
		margin: 0.75rem 0;
	}

	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin: 0 0 1rem;
		padding: 0;
		list-style: none;
	}

	button {
		display: inline-flex;
		gap: 0.5rem;
		align-items: center;
		min-block-size: 44px;
		padding: 0.5rem 0.9rem;
		border: 1px solid var(--linen-soft);
		border-radius: 0.5rem;
		background: transparent;
		color: var(--linen);
		font: inherit;
		cursor: pointer;
	}

	/* a thumb's reach round a small round mark, its name underneath */
	.mark {
		position: absolute;
		display: grid;
		place-items: center;
		inline-size: 44px;
		padding: 0;
		border: 0;
		translate: -50% -50%;
	}

	.dot {
		display: grid;
		padding: 0.22rem;
		border: 2px solid var(--paper);
		border-radius: 50%;
		background: var(--night);
		color: var(--linen);
		box-shadow: 0 1px 3px rgb(58 53 44 / 0.5);
	}

	.mark-cafe .dot {
		background: var(--orchid);
		color: var(--night-deep);
	}

	.label {
		position: absolute;
		inset-block-start: calc(50% + 1.05rem);
		padding: 0 0.35rem;
		border-radius: 0.3rem;
		background: rgb(243 235 218 / 0.88);
		color: var(--ink);
		font-size: 0.75rem;
		font-weight: 600;
		line-height: 1.35;
		white-space: nowrap;
	}

	.named-beside .label {
		inset-block-start: 50%;
		inset-inline-start: calc(100% + 2px);
		translate: 0 -50%;
	}

	.named-above .label {
		inset-block: auto calc(50% + 1.05rem);
	}

	/* neighbours on the square: their names go apart */
	.named-west .label {
		inset-inline-end: 0.35rem;
	}

	.named-east .label {
		inset-inline-start: 0.35rem;
	}

	.me {
		position: absolute;
		inline-size: 2rem;
		block-size: 2rem;
		overflow: visible;
		translate: -50% -50%;
		pointer-events: none;
	}

	.me path {
		fill: #c2417c;
		stroke: var(--paper);
		stroke-linejoin: round;
		stroke-width: 2;
	}

	.halo {
		fill: #c2417c;
		opacity: 0.22;
	}
</style>
