// Quality levels for the café (ADR 0007): Auto starts at a pixel ratio of 1.5 on touch screens (2 elsewhere) and
// steps along a ladder by the median frame time while something moves; Low, Medium and High hold a level.
// Wood and plaster grain only on the higher levels.

export type QualityMode = 'auto' | 'high' | 'medium' | 'low';

export interface Quality {
	readonly mode: QualityMode;
	readonly dpr: number;
	readonly ladder: readonly number[];
	readonly rung: number;
	/** Frame times (ms) since the last judgement. */
	readonly samples: readonly number[];
}

const RUNGS = [2, 1.5, 1.25, 1, 0.75];
const JUDGE_EVERY = 45;

export function startQuality(devicePixelRatio: number, touch: boolean, mode: QualityMode = 'auto'): Quality {
	const dpr = devicePixelRatio > 0 ? devicePixelRatio : 1;
	const ladder = RUNGS.filter((r, i) => r <= Math.max(dpr, 1) || r === 1 || i === RUNGS.length - 1);
	const start = touch ? Math.min(dpr, 1.5) : Math.min(dpr, 2);
	let rung = ladder.findIndex((r) => r <= start);
	if (rung < 0) rung = ladder.length - 2;
	return { mode, dpr, ladder, rung, samples: [] };
}

export function pixelRatio(q: Quality): number {
	switch (q.mode) {
		case 'high':
			return Math.min(q.dpr, 2);
		case 'medium':
			return Math.min(q.dpr, 1.5);
		case 'low':
			return 1;
		case 'auto':
			return q.ladder[q.rung] ?? 1;
	}
}

export function grainOn(q: Quality): boolean {
	return q.mode === 'high' || pixelRatio(q) >= 1.5;
}

export function choose(q: Quality, mode: QualityMode): Quality {
	return { ...q, mode, samples: [] };
}

/** Records the time between two frames drawn back to back while something moved. */
export function recordFrame(q: Quality, ms: number): Quality {
	if (q.mode !== 'auto') return q;
	const samples = [...q.samples, ms];
	if (samples.length < JUDGE_EVERY) return { ...q, samples };
	samples.sort((a, b) => a - b);
	const fps = 1000 / samples[samples.length >> 1];
	let rung = q.rung;
	if (fps < 45 && rung < q.ladder.length - 1) rung++;
	else if (fps > 58 && rung > 0 && q.ladder[rung - 1] <= Math.min(q.dpr, 2)) rung--;
	return { ...q, rung, samples: [] };
}
