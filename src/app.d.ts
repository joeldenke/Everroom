// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	/** Whether this build includes the world (/cafe, Step inside): the sandbox and branch previews only (ADR 0008). */
	const __EVERROOM_WORLD__: boolean;

	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
