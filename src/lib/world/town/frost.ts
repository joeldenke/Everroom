// The café's room behind frosted glass. The room is a scene of its own with its own warm light, drawn small into a
// texture; the panes show that texture softened, so shapes, colours and who sits where come through but no details.
import * as THREE from 'three';

/** How far the frost spreads what is behind it, in metres on the pane. */
const SPREAD = 0.03;
/** The room's picture is drawn at this share of the canvas: it is softened anyway. */
const SHARE = 0.5;

const VERTEX = /* glsl */ `
uniform float uSpread;
varying vec4 vClip;
varying vec3 vAt;
varying vec3 vTo;
varying float vSpread;
varying float vDepth;
void main() {
	// the panes stand in world space; the stream's mirror flips them, but they show what the camera sees at the pane
	vClip = projectionMatrix * viewMatrix * vec4(position, 1.0);
	vAt = position;
	vTo = cameraPosition - position;
	vSpread = uSpread * projectionMatrix[1][1] * 0.5 / max(vClip.w, 0.3);
	vec4 mv = modelViewMatrix * vec4(position, 1.0);
	vDepth = -mv.z;
	gl_Position = projectionMatrix * mv;
}`;

const FRAGMENT = /* glsl */ `
uniform sampler2D uRoom;
uniform vec2 uSize;
uniform float uInside;
uniform vec3 uMilk;
uniform vec3 uSky;
uniform vec3 uFog;
uniform vec2 uFogAt;
varying vec4 vClip;
varying vec3 vAt;
varying vec3 vTo;
varying float vSpread;
varying float vDepth;
float hash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
void main() {
	vec2 uv = vClip.xy / vClip.w * 0.5 + 0.5;
	vec2 reach = vSpread * vec2(uSize.y / uSize.x, 1.0);
	float level = max(0.0, log2(vSpread * uSize.y * 0.6));
	// ice grains fixed to the glass turn the taps, which gives the softness its fine grain
	float grain = hash(floor(vAt.xy * 260.0));
	vec3 room = vec3(0.0);
	for (int i = 0; i < 12; i++) {
		float a = float(i) * 2.39996 + grain * 1.6;
		float r = sqrt((float(i) + 0.5) / 12.0);
		room += textureLod(uRoom, clamp(uv + reach * r * vec2(cos(a), sin(a)), 0.002, 0.998), level).rgb;
	}
	vec3 col = room / 12.0 * uInside;
	col = mix(col, uMilk, 0.16 + 0.05 * grain);
	float facing = abs(normalize(vTo).z);
	col += uSky * (0.03 + 0.6 * pow(1.0 - facing, 4.0));
	gl_FragColor = vec4(mix(col, uFog, smoothstep(uFogAt.x, uFogAt.y, vDepth)), 1.0);
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`;

export interface FrostLight {
	/** Brightness of the room. */
	readonly inside: number;
	/** The light the frost itself catches from the square. */
	readonly milk: string;
	readonly sky: string;
	readonly fog: readonly [number, number];
}

export interface Frost {
	readonly material: THREE.ShaderMaterial;
	/** Where the room's furniture (in world space) goes. */
	readonly scene: THREE.Scene;
	setLight(light: FrostLight): void;
	/** Draws the room for the panes when they are in view; returns what it cost. */
	draw(renderer: THREE.WebGLRenderer, camera: THREE.Camera, panes: THREE.Mesh): { calls: number; triangles: number };
	dispose(): void;
}

export function createFrost(): Frost {
	const scene = new THREE.Scene();
	scene.name = 'cafe-inside';
	scene.background = new THREE.Color('#33241a');
	// for the fox host and the guests; the furniture carries its light in its colours
	scene.add(new THREE.HemisphereLight('#ffe6c4', '#6b4a30', 1.7));
	const lamp = new THREE.DirectionalLight('#ffd6a0', 1.5);
	lamp.position.set(0.3, 1, 0.8);
	scene.add(lamp);

	const target = new THREE.WebGLRenderTarget(4, 4, {
		type: THREE.HalfFloatType,
		generateMipmaps: true,
		minFilter: THREE.LinearMipmapLinearFilter,
	});
	const uniforms = {
		uRoom: { value: target.texture },
		uSize: { value: new THREE.Vector2(4, 4) },
		uSpread: { value: SPREAD },
		uInside: { value: 1 },
		uMilk: { value: new THREE.Color() },
		uSky: { value: new THREE.Color() },
		uFog: { value: new THREE.Color() },
		uFogAt: { value: new THREE.Vector2(40, 150) },
	};
	const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT });
	const size = new THREE.Vector2();
	const frustum = new THREE.Frustum();
	const view = new THREE.Matrix4();

	return {
		material,
		scene,
		setLight(light) {
			uniforms.uInside.value = light.inside;
			uniforms.uMilk.value.set(light.milk);
			uniforms.uSky.value.set(light.sky);
			uniforms.uFog.value.set(light.sky);
			uniforms.uFogAt.value.set(...light.fog);
		},
		draw(renderer, camera, panes) {
			view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
			if (!frustum.setFromProjectionMatrix(view).intersectsObject(panes)) return { calls: 0, triangles: 0 };
			renderer.getDrawingBufferSize(size).multiplyScalar(SHARE).ceil();
			if (!size.equals(uniforms.uSize.value)) {
				target.setSize(size.x, size.y);
				uniforms.uSize.value.copy(size);
			}
			renderer.setRenderTarget(target);
			renderer.render(scene, camera);
			renderer.setRenderTarget(null);
			const { calls, triangles } = renderer.info.render;
			return { calls, triangles };
		},
		dispose() {
			target.dispose();
			material.dispose();
		},
	};
}
