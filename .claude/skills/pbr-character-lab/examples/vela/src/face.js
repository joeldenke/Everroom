// Vela's expression system: Apple ARKit's 52 face blendshapes as smooth deformation fields in the head's design
// space, the 15 Oculus-style visemes as ARKit mixes, and a Swedish text → viseme timeline for lip sync.
// Pure functions: the build uses the mouth seam to cut the lips apart, the page turns every field into morph targets.
import { H0, HEAD_SCALE } from './rig.js';

const HS = HEAD_SCALE;
export const toDesign = (x, y, z) => [H0[0] + (x - H0[0]) / HS, H0[1] + (y - H0[1]) / HS, H0[2] + (z - H0[2]) / HS];
export const toWorld = (p) => [H0[0] + (p[0] - H0[0]) * HS, H0[1] + (p[1] - H0[1]) * HS, H0[2] + (p[2] - H0[2]) * HS];

/** The lips' meeting line (design space): the mouth's quadratic bézier, corners at x = ±W. */
export const MOUTH = { w: 0.0115, yCorner: 1.3475, sag: 0.008, center: [0, 1.3455] };
export const seamY = (x) => {
  const t = Math.min(1, Math.max(0, (x + MOUTH.w) / (2 * MOUTH.w)));
  return MOUTH.yCorner - MOUTH.sag * t * (1 - t);
};
/** The part of the head that any expression moves; outside it every field is exactly zero. */
export const inFaceRegion = (x, y, z) => z > -0.03 && y > 1.26 && y < 1.49 && Math.abs(x) < 0.09;
/** True where the mouth is cut open: between the corners, on the front of the face. */
export const inMouthSpan = (x, z) => Math.abs(x) < MOUTH.w - 0.0006 && z > 0.02;

export const ARKIT = [
  'eyeBlinkLeft', 'eyeLookDownLeft', 'eyeLookInLeft', 'eyeLookOutLeft', 'eyeLookUpLeft', 'eyeSquintLeft', 'eyeWideLeft',
  'eyeBlinkRight', 'eyeLookDownRight', 'eyeLookInRight', 'eyeLookOutRight', 'eyeLookUpRight', 'eyeSquintRight', 'eyeWideRight',
  'jawForward', 'jawLeft', 'jawRight', 'jawOpen',
  'mouthClose', 'mouthFunnel', 'mouthPucker', 'mouthLeft', 'mouthRight', 'mouthSmileLeft', 'mouthSmileRight',
  'mouthFrownLeft', 'mouthFrownRight', 'mouthDimpleLeft', 'mouthDimpleRight', 'mouthStretchLeft', 'mouthStretchRight',
  'mouthRollLower', 'mouthRollUpper', 'mouthShrugLower', 'mouthShrugUpper', 'mouthPressLeft', 'mouthPressRight',
  'mouthLowerDownLeft', 'mouthLowerDownRight', 'mouthUpperUpLeft', 'mouthUpperUpRight',
  'browDownLeft', 'browDownRight', 'browInnerUp', 'browOuterUpLeft', 'browOuterUpRight',
  'cheekPuff', 'cheekSquintLeft', 'cheekSquintRight', 'noseSneerLeft', 'noseSneerRight', 'tongueOut',
];

/**
 * A full blink carries the upper lash line from the visible upper rim (rim) down onto the lower one (lowRim), both
 * found at build time where the eyeball leaves the face (most of the big eyeball is buried in it): LID_CLOSE of the way, a
 * little past it, so the lids meet.
 */
export const LID_CLOSE = 1.04;
/** The lash line sits on the skin this far (design metres) above where the eyeball leaves the face. */
const LASH_GAP = 0.011;
/** The jaw's full opening, radians about the hinge. */
const JAW_OPEN = 0.45;

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const gauss = (dx, dy, s) => Math.exp(-(dx * dx + dy * dy) / (2 * s * s));

/**
 * Field context for one part: 'face' (the skin), 'lashes' (lash lines and brows), 'bag' (the mouth's inside),
 * 'teethUpper', 'teethLower', 'tongue'. eyes: [{ c, r, sg }] in design space.
 */
function fields(part, eyes, mouthZ) {
  const front = (z) => sstep(mouthZ - 0.035, mouthZ - 0.02, z);
  // 1 below the lips (moves with the jaw), 0 above; a hard split inside the cut, a soft band beyond the corners
  const lower = (x, y) => {
    if (part === 'teethLower' || part === 'tongue') return 1;
    if (part === 'teethUpper') return 0;
    if (part === 'bag') return sstep(1.3445, 1.3405, y);
    const band = 0.0002 + Math.max(0, Math.abs(x) - MOUTH.w) * 0.45;
    return sstep(-band, band, seamY(x) - y);
  };
  const jawW = (x, y, z) => {
    if (part === 'lashes') return 0;
    if (part !== 'face') return lower(x, y);
    return lower(x, y) * sstep(1.27, 1.305, y + 0.5 * Math.max(0, z - 0.02)) * (1 - sstep(0.045, 0.075, Math.abs(x))) * sstep(-0.012, 0.015, z);
  };
  const lipBand = (x, y, z) => {
    // teeth and tongue stay put when the lips purse or press: only the jaw carries them
    if (part === 'lashes' || part === 'teethUpper' || part === 'teethLower' || part === 'tongue') return 0;
    const gx = 1 - sstep(MOUTH.w - 0.001, MOUTH.w + 0.007, Math.abs(x));
    const gy = part === 'face' ? Math.exp(-Math.pow((y - seamY(x)) / 0.0042, 2)) : part === 'bag' ? 0.5 : 1;
    return gx * gy * (part === 'face' ? front(z) : 1);
  };
  const lipU = (x, y, z) => lipBand(x, y, z) * (1 - lower(x, y));
  const lipL = (x, y, z) => lipBand(x, y, z) * lower(x, y);
  const side = (x, sg) => sstep(-0.003, 0.006, x * sg);
  const corner = (x, y, z, sg, s = 0.0065) => (part === 'face' ? gauss(x - sg * MOUTH.w, y - MOUTH.yCorner, s) * front(z) : part === 'bag' ? 0.35 * side(x, sg) : 0);
  const skin = (cx, cy, s, x, y, z) => (part === 'face' && z > 0.0 ? gauss(x - cx, y - cy, s) : 0);
  const brow = (cx, cy, s, x, y) => (part === 'lashes' && y > 1.441 ? gauss(x - cx, y - cy, s) : part === 'face' ? 0.85 * gauss(x - cx, y - cy, s) : 0);
  const jawRot = (x, y, z, th) => {
    const Hy = 1.372, Hz = -0.012, dy = y - Hy, dz = z - Hz, c = Math.cos(th), s = Math.sin(th);
    return [0, Hy + dy * c - dz * s - y, Hz + dy * s + dz * c - z];
  };
  const scale = (v, k) => [v[0] * k, v[1] * k, v[2] * k];
  // the upper lash line rides the eyeball's top edge: a full blink carries it from the upper arc down onto the lower
  // one (LID_TRAVEL eye radii at the middle, nothing at the corners), matching how the page squashes the eyeball
  const lid = (sg, amount) => (x, y) => {
    const e = eyes.find((q) => q.sg === sg);
    if (part !== 'lashes' || !e || y > 1.441) return null;
    const nx = (x - e.c[0]) / e.r[0];
    // every vertex of a lash moves by its x alone, so the strands travel whole instead of stretching; the lower
    // lashes stay
    const s = Math.sqrt(Math.max(0, 1 - Math.min(1, nx * nx)));
    if (Math.abs(nx) > 1.6 || y < e.c[1] + 0.4 * (e.rim - e.c[1]) * s) return null;
    return [0, -amount * (LID_CLOSE * (e.rim - e.lowRim) + LASH_GAP) * s, 0];
  };

  const F = {};
  for (const [S, sg] of [['Left', 1], ['Right', -1]]) {
    const ex = eyes.find((q) => q.sg === sg)?.c ?? [sg * 0.035, 1.404, 0.06];
    F[`eyeBlink${S}`] = lid(sg, 1);
    F[`eyeWide${S}`] = (x, y, z) => {
      const d = lid(sg, -0.25)(x, y);
      if (d) return d;
      const e = eyes.find((q) => q.sg === sg);
      return e ? scale([0, 0.006, 0.0006], skin(e.c[0], e.rim + 0.005, 0.008, x, y, z)) : null;
    };
    F[`eyeSquint${S}`] = (x, y, z) => {
      const d = lid(sg, 0.35)(x, y);
      if (d) return d;
      return scale([0, 0.003, 0.0012], skin(ex[0], ex[1] - 0.036, 0.0065, x, y, z));
    };
    F[`mouthSmile${S}`] = (x, y, z) => {
      const k = corner(x, y, z, sg), ch = skin(sg * 0.046, 1.37, 0.011, x, y, z);
      return [0.0045 * sg * k, 0.0075 * k + 0.003 * ch, -0.0022 * k + 0.0015 * ch];
    };
    F[`mouthFrown${S}`] = (x, y, z) => scale([0.0008 * sg, -0.009, 0.0005], corner(x, y, z, sg, 0.008));
    F[`mouthDimple${S}`] = (x, y, z) => scale([0.0015 * sg, 0.0003, -0.0022], corner(x, y, z, sg));
    F[`mouthStretch${S}`] = (x, y, z) => scale([0.005 * sg, -0.0015, -0.0015], corner(x, y, z, sg, 0.009));
    F[`mouthPress${S}`] = (x, y, z) => {
      const s = side(x, sg);
      return [0, (0.0007 * lipL(x, y, z) - 0.0007 * lipU(x, y, z)) * s, -0.0009 * lipBand(x, y, z) * s];
    };
    F[`mouthLowerDown${S}`] = (x, y, z) => scale([0, -0.0034, 0.0006], lipL(x, y, z) * side(x, sg));
    F[`mouthUpperUp${S}`] = (x, y, z) => scale([0, 0.0034, 0.0008], lipU(x, y, z) * side(x, sg));
    F[`browDown${S}`] = (x, y) => scale([-0.0025 * sg, -0.0055, 0.0012], brow(sg * 0.03, 1.449, 0.013, x, y));
    F[`browOuterUp${S}`] = (x, y) => scale([0, 0.008, 0], brow(sg * 0.054, 1.447, 0.011, x, y));
    F[`cheekSquint${S}`] = (x, y, z) => scale([0, 0.004, 0.0016], skin(sg * 0.046, 1.379, 0.0095, x, y, z));
    F[`noseSneer${S}`] = (x, y, z) => scale([0.0004 * sg, 0.0019, 0.0006], skin(sg * 0.008, 1.377, 0.006, x, y, z));
  }
  F.browInnerUp = (x, y) => scale([0, 0.012, 0.0006], brow(0.019, 1.448, 0.009, x, y) + brow(-0.019, 1.448, 0.009, x, y));
  F.jawOpen = (x, y, z) => scale(jawRot(x, y, z, JAW_OPEN), jawW(x, y, z));
  F.jawForward = (x, y, z) => scale([0, 0, 0.004], jawW(x, y, z));
  F.jawLeft = (x, y, z) => scale([0.004, 0, 0], jawW(x, y, z));
  F.jawRight = (x, y, z) => scale([-0.004, 0, 0], jawW(x, y, z));
  // the lips meeting over an open jaw: the lower lip undoes most of the jaw's motion
  F.mouthClose = (x, y, z) => scale(jawRot(x, y, z, JAW_OPEN), -0.85 * lipL(x, y, z) * jawW(x, y, z));
  F.mouthFunnel = (x, y, z) => {
    const k = lipBand(x, y, z);
    return [-x * 0.25 * k, (0.0022 * lipU(x, y, z) - 0.003 * lipL(x, y, z)), 0.0045 * k];
  };
  F.mouthPucker = (x, y, z) => { const k = lipBand(x, y, z); return [-x * 0.5 * k, 0, 0.006 * k]; };
  const mouthArea = (x, y, z) => (part === 'face' ? gauss(x, y - MOUTH.center[1], 0.014) * front(z) : part === 'lashes' ? 0 : 1);
  F.mouthLeft = (x, y, z) => scale([0.0038, 0, 0], mouthArea(x, y, z));
  F.mouthRight = (x, y, z) => scale([-0.0038, 0, 0], mouthArea(x, y, z));
  F.mouthRollLower = (x, y, z) => scale([0, 0.0012, -0.0025], lipL(x, y, z));
  F.mouthRollUpper = (x, y, z) => scale([0, -0.0012, -0.0025], lipU(x, y, z));
  F.mouthShrugLower = (x, y, z) => scale([0, 0.0016, 0.001], lipL(x, y, z) + 0.4 * skin(0, 1.325, 0.009, x, y, z));
  F.mouthShrugUpper = (x, y, z) => scale([0, 0.0015, 0.0005], lipU(x, y, z));
  F.cheekPuff = (x, y, z) => {
    const l = skin(0.045, 1.356, 0.013, x, y, z), r = skin(-0.045, 1.356, 0.013, x, y, z);
    return [0.0028 * (l - r), 0, 0.0028 * (l + r)];
  };
  F.tongueOut = (x, y, z) => (part === 'tongue' ? [0, -0.003, 0.02 * sstep(mouthZ - 0.03, mouthZ - 0.005, z) + 0.006] : null);
  return F;
}

/**
 * Morph deltas (world, bind space) for every ARKit shape that moves this part: { name: Float32Array }.
 * positions: the part's bind-space world positions; eyes: design-space eyes; mouthZ: the face's z at the mouth.
 */
export function expressionDeltas(part, positions, eyes, mouthZ) {
  const F = fields(part, eyes, mouthZ);
  const n = positions.length / 3, out = {};
  for (const name of ARKIT) {
    const f = F[name];
    if (!f) continue;
    const D = new Float32Array(n * 3);
    let any = false;
    for (let i = 0; i < n; i++) {
      const [x, y, z] = toDesign(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
      if (part === 'face' && !inFaceRegion(x, y, z)) continue;
      const d = f(x, y, z);
      if (!d || (d[0] === 0 && d[1] === 0 && d[2] === 0)) continue;
      if (Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]) < 1e-6) continue;
      D[i * 3] = d[0] * HS; D[i * 3 + 1] = d[1] * HS; D[i * 3 + 2] = d[2] * HS;
      any = true;
    }
    if (any) out[name] = D;
  }
  return out;
}

// ------------------------------------------------------------------ visemes and expressions as ARKit mixes
const both = (k, v) => ({ [`${k}Left`]: v, [`${k}Right`]: v });
export const VISEMES = {
  sil: {},
  PP: { ...both('mouthPress', 0.55), mouthRollLower: 0.3, mouthRollUpper: 0.25, mouthClose: 0.1 },
  FF: { mouthRollLower: 0.65, ...both('mouthUpperUp', 0.25), jawOpen: 0.06 },
  TH: { jawOpen: 0.16, tongueOut: 0.35, ...both('mouthStretch', 0.1) },
  DD: { jawOpen: 0.22, ...both('mouthStretch', 0.22), ...both('mouthUpperUp', 0.1) },
  kk: { jawOpen: 0.26, ...both('mouthStretch', 0.3) },
  CH: { jawOpen: 0.14, mouthFunnel: 0.55, mouthPucker: 0.2, ...both('mouthUpperUp', 0.15) },
  SS: { jawOpen: 0.07, ...both('mouthStretch', 0.45), ...both('mouthSmile', 0.18) },
  nn: { jawOpen: 0.15, mouthClose: 0.12, ...both('mouthStretch', 0.15) },
  RR: { jawOpen: 0.13, mouthFunnel: 0.35, mouthPucker: 0.3 },
  aa: { jawOpen: 0.62, ...both('mouthLowerDown', 0.35), ...both('mouthUpperUp', 0.1) },
  E: { jawOpen: 0.32, ...both('mouthStretch', 0.5), ...both('mouthSmile', 0.18) },
  ih: { jawOpen: 0.2, ...both('mouthStretch', 0.35), ...both('mouthSmile', 0.25) },
  oh: { jawOpen: 0.42, mouthFunnel: 0.62, mouthPucker: 0.15 },
  ou: { jawOpen: 0.14, mouthPucker: 0.9, mouthFunnel: 0.25 },
};

export const EXPRESSIONS = {
  neutral: {},
  happy: { ...both('mouthSmile', 1), ...both('cheekSquint', 0.8), ...both('eyeSquint', 0.45), browInnerUp: 0.15, ...both('mouthDimple', 0.3), jawOpen: 0.08 },
  sad: { ...both('mouthFrown', 1), browInnerUp: 1, mouthShrugLower: 0.5, ...both('eyeBlink', 0.18), ...both('eyeLookDown', 0.3), ...both('mouthStretch', 0.2) },
  surprised: { jawOpen: 0.42, mouthFunnel: 0.3, browInnerUp: 1, ...both('browOuterUp', 1), ...both('eyeWide', 1) },
  angry: { ...both('browDown', 1), ...both('noseSneer', 0.6), ...both('mouthPress', 0.4), ...both('eyeSquint', 0.4), ...both('mouthFrown', 0.6), ...both('mouthUpperUp', 0.25) },
  thinking: { mouthLeft: 0.45, mouthPressLeft: 0.4, browOuterUpLeft: 0.6, browDownRight: 0.35, eyeLookUpLeft: 0.5, eyeLookUpRight: 0.5, eyeLookOutLeft: 0.35, eyeLookInRight: 0.35, ...both('eyeSquint', 0.15) },
  wink: { eyeBlinkRight: 1, cheekSquintRight: 0.6, mouthSmileRight: 0.7, mouthSmileLeft: 0.35, browDownRight: 0.25 },
  pout: { mouthPucker: 0.8, mouthShrugLower: 0.5, browInnerUp: 0.45, cheekPuff: 0.2 },
};

/**
 * A Swedish sentence as visemes on a timeline: [{ v, t, d }] (start and length in seconds), its total length and
 * charT, the time each character starts (to resync on the speech engine's word boundaries).
 * Graphemes map to visemes by simple rules (sj-/tj-/ch-sounds, long vowels before one consonant, silent h).
 */
export function textToVisemes(text, rate = 1) {
  const s = text.toLowerCase().normalize('NFC');
  const out = [];
  let t = 0.05;
  const push = (v, d) => { out.push({ v, t, d: d / rate }); t += d / rate; };
  const vowel = { a: 'aa', e: 'E', ä: 'E', i: 'ih', y: 'ih', o: 'ou', u: 'ou', å: 'oh', ö: 'oh' };
  const cons = { b: 'PP', p: 'PP', m: 'PP', f: 'FF', v: 'FF', w: 'FF', t: 'DD', d: 'DD', n: 'nn', l: 'nn', k: 'kk', g: 'kk', j: 'ih', c: 'SS', s: 'SS', z: 'SS', x: 'kk', q: 'kk', r: 'RR' };
  const charT = [];
  for (let i = 0; i < s.length; i++) {
    charT[i] = t;
    const ch = s[i], two = s.slice(i, i + 2), three = s.slice(i, i + 3);
    if (/\s/.test(ch)) { push('sil', 0.06); continue; }
    if (/[.,!?;:]/.test(ch)) { push('sil', ch === ',' ? 0.18 : 0.32); continue; }
    if (three === 'skj' || three === 'stj') { push('CH', 0.11); i += 2; continue; }
    if (two === 'sj' || two === 'tj' || two === 'ch' || two === 'sh') { push('CH', 0.1); i += 1; continue; }
    if (two === 'ng') { push('kk', 0.08); i += 1; continue; }
    if (two === 'th') { push('TH', 0.08); i += 1; continue; }
    if (ch === 'h') { push('aa', 0.03); continue; }
    if (vowel[ch]) {
      const next = s.slice(i + 1, i + 3);
      const long = /^[^aeiouyåäö\s][aeiouyåäö\s.,!?]?$/.test(next) || /^[\s.,!?]/.test(next) || next === '';
      push(vowel[ch], long ? 0.17 : 0.1);
      continue;
    }
    if (cons[ch]) { if (out.length && out[out.length - 1].v === cons[ch]) out[out.length - 1].d += 0.02; else push(cons[ch], 0.07); }
  }
  push('sil', 0.15);
  return { track: out, length: t, charT };
}

/** ARKit weights for a viseme track at time t, with coarticulation: each viseme fades in and out over 60 ms. */
export function visemeWeightsAt(track, t, strength = 1) {
  const w = {};
  for (const k of track) {
    if (t < k.t - 0.07 || t > k.t + k.d + 0.07) continue;
    const a = sstep(k.t - 0.07, k.t + 0.03, t) * (1 - sstep(k.t + k.d - 0.02, k.t + k.d + 0.07, t));
    for (const [name, v] of Object.entries(VISEMES[k.v])) w[name] = Math.max(w[name] ?? 0, v * a * strength);
  }
  return w;
}
