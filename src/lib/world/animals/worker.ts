// Meshes animals off the main thread, so choosing one never stalls the page (it takes a moment on a phone).
import type { Animal } from '../look';
import { buildAnimal, type AnimalModel } from './model';

export interface AnimalRequest {
	readonly id: number;
	readonly animal: Animal;
	readonly coarse: boolean;
}
export interface AnimalReply {
	readonly id: number;
	readonly model: AnimalModel;
}

addEventListener('message', (e: MessageEvent<AnimalRequest>) => {
	const model = buildAnimal(e.data.animal, e.data.coarse);
	const transfer = model.parts.flatMap((p) => [
		p.positions.buffer,
		p.normals.buffer,
		p.colors.buffer,
		p.indices.buffer,
	]);
	const reply: AnimalReply = { id: e.data.id, model };
	postMessage(reply, { transfer });
});
