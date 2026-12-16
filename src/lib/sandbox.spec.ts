import { describe, expect, it } from 'vitest';
import { worldIsOn } from './sandbox.js';

describe('the world is built only into the sandbox', () => {
	it('is off in the production build of main', () => {
		expect(worldIsOn({ WORKERS_CI: '1', WORKERS_CI_BRANCH: 'main' })).toBe(false);
		expect(worldIsOn({})).toBe(false);
	});

	it('is on in branch previews, the sandbox among them', () => {
		expect(worldIsOn({ CLOUDFLARE_PREVIEW_BUILD: 'true', WORKERS_CI_BRANCH: 'sandbox' })).toBe(true);
	});

	it('is on when asked for, as the checks do', () => {
		expect(worldIsOn({ EVERROOM_WORLD: '1' })).toBe(true);
		expect(worldIsOn({ EVERROOM_WORLD: '0', CLOUDFLARE_PREVIEW_BUILD: 'true' })).toBe(false);
	});
});
