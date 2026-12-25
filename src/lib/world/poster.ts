// How words are set on the placard and the notes: broken into lines, as large as the paper allows. The drawing
// (town/news.ts) brings the font's own measure, so this is tested without a canvas.

/** Breaks `text` between words into lines no wider than `width`; a longer word gets a line of its own. */
export function wrap(text: string, width: number, measure: (line: string) => number): string[] {
	const lines: string[] = [];
	let line = '';
	for (const word of text.split(/\s+/)) {
		const longer = line ? `${line} ${word}` : word;
		if (line && measure(longer) > width) {
			lines.push(line);
			line = word;
		} else line = longer;
	}
	if (line) lines.push(line);
	return lines;
}

export interface TextBox {
	readonly w: number;
	readonly h: number;
	/** The smallest and largest size to try, in pixels. */
	readonly min: number;
	readonly max: number;
	/** Line height as a share of the size. */
	readonly leading: number;
}

/** The largest size at which `text` fits in the box, and its lines there. */
export function fitText(
	text: string,
	box: TextBox,
	measure: (line: string, size: number) => number,
): { size: number; lines: string[] } {
	for (let size = box.max; ; size -= 2) {
		const at = Math.max(size, box.min);
		const lines = wrap(text, box.w, (line) => measure(line, at));
		const fits = lines.length * at * box.leading <= box.h && lines.every((line) => measure(line, at) <= box.w);
		if (fits || at === box.min) return { size: at, lines };
	}
}
