/** Path data for the drawn café scene: spruces and ferns as engraved shapes, not stock triangles. */

const r = (n: number): string => n.toFixed(1);

/** A spruce of drooping tiers; `x` is the trunk, `base` the ground line. */
export function spruce(x: number, base: number, height: number, width: number, tiers = 6): string {
	const top = base - height;
	const parts: string[] = [];
	for (let i = 0; i < tiers; i++) {
		const t = (i + 1) / tiers;
		const tierTop = top + height * 0.82 * (i / tiers) - (i === 0 ? 0 : height * 0.06);
		const tierBottom = top + height * 0.9 * t;
		const half = (width / 2) * (0.3 + 0.7 * t);
		const droop = (tierBottom - tierTop) * 0.22;
		parts.push(
			`M${r(x)} ${r(tierTop)}` +
				`C${r(x - half * 0.25)} ${r(tierTop + (tierBottom - tierTop) * 0.45)} ${r(x - half * 0.75)} ${r(tierBottom - droop)} ${r(x - half)} ${r(tierBottom)}` +
				`Q${r(x - half * 0.55)} ${r(tierBottom - droop * 0.9)} ${r(x - half * 0.3)} ${r(tierBottom - droop * 0.2)}` +
				`Q${r(x)} ${r(tierBottom - droop * 1.1)} ${r(x + half * 0.3)} ${r(tierBottom - droop * 0.2)}` +
				`Q${r(x + half * 0.55)} ${r(tierBottom - droop * 0.9)} ${r(x + half)} ${r(tierBottom)}` +
				`C${r(x + half * 0.75)} ${r(tierBottom - droop)} ${r(x + half * 0.25)} ${r(tierTop + (tierBottom - tierTop) * 0.45)} ${r(x)} ${r(tierTop)}Z`,
		);
	}
	parts.push(`M${r(x - 2)} ${r(base)}V${r(base - height * 0.12)}H${r(x + 2)}V${r(base)}Z`);
	return parts.join('');
}

/** A fern frond rising from (x, y), leaning by `lean` (negative leans left); leaflets shrink towards the tip. */
export function fern(
	x: number,
	y: number,
	length: number,
	lean: number,
	leaflets = 11,
): { stem: string; leaves: string } {
	const tipX = x + lean;
	const tipY = y - length;
	const ctrlX = x + lean * 0.15;
	const ctrlY = y - length * 0.65;
	const at = (t: number): [number, number] => {
		const u = 1 - t;
		return [u * u * x + 2 * u * t * ctrlX + t * t * tipX, u * u * y + 2 * u * t * ctrlY + t * t * tipY];
	};
	const leaves: string[] = [];
	for (let i = 1; i <= leaflets; i++) {
		const t = i / (leaflets + 1);
		const [px, py] = at(t);
		const [qx, qy] = at(Math.min(1, t + 0.02));
		const angle = Math.atan2(qy - py, qx - px);
		const size = length * 0.27 * (1 - t * 0.8);
		for (const side of [-1, 1]) {
			const a = angle + side * (Math.PI / 2.6);
			const ex = px + Math.cos(a) * size;
			const ey = py + Math.sin(a) * size;
			// The leaflet bulges to both sides of its own midrib, like a pinna.
			const nx = -Math.sin(a) * size * 0.32;
			const ny = Math.cos(a) * size * 0.32;
			const mx = (px + ex) / 2;
			const my = (py + ey) / 2;
			leaves.push(
				`M${r(px)} ${r(py)}Q${r(mx + nx)} ${r(my + ny)} ${r(ex)} ${r(ey)}` +
					`Q${r(mx - nx)} ${r(my - ny)} ${r(px)} ${r(py)}Z`,
			);
		}
	}
	return {
		stem: `M${r(x)} ${r(y)}Q${r(ctrlX)} ${r(ctrlY)} ${r(tipX)} ${r(tipY)}`,
		leaves: leaves.join(''),
	};
}
