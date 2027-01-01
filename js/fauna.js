/**
 * fauna.js — 動物、人物與單車模型，以及它們的動作
 */
import * as THREE from 'three';
import { part, merge, cyl, box, ball } from './flora.js';
import { sculpted } from './birds.js';
import { mesh, skinMat } from './sculpt.js';
export { bat, lizard, dragonfly } from './critters.js';
export { skinMat };

/** 兩點之間的圓柱 */
export function rod(a, b, r, color, n = 6) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = cyl(r, r, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); const c = A.add(B).multiplyScalar(0.5); return part(g, color, { p: c.toArray() });
}

/* ---------- 鳥類造型見 birds.js，蝙蝠、蜥蜴、蜻蜓見 critters.js ---------- */
export const bird = (kind, flying = false) => sculpted(kind, flying);
export const owl = () => sculpted('owl', false);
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
