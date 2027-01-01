/**
 * birds.js — 精緻版鳥類造型：共用的造型工具，以及逐種雕塑的模型（朝向 +z）
 * 身體是一條沿脊線放樣的連續曲面，羽色依「部位」上色，不再用球體拼接。
 * 要把其他鳥種升級時，寫一個同樣結構的函式，再登錄到最下面的 SCULPTED。
 */
import * as THREE from 'three';
import { part, merge, cyl, ball } from './flora.js';
import { rng } from './terrain.js';

const TAU = Math.PI * 2, C = c => new THREE.Color(c), mixC = (a, b, t) => C(a).lerp(C(b), Math.min(1, Math.max(0, t)));
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const spline = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/** 由頂點、面與逐點顏色做出可與 part() 合併的幾何 */
function surface(pos, idx, colors) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors.flatMap(c => [c.r, c.g, c.b]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2).fill(0.004), 2)); return g.toNonIndexed();
}
/**
 * 沿脊線放樣的身體。keys：[z, y, 半寬, 背側半高, 腹側半高]
 * paint(k, a)：k 為第幾個控制點（可為小數），a 為環繞角度（0 背中線、π 腹中線）
 */
export function loft(keys, paint, { rings = 44, seg = 26 } = {}) {
  const K = keys.length - 1, key = i => keys[Math.min(K, Math.max(0, i))];
  const at = k => { const i = Math.min(K - 1, Math.floor(k)), t = k - i; return key(i).map((_, j) => { const v = spline(key(i - 1)[j], key(i)[j], key(i + 1)[j], key(i + 2)[j], t); return j > 1 ? Math.max(0.0005, v) : v; }); };
  const point = (k, a, lift = 0) => { const [z, y, w, hu, hd] = at(k), p = at(Math.max(0, k - 0.02)), q = at(Math.min(K, k + 0.02)), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, tz = (q[0] - p[0]) / l, ty = (q[1] - p[1]) / l, h = (Math.cos(a) > 0 ? hu : hd) + lift, c = Math.cos(a) * h; return [Math.sin(a) * (w + lift), y + tz * c, z - ty * c]; };
  const pos = [], colors = [], idx = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j < seg; j++) { const k = i / rings * K, a = j / seg * TAU; pos.push(...point(k, a)); colors.push(C(paint(k, a))); }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + (j + 1) % seg; idx.push(a, a + seg, b, b, a + seg, b + seg); }
  return { geo: surface(pos, idx, colors), point };
}
/** 薄片曲面（翅膀、尾羽、臉盤）。f(u, v) 傳回座標，u 為 0–1、v 為 -1–1 */
export function sheet(f, paint, nu = 18, nv = 8, flip = false) {
  const pos = [], colors = [], idx = [], W = nv + 1;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv * 2 - 1; pos.push(...f(u, v)); colors.push(C(paint(u, v))); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * W + j, t = [a, a + 1, a + W, a + 1, a + W + 1, a + W]; idx.push(...(flip ? t.reverse() : t)); }
  return surface(pos, idx, colors);
}
/** 沿折線漸細的細管：腳、趾、爪、喙 */
function limb(pts, radii, color, n = 6) {
  const out = []; for (let i = 0; i < pts.length - 1; i++) { const A = new THREE.Vector3(...pts[i]), B = new THREE.Vector3(...pts[i + 1]), d = B.clone().sub(A), g = cyl(radii[i + 1], radii[i], d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); out.push(part(g, Array.isArray(color) ? color[i] : color, { p: A.add(B).multiplyScalar(0.5).toArray() })); } return out;
}
/** 嵌在頭部的眼睛：虹膜、瞳孔與一點反光 */
function eye(x, y, z, r, iris, dir) {
  const d = new THREE.Vector3(...dir).normalize(), o = k => [x + d.x * r * k, y + d.y * r * k, z + d.z * r * k], h = o(0.72);
  return [part(ball(r, 12, 9), iris, { p: [x, y, z] }), part(ball(r * 0.74, 10, 8), '#0b0807', { p: o(0.36) }), part(ball(r * 0.2, 6, 5), '#ffffff', { p: [h[0], h[1] + r * 0.5, h[2] + r * 0.3] })];
}
const mirror = (x, s) => x.map(p => [p[0] * s, p[1], p[2]]);

/* ---------- 水雉（繁殖羽） ---------- */
function jacana(mesh) {
  const choc = '#35211a', back = '#5d4330', gold = '#dfb040', white = '#fbfaf4', black = '#14100e', bill = '#5f7f92', leg = '#62757f';
  const p = [], body = loft([[-0.33, 0.515, 0.012, 0.01, 0.01], [-0.24, 0.505, 0.07, 0.045, 0.06], [-0.1, 0.505, 0.125, 0.085, 0.115], [0.05, 0.53, 0.135, 0.095, 0.125], [0.165, 0.595, 0.098, 0.085, 0.095], [0.215, 0.69, 0.052, 0.05, 0.052], [0.222, 0.775, 0.04, 0.041, 0.042], [0.25, 0.84, 0.045, 0.045, 0.042], [0.298, 0.85, 0.042, 0.038, 0.038], [0.335, 0.84, 0.02, 0.02, 0.02], [0.345, 0.836, 0.001, 0.001, 0.001]], (k, a) => {
    const s = Math.PI - Math.abs(Math.PI - a); // 0 背 → π 腹
    const trunk = mixC(back, choc, sstep(0.7, 1.5, s)), edge = 1.32 - 0.12 * (k - 4); // 身體：背棕褐、腹巧克力黑
    let c = s < edge ? mixC('#c9952c', gold, sstep(4, 5.5, k)) : C(white); // 後頸金黃、前頸與臉白
    c = mixC(c, black, 1 - sstep(0.07, 0.26, Math.abs(s - edge))); // 頸側黑線
    const crown = (1 - sstep(7.05, 7.3, k)); c = mixC(mixC(white, black, (1 - sstep(0.6, 0.95, s)) * (1 - sstep(7.55, 7.85, k))), c, crown); // 後枕黑斑
    return mixC(trunk, c, sstep(-0.16, 0.16, k - 4.1 - 0.5 * sstep(1.2, 2.6, s)));
  }, { rings: 68, seg: 32 }); p.push(body.geo);
  // 喙：略側扁、先直後微彎
  p.push(loft([[0.322, 0.842, 0.017, 0.016, 0.014], [0.36, 0.839, 0.011, 0.012, 0.01], [0.405, 0.832, 0.006, 0.007, 0.006], [0.432, 0.824, 0.0005, 0.0005, 0.0005]], k => mixC(bill, '#3d5361', k / 3), { rings: 10, seg: 10 }).geo);
  for (const s of [-1, 1]) {
    p.push(...eye(s * 0.0345, 0.858, 0.287, 0.0115, '#4a2c18', [s, 0.1, 0.25]));
    // 腳：脛、踝關節、跗蹠；趾與爪特別長，用來分散體重
    const hip = [0.062, 0.44, -0.03], ank = [0.066, 0.245, -0.075], foot = [0.072, 0.022, 0]; p.push(part(ball(0.5, 10, 7), choc, { p: [s * 0.062, 0.425, -0.035], s: [0.075, 0.15, 0.1] }), ...limb(mirror([hip, ank, foot], s), [0.017, 0.011, 0.0105], leg, 7), part(ball(0.0155, 7, 6), leg, { p: [s * ank[0], ank[1], ank[2]] }));
    for (const [a, l, c] of [[-0.42, 0.23, 0.055], [0.03, 0.26, 0.06], [0.48, 0.23, 0.055], [Math.PI + 0.12, 0.13, 0.13]]) { const q = (d, y) => [foot[0] + Math.sin(a) * d, y, foot[2] + Math.cos(a) * d]; p.push(...limb(mirror([foot, q(l * 0.3, 0.02), q(l * 0.66, 0.011), q(l, 0.007), q(l + c, 0.003)], s), [0.0095, 0.008, 0.0065, 0.0055, 0.0015], [leg, leg, leg, '#39464d'], 5)); }
  }
  // 中央兩對延長尾羽：先平伸，再優雅下彎
  for (const [x, len, drop, w] of [[0.012, 0.72, 0.52, 0.027], [-0.012, 0.67, 0.5, 0.027], [0.03, 0.44, 0.16, 0.022], [-0.03, 0.44, 0.16, 0.022]]) p.push(sheet((u, v) => [x + v * w * (1 - 0.55 * u) * Math.min(1, (1 - u) * 9 + 0.05) + x * u * 0.9, 0.525 + 0.19 * Math.sin(u * 2.2) - drop * u * u + (1 - v * v) * 0.005, -0.27 - u * len], (u, v) => mixC('#241914', black, u + Math.abs(v) * 0.3), 20, 2));
  const g = new THREE.Group(), wings = []; g.add(mesh(p));
  for (const s of [-1, 1]) {
    const w = new THREE.Group(), o = [0.1, 0.6, 0.1]; w.position.set(s * o[0], o[1], o[2]);
    // 收攏的翅膀：大片白色覆羽，肩羽棕色，飛羽末端黑色
    const wing = sheet((u, v) => { const wd = 0.096 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.16 + u * 0.84)), 0.72) * (1 - 0.35 * u) + 0.002, wrap = 0.04 * (v > 0 ? v * v : v * v * 0.5), y = 0.552 - u * 0.03 + v * wd, z = 0.15 - u * 0.47 + v * 0.02; return [s * (0.05 + 0.1 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.2 + u * 0.72)), 0.8) - wrap) - s * o[0], y - o[1], z - o[2]]; },
      (u, v) => { const scap = 0.74 - 0.5 * sstep(0.45, 0.85, u); const c = mixC(white, '#d9d8d0', 0.5 * Math.pow(Math.abs(Math.sin(u * 15 + v * 3.2)), 10)), tip = Math.max(sstep(0.78, 0.9, u), 1 - sstep(-0.98, -0.8, v - sstep(0.55, 0.9, u) * 0.5)); return mixC(mixC(c, black, tip), mixC(back, '#7a5a3e', Math.sin(u * 40) * 0.5 + 0.5), sstep(-0.08, 0.08, v - scap)); }, 32, 14, s > 0);
    w.add(mesh([wing])); g.add(w); wings.push(w);
  }
  g.userData.wings = wings; return g;
}

/* ---------- 草鴞 ---------- */
function grassOwl(mesh) {
  const dark = '#3f2a1d', brown = '#5f4029', buff = '#c9924e', cream = '#f3e3c6', p = [], r = rng(77);
  const keys = [[-0.13, 0.2, 0.02, 0.02, 0.02], [-0.085, 0.27, 0.1, 0.075, 0.085], [-0.03, 0.4, 0.158, 0.125, 0.13], [0.005, 0.56, 0.172, 0.14, 0.135], [0.01, 0.7, 0.14, 0.12, 0.11], [0.01, 0.79, 0.09, 0.08, 0.08]];
  /** 背羽：深褐底，夾雜不規則的黃褐斑塊 */
  const mottle = (x, y) => mixC(mixC(dark, brown, 0.4 + 0.3 * Math.sin(x * 9 + y * 3)), buff, 0.75 * sstep(0.35, 0.95, Math.sin(x * 5.3 + 1.3 * Math.sin(y * 3.1)) * Math.cos(y * 4.3 + x * 2.1)));
  const side = a => Math.PI - Math.abs(Math.PI - a), body = loft(keys, (k, a) => { const s = side(a); const nape = sstep(3.6, 4.5, k); return mixC(mixC(mottle(k * 1.3, a * 1.7), buff, nape * sstep(0.45, 0.8, s)), mixC(buff, cream, sstep(1.5, 2.7, s) * (0.85 - 0.5 * nape)), sstep(1.35, 1.6, s)); }, { rings: 28, seg: 26 }); p.push(body.geo);
  /** 羽斑：貼在曲面上的小菱形 */
  const speck = (srf, k, a, l, w, color) => { const q = [[k - l, a], [k, a + w], [k + l, a], [k, a - w]].map(([x, y]) => srf.point(x, y, 0.0025)), c = C(color); return surface(q.flat(), [0, 3, 1, 1, 3, 2], [c, c, c, c]); };
  for (let i = 0; i < 64; i++) p.push(speck(body, 1.3 + r() * 3.2, Math.PI + (r() - 0.5) * 2.5, 0.04, 0.036, '#54351f'));
  for (let i = 0; i < 46; i++) p.push(speck(body, 1.2 + r() * 3.4, (r() - 0.5) * 2.4, 0.03, 0.025, '#f5ead6'));
  // 短尾：淺黃底、深色橫斑
  p.push(sheet((u, v) => [v * (0.05 + 0.025 * u), 0.27 - u * 0.15 - v * v * 0.008, -0.13 - u * 0.1 + v * v * 0.02], u => (Math.sin(u * 21) > 0.25 ? dark : '#d8b27a'), 24, 6));
  for (const s of [-1, 1]) {
    // 長腳：上段覆羽，下段幾乎裸露，趾與爪強壯
    p.push(part(ball(0.5, 12, 9), mixC(buff, cream, 0.75), { p: [s * 0.072, 0.32, -0.005], s: [0.135, 0.2, 0.15] }), ...limb(mirror([[0.073, 0.27, -0.003], [0.075, 0.17, 0.005], [0.077, 0.1, 0.012]], s), [0.055, 0.036, 0.02], [mixC(buff, cream, 0.85), cream], 10), ...limb(mirror([[0.077, 0.11, 0.012], [0.078, 0.018, 0.02]], s), [0.0175, 0.016], '#cdb09a', 8));
    for (const [a, l] of [[-0.45, 0.085], [0.05, 0.095], [0.6, 0.085], [Math.PI, 0.06]]) { const q = (d, y) => [0.078 + Math.sin(a) * d, y, 0.02 + Math.cos(a) * d]; p.push(...limb(mirror([q(0, 0.018), q(l * 0.55, 0.018), q(l, 0.01), q(l + 0.022, 0.006), q(l + 0.034, -0.008)], s), [0.015, 0.0125, 0.01, 0.006, 0.001], ['#cdb09a', '#cdb09a', '#241c18', '#241c18'], 6)); }
    // 收攏的長翅：深褐帶銀白細點，飛羽有橫斑，翅尖超過尾端
    const wf = (u, v, lift = 0) => { const w = 0.108 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.05 + u * 0.95)), 0.5) * (1 - 0.35 * u) + 0.002, b = Math.sin(Math.PI * Math.min(1, 0.22 + u * 0.66)); return [s * (0.055 + 0.135 * b - 0.06 * v * v * (1 - u * 0.6) + lift), 0.71 - u * 0.62 + v * 0.035, 0.015 - u * 0.2 + v * w]; };
    p.push(sheet(wf, (u, v) => { return mixC(mottle(u * 4, v * 1.6 + s), mixC(dark, '#b98a50', sstep(0.1, 0.7, Math.sin(u * 46 - v * 1.5))), sstep(0.52, 0.6, u - v * 0.1)); }, 44, 8, s < 0));
    for (let i = 0; i < 34; i++) { const u = 0.08 + r() * 0.5, v = (r() - 0.5) * 1.5, c = C(i % 4 ? '#f5ead6' : '#c9924e'); p.push(surface([[-0.009, 0], [0, 0.07], [0.009, 0], [0, -0.07]].map(([a, b]) => wf(u + a, v + b, 0.003)).flat(), s > 0 ? [0, 3, 1, 1, 3, 2] : [0, 1, 3, 1, 2, 3], [c, c, c, c])); }
  }
  const g = new THREE.Group(), head = new THREE.Group(), h = []; g.add(mesh(p)); head.position.set(0, 0.77, 0.01);
  const skull = loft([[0, -0.045, 0.085, 0.08, 0.075], [-0.004, 0.03, 0.118, 0.1, 0.08], [-0.004, 0.105, 0.13, 0.102, 0.085], [0.002, 0.168, 0.106, 0.084, 0.08], [0.008, 0.204, 0.05, 0.042, 0.042], [0.008, 0.211, 0.001, 0.001, 0.001]], (k, a) => mixC(mixC(dark, brown, 0.3), buff, sstep(0.55, 1.05, side(a)) * (1 - 0.9 * sstep(2.7, 3.5, k))), { rings: 18, seg: 26 }); h.push(skull.geo);
  for (let i = 0; i < 34; i++) h.push(speck(skull, 0.6 + r() * 3, (r() - 0.5) * 3.2, 0.045, 0.035, i % 3 ? dark : '#f5ead6'));
  // 心形臉盤：u 由中心到外緣，v 繞一圈；上方有凹口、下方收尖，中央一道羽脊
  const face = (x, y) => 0.116 - 4.6 * x * x - 3.6 * (y - 0.01) * (y - 0.01) + 0.018 * Math.exp(-x * x / 0.0004) * sstep(0.085, 0.0, Math.abs(y - 0.02)) - 0.012 * Math.exp(-((Math.abs(x) - 0.05) ** 2 + (y - 0.03) ** 2) / 0.0011);
  const rim = a => { const x = 0.137 * Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 1.12), y = Math.cos(a); return [x * (y < 0 ? 1 - 0.28 * y * y : 1), y > 0 ? 0.112 * Math.pow(y, 0.8) - 0.036 * Math.exp(-((a > Math.PI ? a - TAU : a) ** 2) / 0.035) : 0.136 * y]; };
  const disc = (u, v) => { const a = (v + 1) * Math.PI, [x, y] = rim(a); return [x * u, 0.085 + y * u, face(x * u, y * u) + 0.02 * sstep(0.82, 0.95, u) - 0.075 * sstep(0.95, 1, u)]; };
  h.push(sheet(disc, (u, v) => { const [x, y] = disc(u, v), ex = Math.abs(x) - 0.043, ey = y - 0.108; if (u > 0.94) return mixC('#4a3020', buff, sstep(0.97, 1, u)); const ring = sstep(0.8, 0.88, u); const inner = Math.exp(-((ex + 0.014) ** 2 / 0.0003 + (ey + 0.014) ** 2 / 0.0006)); return mixC(mixC(mixC('#ecd0b4', '#dcae88', u), '#7a4c30', inner * 0.8), '#fff8ec', ring); }, 20, 56));
  for (const s of [-1, 1]) h.push(...eye(s * 0.044, 0.11, face(0.044, 0.025) - 0.003, 0.0165, '#2a1810', [s * 0.3, 0, 1]));
  // 淺色鉤嘴，大半藏在臉部羽毛裡
  h.push(loft([[0.118, 0.085, 0.01, 0.008, 0.008], [0.13, 0.067, 0.011, 0.009, 0.009], [0.13, 0.046, 0.007, 0.007, 0.007], [0.12, 0.032, 0.0005, 0.0005, 0.0005]], k => mixC('#ecd9c2', '#cdb49c', k / 3), { rings: 12, seg: 10 }).geo);
  head.add(mesh(h)); g.add(head); g.userData.head = head; return g;
}

export const SCULPTED = { jacana, owl: grassOwl };
