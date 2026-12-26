import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';

// Where the owner picks the good news for the square; only where there are rooms (ADR 0008, 0014).
export const prerender = __EVERROOM_WORLD__;

export const load: PageLoad = () => {
	if (!__EVERROOM_WORLD__) error(404, 'Not Found');
};
