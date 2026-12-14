<script lang="ts">
	import type { Path } from '$app/types';
	import { resolve } from '$app/paths';
	import { getLocale, locales, localizeHref } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { localeName, routeOf } from './locale';

	/** The path of the page being shown (with the base path), so each link leads to the same page in another language. */
	let { pathname }: { pathname: string } = $props();

	const current = $derived(getLocale());
</script>

<nav aria-label={m.language_nav_label()}>
	<ul>
		{#each locales as locale (locale)}
			<li>
				<a
					href={resolve(routeOf(localizeHref(pathname, { locale }), resolve('/')) as Path)}
					hreflang={locale}
					lang={locale}
					aria-current={locale === current ? 'true' : undefined}
					data-sveltekit-reload
				>
					{localeName(locale)}
				</a>
			</li>
		{/each}
	</ul>
</nav>

<style>
	ul {
		display: flex;
		gap: 1rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	a {
		display: inline-block;
		min-block-size: 44px;
		padding-block: 0.6rem;
	}

	a[aria-current='true'] {
		font-weight: 700;
	}
</style>
