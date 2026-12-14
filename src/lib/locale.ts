import type { Locale } from '#lib/paraglide/runtime.js';

/** Each language named in itself, so a visitor finds their own language whatever the page is in. */
const autonyms = {
	sv: 'Svenska',
	en: 'English',
} as const satisfies Record<Locale, string>;

export function localeName(locale: Locale): string {
	return autonyms[locale];
}
