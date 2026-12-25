// The words for the places on the map and the signs over the roofs.
import { m } from '#lib/paraglide/messages.js';
import type { LandmarkId } from './townplan.js';

const NAMES: Record<LandmarkId, () => string> = {
	cafe: m.landmark_cafe,
	hall: m.landmark_hall,
	news: m.landmark_news,
	fountain: m.landmark_fountain,
	terrace: m.landmark_terrace,
	quay: m.landmark_quay,
	forest: m.landmark_forest,
};
export const landmarkName = (id: LandmarkId): string => NAMES[id]();
