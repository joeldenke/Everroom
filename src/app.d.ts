// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	/** Whether this build includes the world (/town, /cafe, /hall, Step inside): the sandbox and branch previews only (ADR 0008). */
	const __EVERROOM_WORLD__: boolean;

	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		interface PageState {
			/** The house the guest has just stepped out of, so in the town it stands on its steps. */
			cameFrom?: import('./lib/world/townplan.js').OpenHouse;
			/** The place on the map in a house that the guest is on its way to. */
			goTo?: import('./lib/world/townplan.js').LandmarkId | undefined;
		}
		// interface Platform {}
	}
}

export {};
