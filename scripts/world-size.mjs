// Fails the build if the world's code (what /cafe loads when the guest steps inside: world.ts, the character
// picker's preview.ts, everything they import or load later (the town and the café), three.js included, and the
// worker that meshes the animals) is over
// the phone budget of ADR 0007: about 250 KB compressed.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const BUDGET = 250 * 1024;
const ENTRIES = ['src/lib/world/world.ts', 'src/lib/world/preview.ts'];
const dir = '.svelte-kit/output/client';
/** @type {unknown} */
const raw = JSON.parse(readFileSync(`${dir}/.vite/manifest.json`, 'utf8'));
/** @param {unknown} v @returns {v is Record<string, { file: string; imports?: string[]; dynamicImports?: string[] } | undefined>} */
const isManifest = (v) => typeof v === 'object' && v !== null;
if (!isManifest(raw)) throw new Error('world-size: no Vite manifest');
const manifest = raw;

for (const entry of ENTRIES)
	if (!manifest[entry]) {
		console.error(`world-size: ${entry} is not a chunk of its own; is it still imported lazily?`);
		process.exit(1);
	}
/** @type {Set<string>} */
const seen = new Set();
let total = 0;
/** @param {string} key */
const visit = (key) => {
	if (seen.has(key)) return;
	seen.add(key);
	const chunk = manifest[key];
	if (!chunk) return;
	total += gzipSync(readFileSync(`${dir}/${chunk.file}`), { level: 9 }).length;
	// the places (town, café) are loaded on their own when the guest goes there; all of them count
	for (const k of [...(chunk.imports ?? []), ...(chunk.dynamicImports ?? [])]) visit(k);
};
for (const entry of ENTRIES) visit(entry);
// workers are emitted as chunks of their own, imported by no one
for (const [key, chunk] of Object.entries(manifest)) if (chunk?.file.includes('/workers/')) visit(key);
/** @param {number} n */
const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
if (total > BUDGET) {
	console.error(`world-size: the world's code is ${kb(total)} gzip, over the budget of ${kb(BUDGET)} (ADR 0007).`);
	process.exit(1);
}
console.log(`world-size: ${kb(total)} gzip of ${kb(BUDGET)} (${String(seen.size)} chunks)`);
