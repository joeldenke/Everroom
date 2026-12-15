// Filament's standard lit model expressed on three.js' MeshPhysicalMaterial, plus the pieces three lacks:
// Filament's subsurface term (wrapped diffuse + forward/back scatter), Filament's cloth model (no specular lobe, Charlie
// sheen, wrapped diffuse tinted by a subsurface colour: velvet), baked per-vertex ambient occlusion with Filament's
// specular occlusion, and procedural surface grain (wood, leather, skin pores) in bind space, so no UVs are needed.
import * as THREE from 'three';

const srgb = (hex) => new THREE.Color().setStyle(hex, THREE.SRGBColorSpace);

/** f0 = 0.16 * reflectance² (Filament) → three's ior. */
export function iorFromReflectance(r) {
  const f0 = 0.16 * r * r;
  const s = Math.sqrt(f0);
  return Math.min(2.333, (1 + s) / (1 - s));
}

/**
 * Filament material parameters → MeshPhysicalMaterial.
 * p: { baseColor, metallic, roughness, reflectance, clearCoat, clearCoatRoughness, anisotropy, sheenColor,
 *      sheenRoughness, iridescence, transmission, ior, thickness, emissive, subsurface, ... }
 */
export function filament(p) {
  // MeshPhysicalMaterial only where a physical lobe shows (clear coat, sheen, cloth); MeshStandardMaterial elsewhere
  const physical = !!(p.clearCoat || p.sheenColor || p.cloth || p.transmission || p.iridescence || p.anisotropy || p.physical);
  const base = {
    color: typeof p.baseColor === 'string' ? srgb(p.baseColor) : new THREE.Color(...(p.baseColor ?? [1, 1, 1])),
    metalness: p.metallic ?? 0,
    roughness: p.roughness ?? 0.5,
    vertexColors: !!p.vertexColors,
    side: p.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    map: p.map ?? null,
    emissive: p.emissive ? srgb(p.emissive) : new THREE.Color(0, 0, 0),
  };
  const m = physical
    ? new THREE.MeshPhysicalMaterial({
      ...base,
      ior: p.ior ?? iorFromReflectance(p.reflectance ?? 0.5),
      clearcoat: p.clearCoat ?? 0,
      clearcoatRoughness: p.clearCoatRoughness ?? 0,
      sheen: p.sheenColor || p.cloth ? 1 : 0,
      sheenColor: p.sheenColor ? srgb(p.sheenColor) : new THREE.Color(0, 0, 0),
      sheenRoughness: p.sheenRoughness ?? 0.5,
      // Filament's cloth model has no standard specular lobe; its sheen defaults to sqrt(baseColor)
      specularIntensity: p.cloth ? 0 : 1,
    })
    : new THREE.MeshStandardMaterial(base);
  if (p.ormMap) { m.roughness = 1; m.metalness = 1; }
  if (p.cloth && !p.sheenColor) m.sheenColor.setRGB(Math.sqrt(m.color.r), Math.sqrt(m.color.g), Math.sqrt(m.color.b));
  m.userData.filament = { ...p };
  m.userData.layers = {
    clearcoat: m.clearcoat, sheen: m.sheen, anisotropy: m.anisotropy, iridescence: m.iridescence,
    transmission: m.transmission, subsurface: p.subsurface ? 1 : 0,
  };
  m.userData.kind = p.cloth ? 'cloth' : p.subsurface ? 'subsurface' : 'lit';
  patch(m, p);
  return m;
}

/** Shared uniforms the lab drives from the UI. */
export const labUniforms = {
  aoStrength: { value: 1 },
  bakeK: { value: 0 },
  bakeMix: { value: 0 },
  sssOn: { value: 1 },
  grainOn: { value: 1 },
};

const GRAIN_KINDS = { wood: 1, leather: 2, pores: 3, marble: 4, plaster: 5 };

// value noise, fbm and cellular noise for the procedural grain (all in bind-space metres)
const NOISE = `
float gHash( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float gNoise( vec3 x ) {
  vec3 i = floor( x ); vec3 f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( gHash( i ), gHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( gHash( i + vec3( 0, 1, 0 ) ), gHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
              mix( mix( gHash( i + vec3( 0, 0, 1 ) ), gHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( gHash( i + vec3( 0, 1, 1 ) ), gHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}
float gFbm( vec3 p ) { float a = 0.5, s = 0.0; for ( int i = 0; i < 3; i ++ ) { s += a * gNoise( p ); p = p * 2.03 + 17.1; a *= 0.5; } return s / 0.875; }
vec2 gCells( vec3 p ) {
  vec3 i = floor( p ); vec3 f = fract( p ); float d1 = 8.0, d2 = 8.0;
  for ( int z = - 1; z <= 1; z ++ ) for ( int y = - 1; y <= 1; y ++ ) for ( int x = - 1; x <= 1; x ++ ) {
    vec3 g = vec3( x, y, z ); vec3 o = vec3( gHash( i + g ), gHash( i + g + 31.7 ), gHash( i + g + 63.1 ) );
    float d = length( g + o - f ); if ( d < d1 ) { d2 = d1; d1 = d; } else if ( d < d2 ) d2 = d;
  }
  return vec2( d1, d2 );
}
// height, colour factor and roughness offset of the grain at bind-space point p
vec3 grainField( vec3 p, int kind, float scale ) {
  if ( kind == 1 ) {
    // wood: long fibres along the staff's axis (y), annual rings warped by noise, and darker latewood
    float warp = gNoise( p * vec3( 60.0, 4.0, 60.0 ) * scale ) * 0.6 + 0.2;
    float rings = fract( ( length( p.xz ) * 900.0 + warp * 6.0 + p.y * 3.0 ) * scale );
    float late = smoothstep( 0.55, 0.95, rings );
    float fibre = gNoise( p * vec3( 1400.0, 35.0, 1400.0 ) * scale ) * 0.7 + 0.5 * gNoise( p * vec3( 3100.0, 80.0, 3100.0 ) * scale ) * 0.6;
    float h = 0.6 * fibre - 0.4 * late;
    return vec3( h, 1.0 - 0.45 * late - 0.25 * ( fibre - 0.5 ), 0.12 * late + 0.1 * ( 0.5 - fibre ) );
  }
  if ( kind == 2 ) {
    // leather: pebbled cells with creases between them, plus long soft wrinkles
    vec2 c = gCells( p * 700.0 * scale );
    float crease = smoothstep( 0.0, 0.12, c.y - c.x );
    float wrinkle = gFbm( p * vec3( 90.0, 220.0, 90.0 ) * scale );
    float h = 0.7 * crease + 0.5 * wrinkle;
    return vec3( h, 0.82 + 0.18 * crease, 0.18 * ( 1.0 - crease ) );
  }
  if ( kind == 4 ) {
    // marble: soft clouding and thin, branching grey veins
    float w = gFbm( p * 3.0 * scale );
    float v1 = abs( sin( ( p.x * 2.1 + p.z * 1.3 + p.y + w * 3.2 ) * 6.0 * scale ) );
    float v2 = abs( sin( ( p.x * - 1.4 + p.z * 2.6 + w * 4.1 ) * 11.0 * scale ) );
    float vein = ( 1.0 - smoothstep( 0.0, 0.06, v1 ) ) * 0.9 + ( 1.0 - smoothstep( 0.0, 0.03, v2 ) ) * 0.45;
    float cloud = gFbm( p * 9.0 * scale );
    return vec3( 0.2 * cloud, 1.0 - 0.42 * vein - 0.08 * cloud, - 0.05 * vein );
  }
  if ( kind == 5 ) {
    // lime plaster: broad trowel clouding and fine sand
    float broad = gFbm( p * 2.5 * scale );
    float sand = gNoise( p * 900.0 * scale );
    return vec3( 0.7 * broad + 0.3 * sand, 0.9 + 0.12 * broad, 0.08 * sand );
  }
  // pores and fine painted irregularity on skin
  vec2 c = gCells( p * 2400.0 * scale );
  float pore = smoothstep( 0.0, 0.25, c.x );
  float mottle = gFbm( p * 160.0 * scale );
  return vec3( 0.6 * pore + 0.3 * mottle, 0.94 + 0.1 * mottle, 0.08 * ( 1.0 - pore ) );
}
vec3 grainNormal( vec3 surfPos, vec3 n, float h, float depth, float faceDirection ) {
  vec2 dHdxy = vec2( dFdx( h ), dFdy( h ) ) * depth;
  vec3 sx = dFdx( surfPos ), sy = dFdy( surfPos );
  vec3 r1 = cross( sy, n ), r2 = cross( n, sx );
  float det = dot( sx, r1 ) * faceDirection;
  vec3 grad = sign( det ) * ( dHdxy.x * r1 + dHdxy.y * r2 );
  return normalize( abs( det ) * n - grad );
}`;

function patch(m, p) {
  const sss = p.subsurface;
  const lining = p.lining ? srgb(p.lining) : null;
  const uniforms = {
    sssColor: { value: sss ? srgb(sss.color) : new THREE.Color() },
    sssThickness: { value: sss?.thickness ?? 0.5 },
    sssPower: { value: sss?.power ?? 12 },
    liningColor: { value: lining ?? new THREE.Color() },
    clothSubsurface: { value: p.cloth?.subsurfaceColor ? srgb(p.cloth.subsurfaceColor) : new THREE.Color(0, 0, 0) },
    grainScale: { value: p.grain?.scale ?? 1 },
    grainDepth: { value: p.grain?.depth ?? 0 },
    grainColor: { value: p.grain?.color ?? 0 },
    grainRough: { value: p.grain?.rough ?? 0 },
  };
  const grain = p.grain ? GRAIN_KINDS[p.grain.kind] : 0;
  m.userData.uniforms = uniforms;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, labUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float ao;\nvarying float vAO;\nattribute vec3 litE;\nattribute vec3 litD;\nuniform float bakeMix;\nvarying vec3 vLit;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAO = ao;\nvLit = mix( litE, litD, bakeMix );');
    if (grain) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGrainP;\nattribute vec2 gInfo;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
vec3 gp = position;
#ifdef USE_INSTANCING
gp = ( instanceMatrix * vec4( position, 1.0 ) ).xyz;
#endif
// gInfo.x picks the fibre axis (0 = x, 1 = y, 2 = z), gInfo.y offsets the ring centre per piece
gp = gInfo.x < 0.5 ? gp.yxz : gInfo.x > 1.5 ? gp.xzy : gp;
vGrainP = gp + vec3( gInfo.y * 0.37, gInfo.y * 0.11, gInfo.y * 0.53 );`);
    }
    let fs = shader.fragmentShader.replace('#include <common>', `#include <common>
varying float vAO;
varying vec3 vLit;
uniform float bakeK;
uniform float aoStrength;
uniform float sssOn;
uniform vec3 sssColor;
uniform float sssThickness;
uniform float sssPower;
uniform vec3 liningColor;
uniform vec3 clothSubsurface;
uniform float grainOn;
uniform float grainScale;
uniform float grainDepth;
uniform float grainColor;
uniform float grainRough;
${grain ? 'varying vec3 vGrainP;\n' + NOISE : ''}`);
    if (grain) {
      // the grain is sampled once, darkens the base colour, roughens the creases and bends the normal
      fs = fs
        .replace('#include <color_fragment>', `#include <color_fragment>
vec3 grainF = vec3( 0.0, 1.0, 0.0 );
if ( grainOn > 0.5 ) grainF = grainField( vGrainP, ${grain}, grainScale );
diffuseColor.rgb *= mix( 1.0, grainF.y, grainColor );`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp( roughnessFactor + grainF.z * grainRough, 0.04, 1.0 );')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif ( grainOn > 0.5 ) normal = grainNormal( - vViewPosition, normal, grainF.x, grainDepth, faceDirection );');
    }
    // baked AO on the ambient terms, with Filament-style specular occlusion
    fs = fs.replace('#include <aomap_fragment>', `
{
  float ambientOcclusion = mix(1.0, vAO, aoStrength);
  reflectedLight.indirectDiffuse *= ambientOcclusion;
  #if defined( USE_CLEARCOAT )
    clearcoatSpecularIndirect *= ambientOcclusion;
  #endif
  #if defined( USE_SHEEN )
    sheenSpecularIndirect *= ambientOcclusion;
  #endif
  float dotNVao = saturate( dot( geometryNormal, geometryViewDir ) );
  reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNVao, ambientOcclusion, material.roughness );
  // baked lamp light: irradiance (lux) per vertex, computed once per preset, diffuse only
  reflectedLight.indirectDiffuse += vLit * bakeK * BRDF_Lambert( material.diffuseColor );
}`);
    if (sss) {
      const chunk = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
        'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );',
        `reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
  // Filament subsurface model: forward scattering towards the light plus wrapped back scattering
  float scatterVoH = saturate( dot( geometryViewDir, - directLight.direction ) );
  float forwardScatter = exp2( scatterVoH * sssPower - sssPower );
  float backScatter = saturate( dotNL * sssThickness + ( 1.0 - sssThickness ) ) * 0.5;
  float subsurface = mix( backScatter, 1.0, forwardScatter ) * ( 1.0 - sssThickness );
  reflectedLight.directDiffuse += sssOn * sssColor * ( subsurface * RECIPROCAL_PI ) * directLight.color;`,
      );
      fs = fs.replace('#include <lights_physical_pars_fragment>', chunk);
    }
    if (p.cloth) {
      // Filament cloth: wrapped diffuse (w = 0.5), tinted by the subsurface colour; the sheen lobe stays three's
      // Charlie + Neubelt, which is Filament's cloth specular
      const chunk = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
        'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );',
        `float clothWrap = saturate( ( dot( geometryNormal, directLight.direction ) + 0.5 ) / 2.25 );
  reflectedLight.directDiffuse += directLight.color * clothWrap * saturate( clothSubsurface + dotNL ) * diffuseBRDF;`,
      );
      fs = fs.replace('#include <lights_physical_pars_fragment>', chunk);
    }
    if (lining) {
      fs = fs
        .replace('#include <color_fragment>', '#include <color_fragment>\nif ( ! gl_FrontFacing ) diffuseColor.rgb = liningColor;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif ( ! gl_FrontFacing ) metalnessFactor = 0.0;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif ( ! gl_FrontFacing ) roughnessFactor = 0.45;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif ( ! gl_FrontFacing ) totalEmissiveRadiance = vec3( 0.0 );');
    }
    shader.fragmentShader = fs;
  };
  m.customProgramCacheKey = () => `lab-${sss ? 's' : ''}${lining ? 'l' : ''}${p.cloth ? 'c' : ''}${grain}`;
}

/** Turns one Filament layer on or off on a material, restoring its authored value. */
export function setLayer(m, layer, on) {
  const L = m.userData.layers;
  if (!L || !(layer in L) || !L[layer]) return;
  if (layer === 'subsurface') return; // global uniform
  m[layer] = on ? L[layer] : 0;
}

export { srgb };
