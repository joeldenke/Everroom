<script lang="ts">
	import { fern, spruce } from './scene';

	/** What the picture shows, for screen readers. */
	let { label }: { label: string } = $props();

	const farTrees = [
		spruce(22, 268, 92, 40),
		spruce(52, 262, 120, 48, 7),
		spruce(84, 270, 78, 34),
		spruce(318, 268, 86, 36),
		spruce(350, 262, 128, 50, 7),
		spruce(384, 272, 96, 40),
	];
	const nearTrees = [spruce(34, 352, 168, 70, 8), spruce(372, 356, 186, 76, 8), spruce(78, 340, 104, 46, 6)];
	const ferns = [
		fern(14, 462, 92, 34),
		fern(30, 462, 74, 56, 9),
		fern(4, 462, 62, 6, 8),
		fern(392, 462, 96, -38),
		fern(378, 462, 70, -60, 9),
		fern(398, 462, 58, -4, 8),
	];
	const stars: [number, number, number][] = [
		[40, 60, 1.2],
		[96, 104, 0.9],
		[150, 48, 1.4],
		[214, 86, 1],
		[262, 40, 1.1],
		[318, 92, 1.3],
		[356, 54, 0.9],
		[186, 128, 0.8],
		[120, 150, 0.7],
		[300, 140, 0.8],
	];
	const shingleRows = [184, 198, 212, 226, 240];
</script>

<svg viewBox="0 0 400 460" role="img" aria-label={label} preserveAspectRatio="xMidYMax slice">
	<defs>
		<radialGradient id="scene-glow" cx="200" cy="318" r="190" gradientUnits="userSpaceOnUse">
			<stop offset="0" class="glow-in" />
			<stop offset="1" class="glow-out" />
		</radialGradient>
		<radialGradient id="scene-spill" cx="200" cy="366" r="80" gradientUnits="userSpaceOnUse">
			<stop offset="0" class="glow-in" />
			<stop offset="1" class="glow-out" />
		</radialGradient>
		<linearGradient id="scene-sky" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" class="sky-top" />
			<stop offset="1" class="sky-low" />
		</linearGradient>
	</defs>

	<rect width="400" height="460" fill="url(#scene-sky)" />
	{#each stars as [cx, cy, size] (String(cx) + ',' + String(cy))}
		<circle class="star" {cx} {cy} r={size} />
	{/each}

	<path class="hill-far" d="M0 250C60 226 112 240 168 222C230 202 290 232 340 214C366 206 386 210 400 214V460H0Z" />
	<g class="tree-far">
		{#each farTrees as d, i (i)}<path {d} />{/each}
	</g>
	<path class="hill-mid" d="M0 300C70 282 130 298 200 288C270 278 330 296 400 284V460H0Z" />

	<circle cx="200" cy="318" r="190" fill="url(#scene-glow)" />

	<g class="tree">
		{#each nearTrees as d, i (i)}<path {d} />{/each}
	</g>

	<!-- The café: wood walls, a shingled roof, arched windows and an open door. -->
	<g class="cafe">
		<path class="wall" d="M110 254L200 186L290 254V362H110Z" />
		<path class="wall-shade" d="M250 224L290 254V362H250Z" />
		{#each [270, 282, 294, 306, 318, 330, 342, 354] as y (y)}
			<path class="plank" d="M112 {y}H288" />
		{/each}

		<rect class="roof" x="238" y="176" width="20" height="38" />
		<path class="roof-cap" d="M234 176H262" />
		<path class="roof" d="M92 262L200 168L308 262L296 266L200 184L104 266Z" />
		{#each shingleRows as y, i (y)}
			{@const half = (y - 168) * 1.15}
			<path class="shingle" d="M{200 - half} {y + 8}L{200 + half} {y + 8}" />
			{#if i % 2 === 0}
				<path class="shingle" d="M{200 - half * 0.5} {y + 8}V{y + 2}M{200 + half * 0.5} {y + 8}V{y + 2}" />
			{/if}
		{/each}
		<path class="outline" d="M92 262L200 168L308 262" />

		<g class="window lit">
			<path class="pane" d="M124 340V300a19 19 0 0 1 38 0V340Z" />
			<g class="hanging-lamp">
				<path d="M143 281V318" />
				<path d="M136 324a7 7 0 0 1 14 0Z" />
			</g>
			<path class="mullion" d="M143 281V340M124 312H162" />
			<path class="frame" d="M124 340V300a19 19 0 0 1 38 0V340Z" />
			<path class="sill" d="M120 342H166" />
		</g>
		<g class="window lit late">
			<path class="pane" d="M238 340V300a19 19 0 0 1 38 0V340Z" />
			<g class="guests">
				<circle cx="249" cy="322" r="4.2" />
				<path d="M242 336c0-6 3-9 7-9s7 3 7 9Z" />
				<circle cx="266" cy="323" r="3.8" />
				<path d="M259 336c0-6 3-8 7-8s7 2 7 8Z" />
				<path class="table" d="M240 336H276" />
			</g>
			<path class="mullion" d="M257 281V340M238 312H276" />
			<path class="frame" d="M238 340V300a19 19 0 0 1 38 0V340Z" />
			<path class="sill" d="M234 342H280" />
		</g>

		<!-- The open door, with the orchid on the threshold. -->
		<path class="doorway" d="M180 362V306a20 20 0 0 1 40 0V362Z" />
		<path class="door-leaf" d="M220 362V306L232 300V368Z" />
		<path class="frame" d="M180 362V306a20 20 0 0 1 40 0V362" />
		<path class="lamp-cord" d="M200 288V300" />
		<circle class="lamp-bulb" cx="200" cy="303" r="3.2" />
		<g class="orchid">
			<path class="pot" d="M193 362L194.5 352H205.5L207 362Z" />
			<path class="orchid-stem" d="M200 352C199 340 202 330 210 324M201 342C203 338 206 337 209 337" />
			<path
				class="orchid-leaf"
				d="M199 352C192 350 188 346 186 343C192 344 197 347 199 352ZM201 352C207 351 211 348 213 345C207 345 203 348 201 352Z"
			/>
			{#each [[211, 323, 1], [209, 337, 0.8]] as [fx, fy, fs] (String(fx) + ',' + String(fy))}
				<g class="bloom" transform="translate({fx} {fy}) scale({fs})">
					<ellipse class="sepal" rx="1.6" ry="4.4" cy="-3.6" />
					<ellipse class="sepal" rx="1.5" ry="4" transform="rotate(130) translate(0 -3.4)" />
					<ellipse class="sepal" rx="1.5" ry="4" transform="rotate(-130) translate(0 -3.4)" />
					<ellipse class="petal" rx="3.4" ry="2.6" transform="rotate(-25) translate(-3.4 0)" />
					<ellipse class="petal" rx="3.4" ry="2.6" transform="rotate(25) translate(3.4 0)" />
					<path class="lip" d="M-1.6 0.8C-2 3.6 2 3.6 1.6 0.8Z" />
				</g>
			{/each}
		</g>
		<path class="step" d="M174 362H226L230 368H170Z" />
		<g class="sign">
			<path class="bracket" d="M190 268V273M210 268V273" />
			<rect class="board" x="184" y="272" width="32" height="15" rx="2.5" />
			<path class="cup" d="M194 276.5H205V280.5a5.5 4.5 0 0 1-11 0Z M205 277.8h1.8a1.5 1.5 0 0 1 0 3h-1.8" />
		</g>
	</g>

	<!-- Smoke from the chimney: slow, off under reduced motion. -->
	<g class="smoke">
		<path class="puff one" d="M248 170c-8-10 6-16-2-28c10 6 10 18 4 28Z" />
		<path class="puff two" d="M252 142c-6-8 6-14 0-24c8 6 8 16 2 24Z" />
	</g>

	<path class="ground" d="M0 356C80 348 150 362 200 360C260 358 330 346 400 352V460H0Z" />
	<path class="path" d="M182 368C176 392 150 420 120 460H262C240 424 222 394 218 368Z" />
	<path class="spill" fill="url(#scene-spill)" d="M182 368C176 392 150 420 120 460H262C240 424 222 394 218 368Z" />

	{#each [[96, 380], [128, 396], [286, 384], [318, 404], [66, 412], [338, 424]] as [gx, gy] (String(gx) + ',' + String(gy))}
		<path class="grass" d="M{gx} {gy}q-2-8-6-12M{gx} {gy}q0-9 2-14M{gx} {gy}q3-7 8-9" />
	{/each}

	{#each ferns as f, i (i)}
		<g class="fern">
			<path class="frond" d={f.leaves} />
			<path class="fern-stem" d={f.stem} />
		</g>
	{/each}
</svg>

<style>
	svg {
		display: block;
		inline-size: 100%;
		block-size: 100%;
	}

	.sky-top {
		stop-color: var(--sky);
	}
	.sky-low {
		stop-color: var(--sky-low);
	}
	.glow-in {
		stop-color: var(--lamp);
		stop-opacity: 0.55;
	}
	.glow-out {
		stop-color: var(--lamp);
		stop-opacity: 0;
	}
	.star {
		fill: var(--star);
	}
	.hill-far {
		fill: var(--hill-far);
	}
	.hill-mid {
		fill: var(--hill-mid);
	}
	.tree-far {
		fill: var(--tree-far);
	}
	.tree path {
		fill: var(--tree);
		stroke: var(--line);
		stroke-width: 0.6;
		stroke-opacity: 0.5;
	}

	.wall {
		fill: var(--wall);
		stroke: var(--line);
		stroke-width: 1.2;
		stroke-linejoin: round;
	}
	.wall-shade {
		fill: var(--wall-shade);
	}
	.plank {
		stroke: var(--line);
		stroke-width: 0.6;
		stroke-opacity: 0.45;
	}
	.roof {
		fill: var(--roof);
		stroke: var(--line);
		stroke-width: 1;
		stroke-linejoin: round;
	}
	.roof-cap {
		stroke: var(--line);
		stroke-width: 3;
		stroke-linecap: round;
	}
	.shingle {
		stroke: var(--wall);
		stroke-width: 0.7;
		stroke-opacity: 0.5;
		fill: none;
	}
	.outline,
	.frame {
		fill: none;
		stroke: var(--line);
		stroke-width: 1.4;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	.pane,
	.doorway {
		fill: var(--lamp);
	}
	.mullion,
	.lamp-cord {
		stroke: var(--line);
		stroke-width: 1.6;
	}
	.sill,
	.step {
		stroke: var(--line);
		stroke-width: 1.2;
		fill: var(--wall-shade);
		stroke-linecap: round;
	}
	.door-leaf {
		fill: var(--wall-shade);
		stroke: var(--line);
		stroke-width: 1.2;
		stroke-linejoin: round;
	}
	.lamp-bulb {
		fill: var(--bulb);
		stroke: var(--line);
		stroke-width: 0.8;
	}
	.pot {
		fill: var(--wood);
		stroke: var(--line);
		stroke-width: 0.8;
	}
	.orchid-stem {
		fill: none;
		stroke: var(--moss);
		stroke-width: 1.4;
		stroke-linecap: round;
	}

	.guests {
		fill: var(--line);
		opacity: 0.75;
	}
	.guests .table {
		stroke: var(--line);
		stroke-width: 2;
	}
	.hanging-lamp path {
		fill: var(--wall-shade);
		stroke: var(--line);
		stroke-width: 1;
	}
	.bracket {
		fill: none;
		stroke: var(--line);
		stroke-width: 1.6;
		stroke-linecap: round;
	}
	.board {
		fill: var(--wall-shade);
		stroke: var(--line);
		stroke-width: 1;
	}
	.cup {
		fill: var(--ground);
		stroke: var(--line);
		stroke-width: 0.8;
	}
	.ground {
		fill: var(--hill-near);
	}
	.path {
		fill: color-mix(in oklab, var(--wood) 45%, var(--hill-near));
	}
	.orchid-leaf {
		fill: var(--moss);
		stroke: var(--line);
		stroke-width: 0.5;
	}
	.bloom {
		stroke: var(--line);
		stroke-width: 0.35;
	}
	.sepal,
	.petal {
		fill: var(--orchid);
	}
	.lip {
		fill: color-mix(in oklab, var(--orchid) 60%, var(--line));
	}
	.grass {
		fill: none;
		stroke: var(--tree);
		stroke-width: 1.2;
		stroke-linecap: round;
	}
	.frond {
		fill: var(--tree);
		stroke: var(--line);
		stroke-width: 0.4;
		stroke-opacity: 0.6;
	}
	.fern-stem {
		fill: none;
		stroke: var(--line);
		stroke-width: 1;
		stroke-linecap: round;
	}
	.puff {
		fill: var(--sky-low);
		stroke: var(--line);
		stroke-width: 0.5;
		stroke-opacity: 0.5;
		opacity: 0.9;
	}

	@media (prefers-reduced-motion: no-preference) {
		.puff {
			animation: drift 9s ease-in-out infinite;
		}
		.puff.two {
			animation-delay: -4.5s;
		}
		.window.lit .pane {
			animation: flicker 7s ease-in-out infinite;
		}
		.window.late .pane {
			animation-delay: -3s;
		}
	}

	@keyframes drift {
		0% {
			transform: translate(0, 6px);
			opacity: 0;
		}
		30% {
			opacity: 0.8;
		}
		100% {
			transform: translate(6px, -22px);
			opacity: 0;
		}
	}

	@keyframes flicker {
		0%,
		100% {
			opacity: 1;
		}
		45% {
			opacity: 0.9;
		}
		55% {
			opacity: 0.97;
		}
	}
</style>
