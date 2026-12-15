/**
 * The site's one address. The same pages are also served at www.everroom.se and the workers.dev address, so every
 * page names this one as canonical (docs/domain.md).
 */
export const SITE_ORIGIN = 'https://everroom.se';

/** The canonical URL of the page at `pathname`. */
export function canonicalUrl(pathname: string): string {
	return new URL(pathname, SITE_ORIGIN).href;
}
