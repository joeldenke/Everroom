import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';

// Where the owner reads reports from the rooms; only where there are rooms (ADR 0008).
export const prerender = __EVERROOM_WORLD__;

export const load: PageLoad = () => {
	if (!__EVERROOM_WORLD__) error(404, 'Not Found');
};
