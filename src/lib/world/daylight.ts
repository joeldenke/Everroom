// Day or evening in the café, by the guest's own clock (docs/specs/world.md).

export type LightPreset = 'evening' | 'day';

/** Day from 07:00 until 18:00 local time; the lamp-lit evening the rest of the time. */
export function lightAt(now: Date): LightPreset {
	const h = now.getHours();
	return h >= 7 && h < 18 ? 'day' : 'evening';
}
