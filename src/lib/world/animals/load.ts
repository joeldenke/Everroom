// Each animal is meshed once per visit, in a worker where the browser has one, and kept for the rest of the visit.
import type { Animal } from '../look';
import { buildAnimal, type AnimalModel } from './model';
import type { AnimalReply, AnimalRequest } from './worker';

const cache = new Map<string, Promise<AnimalModel>>();
let worker: Worker | null | undefined;
const waiting = new Map<number, { resolve: (m: AnimalModel) => void; reject: (e: unknown) => void }>();
let nextId = 0;

function startWorker(): Worker | null {
	try {
		const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
		w.addEventListener('message', (e: MessageEvent<AnimalReply>) => {
			waiting.get(e.data.id)?.resolve(e.data.model);
			waiting.delete(e.data.id);
		});
		w.addEventListener('error', (e) => {
			for (const p of waiting.values()) p.reject(e);
			waiting.clear();
			worker = null;
		});
		return w;
	} catch {
		return null;
	}
}

function viaWorker(animal: Animal, coarse: boolean): Promise<AnimalModel> {
	if (worker === undefined) worker = typeof Worker === 'function' ? startWorker() : null;
	const w = worker;
	if (!w) return Promise.reject(new Error('no worker'));
	return new Promise((resolve, reject) => {
		const id = nextId++;
		waiting.set(id, { resolve, reject });
		const request: AnimalRequest = { id, animal, coarse };
		w.postMessage(request);
	});
}

/**
 * The animal's meshes; falls back to meshing on the page where workers are not available. `coarse` is the lighter
 * mesh that the other guests in a room are drawn with.
 */
export function loadAnimal(animal: Animal, coarse = false): Promise<AnimalModel> {
	const key = `${animal}|${String(coarse)}`;
	let model = cache.get(key);
	if (!model) {
		model = viaWorker(animal, coarse).catch(() => buildAnimal(animal, coarse));
		cache.set(key, model);
	}
	return model;
}
