<script lang="ts">
	import type { LandmarkId } from './townplan.js';

	let { id }: { id: LandmarkId } = $props();
	const PATHS: Record<LandmarkId, string> = {
		cafe: 'M4 8h13v1.5h1.2a3.3 3.3 0 0 1 0 6.6h-1.6A5.5 5.5 0 0 1 12 19H9a5 5 0 0 1-5-5Zm13 3.3v2.9h1.2a1.45 1.45 0 0 0 0-2.9ZM7.5 2.5h1.6v3.6H7.5Zm4.2 0h1.6v3.6h-1.6Z',
		hall: 'M12 1.500 13 4l8 5.500H3L11 4ZM4 11h16v2H4Zm1 3.500h3.200V22H5Zm5.400 0h3.200V22h-3.200Zm5.400 0H19V22h-3.200Z',
		news: 'M5 2.5h14v14H5Zm2.500 3v2h9v-2Zm0 4v1.500h9V9.500Zm0 3V14h6v-1.500ZM7 17.500h2V22H7Zm8 0h2V22h-2Z',
		fountain: 'M12 2.5c3 4 5.5 7 5.5 10.5a5.5 5.5 0 0 1-11 0C6.5 9.5 9 6.5 12 2.500Zm-8 17.500h16v2H4Z',
		terrace:
			'M12 2.500a9.5 7 0 0 1 9.5 7H13v4.500h6v2h-1.500l1 5.500h-2l-1-5.500h-7l-1 5.500h-2l1-5.500H5v-2h6V9.500H2.500a9.5 7 0 0 1 9.5-7Z',
		quay: 'M2 17V14.500a10 8 0 0 1 20 0V17h-4a6 5 0 0 0-12 0ZM2 19h20v2H2Z',
		forest: 'M12 2l5 7h-2.500l4 5.500H16l4 4.500h-7v3h-2v-3H4l4-4.500H5.500l4-5.500H7Z',
	};
</script>

<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={PATHS[id]} /></svg>

<style>
	svg {
		flex: none;
		inline-size: 1.3rem;
		block-size: 1.3rem;
		fill: currentColor;
	}
</style>
