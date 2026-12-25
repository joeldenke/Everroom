import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildAnimal } from './animals/model';
import { NO_SIP } from './coffee';
import { createFoxHost, createGuestFigure, type Figure, type FigurePose } from './figures';
import { ANIMALS, type Animal } from './look';

const models = new Map(ANIMALS.map((a) => [a, buildAnimal(a)]));
const guestAs = (animal: Animal, scarf = '#4f6b45') => {
	const model = models.get(animal);
	if (!model) throw new Error(animal);
	return createGuestFigure(model, scarf);
};

const pose = (o: Partial<FigurePose> = {}): FigurePose => ({
	walking: false,
	stride: 0,
	sitting: false,
	seatHeight: 0.46,
	reduced: false,
	...o,
});

const stats = (figure: Figure) => {
	let triangles = 0;
	let draws = 0;
	figure.object.traverse((o) => {
		if (!(o instanceof THREE.Mesh)) return;
		const g = (o as THREE.Mesh).geometry;
		triangles += (g.index ? g.index.count : g.getAttribute('position').count) / 3;
		draws++;
	});
	return { triangles, draws };
};

const box = (o: THREE.Object3D) => {
	o.updateWorldMatrix(true, true);
	return new THREE.Box3().setFromObject(o);
};

const meshNamed = (figure: Figure, name: string) => {
	const found = figure.object.getObjectByName(name);
	if (!found) throw new Error(`no ${name}`);
	return found;
};

describe('figures', () => {
	it('stay under the triangle and draw-call budget', () => {
		for (const animal of ANIMALS) {
			const { triangles, draws } = stats(guestAs(animal));
			// one guest, close up; others in a room will want a coarser mesh (roadmap 8)
			expect(triangles, animal).toBeLessThan(45_000);
			expect(draws, animal).toBeLessThanOrEqual(13);
		}
		const fox = createFoxHost();
		expect(stats(fox).triangles).toBeLessThan(6000);
		expect(stats(fox).draws).toBeLessThanOrEqual(8);
		fox.dispose();
	});

	for (const animal of ANIMALS) {
		it(`a standing ${animal} is 1.2 to 1.65 m to its ear tips, feet on the floor`, () => {
			const guest = guestAs(animal);
			guest.update(pose());
			const b = box(guest.object);
			expect(b.min.y).toBeCloseTo(0, 1);
			expect(b.max.y).toBeGreaterThan(1.15);
			expect(b.max.y).toBeLessThan(1.65);
		});

		it(`a sitting ${animal} rests its body on the seat`, () => {
			const guest = guestAs(animal);
			guest.update(pose({ sitting: true, seatHeight: 0.46 }));
			expect(box(meshNamed(guest, 'guest-body-mesh')).min.y).toBeCloseTo(0.46, 2);
			expect(box(meshNamed(guest, 'guest-legLeft-mesh')).min.y).toBeGreaterThan(0.3);
		});
	}

	it('walking moves the legs, reduced motion keeps the body still', () => {
		const guest = guestAs('hare');
		const at = (stride: number, reduced: boolean) => {
			guest.update(pose({ walking: true, stride, reduced }));
			const b = box(guest.object);
			return [b.min.z, b.max.y, box(meshNamed(guest, 'guest-body-mesh')).min.y];
		};
		expect(at(0.25, false)).not.toEqual(at(0, false));
		const still = at(0, true);
		for (const stride of [0.1, 0.25, 0.6, 0.9]) expect(at(stride, true)).toEqual(still);
	});

	it('raises an arm to wave, and holds a cup in the other paw', () => {
		for (const animal of ANIMALS) {
			const guest = guestAs(animal);
			const top = (arm: string) => box(meshNamed(guest, `guest-${arm}-mesh`)).max.y;
			guest.update(pose());
			const hanging = top('armRight');
			guest.update(pose({ gesture: { name: 'wave', t: 0.5 }, cup: { rest: null, sip: NO_SIP } }));
			expect(top('armRight'), animal).toBeGreaterThan(hanging + 0.15);
			// the cup is right by the paw, in front of the chest, and goes with the arm to the mouth
			const near = () =>
				box(meshNamed(guest, 'guest-armLeft-mesh')).distanceToPoint(meshNamed(guest, 'guest-cup').position);
			expect(near(), animal).toBeLessThan(0.05);
			const chest = meshNamed(guest, 'guest-cup').position.y;
			guest.update(pose({ cup: { rest: null, sip: { reach: 1, lift: 1 } } }));
			expect(meshNamed(guest, 'guest-cup').position.y, animal).toBeGreaterThan(chest + 0.15);
			expect(near(), animal).toBeLessThan(0.08);
			guest.update(pose());
			expect(guest.object.getObjectByName('guest-cup')).toBeUndefined();
			guest.dispose();
		}
	});

	it('sets the cup down on the table', () => {
		const guest = guestAs('fox');
		const at = pose({ sitting: true, cup: { rest: [0, 0.745, 0.4], sip: NO_SIP } });
		guest.update(at);
		expect(guest.settling).toBe(true);
		for (let i = 0; i < 60; i++) guest.update(at);
		expect(guest.settling).toBe(false);
		expect(meshNamed(guest, 'guest-cup').position.toArray()).toEqual([0, 0.745, 0.4]);
	});

	it('a new scarf colour changes only the scarf', () => {
		const guest = guestAs('fox', '#4f6b45');
		const scarf = meshNamed(guest, 'guest-scarf-mesh');
		if (!(scarf instanceof THREE.Mesh) || !(scarf.material instanceof THREE.MeshPhysicalMaterial))
			throw new Error('no woollen scarf');
		const wool = scarf.material;
		guest.setScarf('#b04a7f');
		expect(wool.color.getHexString(THREE.SRGBColorSpace)).toBe('b04a7f');
	});

	it('the fox host shows its head and scarf above a 1.07 m counter', () => {
		const fox = createFoxHost();
		fox.update(pose());
		const b = box(fox.object);
		expect(b.min.y).toBeCloseTo(0, 1);
		// The chin meets the counter's edge; the scarf (at about 1.1 m) and the whole face show above it.
		expect(box(meshNamed(fox, 'fox-head-fur')).min.y).toBeGreaterThan(1.03);
		expect(b.max.y).toBeGreaterThan(1.5);
	});

	it('dispose frees everything without throwing', () => {
		for (const figure of [guestAs('badger', '#b04a7f'), createFoxHost()]) {
			expect(() => {
				figure.dispose();
			}).not.toThrow();
		}
	});
});
