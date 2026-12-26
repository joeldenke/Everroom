import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// ADR 0004: walking, seats, camera and the rest of the world's logic are pure TypeScript, tested without WebGL;
// only the drawing (cafe/, town/, hall/, figures.ts, others.ts, cards.ts, the picker's preview.ts) and the glue that mounts it (world.ts) may touch
// three.js. The animals are meshed in animals/ without it, so the same code runs in a worker and in Node.
const DRAWING = new Set(['world.ts', 'figures.ts', 'preview.ts', 'others.ts', 'cards.ts']);

it("keeps the world's logic free of three.js", () => {
	const logic = (dir: URL) =>
		readdirSync(dir)
			.filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts') && !DRAWING.has(f))
			.map((f) => new URL(f, dir));
	const files = [...logic(new URL('.', import.meta.url)), ...logic(new URL('./animals/', import.meta.url))];
	expect(files.length).toBeGreaterThan(10);
	for (const file of files) {
		const source = readFileSync(file, 'utf8');
		expect(source, file.pathname).not.toMatch(/from ['"](three|\.\.?\/(cafe|town|hall)\/|\.\.?\/figures)/);
	}
});
