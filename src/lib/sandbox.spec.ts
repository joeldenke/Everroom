import { describe, expect, it } from 'vitest';
import { opensInWorld, worldIsOn } from './sandbox.js';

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

describe('the sandbox opens straight into the world', () => {
	it('skips the home page at the sandbox address', () => {
		expect(opensInWorld('sandbox-everroom.spiroomaster.workers.dev')).toBe(true);
	});

	it('keeps the home page on PR previews and everroom.se', () => {
		expect(opensInWorld('claude-thumb-stick-everroom.spiroomaster.workers.dev')).toBe(false);
		expect(opensInWorld('everroom.se')).toBe(false);
		expect(opensInWorld('localhost')).toBe(false);
	});
});
