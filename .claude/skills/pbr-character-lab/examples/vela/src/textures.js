// Procedural textures painted on canvases: the iris, the cape's star chart and the pedestal's engraving.
import * as THREE from 'three';

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function irisTexture() {
  const W = 1024, H = 512;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  // sclera: warm white with a soft shadow under the upper lid
  const sg = g.createLinearGradient(0, 0, 0, H);
  sg.addColorStop(0, '#8f86a8'); sg.addColorStop(0.3, '#e9e4ef'); sg.addColorStop(0.55, '#f4f0f4'); sg.addColorStop(1, '#ddd6e2');
  g.fillStyle = sg; g.fillRect(0, 0, W, H);
  const cx = W * 0.25, cy = H * 0.5, rx = W * 0.078, ry = H * 0.215;
  g.save();
  g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.clip();
  // iris: deep indigo at the top to moonlit cyan at the bottom (light enters from above in anime eyes)
  const ig = g.createLinearGradient(0, cy - ry, 0, cy + ry);
  ig.addColorStop(0, '#191a4a'); ig.addColorStop(0.35, '#2b3f8f'); ig.addColorStop(0.75, '#3fa7c9'); ig.addColorStop(1, '#a6f0ef');
  g.fillStyle = ig; g.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
  // radial fibres
  const r = rng(7);
  g.globalAlpha = 0.25;
  for (let i = 0; i < 220; i++) {
    const a = r() * Math.PI * 2, l0 = 0.35 + r() * 0.2, l1 = 0.8 + r() * 0.2;
    g.strokeStyle = r() < 0.5 ? '#bff6ff' : '#0f1440';
    g.lineWidth = 1 + r() * 1.5;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * rx * l0, cy + Math.sin(a) * ry * l0);
    g.lineTo(cx + Math.cos(a) * rx * l1, cy + Math.sin(a) * ry * l1);
    g.stroke();
  }
  g.globalAlpha = 1;
  // pupil, a tall ellipse
  const pg = g.createRadialGradient(cx, cy, 0, cx, cy, rx * 0.45);
  pg.addColorStop(0, '#05061a'); pg.addColorStop(0.75, '#0b0d2c'); pg.addColorStop(1, 'rgba(11,13,44,0)');
  g.fillStyle = pg; g.beginPath(); g.ellipse(cx, cy - ry * 0.04, rx * 0.36, ry * 0.42, 0, 0, Math.PI * 2); g.fill();
  // limbal ring
  g.lineWidth = rx * 0.12; g.strokeStyle = 'rgba(12,14,50,0.85)';
  g.beginPath(); g.ellipse(cx, cy, rx * 0.97, ry * 0.97, 0, 0, Math.PI * 2); g.stroke();
  // a painted star-shaped sparkle low in the iris (the moon in her eyes)
  g.fillStyle = 'rgba(220,255,255,0.85)';
  star(g, cx + rx * 0.3, cy + ry * 0.45, rx * 0.13, rx * 0.04, 4);
  g.restore();
  // the upper lid's shadow over the iris
  const lg = g.createLinearGradient(0, cy - ry * 1.1, 0, cy - ry * 0.2);
  lg.addColorStop(0, 'rgba(20,12,40,0.75)'); lg.addColorStop(1, 'rgba(20,12,40,0)');
  g.fillStyle = lg; g.fillRect(cx - rx * 1.6, cy - ry * 1.2, rx * 3.2, ry);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function star(g, x, y, R, r, n) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 ? r : R;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath(); g.fill();
}

/** The cape: indigo velvet with gold-thread constellations; colour, ORM (roughness G, metal B) and emission. */
export function capeTextures() {
  const S = 1024;
  const mk = () => { const c = document.createElement('canvas'); c.width = S; c.height = S; return [c, c.getContext('2d')]; };
  const [cc, cg] = mk(), [oc, og] = mk(), [ec, eg] = mk();
  cg.fillStyle = '#2a2868'; cg.fillRect(0, 0, S, S);
  // subtle velvet nap variation
  const r = rng(11);
  for (let i = 0; i < 4000; i++) { cg.fillStyle = `rgba(${r() < 0.5 ? '60,55,140' : '18,16,60'},0.08)`; cg.fillRect(r() * S, r() * S, 3 + r() * 10, 1 + r() * 3); }
  og.fillStyle = 'rgb(0,230,0)'; og.fillRect(0, 0, S, S);
  eg.fillStyle = '#000'; eg.fillRect(0, 0, S, S);
  const gold = (g, w) => { g.strokeStyle = g === cg ? '#f1c76a' : g === og ? 'rgb(0,90,255)' : '#5a4a20'; g.lineWidth = w; };
  // border
  for (const g of [cg, og]) {
    gold(g, 14); g.strokeRect(22, 22, S - 44, S - 44);
    gold(g, 4); g.strokeRect(46, 46, S - 92, S - 92);
  }
  // constellations
  const stars = [];
  for (let k = 0; k < 9; k++) {
    const cx = 140 + r() * (S - 280), cy = 140 + r() * (S - 280), n = 3 + Math.floor(r() * 4);
    let px = cx, py = cy;
    const pts = [[px, py]];
    for (let i = 0; i < n; i++) { px += (r() - 0.5) * 220; py += (r() - 0.5) * 220; px = Math.min(S - 90, Math.max(90, px)); py = Math.min(S - 90, Math.max(90, py)); pts.push([px, py]); }
    for (const g of [cg, og]) {
      gold(g, 3);
      g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    }
    stars.push(...pts);
  }
  for (let i = 0; i < 90; i++) stars.push([60 + r() * (S - 120), 60 + r() * (S - 120), 1]);
  for (const [x, y, small] of stars) {
    const R = small ? 4 + r() * 4 : 12 + r() * 8;
    cg.fillStyle = '#ffe3a0'; star(cg, x, y, R, R * 0.35, 4);
    og.fillStyle = 'rgb(0,60,255)'; star(og, x, y, R, R * 0.35, 4);
    const eg2 = eg.createRadialGradient(x, y, 0, x, y, R * 1.6);
    eg2.addColorStop(0, '#ffe7b0'); eg2.addColorStop(1, 'rgba(255,231,176,0)');
    eg.fillStyle = eg2; eg.beginPath(); eg.arc(x, y, R * 1.6, 0, Math.PI * 2); eg.fill();
  }
  const tex = (c, srgbSpace) => { const t = new THREE.CanvasTexture(c); if (srgbSpace) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  return { map: tex(cc, true), orm: tex(oc, false), emissive: tex(ec, true) };
}

/** The pedestal top: an engraved star map. */
export function pedestalTexture() {
  const S = 1024;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  g.strokeStyle = '#f3d08a'; g.fillStyle = '#f3d08a';
  const C = S / 2;
  g.lineWidth = 3;
  for (const rr of [0.46, 0.43, 0.3]) { g.beginPath(); g.arc(C, C, S * rr, 0, Math.PI * 2); g.stroke(); }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    g.beginPath(); g.moveTo(C + Math.cos(a) * S * 0.43, C + Math.sin(a) * S * 0.43); g.lineTo(C + Math.cos(a) * S * (i % 2 ? 0.4 : 0.37), C + Math.sin(a) * S * (i % 2 ? 0.4 : 0.37)); g.stroke();
  }
  const r = rng(3);
  for (let i = 0; i < 60; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * S * 0.28;
    star(g, C + Math.cos(a) * d, C + Math.sin(a) * d, 3 + r() * 7, 1.5 + r() * 2, 4);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
