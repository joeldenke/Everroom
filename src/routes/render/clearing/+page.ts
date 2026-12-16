import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';

// Only for `npm run render:clearing`: draws the café in the clearing once so the script can save it as pictures
// (ADR 0007). Never prerendered, never on everroom.se (ADR 0008).
export const prerender = false;
export const ssr = false;

export const load: PageLoad = () => {
	if (!__EVERROOM_WORLD__) error(404, 'Not Found');
};
