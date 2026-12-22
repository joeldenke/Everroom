// Paths across a ground (the café floor, the town square): a grid of walkable cells kept clear of furniture and
// houses by the guest's radius, A* through it, then the corners pulled straight so the guest walks in lines.
import { CAFE_GROUND, type Ground } from './ground.js';
import { GUEST_RADIUS, type Footprint, type Seat } from './layout.js';

export interface Point {
	readonly x: number;
	readonly z: number;
}

function distanceOutside(f: Footprint, p: Point): number {
	if (f.shape === 'circle') return Math.hypot(p.x - f.x, p.z - f.z) - f.r;
	const c = Math.cos(f.ry);
	const s = Math.sin(f.ry);
	const dx = p.x - f.x;
	const dz = p.z - f.z;
	// into the piece's own frame (inverse of a rotation about y)
	const lx = c * dx - s * dz;
	const lz = s * dx + c * dz;
	const ox = Math.abs(lx) - f.w / 2;
	const oz = Math.abs(lz) - f.d / 2;
	return Math.hypot(Math.max(ox, 0), Math.max(oz, 0)) + Math.min(Math.max(ox, oz), 0);
}

/** Whether a guest can stand here: on the floor and clear of every footprint. */
export function isWalkable(p: Point, ground: Ground = CAFE_GROUND, radius = GUEST_RADIUS): boolean {
	const { floor } = ground;
	if (p.x < floor.minX + radius || p.x > floor.maxX - radius) return false;
	if (p.z < floor.minZ + radius || p.z > floor.maxZ - radius) return false;
	return ground.footprints.every((f) => distanceOutside(f, p) >= radius);
}

interface Grid {
	readonly ground: Ground;
	readonly cols: number;
	readonly rows: number;
	readonly open: Uint8Array;
}

const grids = new WeakMap<Ground, Grid>();

function gridFor(ground: Ground): Grid {
	const cached = grids.get(ground);
	if (cached) return cached;
	const { floor, cell } = ground;
	const cols = Math.floor((floor.maxX - floor.minX) / cell) + 1;
	const rows = Math.floor((floor.maxZ - floor.minZ) / cell) + 1;
	const open = new Uint8Array(cols * rows);
	const grid = { ground, cols, rows, open };
	const bare: Ground = { ...ground, footprints: [] };
	for (let r = 0; r < rows; r++)
		for (let c = 0; c < cols; c++) open[r * cols + c] = isWalkable(centre(grid, c, r), bare) ? 1 : 0;
	// each footprint closes only cells near it, so a town of a hundred pieces costs little more than an empty one
	for (const f of ground.footprints) {
		const reach = (f.shape === 'circle' ? f.r : Math.hypot(f.w, f.d) / 2) + GUEST_RADIUS;
		const from = (v: number, min: number): number => Math.max(0, Math.floor((v - reach - min) / cell));
		const to = (v: number, min: number, n: number): number => Math.min(n - 1, Math.ceil((v + reach - min) / cell));
		for (let r = from(f.z, floor.minZ); r <= to(f.z, floor.minZ, rows); r++)
			for (let c = from(f.x, floor.minX); c <= to(f.x, floor.minX, cols); c++)
				if (open[r * cols + c] && distanceOutside(f, centre(grid, c, r)) < GUEST_RADIUS) open[r * cols + c] = 0;
	}
	grids.set(ground, grid);
	return grid;
}

const centre = (grid: Grid, c: number, r: number): Point => ({
	x: grid.ground.floor.minX + c * grid.ground.cell,
	z: grid.ground.floor.minZ + r * grid.ground.cell,
});

function nearestOpen(grid: Grid, p: Point, within: Uint8Array = grid.open): number {
	let best = -1;
	let bestD = Infinity;
	for (let i = 0; i < grid.open.length; i++) {
		if (!within[i]) continue;
		const q = centre(grid, i % grid.cols, Math.floor(i / grid.cols));
		const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
		if (d < bestD) {
			bestD = d;
			best = i;
		}
	}
	return best;
}

/** The cells a guest standing in `start` can walk to (its floor area, not pockets cut off behind furniture). */
function reachable(grid: Grid, start: number): Uint8Array {
	const seen = new Uint8Array(grid.open.length);
	const queue = [start];
	seen[start] = 1;
	while (queue.length > 0) {
		const cur = queue.pop() ?? start;
		const c = cur % grid.cols;
		const r = Math.floor(cur / grid.cols);
		for (const [dc, dr] of [
			[1, 0],
			[-1, 0],
			[0, 1],
			[0, -1],
		] as const) {
			const nc = c + dc;
			const nr = r + dr;
			if (nc < 0 || nr < 0 || nc >= grid.cols || nr >= grid.rows) continue;
			const n = nr * grid.cols + nc;
			if (grid.open[n] && !seen[n]) {
				seen[n] = 1;
				queue.push(n);
			}
		}
	}
	return seen;
}

/** Whether the straight line from a to b stays on walkable floor. */
export function isClearLine(a: Point, b: Point, ground: Ground = CAFE_GROUND): boolean {
	const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (ground.cell / 2));
	for (let i = 0; i <= steps; i++) {
		const t = steps === 0 ? 0 : i / steps;
		if (!isWalkable({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, ground)) return false;
	}
	return true;
}

function astar(grid: Grid, start: number, goal: number): number[] {
	const { cols } = grid;
	const g = new Float64Array(grid.open.length).fill(Infinity);
	const from = new Int32Array(grid.open.length).fill(-1);
	const closed = new Uint8Array(grid.open.length);
	const gc = goal % cols;
	const gr = Math.floor(goal / cols);
	const h = (i: number): number => Math.hypot((i % cols) - gc, Math.floor(i / cols) - gr);
	// a binary heap of [f, cell]
	const heap: [number, number][] = [[h(start), start]];
	const push = (item: [number, number]): void => {
		heap.push(item);
		let i = heap.length - 1;
		while (i > 0) {
			const p = (i - 1) >> 1;
			if (heap[p][0] <= heap[i][0]) break;
			[heap[p], heap[i]] = [heap[i], heap[p]];
			i = p;
		}
	};
	const pop = (): [number, number] | undefined => {
		const top = heap[0];
		const last = heap.pop();
		if (heap.length > 0 && last) {
			heap[0] = last;
			let i = 0;
			for (;;) {
				const l = 2 * i + 1;
				const r = l + 1;
				let m = i;
				if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
				if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
				if (m === i) break;
				[heap[m], heap[i]] = [heap[i], heap[m]];
				i = m;
			}
		}
		return top;
	};
	g[start] = 0;
	for (let item = pop(); item; item = pop()) {
		const cur = item[1];
		if (cur === goal) break;
		if (closed[cur]) continue;
		closed[cur] = 1;
		const c = cur % cols;
		const r = Math.floor(cur / cols);
		for (let dr = -1; dr <= 1; dr++)
			for (let dc = -1; dc <= 1; dc++) {
				if (!dr && !dc) continue;
				const nc = c + dc;
				const nr = r + dr;
				if (nc < 0 || nr < 0 || nc >= cols || nr >= grid.rows) continue;
				const n = nr * cols + nc;
				if (!grid.open[n] || closed[n]) continue;
				// no cutting corners past furniture
				if (dr && dc && (!grid.open[r * cols + nc] || !grid.open[nr * cols + c])) continue;
				const cost = g[cur] + (dr && dc ? Math.SQRT2 : 1);
				if (cost < g[n]) {
					g[n] = cost;
					from[n] = cur;
					push([cost + h(n), n]);
				}
			}
	}
	if (start !== goal && from[goal] < 0) return [];
	const cells = [goal];
	while (cells[0] !== start) cells.unshift(from[cells[0]]);
	return cells;
}

/**
 * A walkable path from `from` to `to`, as corner points ending at the target, or at the nearest floor a guest can
 * reach when the target is inside furniture. Empty when there is no way there.
 */
export function findPath(from: Point, to: Point, ground: Ground = CAFE_GROUND): Point[] {
	const grid = gridFor(ground);
	const { floor, cell } = ground;
	const startCell = nearestOpen(grid, from);
	if (startCell < 0) return [];
	const area = reachable(grid, startCell);
	const goalCell = nearestOpen(grid, to, area);
	if (goalCell < 0) return [];
	const toCell = Math.round((to.z - floor.minZ) / cell) * grid.cols + Math.round((to.x - floor.minX) / cell);
	const end =
		isWalkable(to, ground) && area[toCell]
			? to
			: centre(grid, goalCell % grid.cols, Math.floor(goalCell / grid.cols));
	if (isWalkable(from, ground) && isClearLine(from, end, ground)) return [from, end];
	const cells = astar(grid, startCell, goalCell);
	if (cells.length === 0) return [];
	const raw: Point[] = [
		from,
		...cells.slice(1, -1).map((i) => centre(grid, i % grid.cols, Math.floor(i / grid.cols))),
		end,
	];
	// pull the string: keep only the corners a straight line cannot skip
	const path: Point[] = [raw[0]];
	let anchor = 0;
	while (anchor < raw.length - 1) {
		let next = raw.length - 1;
		while (next > anchor + 1 && !isClearLine(raw[anchor], raw[next], ground)) next--;
		path.push(raw[next]);
		anchor = next;
	}
	return path;
}

const withoutSeat = new WeakMap<Ground, Map<string, Ground>>();

/** The ground as a guest heading for this seat sees it: the seat's own chair or stool is no obstacle. */
export function groundToSeat(ground: Ground, seat: Seat): Ground {
	let bySeat = withoutSeat.get(ground);
	if (!bySeat) {
		bySeat = new Map();
		withoutSeat.set(ground, bySeat);
	}
	let open = bySeat.get(seat.id);
	if (!open) {
		const footprints: readonly Footprint[] = ground.footprints.filter(
			(f) => f.shape !== 'circle' || f.seat !== seat.id,
		);
		// a bench has no chair to step into: the ground, and the grid already made for it, stay the same
		open = footprints.length === ground.footprints.length ? ground : { ...ground, footprints };
		bySeat.set(seat.id, open);
	}
	return open;
}

/**
 * The path to a seat: the guest may step into the seat's own chair or stool (the sit-down takes it from there), so
 * the path ends beside it even when the chair is tucked against a wall.
 */
export function pathToSeat(from: Point, seat: Seat, ground: Ground = CAFE_GROUND): Point[] {
	return findPath(from, seat, groundToSeat(ground, seat));
}
