import { describe, expect, it } from 'vitest';
import { locales } from '#lib/paraglide/runtime.js';
import { localeName, routeOf } from './locale';

describe('localeName', () => {
	it('names each language in itself', () => {
		expect(localeName('sv')).toBe('Svenska');
		expect(localeName('en')).toBe('English');
	});

	it('has a name for every locale the site has', () => {
		for (const locale of locales) expect(localeName(locale)).not.toBe('');
	});
});

describe('routeOf', () => {
	it('drops the base path', () => {
		expect(routeOf('/Everroom/en/', '/Everroom/')).toBe('/en/');
		expect(routeOf('/Everroom/', '/Everroom/')).toBe('/');
	});

	it('keeps the href when the site has no base path', () => {
		expect(routeOf('/en/', '/')).toBe('/en/');
	});
});
