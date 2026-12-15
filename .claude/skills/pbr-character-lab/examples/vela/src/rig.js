// An SMPL-style kinematic tree: the 24 SMPL joints, plus spring chains for the cape and the ponytail.
// Joint positions for the mean shape, and an analytic model of how each shape coefficient (beta) moves them.

export const SMPL = [
  'pelvis', 'l_hip', 'r_hip', 'spine1', 'l_knee', 'r_knee', 'spine2', 'l_ankle', 'r_ankle', 'spine3',
  'l_foot', 'r_foot', 'neck', 'l_collar', 'r_collar', 'head', 'l_shoulder', 'r_shoulder', 'l_elbow', 'r_elbow',
  'l_wrist', 'r_wrist', 'l_hand', 'r_hand',
];
export const SMPL_PARENT = [-1, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9, 12, 13, 14, 16, 17, 18, 19, 20, 21];
export const EXTRA = ['capeL0', 'capeL1', 'capeL2', 'capeR0', 'capeR1', 'capeR2', 'pony0', 'pony1', 'pony2'];
export const EXTRA_PARENT = [9, 24, 25, 9, 27, 28, 15, 30, 31];
export const NAMES = [...SMPL, ...EXTRA];
export const PARENT = [...SMPL_PARENT, ...EXTRA_PARENT];
export const B = Object.fromEntries(NAMES.map((n, i) => [n, i]));
export const NB = NAMES.length; // 33
/** The head is designed at 1:1 and drawn 10% larger about the head joint (anime proportions). */
export const HEAD_SCALE = 1.1;
export const H0 = [0, 1.33, -0.01];
export const toHeadWorld = (p) => [H0[0] + (p[0] - H0[0]) * HEAD_SCALE, H0[1] + (p[1] - H0[1]) * HEAD_SCALE, H0[2] + (p[2] - H0[2]) * HEAD_SCALE];
export const NS = SMPL.length; // 24

export const BETAS = [
  { id: 'stature', label: 'Längd' },
  { id: 'girth', label: 'Kroppsvolym' },
  { id: 'shoulders', label: 'Axlar ↔ höfter' },
  { id: 'legs', label: 'Benlängd' },
  { id: 'head', label: 'Huvudstorlek' },
  { id: 'muscle', label: 'Muskler' },
];

const ARM = (s) => [`${s}_shoulder`, `${s}_elbow`, `${s}_wrist`, `${s}_hand`, `${s}_tip`];
const LEG = (s) => [`${s}_hip`, `${s}_knee`, `${s}_ankle`, `${s}_foot`, `${s}_toe`];

/** Mean-shape joints (A-pose, metres, feet on y=0, facing +z, the character's left is +x). */
export function baseJoints() {
  const J = {
    pelvis: [0, 0.86, -0.005],
    l_hip: [0.082, 0.82, -0.005],
    spine1: [0, 0.95, -0.006],
    l_knee: [0.088, 0.46, 0.008],
    spine2: [0, 1.05, -0.01],
    l_ankle: [0.092, 0.085, -0.014],
    spine3: [0, 1.15, -0.014],
    l_foot: [0.095, 0.022, 0.085],
    l_toe: [0.097, 0.02, 0.15],
    neck: [0, 1.245, -0.02],
    l_collar: [0.028, 1.225, -0.018],
    head: [0, 1.33, -0.01],
    headTop: [0, 1.535, -0.01],
    l_shoulder: [0.148, 1.215, -0.024],
  };
  const d = norm([0.6, -0.8, 0.02]);
  const d2 = norm([0.57, -0.8, 0.12]);
  J.l_elbow = add(J.l_shoulder, mul(d, 0.27));
  J.l_wrist = add(J.l_elbow, mul(d2, 0.235));
  J.l_hand = add(J.l_wrist, mul(d2, 0.07));
  J.l_tip = add(J.l_hand, mul(d2, 0.06));
  for (const k of Object.keys(J)) if (k.startsWith('l_')) J['r_' + k.slice(2)] = [-J[k][0], J[k][1], J[k][2]];
  // extras: cape chains hang from the upper back, ponytail from the back of the head
  for (const [s, sx] of [['L', 1], ['R', -1]]) {
    J[`cape${s}0`] = [0.075 * sx, 1.2, -0.13];
    J[`cape${s}1`] = [0.11 * sx, 0.9, -0.19];
    J[`cape${s}2`] = [0.15 * sx, 0.6, -0.245];
    J[`cape${s}3`] = [0.19 * sx, 0.3, -0.29];
  }
  J.pony0 = [0, 1.45, -0.118];
  J.pony1 = [0, 1.34, -0.17];
  J.pony2 = [0, 1.22, -0.185];
  J.pony3 = [0, 1.1, -0.175];
  for (const k of ['headTop', 'pony0', 'pony1', 'pony2', 'pony3']) J[k] = toHeadWorld(J[k]);
  return J;
}

/** Joints for shape coefficients beta (analytic; the regressor reproduces the SMPL ones from the mesh). */
export function jointsFor(beta) {
  const J = baseJoints();
  const [b0, b1, b2, b3, b4, b5] = beta;
  const hipY = J.l_hip[1];
  // legs
  const f = 1 + 0.07 * b3;
  const lower = new Set([...LEG('l'), ...LEG('r')]);
  for (const k of Object.keys(J)) {
    if (lower.has(k)) J[k][1] *= f;
    else J[k][1] += hipY * (f - 1);
  }
  // stature
  for (const k of Object.keys(J)) J[k][1] *= 1 + 0.05 * b0;
  // widths
  for (const s of ['l', 'r']) {
    const sg = s === 'l' ? 1 : -1;
    const dxArm = sg * 0.148 * (0.1 * b2 + 0.05 * b1 + 0.03 * b5);
    for (const k of ARM(s)) J[k][0] += dxArm;
    J[`${s}_collar`][0] += dxArm * 0.3;
    const dxLeg = sg * 0.082 * (-0.06 * b2 + 0.04 * b1);
    for (const k of LEG(s)) J[k][0] += dxLeg;
  }
  // head
  const hs = 1 + 0.09 * b4;
  for (const k of ['headTop', 'pony0', 'pony1', 'pony2', 'pony3']) J[k] = add(J.head, mul(sub(J[k], J.head), hs));
  return J;
}

/** Radial scale of a body bone for beta: [sx, sz] in world axes for the trunk, [s, s] for limbs. */
export function radialFor(bone, beta) {
  const [, b1, b2, , b4, b5] = beta;
  switch (bone) {
    case 'pelvis': case 'spine1':
      return [1 + 0.1 * b1 - 0.06 * b2, 1 + 0.12 * b1];
    case 'spine2': case 'spine3':
      return [1 + 0.1 * b1 + 0.06 * b2 + 0.04 * b5, 1 + 0.12 * b1 + 0.04 * b5];
    case 'neck': return [1 + 0.06 * b1, 1 + 0.06 * b1];
    case 'head': return [1 + 0.09 * b4, 1 + 0.09 * b4];
    default: {
      if (/collar/.test(bone)) { const s = 1 + 0.06 * b1 + 0.05 * b5; return [s, s]; }
      if (/shoulder|elbow/.test(bone)) { const s = 1 + 0.1 * b1 + 0.15 * b5; return [s, s]; }
      if (/wrist|hand/.test(bone)) { const s = 1 + 0.04 * b1; return [s, s]; }
      if (/hip|knee/.test(bone)) { const s = 1 + 0.1 * b1 + 0.12 * b5; return [s, s]; }
      return [1, 1];
    }
  }
}

/** The segment a body bone covers, for mapping a vertex from one shape to another. */
export function segmentOf(J, bone) {
  const ends = {
    pelvis: 'spine1', spine1: 'spine2', spine2: 'spine3', spine3: 'neck', neck: 'head', head: 'headTop',
  };
  if (ends[bone]) return [J[bone], J[ends[bone]]];
  const m = /^([lr])_(\w+)$/.exec(bone);
  const s = m[1], part = m[2];
  const next = { hip: 'knee', knee: 'ankle', ankle: 'foot', foot: 'toe', collar: 'shoulder', shoulder: 'elbow', elbow: 'wrist', wrist: 'hand', hand: 'tip' }[part];
  return [J[bone], J[`${s}_${next}`]];
}

// small vector helpers
export function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
export function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
export function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
export function norm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
