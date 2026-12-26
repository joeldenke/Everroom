<script lang="ts">
	import type { ActionIconId } from './actions.js';

	/** A line icon for a choice in the action sheet or a button in the picture. Always beside words. */
	let { id }: { id: ActionIconId } = $props();
	const PATHS: Record<ActionIconId, string> = {
		game: 'M7 21V3h10v18ZM7 8h10M12 11.5a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600ZM12 18.500v.01',
		puck: 'M12 13.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9ZM12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM19 18.500a2 2 0 1 0-4 0 2 2 0 0 0 4 0ZM3 21.500h9',
		aim: 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM12 2v5M12 17v5M2 12h5M17 12h5',
		coffee: 'M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5ZM16 10.5h1.500a2.500 2.500 0 0 1 0 5H16M8 3v3M12 3v3',
		cards: 'M4 7.500l7-2 3.500 12-7 2ZM12.500 5H20v12.500h-4',
		rules: 'M6 3h12v18H6ZM9 8h6M9 12h6M9 16h4',
		sit: 'M7 3v10h10M17 13v8M7 13v8M7 17h10',
		stand: 'M12 20V5M6 11l6-6 6 6',
		invite: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM2.500 20a6.500 6.500 0 0 1 13 0M19 8v6M16 11h6',
		guests: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM2.500 20a6.500 6.500 0 0 1 13 0M16 4.300a3.500 3.500 0 0 1 0 6.400M18 14.500a6.500 6.500 0 0 1 3.500 5.500',
		door: 'M5 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M3 21h18M13.500 12v1',
		animal: 'M12 13c-2.600 0-5 2.300-5 4.600 0 1.400 1 2.100 2.300 2.100 1.100 0 1.700-.6 2.700-.6s1.600.6 2.700.6c1.300 0 2.300-.7 2.300-2.100 0-2.300-2.400-4.600-5-4.600ZM5.500 12.500v-2M18.500 12.500v-2M9.300 8V5M14.700 8V5',
		news: 'M5 3h14v14H5ZM8 7h8M8 10h8M8 13h5M8 17v4M16 17v4',
		more: 'M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4',
		map: 'M3 6l6-2.500L15 6l6-2.500V18l-6 2.500L9 18l-6 2.500ZM9 3.500V18M15 6v14.500',
		back: 'M15 5l-7 7 7 7',
		close: 'M6 6l12 12M18 6L6 18',
	};
</script>

<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={PATHS[id]} /></svg>

<style>
	svg {
		display: block;
		flex: none;
		inline-size: 1.6rem;
		block-size: 1.6rem;
		fill: none;
		stroke: currentcolor;
		stroke-width: 1.7;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
