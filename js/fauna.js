/**
 * fauna.js — 動物、人物與單車模型，以及它們的動作
 */
import * as THREE from 'three';
import { part, merge, cyl, box, ball } from './flora.js';

export const skinMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const mesh = (parts, shadow = true) => { const m = new THREE.Mesh(merge(parts), skinMat); m.castShadow = shadow; return m; };
/** 兩點之間的圓柱 */
export function rod(a, b, r, color, n = 6) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = cyl(r, r, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); const c = A.add(B).multiplyScalar(0.5); return part(g, color, { p: c.toArray() });
}

/* ---------- 鳥類（朝向 +z） ---------- */
const BIRDS = {
  egret: { body: '#ffffff', neck: '#ffffff', head: '#ffffff', beak: '#2b2b2b', leg: '#222222', wing: '#ffffff', tip: '#eef2f2', L: 0.62, legL: 0.6, neckL: 0.62, beakL: 0.3, foot: '#e8c531' },
  stilt: { body: '#ffffff', neck: '#ffffff', head: '#fafafa', beak: '#1b1b1b', leg: '#e6788a', wing: '#1c2126', tip: '#111418', L: 0.48, legL: 0.72, neckL: 0.34, beakL: 0.26 },
  jacana: { body: '#3a2618', neck: '#e8bd45', head: '#ffffff', beak: '#54707c', leg: '#6f8586', wing: '#ffffff', tip: '#5b3d25', L: 0.52, legL: 0.4, neckL: 0.24, beakL: 0.13, tail: 0.95, toes: true },
  snipe: { body: '#7c6a45', neck: '#8c3f28', head: '#6e3322', beak: '#d79a63', leg: '#8e9560', wing: '#6f7a55', tip: '#4d5139', L: 0.46, legL: 0.24, neckL: 0.15, beakL: 0.26, eyeRing: '#ffffff', belly: '#f4efe2' },
  moorhen: { body: '#2c3438', neck: '#2c3438', head: '#23292c', beak: '#d8301f', leg: '#b3b64a', wing: '#4a3d30', tip: '#332a22', L: 0.52, legL: 0.1, neckL: 0.16, beakL: 0.14, shield: '#e33b25' },
  kite: { body: '#f3f5f5', neck: '#eef1f2', head: '#f1f3f4', beak: '#262626', leg: '#e0b52f', wing: '#a9b4bb', tip: '#22272a', L: 0.5, legL: 0.12, neckL: 0.06, beakL: 0.08, eye: '#c81f1a', raptor: true, tail: 0.3, tailC: '#dfe4e6' }
};
export function bird(kind, flying = false) {
  const b = BIRDS[kind], g = new THREE.Group(), p = [], y = b.legL + 0.14, L = b.L;
  p.push(part(ball(0.5, 12, 8), b.body, { p: [0, y, 0], s: [L * 0.52, L * 0.52, L], r: [flying ? 0 : -0.18, 0, 0] }));
  if (b.belly) p.push(part(ball(0.5, 10, 6), b.belly, { p: [0, y - 0.045, 0.02], s: [L * 0.46, L * 0.44, L * 0.85] }));
  const nz = L * 0.42, hy = flying ? y + 0.06 : y + b.neckL, hz = nz + (flying ? b.neckL * 0.55 : b.neckL * 0.32);
  if (b.neckL > 0.3 && !flying) { p.push(rod([0, y + 0.02, nz - 0.06], [0, y + b.neckL * 0.45, nz + b.neckL * 0.38], L * 0.1, b.neck), rod([0, y + b.neckL * 0.45, nz + b.neckL * 0.38], [0, hy, hz], L * 0.08, b.neck)); }
  else p.push(rod([0, y, nz - 0.08], [0, hy, hz], L * 0.16, b.neck, 8));
  const hr = b.raptor ? 0.115 : 0.085; p.push(part(ball(hr, 10, 8), b.head, { p: [0, hy, hz], s: [0.9, 0.95, 1.1] }));
  p.push(part(new THREE.ConeGeometry(b.raptor ? 0.035 : 0.028, b.beakL, 6), b.beak, { p: [0, hy - (b.raptor ? 0.03 : 0.01), hz + hr * 0.8 + b.beakL / 2], r: [Math.PI / 2 + (b.raptor ? 0.5 : 0.08), 0, 0] }));
  for (const s of [-1, 1]) { if (b.eyeRing) p.push(part(ball(0.036, 7, 5), b.eyeRing, { p: [s * 0.06, hy + 0.02, hz + 0.03], s: [0.7, 0.8, 1.6] })); p.push(part(ball(0.018, 6, 5), b.eye ?? '#120c08', { p: [s * hr * 0.88, hy + 0.02, hz + 0.045] })); }
  if (b.shield) p.push(part(ball(0.045, 7, 5), b.shield, { p: [0, hy + 0.045, hz + 0.07] }));
  const tl = b.tail ?? 0.2; p.push(part(box(0.09, 0.025, tl), b.tailC ?? b.tip, { p: [0, y + (tl > 0.5 ? 0.02 : 0), -L * 0.45 - tl / 2], r: [tl > 0.5 ? 0.12 : 0.05, 0, 0] }));
  for (const s of [-1, 1]) {
    if (flying) p.push(rod([s * 0.05, y - 0.05, -L * 0.3], [s * 0.04, y - 0.04, -L * 0.45 - b.legL * 0.8], 0.012, b.leg, 4));
    else { p.push(rod([s * 0.07, y - 0.1, 0], [s * 0.07, 0, 0], 0.014, b.leg, 5)); const tn = b.toes ? 0.2 : 0.09; for (const a of [-0.6, 0, 0.6, 3.14]) p.push(rod([s * 0.07, 0.01, 0], [s * 0.07 + Math.sin(a) * tn, 0.01, Math.cos(a) * tn], 0.009, b.foot ?? b.leg, 4)); }
  }
  g.add(mesh(p));
  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(s * L * 0.2, y + 0.07, 0.03); const wl = flying ? L * 1.5 : L * 0.2;
    if (flying) {
      const sh = new THREE.Shape(); sh.moveTo(0, L * 0.26); sh.quadraticCurveTo(wl * 0.5, L * 0.42, wl, -L * 0.05); sh.quadraticCurveTo(wl * 0.55, -L * 0.42, 0, -L * 0.3); const sg = new THREE.ShapeGeometry(sh, 8); sg.rotateX(Math.PI / 2); if (s < 0) sg.scale(-1, 1, 1);
      const pg = part(sg, b.wing), c = pg.attributes.color, tc = new THREE.Color(b.tip); for (let i = 0; i < c.count; i++) if (Math.abs(pg.attributes.position.getX(i)) > wl * 0.68) c.setXYZ(i, tc.r, tc.g, tc.b);
      const m = new THREE.Mesh(pg, skinMat); m.castShadow = true; w.add(m);
    } else w.add(mesh([part(ball(0.5, 9, 6), b.wing, { p: [0, -0.05, -0.02], s: [0.1, L * 0.38, L * 0.95], r: [-0.2, 0, 0] }), part(ball(0.5, 7, 5), b.tip, { p: [0, -0.02, -L * 0.42], s: [0.07, L * 0.18, L * 0.45], r: [-0.05, 0, 0] })]));
    g.add(w); wings.push(w);
  }
  g.userData.wings = wings; return g;
}
export function owl() {
  const p = [part(ball(0.5, 12, 10), '#c79a5c', { p: [0, 0.42, 0], s: [0.46, 0.78, 0.44] }), part(ball(0.5, 10, 8), '#f4e6cc', { p: [0, 0.42, 0.05], s: [0.38, 0.68, 0.4] }), part(ball(0.2, 12, 9), '#8d6236', { p: [0, 0.84, 0] })];
  for (const s of [-1, 1]) p.push(part(ball(0.115, 10, 8), '#fbf1df', { p: [s * 0.062, 0.86, 0.12], s: [0.85, 1.12, 0.62] }), part(ball(0.028, 7, 6), '#130d09', { p: [s * 0.066, 0.875, 0.188] }), part(ball(0.5, 8, 6), '#7a5530', { p: [s * 0.22, 0.42, -0.04], s: [0.1, 0.68, 0.36] }), rod([s * 0.07, 0.1, 0.05], [s * 0.07, -0.02, 0.06], 0.03, '#efdcc0'));
  p.push(part(new THREE.ConeGeometry(0.022, 0.09, 5), '#e8c9a0', { p: [0, 0.81, 0.205], r: [2.6, 0, 0] }));
  const g = new THREE.Group(), m = mesh(p); g.add(m); return g;
}
export function fish(color = '#c9cdb8') { return mesh([part(ball(0.5, 8, 6), color, { s: [0.16, 0.2, 0.62] }), part(new THREE.ConeGeometry(0.13, 0.2, 4), color, { p: [0, 0, -0.36], r: [Math.PI / 2, 0, 0], s: [0.3, 1, 1] })], false); }

/* ---------- 人物（身高約 1.7，朝向 +z） ---------- */
export function person(o = {}) {
  const { skin = '#e2b48d', top = '#3f7f8c', bottom = '#3b4658', hair = '#2a211c', hat, vest, bag, kid = false, long = false, gray, item } = o, g = new THREE.Group(), p = [], hc = gray ? '#d9d6cf' : hair;
  p.push(part(cyl(0.17, 0.2, 0.52, 10), top, { p: [0, 1.1, 0], s: [1.1, 1, 0.75] }), part(ball(0.19, 10, 6), top, { p: [0, 1.34, 0], s: [1.15, 0.5, 0.72] }), part(cyl(0.2, 0.18, 0.2, 10), bottom, { p: [0, 0.82, 0], s: [1.05, 1, 0.78] }), part(cyl(0.055, 0.06, 0.12), skin, { p: [0, 1.44, 0] }), part(ball(0.145, 14, 11), skin, { p: [0, 1.6, 0], s: [0.92, 1.08, 0.98] }));
  p.push(part(new THREE.SphereGeometry(0.158, 14, 9, 0, 6.29, 0, 1.75), hc, { p: [0, 1.625, -0.018], r: [-0.32, 0, 0] })); if (long) p.push(part(ball(0.13, 9, 7), hc, { p: [0, 1.48, -0.09], s: [1, 1.35, 0.55] }));
  for (const s of [-1, 1]) p.push(part(ball(0.017, 6, 5), '#1c1512', { p: [s * 0.05, 1.605, 0.134] }), part(ball(0.022, 6, 5), '#dd8f78', { p: [s * 0.078, 1.56, 0.112], s: [1, 0.6, 0.5] }));
  p.push(part(ball(0.016, 6, 4), '#d39d78', { p: [0, 1.575, 0.143] }), part(box(0.05, 0.01, 0.01), '#a8513f', { p: [0, 1.535, 0.131] }));
  if (vest) p.push(part(cyl(0.185, 0.215, 0.44, 10), vest, { p: [0, 1.14, 0], s: [1.12, 1, 0.8] }), part(box(0.06, 0.42, 0.02), top, { p: [0, 1.14, 0.165] }));
  if (bag) p.push(part(box(0.27, 0.34, 0.15), bag, { p: [0, 1.16, -0.2] }), part(box(0.2, 0.13, 0.05), '#ffffff', { p: [0, 1.09, -0.285] }));
  if (hat === 'straw') p.push(part(new THREE.ConeGeometry(0.31, 0.17, 16), '#dcbf7f', { p: [0, 1.76, 0] }));
  if (hat === 'cap') p.push(part(new THREE.SphereGeometry(0.165, 12, 7, 0, 6.29, 0, 1.5), o.hatC ?? '#e0b030', { p: [0, 1.635, 0] }), part(box(0.2, 0.018, 0.14), o.hatC ?? '#e0b030', { p: [0, 1.65, 0.2] }));
  if (hat === 'helmet') p.push(part(new THREE.SphereGeometry(0.18, 12, 7, 0, 6.29, 0, 1.45), o.hatC ?? '#f4f4f0', { p: [0, 1.635, 0], s: [1, 1, 1.15] }));
  g.add(mesh(p));
  const limb = (x, y, len, r, c1, c2, foot) => { const l = new THREE.Group(); l.position.set(x, y, 0); const q = [part(cyl(r, r * 0.82, len, 7), c1, { p: [0, -len / 2, 0] })]; foot ? q.push(part(box(0.1, 0.075, 0.21), c2, { p: [0, -len - 0.02, 0.045] })) : q.push(part(ball(r * 1.05, 7, 5), c2, { p: [0, -len - 0.02, 0] })); l.add(mesh(q)); g.add(l); return l; };
  const legs = [limb(-0.095, 0.76, 0.7, 0.078, bottom, '#ece9e2', true), limb(0.095, 0.76, 0.7, 0.078, bottom, '#ece9e2', true)], arms = [limb(-0.245, 1.34, 0.5, 0.05, top, skin), limb(0.245, 1.34, 0.5, 0.05, top, skin)];
  if (item === 'binocular') { arms.forEach((a, i) => { a.rotation.x = -2.25; a.rotation.z = i ? -0.42 : 0.42; }); g.add(mesh([part(cyl(0.035, 0.045, 0.14, 8), '#22282b', { p: [-0.045, 1.61, 0.21], r: [1.57, 0, 0] }), part(cyl(0.035, 0.045, 0.14, 8), '#22282b', { p: [0.045, 1.61, 0.21], r: [1.57, 0, 0] })])); }
  if (item === 'board') { arms[0].rotation.x = -1.1; g.add(mesh([part(box(0.28, 0.02, 0.36), '#c28c4e', { p: [-0.12, 1.12, 0.42], r: [0.5, 0, 0] }), part(box(0.24, 0.01, 0.3), '#ffffff', { p: [-0.12, 1.135, 0.42], r: [0.5, 0, 0] })])); }
  if (item === 'cane') g.add(mesh([rod([0.3, 0.84, 0.2], [0.3, 0, 0.3], 0.018, '#7a5a3a')]));
  if (item === 'net') g.add(mesh([rod([0.27, 0.5, 0.2], [0.33, 2.1, 0.42], 0.018, '#b98d55'), part(new THREE.TorusGeometry(0.17, 0.015, 5, 14), '#eeeeee', { p: [0.35, 2.27, 0.45] })]));
  g.scale.setScalar(kid ? 0.76 : 1); Object.assign(g.userData, { legs, arms, item }); return g;
}
export function walkPose(g, ph, amp = 0.55) { const { legs, arms, item } = g.userData, s = Math.sin(ph) * amp; legs[0].rotation.x = s; legs[1].rotation.x = -s; if (item !== 'binocular') { if (item !== 'board') arms[0].rotation.x = -s * 0.8; arms[1].rotation.x = s * 0.8; } }
export function idlePose(g, t) { const { arms, item, wave } = g.userData; if (item === 'binocular') return; if (wave > 0) { arms[1].rotation.z = 2.5 + Math.sin(t * 9) * 0.3; arms[1].rotation.x = 0; } else { arms[1].rotation.z = 0.08; arms[1].rotation.x = Math.sin(t * 1.3) * 0.07; } }

/** 單車與騎士 */
export function cyclist(o = {}) {
  const g = new THREE.Group(), fc = o.frame ?? '#d2502f'; const wheels = [];
  for (const z of [-0.52, 0.52]) { const w = new THREE.Group(); w.position.set(0, 0.34, z); const q = [part(new THREE.TorusGeometry(0.32, 0.026, 6, 22), '#26282a', { r: [0, Math.PI / 2, 0] })]; for (let i = 0; i < 6; i++) q.push(part(cyl(0.006, 0.006, 0.62, 3), '#c9cdcf', { r: [i * Math.PI / 6, 0, 0] })); w.add(mesh(q)); g.add(w); wheels.push(w); }
  g.add(mesh([rod([0, 0.34, -0.52], [0, 0.42, 0], 0.02, fc), rod([0, 0.42, 0], [0, 0.86, -0.2], 0.022, fc), rod([0, 0.34, -0.52], [0, 0.78, -0.17], 0.018, fc), rod([0, 0.42, 0], [0, 0.82, 0.37], 0.026, fc), rod([0, 0.78, -0.17], [0, 0.84, 0.36], 0.024, fc), rod([0, 0.34, 0.52], [0, 1, 0.35], 0.02, fc), rod([-0.24, 1.02, 0.36], [0.24, 1.02, 0.36], 0.018, '#2b2b2b'), part(box(0.13, 0.05, 0.25), '#2b2b2b', { p: [0, 0.89, -0.21] })]));
  const r = person({ hat: 'helmet', ...o }); r.position.set(0, 0.13, -0.2); g.add(r); r.children[0].rotation.x = 0.28; r.children[0].position.set(0, 0.02, -0.18); r.userData.arms.forEach(a => { a.rotation.x = -1.15; a.position.z = 0.17; a.position.y = 1.27; });
  g.userData = { wheels, rider: r }; return g;
}
export function pedal(g, dist) { const { wheels, rider } = g.userData; wheels.forEach(w => (w.rotation.x = dist / 0.34)); const a = dist * 1.4; rider.userData.legs.forEach((l, i) => (l.rotation.x = -0.72 + Math.sin(a + i * Math.PI) * 0.38)); }
