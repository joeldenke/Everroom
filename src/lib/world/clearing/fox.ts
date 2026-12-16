// The fox host in the clearing: Everroom's fox (src/lib/fox/scene.ts) standing on the gravel path a few metres in front
// of the porch steps, turned to the viewer with one arm raised in welcome, in fur and cloth that sit in the dusk light.
import * as THREE from 'three';
import { buildFox } from '../../fox/scene';
import { FOX_HOST_SCALE } from '../figures';
import { DOORSTEP } from './house';
import { PATH } from './nature';

// The home page's fox colours are bright for its own stage; under the clearing's real light they are toned down.
const ALBEDO = 0.8;
/** How far in front of the porch steps the fox stands, and how far left of the path's middle (metres). */
const AHEAD = 5;
const LEFT = 0.4;

/** Where the fox stands on the path: about AHEAD metres from the foot of the steps, a little left of the middle. */
export function foxSpot(): THREE.Vector3 {
	let best = PATH.getPointAt(1);
	for (let i = 0; i <= 200; i++) {
		const p = PATH.getPointAt(i / 200);
		if (Math.abs(p.z - DOORSTEP.z - AHEAD) < Math.abs(best.z - DOORSTEP.z - AHEAD)) best = p;
	}
	return new THREE.Vector3(best.x - LEFT, 0, best.z);
}

/** A soft round fall-off, drawn once on a canvas: white in the middle, clear at the rim. */
export function softDot(size = 128, power = 1.6): THREE.CanvasTexture {
	const canvas = document.createElement('canvas');
	canvas.width = size;
	canvas.height = size;
	const ctx = canvas.getContext('2d');
	if (ctx) {
		const img = ctx.createImageData(size, size);
		for (let y = 0; y < size; y++)
			for (let x = 0; x < size; x++) {
				const r = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
				const a = Math.pow(Math.max(0, 1 - r), power);
				const i = (y * size + x) * 4;
				img.data[i] = 255;
				img.data[i + 1] = 255;
				img.data[i + 2] = 255;
				img.data[i + 3] = Math.round(a * 255);
			}
		ctx.putImageData(img, 0, 0);
	}
	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.NoColorSpace;
	return tex;
}

/**
 * Builds the fox host at `spot`, turned towards `viewer`, waving. Returns the group (feet on the ground) with a soft
 * contact shadow under it.
 */
export function buildFoxHost(spot: THREE.Vector3, viewer: THREE.Vector3, groundAt: number): THREE.Group {
	const fox = buildFox(1);
	// welcome: the free arm raised high and a little forward, the head tilted towards the guest
	fox.waveArm.rotation.set(-0.25, 0, 2.55);
	fox.head.rotation.set(0.06, 0, -0.08);
	fox.tail.rotation.z = 0.25;
	for (const s of fox.steam) s.mesh.visible = false;

	const c = new THREE.Color();
	const tone = (m: THREE.MeshStandardMaterial): THREE.Material => {
		const fur = m.roughness >= 0.65;
		const cloth = m.roughness > 0.9;
		const out = new THREE.MeshPhysicalMaterial({
			color: c.copy(m.color).multiplyScalar(ALBEDO),
			vertexColors: m.vertexColors,
			// fur: rough, a soft sheen at grazing angles, little specular; eyes and nose keep their gloss
			roughness: fur ? 0.92 : Math.max(m.roughness, 0.3),
			specularIntensity: fur ? 0.25 : 0.7,
			sheen: fur ? 1 : 0,
			sheenColor: cloth ? new THREE.Color(0.25, 0.2, 0.18) : new THREE.Color(0.55, 0.38, 0.24),
			sheenRoughness: 0.55,
		});
		return out;
	};
	const cache = new Map<THREE.Material, THREE.Material>();
	fox.root.traverse((o) => {
		if (!(o instanceof THREE.Mesh)) return;
		const mesh = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
		const m = mesh.material;
		let next = cache.get(m);
		if (!next) {
			if (m instanceof THREE.MeshStandardMaterial) next = tone(m);
			else if (m instanceof THREE.MeshBasicMaterial && !m.transparent)
				next = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.85, 0.78) });
			else next = m;
			cache.set(m, next);
		}
		mesh.material = next;
		mesh.castShadow = next instanceof THREE.MeshPhysicalMaterial;
		mesh.receiveShadow = true;
	});

	const group = new THREE.Group();
	group.name = 'fox-host';
	group.position.set(spot.x, groundAt, spot.z);
	group.rotation.y = Math.atan2(viewer.x - spot.x, viewer.z - spot.z);
	fox.root.scale.setScalar(FOX_HOST_SCALE);
	group.add(fox.root);

	// a soft contact shadow where the feet meet the gravel
	const shadow = new THREE.Mesh(
		new THREE.PlaneGeometry(1.15, 0.85),
		new THREE.MeshBasicMaterial({
			color: 0x000000,
			alphaMap: softDot(64, 1.3),
			transparent: true,
			opacity: 0.6,
			depthWrite: false,
			polygonOffset: true,
			polygonOffsetFactor: -2,
		}),
	);
	shadow.rotation.x = -Math.PI / 2;
	shadow.position.set(0, 0.045, 0.02);
	shadow.renderOrder = 1;
	group.add(shadow);
	return group;
}
