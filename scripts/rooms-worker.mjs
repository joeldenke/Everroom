// After the site is built: puts the rooms (src/rooms/) in the Worker the SvelteKit adapter wrote, since the adapter
// has no way to export a Durable Object class (ADR 0005). The site's own entry becomes site.js and the rooms' entry
// index.js in front of it. Does nothing in builds without the world (ADR 0008).
import { existsSync, readFileSync, renameSync, statSync } from 'node:fs';
import { build } from 'vite';

const worker = '.cloudflare/output/v1/workers/default';
/** @type {unknown} */
const config = JSON.parse(readFileSync(`${worker}/worker.config.json`, 'utf8'));
const hasRooms = typeof config === 'object' && config !== null && 'exports' in config;
if (hasRooms) {
	const bundle = `${worker}/bundle`;
	if (!existsSync(`${bundle}/index.js`) || existsSync(`${bundle}/site.js`))
		throw new Error('rooms-worker: the adapter no longer writes the Worker as bundle/index.js');
	renameSync(`${bundle}/index.js`, `${bundle}/site.js`);
	await build({
		configFile: false,
		logLevel: 'warn',
		publicDir: false,
		build: {
			outDir: bundle,
			emptyOutDir: false,
			copyPublicDir: false,
			target: 'esnext',
			lib: { entry: 'src/rooms/worker.ts', formats: ['es'], fileName: () => 'index.js' },
			rolldownOptions: { external: ['cloudflare:workers', /\/site\.js$/] },
		},
	});
	console.log(`rooms-worker: ${(statSync(`${bundle}/index.js`).size / 1024).toFixed(0)} KB in front of the site`);
}
