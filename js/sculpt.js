/**
 * sculpt.js — 生物造型工具：放樣身體、薄片曲面、細管、眼睛與斑點
 * 顏色都寫在頂點上，近看版與遠看版由 detail 決定疏密。
 */
import * as THREE from 'three';
import { part, merge, cyl, ball } from './flora.js';

export const skinMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
export const mesh = (parts, shadow = true) => { const m = new THREE.Mesh(merge(parts), skinMat); m.castShadow = shadow; return m; };
export const TAU = Math.PI * 2, C = c => new THREE.Color(c), mixC = (a, b, t) => C(a).lerp(C(b), Math.min(1, Math.max(0, t)));
export const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const spline = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/** 細緻度：1 為近看版，較小的值用來生成遠看的簡化版 */
export let detail = 1;
const withDetail = (q, fn) => { detail = q; try { return fn(); } finally { detail = 1; } }, cache = new Map();
/** 同一 id 共用幾何，只複製節點；與鏡頭距離超過 far 時自動換成簡化版 */
export function lod(id, fn, far = 38) {
  if (!cache.has(id)) {
    const m = withDetail(1, fn), f = withDetail(0.36, fn), near = [], low = []; m.traverse(o => o.isMesh && near.push(o)); f.traverse(o => o.isMesh && low.push(o));
    near.forEach((o, i) => { const l = new THREE.LOD(), at = o.parent, k = at.children.indexOf(o); at.remove(o); l.addLevel(o, 0); l.addLevel(low[i], far); at.add(l); at.children.splice(k, 0, at.children.pop()); }); cache.set(id, [m, m.userData]); m.userData = {};
  }
  const [src, data] = cache.get(id), g = src.clone(), find = a => { const path = []; for (let o = a; o !== src; o = o.parent) path.unshift(o.parent.children.indexOf(o)); return path.reduce((o, i) => o.children[i], g); };
  for (const [k, v] of Object.entries(data)) g.userData[k] = Array.isArray(v) ? v.map(find) : v?.isObject3D ? find(v) : v; return g;
}
const fine = (n, min) => Math.max(min, Math.round(n * detail));
/** 由頂點、面與逐點顏色做出可與 part() 合併的幾何 */
export function surface(pos, idx, colors) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors.flatMap(c => [c.r, c.g, c.b]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2).fill(0.004), 2)); return g.toNonIndexed();
}
/**
 * 沿脊線放樣的身體。keys：[z, y, 半寬, 背側半高, 腹側半高]
 * paint(k, a)：k 為第幾個控制點（可為小數），a 為環繞角度（0 背中線、π 腹中線）
 */
export function loft(keys, paint, { rings = 44, seg = 26, ks = null } = {}) {
  const K = keys.length - 1, key = i => keys[Math.min(K, Math.max(0, i))];
  const at = k => { const i = Math.min(K - 1, Math.floor(k)), t = k - i; return key(i).map((_, j) => { const v = spline(key(i - 1)[j], key(i)[j], key(i + 1)[j], key(i + 2)[j], t); return j > 1 ? Math.max(0.0005, v) : v; }); };
  const point = (k, a, lift = 0) => { const [z, y, w, hu, hd] = at(k), p = at(Math.max(0, k - 0.02)), q = at(Math.min(K, k + 0.02)), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, tz = (q[0] - p[0]) / l, ty = (q[1] - p[1]) / l, h = (Math.cos(a) > 0 ? hu : hd) + lift, c = Math.cos(a) * h; return [Math.sin(a) * (w + lift), y + tz * c, z - ty * c]; };
  const pos = [], colors = [], idx = []; seg = fine(seg, 3); if (ks && detail < 1) ks = ks.filter((_, i) => i % 3 === 0 || i === ks.length - 1); rings = ks ? ks.length - 1 : fine(rings, 2);
  for (let i = 0; i <= rings; i++) for (let j = 0; j < seg; j++) { const k = ks ? ks[i] : i / rings * K, a = j / seg * TAU; pos.push(...point(k, a)); colors.push(C(paint(k, a))); }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + (j + 1) % seg; idx.push(a, a + seg, b, b, a + seg, b + seg); }
  return { geo: surface(pos, idx, colors), point };
}
/** 薄片曲面（翅膀、尾羽、臉盤）。f(u, v) 傳回座標，u 為 0–1、v 為 -1–1 */
export function sheet(f, paint, nu = 18, nv = 8, flip = false) {
  nu = fine(nu, 2); nv = fine(nv, 2); const pos = [], colors = [], idx = [], W = nv + 1;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv * 2 - 1; pos.push(...f(u, v)); colors.push(C(paint(u, v))); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * W + j, t = [a, a + 1, a + W, a + 1, a + W + 1, a + W]; idx.push(...(flip ? t.reverse() : t)); }
  return surface(pos, idx, colors);
}
/** 沿折線漸細的細管：腳、趾、爪、喙 */
export function limb(pts, radii, color, n = 6) {
  n = fine(n, 3); const out = []; for (let i = 0; i < pts.length - 1; i++) { const A = new THREE.Vector3(...pts[i]), B = new THREE.Vector3(...pts[i + 1]), d = B.clone().sub(A), g = cyl(radii[i + 1], radii[i], d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); out.push(part(g, Array.isArray(color) ? color[i] : color, { p: A.add(B).multiplyScalar(0.5).toArray() })); } return out;
}
/** 嵌在頭部的眼睛：虹膜、瞳孔與一點反光 */
export function eye(x, y, z, r, iris, dir) {
  if (detail < 1) return [part(ball(r, 5, 4), '#0b0807', { p: [x, y, z] })];
  const d = new THREE.Vector3(...dir).normalize(), o = k => [x + d.x * r * k, y + d.y * r * k, z + d.z * r * k], h = o(0.72);
  return [part(ball(r, 12, 9), iris, { p: [x, y, z] }), part(ball(r * 0.74, 10, 8), '#0b0807', { p: o(0.36) }), part(ball(r * 0.2, 6, 5), '#ffffff', { p: [h[0], h[1] + r * 0.5, h[2] + r * 0.3] })];
}
export const mirror = (x, s) => x.map(p => [p[0] * s, p[1], p[2]]);
/** x 落在 a–b 之間的柔邊帶 */
export const band = (x, a, b, e = 0.06) => sstep(a - e, a + e, x) * (1 - sstep(b - e, b + e, x));
/** 貼在曲面上的菱形羽斑；f(u, v, lift) 為曲面函式 */
export const dab = (f, u, v, du, dv, color, lift = 0.003) => { if (detail < 1) return null; const c = C(color); return surface([[u - du, v], [u, v + dv], [u + du, v], [u, v - dv]].flatMap(([a, b]) => f(a, b, lift)), [0, 3, 1, 1, 3, 2], [c, c, c, c]); };
