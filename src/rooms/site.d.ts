/** The site's Worker as the SvelteKit adapter writes it; scripts/rooms-worker.mjs puts the rooms in front of it. */
declare const site: Required<Pick<ExportedHandler, 'fetch'>>;
export default site;
