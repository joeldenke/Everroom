import type { Locale } from '#lib/paraglide/runtime.js';

/** Each language named in itself, so a visitor finds their own language whatever the page is in. */
const autonyms = {
	sv: 'Svenska',
	en: 'English',
} as const satisfies Record<Locale, string>;

export function localeName(locale: Locale): string {
	return autonyms[locale];
}

/**
 * The route of an href inside the site: the href without the base path (`/Everroom/en/` → `/en/`), for `resolve()`.
 * `base` is the base path with a trailing slash, as `resolve('/')` gives it.
 */
export function routeOf(href: string, base: string): string {
	const prefix = base.slice(0, -1);
	return prefix !== '' && href.startsWith(prefix) ? href.slice(prefix.length) : href;
}
