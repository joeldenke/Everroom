import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';

// The world is not on everroom.se while it is being built (ADR 0008): only the sandbox build has /town, /cafe and /hall.
export const prerender = __EVERROOM_WORLD__;

export const load: PageLoad = () => {
	if (!__EVERROOM_WORLD__) error(404, 'Not Found');
};
