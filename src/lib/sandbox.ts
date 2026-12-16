// Whether this build includes the world (/cafe and Step inside). While the world is being built it lives only in
// the sandbox, never on everroom.se (ADR 0008): on in branch previews, which Workers Builds marks with
// CLOUDFLARE_PREVIEW_BUILD (ADR 0003), and when EVERROOM_WORLD asks for it; off everywhere else, so production is
// safe by default. EVERROOM_WORLD=0 turns it off even in a preview.

export function worldIsOn(env: Readonly<Record<string, string | undefined>>): boolean {
	if (env.EVERROOM_WORLD !== undefined) return env.EVERROOM_WORLD === '1';
	return env.CLOUDFLARE_PREVIEW_BUILD === 'true';
}

/**
 * Whether the home page should step straight into the world: only at the sandbox's own address, where the owner
 * tries the world (the owner's call, 2026-12-16). PR previews keep the home page, so its own work can be seen there.
 */
export function opensInWorld(hostname: string): boolean {
	return hostname.startsWith('sandbox-');
}
