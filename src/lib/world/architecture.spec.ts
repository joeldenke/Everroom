import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// ADR 0004: walking, seats, camera and the rest of the world's logic are pure TypeScript, tested without WebGL;
// only the drawing (cafe/, figures.ts) and the glue that mounts it (world.ts) may touch three.js.
const DRAWING = new Set(['world.ts', 'figures.ts']);

it("keeps the world's logic free of three.js", () => {
	const dir = new URL('.', import.meta.url);
	const logic = readdirSync(dir).filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts') && !DRAWING.has(f));
	expect(logic.length).toBeGreaterThan(5);
	for (const file of logic) {
		const source = readFileSync(new URL(file, dir), 'utf8');
		expect(source, file).not.toMatch(/from ['"](three|\.\/cafe\/|\.\/figures)/);
	}
});
