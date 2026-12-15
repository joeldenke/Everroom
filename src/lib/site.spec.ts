import { describe, expect, it } from 'vitest';
import { canonicalUrl, SITE_ORIGIN } from './site';

describe('canonicalUrl', () => {
	it('puts every page on https://everroom.se, whichever address served it', () => {
		expect(SITE_ORIGIN).toBe('https://everroom.se');
		expect(canonicalUrl('/')).toBe('https://everroom.se/');
		expect(canonicalUrl('/en')).toBe('https://everroom.se/en');
	});

	it('keeps the path as given and drops nothing else in', () => {
		expect(canonicalUrl('/en/rooms/')).toBe('https://everroom.se/en/rooms/');
	});
});
