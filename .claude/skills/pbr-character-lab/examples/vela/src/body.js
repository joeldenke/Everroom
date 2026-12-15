// Vela, the star cartographer: body, face, clothes and hair as signed distance fields on the SMPL-style skeleton.
import { smin, smax, sphere, cone, ellipsoid, box, tube, bezier, bezier3, basisY, v, U, lowerBound } from './sdf.js';
import { baseJoints, H0, HEAD_SCALE } from './rig.js';

// evaluate a design-space SDF in the scaled head
const HS = HEAD_SCALE;
const toDesign = (x, y, z) => [H0[0] + (x - H0[0]) / HS, H0[1] + (y - H0[1]) / HS, H0[2] + (z - H0[2]) / HS];
const scaled = (f) => (x, y, z) => { const q = toDesign(x, y, z); return f(q[0], q[1], q[2]) * HS; };
const toWorld = (p) => [H0[0] + (p[0] - H0[0]) * HS, H0[1] + (p[1] - H0[1]) * HS, H0[2] + (p[2] - H0[2]) * HS];

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function buildShapes() {
  const J = baseJoints();
  const prims = []; // { bone, p }
  const P = (bone, p) => { prims.push({ bone, p }); return p; };

  // ---- trunk
  const trunk = [
    P('pelvis', ellipsoid([0, 0.865, -0.008], [0.126, 0.1, 0.09])),
    P('pelvis', ellipsoid([0.052, 0.83, -0.04], [0.068, 0.072, 0.062])),
    P('pelvis', ellipsoid([-0.052, 0.83, -0.04], [0.068, 0.072, 0.062])),
    P('spine1', ellipsoid([0, 0.97, -0.008], [0.1, 0.085, 0.076])),
    P('spine2', ellipsoid([0, 1.06, -0.01], [0.113, 0.09, 0.083])),
    P('spine3', ellipsoid([0, 1.145, -0.014], [0.126, 0.095, 0.087])),
    P('spine3', ellipsoid([0.04, 1.12, 0.03], [0.048, 0.042, 0.04])),
    P('spine3', ellipsoid([-0.04, 1.12, 0.03], [0.048, 0.042, 0.04])),
  ];
  const neckP = P('neck', cone([0, 1.19, -0.02], [0, 1.34, -0.014], 0.036, 0.032));
  const collars = ['l', 'r'].map((s) => P(`${s}_collar`, cone(J[`${s}_collar`], J[`${s}_shoulder`], 0.052, 0.046)));

  // ---- limbs
  const limbs = [];
  for (const s of ['l', 'r']) {
    const sg = s === 'l' ? 1 : -1;
    const sh = J[`${s}_shoulder`], el = J[`${s}_elbow`], wr = J[`${s}_wrist`], ha = J[`${s}_hand`];
    const d = v.norm(v.sub(el, sh)), d2 = v.norm(v.sub(ha, wr));
    limbs.push(P(`${s}_shoulder`, sphere(v.add(sh, v.mul(d, 0.02)), 0.046)));
    limbs.push(P(`${s}_shoulder`, cone(sh, el, 0.04, 0.029)));
    limbs.push(P(`${s}_elbow`, cone(el, wr, 0.029, 0.022)));
    const hb = basisY(d2, [sg, 0, 0]);
    limbs.push(P(`${s}_wrist`, ellipsoid(v.add(wr, v.mul(d2, 0.048)), [0.02, 0.05, 0.034], hb)));
    const th0 = v.add(v.add(wr, v.mul(d2, 0.02)), v.mul(hb[2], 0.026));
    limbs.push(P(`${s}_wrist`, cone(th0, v.add(th0, v.add(v.mul(d2, 0.03), v.mul(hb[2], 0.016))), 0.012, 0.009)));
    const palm = v.add(wr, v.mul(d2, 0.048));
    for (let f = 0; f < 4; f++) {
      const k0 = v.add(v.add(palm, v.mul(d2, 0.036)), v.mul(hb[2], 0.021 - f * 0.014));
      const fd = v.norm(v.add(v.mul(d2, 1), v.mul(hb[0], -sg * 0.35)));
      const len = [0.044, 0.05, 0.047, 0.038][f];
      limbs.push(P(`${s}_wrist`, cone(k0, v.add(k0, v.mul(fd, len)), 0.0085, 0.0068)));
    }
    const hip = J[`${s}_hip`], kn = J[`${s}_knee`], an = J[`${s}_ankle`];
    limbs.push(P(`${s}_hip`, cone(hip, kn, 0.074, 0.046)));
    limbs.push(P(`${s}_knee`, cone(kn, an, 0.046, 0.03)));
    limbs.push(P(`${s}_knee`, ellipsoid(v.add(v.lerp(kn, an, 0.3), [0, 0, -0.014]), [0.04, 0.095, 0.042])));
    limbs.push(P(`${s}_ankle`, ellipsoid([0.095 * sg, 0.04, 0.045], [0.034, 0.032, 0.085])));
    limbs.push(P(`${s}_foot`, ellipsoid([0.097 * sg, 0.026, 0.115], [0.033, 0.022, 0.04])));
  }

  // ---- head: base shape first, then features placed on its surface
  const cranium = P('head', ellipsoid([0, 1.428, -0.012], [0.088, 0.1, 0.097]));
  const face = P('head', cone([0, 1.405, 0.004], [0, 1.318, 0.044], 0.077, 0.02));
  const cheeks = [1, -1].map((sg) => P('head', ellipsoid([0.04 * sg, 1.372, 0.03], [0.034, 0.028, 0.03])));
  const ears = [1, -1].map((sg) => P('head', ellipsoid([0.086 * sg, 1.395, -0.008], [0.011, 0.024, 0.016])));
  // a carved fairy-tale puppet's planes: brow ridges (the left a touch higher), high cheekbones, a pointed chin
  const ridges = [1, -1].map((sg) => P('head', ellipsoid([0.036 * sg, 1.452 + (sg > 0 ? 0.0012 : 0), 0.071], [0.025, 0.0085, 0.012], basisY([0, 1, 0], [1, 0, -0.35 * sg]))));
  const cheekbones = [1, -1].map((sg) => P('head', ellipsoid([0.062 * sg, 1.382, 0.042], [0.017, 0.011, 0.018])));
  const chinTip = P('head', ellipsoid([0, 1.318, 0.057], [0.012, 0.012, 0.012]));
  const headBase = (x, y, z) => {
    let d = smin(cranium.d(x, y, z), face.d(x, y, z), 0.045);
    d = smin(d, cheeks[0].d(x, y, z), 0.03); d = smin(d, cheeks[1].d(x, y, z), 0.03);
    if (z > 0.02) {
      for (const r of ridges) d = smin(d, r.d(x, y, z), 0.012);
      for (const c of cheekbones) d = smin(d, c.d(x, y, z), 0.014);
      d = smin(d, chinTip.d(x, y, z), 0.014);
    }
    return d;
  };
  const faceZ = (x, y) => {
    let lo = -0.05, hi = 0.25;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (headBase(x, y, m) < 0) lo = m; else hi = m; }
    return lo;
  };
  const eyeY = 1.404, eyeX = 0.035;
  const eyes = [1, -1].map((sg) => {
    const fz = faceZ(eyeX * sg, eyeY);
    return { c: [eyeX * sg, eyeY, fz - 0.0108], r: [0.025, 0.032, 0.0112], sg, fz };
  });
  const sockets = eyes.map((e) => ellipsoid(e.c, [e.r[0] + 0.0025, e.r[1] + 0.0025, e.r[2] + 0.0025]));
  // where the eye leaves the face: the rim the lashes sit on
  const eyeRim = (e, th) => {
    let lo = 0, hi = 1;
    for (let i = 0; i < 30; i++) {
      const m = (lo + hi) / 2;
      const dx = Math.cos(th) * m, dy = Math.sin(th) * m;
      const front = e.c[2] + e.r[2] * Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy));
      const x = e.c[0] + e.sg * dx * e.r[0], y = e.c[1] + dy * e.r[1];
      if (front > faceZ(x, y)) lo = m; else hi = m;
    }
    const x = e.c[0] + e.sg * Math.cos(th) * lo * e.r[0], y = e.c[1] + Math.sin(th) * lo * e.r[1];
    return [x, y, faceZ(x, y)];
  };
  // a longer nose with a carved bridge and a slightly drooping tip
  const nose = P('head', ellipsoid([0, 1.381, faceZ(0, 1.381) - 0.002], [0.0078, 0.02, 0.013], basisY(v.norm([0, 1, -0.45]))));
  const bridge = P('head', cone([0, 1.414, faceZ(0, 1.414) - 0.002], [0, 1.39, faceZ(0, 1.39) - 0.001], 0.0055, 0.0065));
  const mouthPts = bezier([-0.0115, 1.3475, 0], [0, 1.3435, 0], [0.0115, 1.3475, 0], 6).map((p) => [p[0], p[1], faceZ(p[0], p[1]) + 0.0004]);
  const mouth = tube(mouthPts, mouthPts.map(() => 0.0015));
  const headOnlyD = (x, y, z) => {
    let d = headBase(x, y, z);
    if (z > 0.03) {
      d = smin(d, nose.d(x, y, z), 0.012);
      d = smin(d, bridge.d(x, y, z), 0.008);
      void sockets; // the eyes simply meet the face: the depth test draws a clean rim
      d = smax(d, -mouth.d(x, y, z), 0.0025);
    }
    d = smin(d, ears[0].d(x, y, z), 0.01); return smin(d, ears[1].d(x, y, z), 0.01);
  };
  const headOnly = scaled(headOnlyD);
  const headD = (x, y, z) => smin(headOnly(x, y, z), neckP.d(x, y, z), 0.03);

  const trunkU = U(trunk, 0.05);
  const trunkD = (x, y, z) => {
    let d = trunkU(x, y, z);
    d = smin(d, collars[0].d(x, y, z), 0.04); d = smin(d, collars[1].d(x, y, z), 0.04);
    return smin(d, neckP.d(x, y, z), 0.03);
  };
  const limbsU = U(limbs, 0.022);
  const headBS = { bs: [0, 1.42, 0, 0.16] };
  const bodyD = (x, y, z) => {
    let d = limbsU(x, y, z, trunkD(x, y, z));
    if (y > 1.22 && lowerBound(headBS, x, y, z) < d + 0.02) d = smin(d, headOnly(x, y, z), 0.02);
    return d;
  };

  // ---- clothes
  const shell = (d, t) => Math.abs(d) - t;
  const theta = (x, z) => Math.atan2(x, z + 0.01);
  const armInfo = (s) => {
    const sh = J[`${s}_shoulder`], el = J[`${s}_elbow`];
    return { sh, d: v.norm(v.sub(el, sh)), el, wr: J[`${s}_wrist`], ha: J[`${s}_hand`] };
  };
  const arms = { l: armInfo('l'), r: armInfo('r') };
  const along = (a, x, y, z) => (x - a.sh[0]) * a.d[0] + (y - a.sh[1]) * a.d[1] + (z - a.sh[2]) * a.d[2];
  const radial = (a, x, y, z) => {
    const t = along(a, x, y, z);
    const px = x - a.sh[0] - a.d[0] * t, py = y - a.sh[1] - a.d[1] * t, pz = z - a.sh[2] - a.d[2] * t;
    return Math.hypot(px, py, pz);
  };
  const sleeves = ['l', 'r'].map((s) => cone(arms[s].sh, v.add(arms[s].sh, v.mul(arms[s].d, 0.26)), 0.052, 0.05));
  const skirt = cone([0, 0.97, -0.008], [0, 0.6, -0.02], 0.112, 0.2);
  const hemY = (x, z) => { const th = theta(x, z); return 0.615 + 0.045 * (1 - Math.cos(th)) * 0.5 + 0.008 * Math.cos(th * 7); };
  const tunicBase = (x, y, z) => {
    let d = trunkD(x, y, z) - 0.011;
    const fold = y < 0.9 ? 0.005 * Math.sin(theta(x, z) * 11) * sstep(0.9, 0.7, y) : 0;
    d = smin(d, skirt.d(x, y, z * 1.22) * 0.85 - 0.004 + fold, 0.06);
    d = smin(d, sleeves[0].d(x, y, z), 0.03); d = smin(d, sleeves[1].d(x, y, z), 0.03);
    return d;
  };
  const tunicCut = (x, y, z) => {
    const top = y - 1.245;
    const vneck = Math.min(y - (1.165 + 0.85 * Math.abs(x)), z - 0.02);
    let o = Math.max(top, vneck);
    o = Math.max(o, hemY(x, z) - y);
    for (const s of ['l', 'r']) o = Math.max(o, Math.min(along(arms[s], x, y, z) - 0.25, 0.075 - radial(arms[s], x, y, z)));
    return o;
  };
  const tunicD = (x, y, z) => smax(shell(tunicBase(x, y, z), 0.005), tunicCut(x, y, z), 0.003);
  const trimD = (x, y, z) => {
    const cut = tunicCut(x, y, z);
    const band = Math.abs(cut + 0.009) - 0.0075;
    const d = shell(tunicBase(x, y, z) + 0.0002, 0.0068);
    return smax(smax(d, band, 0.002), cut + 0.0008, 0.002);
  };

  // shoulder mantle with a standing collar, open at the front clasp
  const mantleBase = (x, y, z) => {
    let d = trunkD(x, y, z) - 0.022;
    for (const s of ['l', 'r']) d = smin(d, sphere(v.add(arms[s].sh, v.mul(arms[s].d, 0.02)), 0.056).d(x, y, z), 0.04);
    return d;
  };
  const collar = cone([0, 1.19, -0.02], [0, 1.3, -0.035], 0.078, 0.088);
  const mantleCut = (x, y, z) => {
    const th = theta(x, z);
    const lowY = 1.075 + 0.035 * Math.cos(2 * th) + 0.012 * Math.cos(th * 9);
    let o = lowY - y;
    o = Math.max(o, y - (1.29 - 0.03 * Math.cos(th)));
    o = Math.max(o, Math.min(0.012 - Math.abs(x), z - 0.02, 1.25 - y + 0.2));
    return o;
  };
  const mantleD = (x, y, z) => {
    let d = shell(mantleBase(x, y, z), 0.0055);
    if (y > 1.17) d = smin(d, smax(shell(collar.d(x, y, z), 0.004), 1.19 - y, 0.004), 0.012);
    return smax(d, mantleCut(x, y, z), 0.003);
  };
  const mantleTrimD = (x, y, z) => {
    const cut = mantleCut(x, y, z);
    let base = mantleBase(x, y, z);
    if (y > 1.17) base = Math.min(base, collar.d(x, y, z));
    return smax(smax(shell(base, 0.0075), Math.abs(cut + 0.007) - 0.006, 0.002), cut + 0.0006, 0.002);
  };

  const beltY = (x, z) => 0.925 - 0.02 * Math.cos(theta(x, z));
  const beltD = (x, y, z) => smax(shell(tunicBase(x, y, z) - 0.009, 0.0055), Math.abs(y - beltY(x, z)) - 0.017, 0.003);
  const buckleP = [0, beltY(0, 0.1), 0];
  buckleP[2] = (() => { let lo = 0, hi = 0.2; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (tunicBase(0, buckleP[1], m) - 0.016 < 0) lo = m; else hi = m; } return lo; })();
  const pouchDir = v.norm([0.9, 0, 0.42]);
  const pouchR = (() => { let lo = 0, hi = 0.3; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (tunicBase(pouchDir[0] * m, 0.885, pouchDir[2] * m) < 0) lo = m; else hi = m; } return lo; })();
  const pouch = box([pouchDir[0] * (pouchR + 0.03), 0.885, pouchDir[2] * (pouchR + 0.03) - 0.004], [0.024, 0.032, 0.022], 0.009, basisY([0, 1, 0], [pouchDir[2], 0, -pouchDir[0]]));
  const buckle = box(buckleP, [0.022, 0.019, 0.005], 0.004);
  const beltAll = (x, y, z) => smin(beltD(x, y, z), pouch.d(x, y, z), 0.01);

  // gloves: solid over the hands and lower forearms, flared cuff
  const glove = (s) => {
    const a = arms[s];
    const d2 = v.norm(v.sub(a.ha, a.wr));
    const handPrims = prims.filter((p) => p.bone === `${s}_wrist`).map((p) => p.p);
    const fore = cone(v.lerp(a.el, a.wr, 0.3), a.wr, 0.0265, 0.0225);
    const cuff = cone(v.lerp(a.el, a.wr, 0.34), v.lerp(a.el, a.wr, 0.6), 0.033, 0.028);
    const cutStart = v.lerp(a.el, a.wr, 0.34);
    return (x, y, z) => {
      let d = fore.d(x, y, z);
      for (const p of handPrims) d = smin(d, p.d(x, y, z), 0.005);
      d -= 0.0035;
      d = smin(d, shell(cuff.d(x, y, z), 0.003), 0.004);
      const back = -((x - cutStart[0]) * d2[0] + (y - cutStart[1]) * d2[1] + (z - cutStart[2]) * d2[2]);
      return smax(d, back, 0.002);
    };
  };
  const gloves = { l: glove('l'), r: glove('r') };

  // boots: solid foot and shaft, folded cuff
  const boot = (s) => {
    const sg = s === 'l' ? 1 : -1;
    const kn = J[`${s}_knee`], an = J[`${s}_ankle`];
    const foot = [prims.find((p) => p.bone === `${s}_ankle`).p, prims.find((p) => p.bone === `${s}_foot`).p];
    const shaft = cone(an, v.lerp(an, kn, 0.78), 0.036, 0.047);
    const cuff = cone(v.lerp(an, kn, 0.7), v.lerp(an, kn, 0.86), 0.054, 0.06);
    const sole = box([0.096 * sg, 0.012, 0.06], [0.038, 0.012, 0.098], 0.01);
    const top = v.lerp(an, kn, 0.86);
    return {
      d(x, y, z) {
        let d = smin(foot[0].d(x, y, z), foot[1].d(x, y, z), 0.03);
        d = smin(d, shaft.d(x, y, z), 0.03) - 0.007;
        d = smin(d, sole.d(x, y, z), 0.006);
        d = smin(d, shell(cuff.d(x, y, z), 0.0035), 0.004);
        return smax(Math.max(d, -y), y - top[1], 0.002);
      },
      cuffBand(x, y, z) {
        return smax(shell(cuff.d(x, y, z) + 0.0005, 0.0045), Math.abs(y - top[1] + 0.006) - 0.005, 0.0015);
      },
    };
  };
  const boots = { l: boot('l'), r: boot('r') };

  // pauldron on the left shoulder: two lacquered plates
  const pauldron = (() => {
    const a = arms.l;
    const up = v.norm([0.55, 0.83, 0]);
    const plates = [0, 1].map((i) => ({
      s: sphere(v.add(v.add(a.sh, v.mul(a.d, 0.02 + 0.042 * i)), [0, 0.014 - 0.004 * i, -0.003]), 0.074 - 0.006 * i),
      c: v.add(a.sh, v.mul(a.d, 0.02 + 0.042 * i)),
    }));
    const cutOf = (pl, x, y, z) => -((x - pl.c[0]) * up[0] + (y - pl.c[1]) * up[1] + (z - pl.c[2]) * up[2]) - 0.004;
    return {
      d(x, y, z) {
        let d = 1e9;
        for (const pl of plates) d = Math.min(d, smax(shell(pl.s.d(x, y, z), 0.0045), cutOf(pl, x, y, z), 0.003));
        return d;
      },
      rim(x, y, z) {
        let d = 1e9;
        for (const pl of plates) {
          const c = cutOf(pl, x, y, z);
          d = Math.min(d, smax(smax(shell(pl.s.d(x, y, z), 0.006), Math.abs(c + 0.004) - 0.0035, 0.0015), c, 0.0015));
        }
        return d;
      },
    };
  })();

  // ---- hair
  const C = [0, 1.428, -0.012];
  const crown = [0, 1.55, -0.03];
  const capE = cranium;
  const capT = (x, y, z) => 0.002 + 0.013 * sstep(hairline(x, z), hairline(x, z) + 0.04, y);
  const cap = { d: (x, y, z) => capE.d(x, y, z) - capT(x, y, z) };
  const hairline = (x, z) => { const c = Math.cos(theta(x, z + 0.012)); return 1.375 + (c > 0 ? 0.087 : 0.06) * c; };
  const locks = [];
  const lockR = (n, r0, r1, pw = 0.8) => Array.from({ length: n + 1 }, (_, i) => r1 + (r0 - r1) * Math.pow(1 - i / n, pw));
  for (let i = -4; i <= 4; i++) {
    const x0 = i * 0.0165;
    const yEnd = i === 0 ? 1.466 : 1.46 + 0.01 * (Math.abs(i) % 2) - (Math.abs(i) === 4 ? 0.02 : 0);
    const xe = x0 * 1.3 + (i === 0 ? 0 : Math.sign(i) * 0.004);
    const p2 = [xe, yEnd, faceZ(xe, yEnd) + 0.011];
    const pts = bezier([x0 * 0.5, 1.548, 0.02], [x0 * 1.2, 1.535, 0.118], p2, 10);
    locks.push({ t: tube(pts, lockR(10, 0.012, 0.0025)), kind: 'bang' });
  }
  for (const sg of [1, -1]) {
    let pts = bezier3([0.07 * sg, 1.51, 0.045], [0.1 * sg, 1.45, 0.075], [0.098 * sg, 1.37, 0.07], [0.082 * sg, 1.29, 0.058], 12);
    locks.push({ t: tube(pts, lockR(12, 0.022, 0.004)), kind: 'side' });
    pts = bezier3([0.085 * sg, 1.5, 0.0], [0.11 * sg, 1.42, 0.03], [0.108 * sg, 1.34, 0.02], [0.094 * sg, 1.27, 0.005], 12);
    locks.push({ t: tube(pts, lockR(12, 0.024, 0.005)), kind: 'side' });
  }
  for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) {
    const pts = bezier([Math.sin(a) * 0.05, 1.545, -0.04], [Math.sin(a) * 0.118, 1.47, -0.012 - Math.cos(a) * 0.125], [Math.sin(a) * 0.098, 1.335, -0.012 - Math.cos(a) * 0.098], 10);
    locks.push({ t: tube(pts, lockR(10, 0.03, 0.012)), kind: 'back' });
  }
  const ponyPts = bezier3([0, 1.448, -0.118], [0, 1.43, -0.205], [0.0, 1.27, -0.205], [0.012, 1.1, -0.175], 16);
  const ponyR = ponyPts.map((_, i) => { const t = i / 16; return 0.026 + 0.012 * Math.sin(Math.PI * Math.min(1, t * 1.6)) - 0.03 * t * t; });
  locks.push({ t: tube(ponyPts, ponyR.map((r) => Math.max(r, 0.006))), kind: 'pony' });
  for (const sg of [1, -1]) {
    const pts = ponyPts.map((p, i) => [p[0] + sg * 0.007 * Math.sin((i / 16) * Math.PI), p[1] - 0.004, p[2] - 0.008]);
    locks.push({ t: tube(pts, ponyR.map((r) => Math.max(r * 0.6, 0.004))), kind: 'pony' });
  }
  locks.push({ t: tube(bezier([0.004, 1.545, 0.0], [0.012, 1.615, 0.03], [0.036, 1.59, 0.075], 8), lockR(8, 0.008, 0.0018)), kind: 'ahoge' });
  const hairPartsD = (x, y, z) => {
    let best = smax(cap.d(x, y, z), hairline(x, z) - y, 0.012), idx = -1;
    let d = best;
    for (let i = 0; i < locks.length; i++) {
      if (lowerBound(locks[i].t, x, y, z) > best) continue;
      const di = locks[i].t.d(x, y, z);
      if (di < best) { best = di; idx = i; }
      d = smin(d, di, 0.007);
    }
    return { d, idx };
  };
  const lockU = U(locks.map((l) => l.t), 0.007);
  const hairDD = (x, y, z) => lockU(x, y, z, smax(cap.d(x, y, z), hairline(x, z) - y, 0.012));
  const hairD = scaled(hairDD);
  const hairParts = (x, y, z) => {
    const q = toDesign(x, y, z);
    const r = hairPartsD(q[0], q[1], q[2]);
    r.q = q; r.dir = r.idx >= 0 ? locks[r.idx].t.dir(q[0], q[1], q[2]) : null;
    return r;
  };

  // lash lines and brows
  const lashTubes = [];
  for (const e of eyes) {
    const sg = e.sg;
    const ring = (th, grow) => {
      const p = eyeRim(e, th);
      const x = p[0] + sg * Math.cos(th) * grow, y = p[1] + Math.sin(th) * grow;
      return [x, y, faceZ(x, y) + 0.0014];
    };
    const up = []; const ur = [];
    for (let i = 0; i <= 14; i++) { const th = (0.05 + (i / 14) * 0.9) * Math.PI; up.push(ring(th, 0.0016)); ur.push(0.0015 + 0.0013 * Math.max(0, Math.cos(th)) + 0.0006 * Math.sin(th)); }
    lashTubes.push(tube(up, ur));
    const o = up[0];
    lashTubes.push(tube([o, [o[0] + sg * 0.0055, o[1] + 0.0035, o[2] - 0.003]], [0.0022, 0.0006]));
    const lo = []; const lr = [];
    for (let i = 0; i <= 4; i++) { const th = -(0.04 + (i / 4) * 0.16) * Math.PI; lo.push(ring(th, 0.0008)); lr.push(0.0009 * (1 - i / 5)); }
    lashTubes.push(tube(lo, lr.map((r) => Math.max(r, 0.0004))));
    const bx = e.c[0];
    const brow = bezier([bx - sg * 0.017, 1.446, 0], [bx + sg * 0.002, 1.4535, 0], [bx + sg * 0.021, 1.447, 0], 8).map((p) => [p[0], p[1], faceZ(p[0], p[1]) + 0.0015]);
    lashTubes.push(tube(brow, brow.map((_, i) => 0.0022 - 0.0011 * (i / 8))));
  }
  const lashD = scaled(U(lashTubes, 0));

  // face colour (linear-ish sRGB tints, converted by the caller)
  // painted porcelain: a pale cool base, warm blood where the skin is thin, mauve lids, cool hollows, freckles
  const skin = [0.95, 0.92, 0.92];
  const hash = (a, b, c) => { const h = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return h - Math.floor(h); };
  const skinColor = (wx, wy, wz) => {
    const [x, y, z] = toDesign(wx, wy, wz);
    let c = skin.slice();
    const mixC = (col, t) => { c = [c[0] + (col[0] - c[0]) * t, c[1] + (col[1] - c[1]) * t, c[2] + (col[2] - c[2]) * t]; };
    if (y > 1.3 && z > 0) {
      for (const sg of [1, -1]) {
        const dd = Math.hypot(x - 0.045 * sg, (y - 1.37) * 1.3, 0);
        mixC([0.98, 0.62, 0.62], 0.28 * Math.exp(-(dd * dd) / (2 * 0.013 * 0.013)));
        const de = Math.hypot((x - eyeX * sg) / 1.3, (y - eyeY - 0.038) / 0.6);
        mixC([0.56, 0.42, 0.57], 0.8 * Math.exp(-(de * de) / (2 * 0.011 * 0.011)));
        // under-eye hollow and temple shadow, cool
        const du = Math.hypot((x - eyeX * sg) / 1.4, y - (eyeY - 0.038));
        mixC([0.66, 0.66, 0.8], 0.5 * Math.exp(-(du * du) / (2 * 0.007 * 0.007)));
        const dt = Math.hypot(x - 0.075 * sg, y - 1.425);
        mixC([0.8, 0.76, 0.84], 0.35 * Math.exp(-(dt * dt) / (2 * 0.014 * 0.014)));
        // a soft shade under each cheekbone gives the carved planes
        const dc = Math.hypot((x - 0.058 * sg) / 1.6, y - 1.362);
        mixC([0.84, 0.68, 0.68], 0.3 * Math.exp(-(dc * dc) / (2 * 0.008 * 0.008)));
      }
      // freckles over the nose and upper cheeks, in 1.6 mm cells
      const fx = Math.floor(x / 0.003), fy = Math.floor(y / 0.003), fzc = Math.floor(z / 0.003);
      const band = Math.exp(-Math.pow((y - 1.388) / 0.012, 2)) * Math.exp(-Math.pow(x / 0.06, 2));
      if (hash(fx, fy, fzc) > 0.8) mixC([0.78, 0.6, 0.52], 0.3 * band);
      // the nose tip and ear-side blush
      const dtip = Math.hypot(x, y - 1.371);
      mixC([0.96, 0.6, 0.58], 0.35 * Math.exp(-(dtip * dtip) / (2 * 0.005 * 0.005)));
      const dm = mouth.d(x, y, z);
      mixC([0.62, 0.24, 0.34], 0.75 * Math.exp(-Math.max(0, dm) / 0.0022));
      const dn = Math.hypot(x, y - 1.373);
      mixC([0.98, 0.68, 0.64], 0.25 * Math.exp(-(dn * dn) / (2 * 0.006 * 0.006)));
    }
    return c;
  };

  // weights helper: distance to each body bone's own primitives
  const boneOf = prims.map((p) => p.bone);
  const primOf = prims.map((p) => p.p);

  return {
    J, prims, boneOf, primOf, bodyD, trunkD, headD, faceZ,
    // rimTop and rimBot: where the eyeball leaves the face over its middle (design space), the visible opening
    eyes: eyes.map((e) => ({ c: toWorld(e.c), r: e.r.map((r) => r * HS), sg: e.sg, rimTop: eyeRim(e, Math.PI / 2)[1], rimBot: eyeRim(e, -Math.PI / 2)[1] })),
    tunicD, trimD, tunicBase, tunicCut, mantleBase, mantleCut, collarD: (x, y, z) => collar.d(x, y, z), mantleD, mantleTrimD, beltAll, buckle, gloves, boots, pauldron,
    hairD, hairParts, locks, crown: toWorld(crown), C, lashD, skinColor, ponyPts, buckleP,
  };
}
