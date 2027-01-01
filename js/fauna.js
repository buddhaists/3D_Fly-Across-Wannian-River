/**
 * fauna.js — 動物、人物與單車模型，以及它們的動作
 */
import * as THREE from 'three';
import { part, merge, cyl, box, ball } from './flora.js';
import { sculpted } from './birds.js';

export const skinMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const mesh = (parts, shadow = true) => { const m = new THREE.Mesh(merge(parts), skinMat); m.castShadow = shadow; return m; };
/** 左右鏡射並反轉面的方向，兩側受光才會一致 */
const flipX = g => { g.scale(-1, 1, 1); const i = g.index; for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 2)); i.setX(k + 2, a); } return g; };
/** 兩點之間的圓柱 */
export function rod(a, b, r, color, n = 6) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = cyl(r, r, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); const c = A.add(B).multiplyScalar(0.5); return part(g, color, { p: c.toArray() });
}

/* ---------- 鳥類（朝向 +z），造型見 birds.js ---------- */
export const bird = (kind, flying = false) => sculpted(kind, flying, mesh);
export const owl = () => sculpted('owl', false, mesh);
/** 蝙蝠：kind 決定毛色與口鼻特徵 */
export function bat(kind) {
  const c = { batM: ['#a8794e', '#6b4a35'], batR: ['#8a6a50', '#4d3a30'], batL: ['#6d5644', '#3b2f2a'] }[kind], g = new THREE.Group();
  const p = [part(ball(0.5, 10, 8), c[0], { s: [0.17, 0.15, 0.32] }), part(ball(0.085, 10, 8), c[0], { p: [0, 0.03, 0.2] })];
  const ear = kind === 'batR' ? 0.13 : kind === 'batL' ? 0.11 : 0.085; for (const s of [-1, 1]) p.push(part(new THREE.ConeGeometry(0.04, ear, 5), c[1], { p: [s * 0.055, 0.1 + ear * 0.25, 0.18], r: [0, 0, -s * 0.3] }), part(ball(0.012, 6, 5), '#0f0b09', { p: [s * 0.045, 0.045, 0.27] }), rod([s * 0.03, -0.03, -0.14], [s * 0.05, -0.05, kind === 'batL' ? -0.3 : -0.23], 0.01, c[1], 4));
  if (kind === 'batM') for (const s of [-1, 1]) p.push(rod([s * 0.015, 0.02, 0.27], [s * 0.04, 0.025, 0.32], 0.012, '#c99a83', 6)); // 管狀鼻孔
  if (kind === 'batR') p.push(part(new THREE.TorusGeometry(0.032, 0.012, 6, 14, 5), '#d9a892', { p: [0, 0.015, 0.285], r: [0, 0, -0.9] }), part(new THREE.ConeGeometry(0.016, 0.05, 4), '#d9a892', { p: [0, 0.06, 0.28] })); // 馬蹄形鼻葉
  g.add(mesh(p, false)); const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group(), sh = new THREE.Shape(); w.position.set(s * 0.06, 0.02, 0.04); sh.moveTo(0, 0.1); sh.lineTo(0.28, 0.2); sh.lineTo(0.62, 0.02); sh.quadraticCurveTo(0.48, -0.02, 0.46, -0.17); sh.quadraticCurveTo(0.34, -0.08, 0.27, -0.24); sh.quadraticCurveTo(0.14, -0.12, 0, -0.2); const sg = new THREE.ShapeGeometry(sh, 5); sg.rotateX(Math.PI / 2); if (s < 0) flipX(sg);
    w.add(mesh([part(sg, c[1]), rod([0, 0, 0.08], [s * 0.28, 0, 0.19], 0.012, c[0], 4), rod([s * 0.28, 0, 0.19], [s * 0.6, 0, 0.02], 0.008, c[0], 4), rod([s * 0.28, 0, 0.19], [s * 0.27, 0, -0.22], 0.006, c[0], 4), rod([s * 0.28, 0, 0.19], [s * 0.46, 0, -0.16], 0.006, c[0], 4)], false)); g.add(w); wings.push(w);
  }
  g.userData.wings = wings; return g;
}
/** 蜥蜴：agama 攀蜥（有黃色側線與喉垂）、grass 草蜥（尾巴特別長） */
export function lizard(kind) {
  const a = kind === 'agama', c = a ? '#6b5638' : '#8a6b3c', side = a ? '#d8c04a' : '#5f8f3a', g = new THREE.Group(), p = [part(ball(0.5, 10, 7), c, { p: [0, 0.07, 0], s: [0.13, 0.1, 0.36] }), part(ball(0.06, 9, 7), c, { p: [0, 0.1, 0.23], s: [0.85, 0.75, 1.25] })];
  const n = a ? 7 : 13, tl = a ? 0.07 : 0.075; for (let i = 0; i < n; i++) { const z0 = -0.15 - i * tl, x = i => Math.sin(i * 0.55) * 0.05 * (i / 4); p.push(rod([x(i), 0.05 - Math.min(i, 3) * 0.01, z0], [x(i + 1), 0.05 - Math.min(i + 1, 3) * 0.01, z0 - tl], 0.032 * (1 - i / n) + 0.004, c, 5)); }
  for (const s of [-1, 1]) { p.push(part(ball(0.5, 8, 5), side, { p: [s * 0.05, 0.09, 0], s: [0.03, 0.035, 0.32] }), part(ball(0.011, 5, 4), '#120d08', { p: [s * 0.045, 0.115, 0.255] })); for (const z of [0.1, -0.11]) p.push(rod([s * 0.05, 0.06, z], [s * 0.13, 0.05, z + 0.03], 0.014, c, 4), rod([s * 0.13, 0.05, z + 0.03], [s * 0.15, 0, z + 0.07], 0.01, c, 4)); }
  if (a) { for (let i = 0; i < 6; i++) p.push(part(new THREE.ConeGeometry(0.012, 0.035, 4), '#4b3b26', { p: [0, 0.135 - i * 0.004, 0.15 - i * 0.05] })); p.push(part(ball(0.035, 7, 5), '#efe7d2', { p: [0, 0.055, 0.2], s: [0.7, 1, 1.1] })); }
  g.add(mesh(p)); return g;
}
export function dragonfly() {
  const g = new THREE.Group(), p = [part(ball(0.05, 8, 6), '#8e2f1c', { p: [0, 0, 0.12], s: [1.2, 1, 0.9] }), part(ball(0.06, 8, 6), '#a63a20', { p: [0, 0, 0.03], s: [0.8, 0.9, 1.2] })]; for (let i = 0; i < 6; i++) p.push(rod([0, 0, -0.03 - i * 0.05], [0, 0, -0.08 - i * 0.05], 0.018, i % 2 ? '#b8452a' : '#c9532f', 6)); g.add(mesh(p, false)); const wings = [];
  for (const s of [-1, 1]) { const w = new THREE.Group(); for (const [z, r] of [[0.06, 0.12], [-0.01, -0.16]]) { const c = new THREE.CircleGeometry(0.5, 14); c.rotateX(-Math.PI / 2); w.add(mesh([part(c, '#b4532c', { p: [s * 0.15, 0.03, z], s: [0.3, 1, 0.13], r: [0, s * r, 0] }), part(c, '#e9dcc4', { p: [s * 0.3, 0.031, z + s * -r * 0.0], s: [0.1, 1, 0.1], r: [0, s * r, 0] })], false)); } g.add(w); wings.push(w); }
  g.userData.wings = wings; return g;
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
