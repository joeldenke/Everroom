// Fails the build if the world's code is over the phone budget (ADR 0007 with its addition
// of 2026-12-23): what a guest loads to step into one place (world.ts, the character picker's preview.ts, the place's own
// drawing, three.js and the worker that meshes the animals) is at most 250 KB compressed, and each part that loads
// later, when it is used, at most 30 KB on top.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const PLACE_BUDGET = 250 * 1024;
const LATER_BUDGET = 30 * 1024;
const FIRST = ['src/lib/world/world.ts', 'src/lib/world/preview.ts'];
const PLACES = ['src/lib/world/cafe/stage.ts', 'src/lib/world/town/stage.ts', 'src/lib/world/hall/stage.ts'];
/** Loaded by the page itself once the guest has stepped in. */
const LATER = [
	'src/lib/rooms/lazy.ts',
	'src/lib/world/ActionSheet.svelte',
	'src/lib/world/TownMap.svelte',
	'src/lib/world/NewsReader.svelte',
	'src/lib/games/vandtia/Vandtia.svelte',
	'src/lib/world/cards.ts',
	'src/lib/games/airhockey/AirHockey.svelte',
];
const dir = '.svelte-kit/output/client';
/** @type {unknown} */
const raw = JSON.parse(readFileSync(`${dir}/.vite/manifest.json`, 'utf8'));
/** @param {unknown} v @returns {v is Record<string, { file: string; css?: string[]; imports?: string[]; dynamicImports?: string[] } | undefined>} */
const isManifest = (v) => typeof v === 'object' && v !== null;
if (!isManifest(raw)) throw new Error('world-size: no Vite manifest');
const manifest = raw;

for (const entry of [...FIRST, ...PLACES, ...LATER])
	if (!manifest[entry]) {
		console.error(`world-size: ${entry} is not a chunk of its own; is it still imported lazily?`);
		process.exit(1);
	}
/** Everything that loads with these chunks. @param {string[]} entries */
const load = (entries) => {
	/** @type {Set<string>} */
	const seen = new Set();
	/** @param {string} key */
	const visit = (key) => {
		const chunk = manifest[key];
		if (seen.has(key) || !chunk) return;
		seen.add(key);
		for (const k of chunk.imports ?? []) visit(k);
	};
	for (const entry of entries) visit(entry);
	return seen;
};
/** @param {Iterable<string>} keys */
const size = (keys) => {
	let total = 0;
	for (const key of keys) {
		const chunk = manifest[key];
		for (const file of chunk ? [chunk.file, ...(chunk.css ?? [])] : [])
			total += gzipSync(readFileSync(`${dir}/${file}`), { level: 9 }).length;
	}
	return total;
};
/** @param {number} n */
const kb = (n) => `${(n / 1024).toFixed(0)} KB`;

// workers are emitted as chunks of their own, imported by no one
const workers = Object.keys(manifest).filter((key) => manifest[key]?.file.includes('/workers/'));
const page = load(['src/lib/world/World.svelte', ...Object.keys(manifest).filter((k) => k.startsWith('_World'))]);
const places = PLACES.map((place) => ({ name: place, keys: load([...FIRST, place, ...workers]) }));
/** @type {{ name: string; bytes: number; budget: number }[]} */
const sums = places.map(({ name, keys }) => ({ name, bytes: size(keys), budget: PLACE_BUDGET }));

// a new lazy import anywhere in the world is found here, so nothing slips past the budgets
const later = new Set(LATER);
for (const { keys } of places)
	for (const key of keys)
		for (const k of manifest[key]?.dynamicImports ?? [])
			if (!PLACES.includes(k) && !FIRST.includes(k)) later.add(k);
const known = new Set([...page, ...places.flatMap(({ keys }) => [...keys])]);
for (const name of later)
	sums.push({ name, bytes: size([...load([name])].filter((k) => !known.has(k))), budget: LATER_BUDGET });

for (const { name, bytes, budget } of sums) {
	const line = `world-size: ${name}: ${kb(bytes)} gzip of ${kb(budget)}`;
	if (bytes > budget) {
		console.error(`${line}: over the budget (ADR 0007).`);
		process.exitCode = 1;
	} else console.log(line);
}
