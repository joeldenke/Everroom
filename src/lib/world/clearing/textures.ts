// Canvas-painted textures for the clearing: lawn, gravel, birch bark and the lit rooms seen through the windows.
// All painted from the seeded random of the kit, so every render is the same.
import * as THREE from 'three';
import { rnd, rr } from '../cafe/kit';

function canvas2d(w: number, h: number): { c: HTMLCanvasElement; g: CanvasRenderingContext2D } {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	const g = c.getContext('2d');
	if (!g) throw new Error('no 2D canvas');
	return { c, g };
}

function texture(c: HTMLCanvasElement, repeat: boolean, color = true): THREE.CanvasTexture {
	const t = new THREE.CanvasTexture(c);
	if (color) t.colorSpace = THREE.SRGBColorSpace;
	if (repeat) {
		t.wrapS = THREE.RepeatWrapping;
		t.wrapT = THREE.RepeatWrapping;
	}
	t.anisotropy = 8;
	return t;
}

const hsl = (h: number, s: number, l: number, a = 1): string =>
	`hsla(${h.toFixed(1)}, ${(s * 100).toFixed(1)}%, ${(l * 100).toFixed(1)}%, ${a.toFixed(3)})`;

/** Draws `fn` at x, y and at its wrapped copies, so the texture tiles without seams. */
function wrapped(size: number, x: number, y: number, r: number, fn: (x: number, y: number) => void): void {
	for (const dx of [-size, 0, size])
		for (const dy of [-size, 0, size]) {
			const px = x + dx;
			const py = y + dy;
			if (px > -r && px < size + r && py > -r && py < size + r) fn(px, py);
		}
}

/** Mown lawn with clover and moss: short blade strokes over a mottled ground, tiling. */
export function lawnTexture(): THREE.CanvasTexture {
	const S = 512;
	const { c, g } = canvas2d(S, S);
	g.fillStyle = hsl(85, 0.32, 0.22);
	g.fillRect(0, 0, S, S);
	for (let i = 0; i < 260; i++) {
		const x = rnd() * S;
		const y = rnd() * S;
		const r = rr(10, 46);
		const col = hsl(rr(70, 100), rr(0.25, 0.45), rr(0.15, 0.3), 0.25);
		wrapped(S, x, y, r, (px, py) => {
			g.fillStyle = col;
			g.beginPath();
			g.arc(px, py, r, 0, Math.PI * 2);
			g.fill();
		});
	}
	g.lineCap = 'round';
	for (let i = 0; i < 26000; i++) {
		const x = rnd() * S;
		const y = rnd() * S;
		const len = rr(3, 9);
		const a = -Math.PI / 2 + rr(-0.6, 0.6);
		const col = hsl(rr(68, 105), rr(0.3, 0.6), rr(0.14, 0.42), rr(0.5, 0.9));
		wrapped(S, x, y, len, (px, py) => {
			g.strokeStyle = col;
			g.lineWidth = rr(0.8, 1.6);
			g.beginPath();
			g.moveTo(px, py);
			g.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len);
			g.stroke();
		});
	}
	return texture(c, true);
}

/** Raked gravel: small rounded stones in greys and ochres, each with a soft shadow and a light top. */
export function gravelTexture(): THREE.CanvasTexture {
	const S = 512;
	const { c, g } = canvas2d(S, S);
	g.fillStyle = '#6f675b';
	g.fillRect(0, 0, S, S);
	for (let i = 0; i < 5200; i++) {
		const x = rnd() * S;
		const y = rnd() * S;
		const r = rr(1.6, 5.2);
		const rot = rnd() * Math.PI;
		const asp = rr(0.6, 1);
		const l = rr(0.4, 0.78);
		const hue = rnd() < 0.7 ? rr(30, 45) : rr(200, 220);
		const sat = hue > 100 ? rr(0.02, 0.08) : rr(0.08, 0.22);
		wrapped(S, x, y, r + 2, (px, py) => {
			g.fillStyle = 'rgba(30, 24, 18, 0.45)';
			g.beginPath();
			g.ellipse(px + 0.8, py + 1.1, r * 1.1, r * asp * 1.1, rot, 0, Math.PI * 2);
			g.fill();
			g.fillStyle = hsl(hue, sat, l);
			g.beginPath();
			g.ellipse(px, py, r, r * asp, rot, 0, Math.PI * 2);
			g.fill();
			g.fillStyle = hsl(hue, sat * 0.6, Math.min(0.92, l + 0.14), 0.7);
			g.beginPath();
			g.ellipse(px - r * 0.25, py - r * 0.3, r * 0.45, r * asp * 0.4, rot, 0, Math.PI * 2);
			g.fill();
		});
	}
	return texture(c, true);
}

/** Birch bark around a trunk (u around, v up): chalk white with dark lenticels and black patches low down. */
export function birchTexture(): THREE.CanvasTexture {
	const W = 256;
	const H = 2048;
	const { c, g } = canvas2d(W, H);
	g.fillStyle = '#e4dfd3';
	g.fillRect(0, 0, W, H);
	for (let i = 0; i < 160; i++) {
		g.fillStyle = hsl(rr(30, 45), rr(0.05, 0.15), rr(0.75, 0.9), 0.5);
		g.fillRect(rnd() * W, rnd() * H, rr(20, 80), rr(2, 8));
	}
	for (let i = 0; i < 520; i++) {
		const x = rnd() * W;
		const y = rnd() * H;
		const low = 1 - y / H;
		g.fillStyle = hsl(20, 0.1, rr(0.08, 0.2), rr(0.6, 0.95));
		const w = rr(6, 34) * (0.6 + low);
		const h = rr(1, 3.5) * (0.6 + low * 1.5);
		wrapped(W, x, y, w, (px) => {
			g.fillRect(px - w / 2, y, w, h);
		});
	}
	// black, cracked bark near the foot
	for (let i = 0; i < 90; i++) {
		const y = H - Math.pow(rnd(), 2) * H * 0.3;
		const x = rnd() * W;
		g.fillStyle = hsl(20, 0.12, rr(0.05, 0.14), 0.9);
		g.beginPath();
		g.ellipse(x, y, rr(10, 40), rr(6, 30), 0, 0, Math.PI * 2);
		g.fill();
	}
	return texture(c, true);
}

/**
 * A lit room as seen through a window (512 × 640, upright): papered walls under a warm lamp, a picture, a dresser and
 * linen curtains drawn to the sides. `v` picks the furnishing, `lit` how much of it the lamp reaches.
 */
export function roomTexture(v: number, lit: number): THREE.CanvasTexture {
	const W = 512;
	const H = 640;
	const { c, g } = canvas2d(W, H);
	const lampX = W * (0.3 + 0.4 * ((v * 0.37) % 1));
	const lampY = H * 0.36;
	// wallpaper with a faint stripe
	const wall = [
		['#c49a62', '#7a5232'],
		['#b9a07a', '#6d5638'],
		['#c58f6a', '#7c4a32'],
		['#a8a27c', '#5f5a3e'],
	][v % 4] ?? ['#c49a62', '#7a5232'];
	const grd = g.createRadialGradient(lampX, lampY, 10, lampX, lampY, W * 0.85);
	grd.addColorStop(0, '#fff1cf');
	grd.addColorStop(0.18, wall[0] ?? '#c49a62');
	grd.addColorStop(1, wall[1] ?? '#7a5232');
	g.fillStyle = grd;
	g.fillRect(0, 0, W, H);
	g.globalAlpha = 0.08;
	for (let x = 0; x < W; x += 18) {
		g.fillStyle = '#3a2412';
		g.fillRect(x, 0, 6, H);
	}
	g.globalAlpha = 1;
	// ceiling shadow and the lamp's pool
	const top = g.createLinearGradient(0, 0, 0, H * 0.25);
	top.addColorStop(0, 'rgba(40, 22, 10, 0.55)');
	top.addColorStop(1, 'rgba(40, 22, 10, 0)');
	g.fillStyle = top;
	g.fillRect(0, 0, W, H * 0.25);
	// a framed picture or a mirror
	if (v % 2 === 0) {
		const px = W * rr(0.18, 0.55);
		const py = H * 0.2;
		g.fillStyle = '#4a2c16';
		g.fillRect(px, py, 120, 90);
		g.fillStyle = hsl(rr(60, 110), 0.25, 0.4);
		g.fillRect(px + 10, py + 10, 100, 70);
		g.fillStyle = hsl(40, 0.4, 0.62, 0.6);
		g.fillRect(px + 10, py + 10, 100, 28);
	}
	// a table lamp with a pleated shade
	g.fillStyle = '#3d2614';
	g.fillRect(lampX - 4, lampY + 30, 8, 70);
	const shade = g.createLinearGradient(0, lampY - 30, 0, lampY + 32);
	shade.addColorStop(0, '#fff6dc');
	shade.addColorStop(1, '#ffd58a');
	g.fillStyle = shade;
	g.beginPath();
	g.moveTo(lampX - 34, lampY + 32);
	g.lineTo(lampX + 34, lampY + 32);
	g.lineTo(lampX + 20, lampY - 26);
	g.lineTo(lampX - 20, lampY - 26);
	g.closePath();
	g.fill();
	// the dresser or sofa back below the sill line
	g.fillStyle = v % 3 === 0 ? '#3a2214' : '#4a2a20';
	g.fillRect(W * 0.08, H * 0.6, W * 0.84, H * 0.4);
	g.fillStyle = 'rgba(255, 220, 160, 0.25)';
	g.fillRect(W * 0.08, H * 0.6, W * 0.84, 6);
	// linen curtains to both sides, with folds
	for (const side of [0, 1]) {
		const x0 = side === 0 ? 0 : W * 0.78;
		for (let f = 0; f < 6; f++) {
			const x = x0 + (f * W * 0.22) / 6;
			const fold = g.createLinearGradient(x, 0, x + (W * 0.22) / 6, 0);
			fold.addColorStop(0, 'rgba(245, 230, 200, 0.92)');
			fold.addColorStop(0.5, 'rgba(255, 244, 222, 0.96)');
			fold.addColorStop(1, 'rgba(190, 160, 120, 0.92)');
			g.fillStyle = fold;
			g.fillRect(x, 0, (W * 0.22) / 6 + 1, H);
		}
	}
	// a valance across the top
	g.fillStyle = 'rgba(250, 238, 214, 0.95)';
	g.beginPath();
	g.moveTo(0, 0);
	g.lineTo(W, 0);
	for (let x = W; x >= 0; x -= 32) g.quadraticCurveTo(x - 16, H * 0.1, x - 32, H * 0.07);
	g.closePath();
	g.fill();
	// how much of it the lamp reaches
	g.fillStyle = `rgba(20, 10, 4, ${(1 - lit).toFixed(3)})`;
	g.fillRect(0, 0, W, H);
	return texture(c, false);
}
