/**
 * birds.js — 精緻版鳥類造型：共用的造型工具，以及逐種雕塑的模型（朝向 +z）
 * 身體是一條沿脊線放樣的連續曲面，羽色依「部位」上色，不再用球體拼接。
 * 水雉與草鴞各有專屬函式；其餘鳥種由 build() 依 SPEC 的體態、羽色規格生成。
 */
import * as THREE from 'three';
import { part, merge, cyl, ball } from './flora.js';
import { rng } from './terrain.js';

const TAU = Math.PI * 2, C = c => new THREE.Color(c), mixC = (a, b, t) => C(a).lerp(C(b), Math.min(1, Math.max(0, t)));
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const spline = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/** 細緻度：1 為近看版，較小的值用來生成遠看的簡化版 */
let detail = 1;
const fine = (n, min) => Math.max(min, Math.round(n * detail));
/** 由頂點、面與逐點顏色做出可與 part() 合併的幾何 */
function surface(pos, idx, colors) {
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
function limb(pts, radii, color, n = 6) {
  n = fine(n, 3); const out = []; for (let i = 0; i < pts.length - 1; i++) { const A = new THREE.Vector3(...pts[i]), B = new THREE.Vector3(...pts[i + 1]), d = B.clone().sub(A), g = cyl(radii[i + 1], radii[i], d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); out.push(part(g, Array.isArray(color) ? color[i] : color, { p: A.add(B).multiplyScalar(0.5).toArray() })); } return out;
}
/** 嵌在頭部的眼睛：虹膜、瞳孔與一點反光 */
function eye(x, y, z, r, iris, dir) {
  if (detail < 1) return [part(ball(r, 5, 4), '#0b0807', { p: [x, y, z] })];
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
  const speck = (srf, k, a, l, w, color) => { if (detail < 1) return null; const q = [[k - l, a], [k, a + w], [k + l, a], [k, a - w]].map(([x, y]) => srf.point(x, y, 0.0025)), c = C(color); return surface(q.flat(), [0, 3, 1, 1, 3, 2], [c, c, c, c]); };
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

/* ---------- 依規格生成的鳥種 ---------- */
/** 頭部側面座標中的橢圓色塊，回傳 0–1 */
const spotAt = (q, z, y, rz, ry) => 1 - sstep(0.72, 1.12, Math.hypot((q.hz - z) / rz, (q.hy - y) / ry));
const band = (x, a, b, e = 0.06) => sstep(a - e, a + e, x) * (1 - sstep(b - e, b + e, x));
/** 貼在曲面上的菱形羽斑；f(u, v, lift) 為曲面函式 */
const dab = (f, u, v, du, dv, color, lift = 0.003) => { if (detail < 1) return null; const c = C(color); return surface([[u - du, v], [u, v + dv], [u + du, v], [u, v - dv]].flatMap(([a, b]) => f(a, b, lift)), [0, 3, 1, 1, 3, 2], [c, c, c, c]); };
/** 羽緣：沿翅長方向重複的淡色細線 */
const edges = (u, v, n = 9) => Math.pow(Math.abs(Math.sin((u * n + v * v * 0.9 + v * 0.5) * Math.PI)), 8);

/**
 * 規格欄位（長度單位與其他模型相同）
 * len 體長、r 體半徑、tilt 站姿仰角（度）、cy 體心高度、hr 頭半徑、head 頭心相對頸基的 [z, y]、neck 頸部控制點 [z, y, 半徑]
 * paint(q)：q.k 軀幹 0（尾基）–4（頸基）、q.s 背 0 → 腹 π、q.n 頸 0–1、q.h 頭 0–3，q.hz／q.hy 為以頭半徑為單位的側面座標
 */
function build(S, flying, mesh) {
  const p = [], r = rng(S.seed ?? 41), lo = flying && S.flock, th = (flying ? S.flyTilt ?? 3 : S.tilt) * Math.PI / 180, d = [Math.cos(th), Math.sin(th)], n = [-d[1], d[0]], c = [0, S.cy], R = S.r, L = S.len;
  const ax = (t, o = 0) => [c[0] + d[0] * t * L + n[0] * o, c[1] + d[1] * t * L + n[1] * o], nb = ax(0.42), neck = (flying ? S.flyNeck ?? [] : S.neck ?? []), ho = flying ? S.flyHead ?? [0.1, 0.02] : S.head, H = [nb[0] + ho[0], nb[1] + ho[1]], hr = S.hr, N = neck.length, nr = S.nr ?? 0.66;
  const keys = [[...ax(-0.54), 0.012, 0.01, 0.01], [...ax(-0.38), R * 0.5, R * 0.36, R * 0.44], [...ax(-0.08), R, R * 0.86, R * 0.98], [...ax(0.2), R * 0.95, R * 0.82, R * 0.98], [...nb, R * nr, R * nr * 0.95, R * nr], ...neck.map(([z, y, w]) => [nb[0] + z, nb[1] + y, w, w, w]),
    [H[0] - hr * 0.56, H[1] - hr * (!flying && S.tilt > 30 ? 0.3 : 0.02), hr * 0.86, hr * 0.84, hr * 0.84], [H[0] + hr * 0.15, H[1] + hr * 0.03, hr * 0.93, hr * 0.93, hr * 0.9], [H[0] + hr * 0.82, H[1] - hr * 0.06, hr * 0.56, hr * 0.56, hr * 0.54], [H[0] + hr * 1.12, H[1] - hr * 0.12, 0.001, 0.001, 0.001]];
  const hb = 5 + N, ks = [], run = (a, b, m) => { for (let i = 0; i < m; i++) ks.push(a + (b - a) * i / m); }; run(0, 4, lo ? 8 : 24); run(4, hb, lo ? 4 + N * 2 : 9 + N * 4); run(hb, hb + 3, lo ? 7 : 22); ks.push(hb + 3);
  const q = (k, a, P) => ({ k, a, s: Math.PI - Math.abs(Math.PI - a), n: (k - 4) / (N + 1), h: k - hb, hz: (P[2] - H[0]) / hr, hy: (P[1] - H[1]) / hr, hx: P[0] / hr });
  let pt = null; const body0 = loft(keys, () => '#fff', { rings: 1, seg: 3 }); pt = body0.point; const body = loft(keys, (k, a) => S.paint(q(k, a, pt(k, a))), { ks, seg: lo ? 12 : 28 }); p.push(body.geo);
  // 眼
  const E = S.eye, et = hb + (E.at ?? 1.28); for (const s of [-1, 1]) { const a = E.a ?? 1.27, e = pt(et, s > 0 ? a : TAU - a, -E.r * 0.42); p.push(...(lo ? [part(ball(E.r, 5, 4), '#0b0807', { p: e })] : eye(e[0], e[1], e[2], E.r, E.iris, [s, 0.1, 0.22]))); if (E.ring && !lo && detail === 1) p.push(part(new THREE.TorusGeometry(E.r * 1.02, E.r * 0.2, 5, 14), E.ring, { p: [e[0] + s * E.r * 0.3, e[1], e[2]], r: [0, s * (Math.PI / 2 - 0.2), 0] })); }
  // 喙：curve 下彎、hook 末端鉤曲、gape 基部顏色
  const B = S.bill, bz = H[0] + hr * 0.78, by = H[1] - hr * 0.1, bk = [0, 0.3, 0.62, 0.86, 1].map((u, i) => [bz + (B.len + hr * 0.25) * (u - (B.hook ? 0.16 * Math.max(0, u - 0.7) / 0.3 : 0)), by - (B.curve ?? 0) * B.len * u * u - (B.hook ?? 0) * Math.max(0, u - 0.45) ** 2 * B.len * 3, ...[1, 0.9, 1].map(m => Math.max(0.0005, B.r * m * (B.hook ? [1.05, 1, 0.8, 0.45, 0][i] : [1, 0.8, 0.56, 0.36, 0.05][i])))]);
  p.push(loft(bk, (k, a) => mixC(mixC(B.base ?? B.c, B.c, sstep((B.baseK ?? 1.3) - 0.15, (B.baseK ?? 1.3) + 0.15, k)), B.tip ?? B.c, sstep(B.tipK ?? 2.6, (B.tipK ?? 2.6) + 0.5, k)).lerp(C(B.low ?? B.c), B.low && Math.cos(a) < -0.1 ? 0.8 : 0), { rings: lo ? 4 : 12, seg: lo ? 5 : 10 }).geo);
  if (S.shield) p.push(part(ball(1, 12, 9), S.shield, { p: [0, H[1] + hr * 0.34, H[0] + hr * 0.72], s: [hr * 0.36, hr * 0.56, hr * 0.3], r: [-0.55, 0, 0] }));
  // 腳
  const G = S.leg; if (!flying) for (const s of [-1, 1]) {
    const x = R * (G.x ?? 0.5), z = G.z ?? 0.02, hip = [x, c[1] - R * 0.55, z - 0.01 + (G.hipZ ?? 0)], an = [x, G.ankle ?? c[1] * 0.5, z - (G.back ?? 0.035)], ft = [x, G.lw * 1.2, z], T = G.toe;
    p.push(part(ball(0.5, 12, 8), G.thigh, { p: [s * x * 0.95, hip[1] - R * 0.12, hip[2] - 0.004], s: [R * (G.tw ?? 0.72), R * (G.th ?? 1.05), R * (G.tw ?? 0.72) * 1.15] }), ...limb(mirror([hip, an, ft], s), [G.lw * 1.35, G.lw * 1.05, G.lw], [G.tibia ?? G.c, G.c], 7), part(ball(G.lw * 1.25, 7, 5), G.tibia ?? G.c, { p: [s * an[0], an[1], an[2]] }));
    for (const [a, l] of [[-0.45, 0.86], [0.04, 1], [0.5, 0.86], ...(G.noHind ? [] : [[Math.PI, G.hind ?? 0.6]])]) { const o = (m, y) => [ft[0] + Math.sin(a) * m, y, ft[2] + Math.cos(a) * m]; p.push(...limb(mirror([ft, o(T * l * 0.55, G.lw), o(T * l, G.lw * 0.65), o(T * l + G.claw, 0.001)], s), [G.lw * 0.95, G.lw * 0.8, G.lw * 0.6, 0.0008], [G.foot ?? G.c, G.foot ?? G.c, G.clawC ?? '#26221f'], 5)); }
  } else if (S.trail) for (const s of [-1, 1]) { const b = ax(-0.3, -R * 0.4); p.push(...limb([[s * R * 0.3, b[1], b[0]], [s * 0.018, b[1] + 0.01, b[0] - S.trail * 0.7], [s * 0.016, b[1] + 0.004, b[0] - S.trail], [s * 0.022, b[1] - 0.004, b[0] - S.trail - G.toe * 0.9]], [G.lw * 1.1, G.lw, G.lw, G.lw * 0.5], [G.c, G.c, G.foot ?? G.c], 5)); }
  // 尾：扇形羽片，fork > 0 為叉尾、< 0 為圓尾
  const Q = S.tail, ta = th + (flying ? 0 : (Q.ang ?? 0) * Math.PI / 180), td = [Math.cos(ta), Math.sin(ta)], tb = ax(-0.44, R * 0.06), fan = flying ? Q.fan ?? 1.5 : 1;
  const tf = (u, v, lift = 0) => { const l = Q.len * (1 - Q.fork * (1 - Math.abs(v)) * u), w = (Q.w0 + (Q.w1 * fan - Q.w0) * u), h = -v * v * w * 0.28 + lift; return [v * w, tb[1] - td[1] * u * l + td[0] * h, tb[0] - td[0] * u * l - td[1] * h]; };
  p.push(sheet(tf, (u, v) => Q.paint(u, v), lo ? 4 : 22, lo ? 4 : 12)); if (Q.under && !lo) p.push(sheet((u, v) => tf(u, v, -0.004), (u, v) => Q.under(u, v), 14, 8));
  const g = new THREE.Group(), parts = [[], []];
  // 翅
  const rad = t => { const P = [[-0.54, 0.08], [-0.38, 0.5], [-0.08, 1], [0.2, 0.95], [0.42, nr]]; if (t <= P[0][0]) return 0.08; for (let i = 1; i < P.length; i++) if (t <= P[i][0]) return P[i - 1][1] + (P[i][1] - P[i - 1][1]) * sstep(P[i - 1][0], P[i][0], t); return nr; };
  const piv = s => { const o = flying ? ax(0.14, R * 0.5) : ax(0.3, R * 0.3); return [s * R * (flying ? 0.45 : 0.7), o[1], o[0]]; }, W = S.wing, F = S.spread;
  const wf = s => (u, v, lift = 0) => { const t = 0.36 - u * (0.36 + W.end), e = Math.pow(Math.sin(Math.PI * Math.min(1, 0.07 + u * 0.93)), 0.62), mid = R * (0.12 + ((W.tipN ?? 0.3) - 0.12) * u), off = mid + R * (v > 0 ? 0.72 * v : (W.low ?? 0.6) * v) * e, rr = rad(t) * R, x = Math.max(0.1 * R + 0.1 * R * (1 - u), rr * Math.sqrt(Math.max(0.04, 1 - (off / (R * 1.02)) ** 2))) + 0.012 + lift, P = ax(t, off + 0.006), o = piv(s); return [s * x - o[0], P[1] - o[1], P[0] - o[2]]; };
  const curve = (A, u) => { const m = A.length - 1, i = Math.min(m - 1, Math.floor(u * m)), t = u * m - i, k = j => A[Math.min(m, Math.max(0, j))]; return spline(k(i - 1), k(i), k(i + 1), k(i + 2), t); };
  const sf = s => (u, v, lift = 0) => { const a = curve(F.le, u), b = curve(F.te, u); return [s * u * F.span, 0.035 * Math.sin(u * 2.6) + 0.012 * (1 - v * v) + lift, (a + b) / 2 + v * (a - b) / 2]; };
  [-1, 1].forEach((s, i) => {
    const out = parts[i]; if (!flying) { const f = wf(s); out.push(sheet(f, W.paint, 34, 14)); W.dabs?.(f, r, (...a) => out.push(dab(...a))); return; }
    const f = sf(s), fu = (u, v) => f(u, v, -0.006); out.push(sheet(f, F.top, lo ? 8 : 24, lo ? 3 : 8)); if (F.under || !lo) { const un = sheet(fu, F.under ?? F.top, lo ? 8 : 24, lo ? 3 : 8); if (F.glow) { const a = un.attributes.normal.array; for (let j = 0; j < a.length; j++) a[j] = -a[j]; } out.push(un); } // glow：薄而白的翼面透光，翼下改受天光 F.dabs?.(f, r, (...a) => out.push(dab(...a)));
    // 翼指：外側初級飛羽分開
    for (let j = 0; j < (F.fingers ?? 0); j++) { const m = j / (F.fingers - 1), a = 0.12 + m * 0.95, l = F.span * (0.34 - 0.07 * Math.abs(m - 0.35)), z0 = curve(F.le, 0.9) - m * (curve(F.le, 0.9) - curve(F.te, 0.9)) * 0.95, x0 = F.span * (0.93 - m * 0.07); out.push(sheet((u, v) => { const w = 0.021 * (1 - 0.6 * u * u) * Math.min(1, (1 - u) * 5 + 0.1); return [s * (x0 + Math.cos(a) * u * l + Math.sin(a) * v * w), 0.02 + 0.05 * u * u - j * 0.002, z0 - Math.sin(a) * u * l + Math.cos(a) * v * w]; }, u => mixC(F.top(0.95, 0), '#17110d', u * 2), 8, 2)); }
  });
  S.dabs?.({ pt, hb, r, flying, add: (...a) => p.push(dab(...a)) });
  g.add(mesh(p)); parts.forEach((q, i) => { const w = new THREE.Group(); w.position.set(...piv(i ? 1 : -1)); w.name = i ? 'wingR' : 'wingL'; w.add(mesh(q)); g.add(w); }); return g;
}

const PERCH = { toe: 0.05, claw: 0.016, lw: 0.0085 }, FALCON = { le: [0.1, 0.15, 0.17, 0.1, -0.02, -0.17], te: [-0.13, -0.12, -0.1, -0.11, -0.14, -0.18] }, BROAD = { le: [0.13, 0.18, 0.2, 0.17, 0.12], te: [-0.17, -0.16, -0.13, -0.11, -0.05] }, ROUND = { le: [0.09, 0.13, 0.13, 0.09, 0.01], te: [-0.13, -0.13, -0.12, -0.1, -0.03] };
const SPEC = {
  blackkite: {
    len: 0.6, r: 0.145, tilt: 50, cy: 0.33, hr: 0.085, head: [0.055, 0.095], flyHead: [0.1, 0.005], nr: 0.7, eye: { r: 0.015, iris: '#6b4423', at: 1.4 },
    paint(q) { let c = mixC(mixC('#4a3222', '#6e4c33', 0.5 + 0.5 * Math.sin(q.k * 8) * Math.sin(q.a * 7)), '#7a5639', sstep(1.5, 2.6, q.s) * 0.7); c = mixC(c, '#8a6746', sstep(0.2, 0.9, q.n)); c = mixC(c, '#33231a', 0.85 * spotAt(q, -0.1, 0.02, 0.75, 0.32)); return mixC(c, '#a98e6e', spotAt(q, 0.6, -0.75, 0.6, 0.35)); },
    dabs({ pt, hb, r, add }) { for (let i = 0; i < 60; i++) add(pt, 2 + r() * (hb - 1.6), r() * TAU, 0.06, 0.022, i % 2 ? '#a07a52' : '#3a281c'); },
    bill: { len: 0.055, r: 0.022, hook: 0.72, curve: 0.12, base: '#b9b48e', c: '#3a3c40', tip: '#141416', baseK: 1.75 }, leg: { ...PERCH, lw: 0.014, toe: 0.07, claw: 0.03, c: '#d8b545', thigh: '#6a4a32', tw: 0.85, th: 1.5 },
    wing: { end: 0.86, tipN: 0.35, paint: (u, v) => mixC(mixC('#5b3f2b', '#a17c55', edges(u, v, 7) * 0.75), '#1f1712', sstep(0.52, 0.66, u - v * 0.12)) },
    tail: { len: 0.38, w0: 0.05, w1: 0.095, fork: 0.17, fan: 1.55, paint: (u, v) => mixC('#5f432e', '#3c2a1e', 0.5 + 0.5 * Math.sin(u * 44)) },
    spread: { span: 0.76, ...BROAD, fingers: 6, top: (u, v) => mixC(mixC('#5f432e', '#8a6747', band(v, 0.05, 0.6, 0.2) * (1 - sstep(0.45, 0.7, u))), '#241a14', Math.max(sstep(0.6, 0.75, u), sstep(0.35, 0.7, -v) * 0.7)), under: (u, v) => mixC(mixC('#5a3e2b', '#2b1f17', sstep(0, 0.5, -v)), '#cbb896', band(u, 0.66, 0.88, 0.04) * (1 - sstep(0.35, 0.7, v)) * 0.9) }
  },
  kite: {
    len: 0.44, r: 0.118, tilt: 50, cy: 0.285, hr: 0.082, head: [0.04, 0.085], flyHead: [0.09, 0.005], nr: 0.74, eye: { r: 0.014, iris: '#c5211a', at: 1.42 },
    paint(q) { let c = mixC('#a7b2bb', '#fafbfa', sstep(1.15, 1.6, q.s)); c = mixC(c, mixC('#fbfbf9', '#c9d1d6', (1 - sstep(0.4, 1.1, q.s)) * 0.9), sstep(0.3, 0.9, q.n)); return mixC(c, '#17181a', spotAt(q, 0.42, 0.24, 0.5, 0.27) * 0.95); },
    bill: { len: 0.042, r: 0.018, hook: 0.72, curve: 0.12, base: '#e6bd3c', c: '#232326', baseK: 1.75 }, leg: { ...PERCH, lw: 0.012, toe: 0.055, claw: 0.022, c: '#e8b92f', thigh: '#fafbfa', tw: 0.85, th: 1.35 },
    wing: { end: 0.98, tipN: 0.25, paint: (u, v) => mixC(mixC(mixC('#98a4ae', '#c4ccd2', edges(u, v, 7) * 0.5), '#1d2024', (1 - sstep(0.36, 0.5, u + v * 0.12)) * (1 - sstep(0.55, 0.85, v))), '#3d444b', sstep(0.62, 0.8, u)) },
    tail: { len: 0.24, w0: 0.045, w1: 0.065, fork: 0.07, fan: 1.7, paint: (u, v) => mixC('#f3f5f5', '#cfd6da', 1 - Math.abs(v)) },
    spread: { span: 0.62, le: [0.1, 0.14, 0.15, 0.1, -0.02], te: [-0.14, -0.13, -0.11, -0.1, -0.06], top: (u, v) => mixC(mixC('#a7b2bb', '#1b1e22', band(u, 0.06, 0.42, 0.12) * sstep(-0.15, 0.45, v)), '#59626a', sstep(0.6, 0.85, u)), under: u => mixC('#f7f8f8', '#22262a', sstep(0.5, 0.64, u)) }
  },
  kestrel: {
    len: 0.4, r: 0.1, tilt: 52, cy: 0.26, hr: 0.07, head: [0.035, 0.075], flyHead: [0.08, 0.004], nr: 0.74, eye: { r: 0.0145, iris: '#2b1a10', ring: '#e8c030', at: 1.38 },
    paint(q) { const back = C('#b4623a'); let c = mixC(back, '#ecd0a2', sstep(1.25, 1.7, q.s)); c = mixC(c, '#8d99a4', sstep(0.25, 0.7, q.n) * (1 - sstep(1.9, 2.5, q.s) * 0.5)); c = mixC(c, '#f1e6d2', Math.max(spotAt(q, 0.35, -0.85, 0.7, 0.4), 0.7 * spotAt(q, -0.1, -0.35, 0.4, 0.3))); return mixC(c, '#2c2e33', spotAt(q, 0.48, -0.42, 0.15, 0.48)); },
    dabs({ pt, r, add }) { for (let i = 0; i < 46; i++) add(pt, 1.5 + r() * 2.6, Math.PI + (r() - 0.5) * 2.6, 0.075, 0.05, '#4a2f22'); for (let i = 0; i < 16; i++) add(pt, 1.3 + r() * 2.5, (r() - 0.5) * 1.6, 0.07, 0.11, '#1f1815'); },
    bill: { len: 0.034, r: 0.015, hook: 0.72, curve: 0.12, base: '#e8c030', c: '#4a5058', baseK: 1.75 }, leg: { ...PERCH, lw: 0.0105, toe: 0.05, claw: 0.018, c: '#e8b92f', thigh: '#ecd0a2', tw: 0.8, th: 1.3 },
    wing: { end: 0.8, tipN: 0.25, paint: (u, v) => mixC(mixC('#b4623a', '#cb7c50', edges(u, v) * 0.5), '#2a2523', sstep(0.55, 0.64, u - v * 0.14)), dabs: (f, r, add) => { for (let i = 0; i < 20; i++) add(f, 0.1 + r() * 0.4, (r() - 0.5) * 1.5, 0.016, 0.1, '#1f1815'); } },
    tail: { len: 0.33, w0: 0.035, w1: 0.06, fork: -0.08, fan: 1.9, paint: u => mixC(mixC('#98a4ae', '#17181a', band(u, 0.78, 0.94, 0.02)), '#f4f2ec', sstep(0.93, 0.97, u)) },
    spread: { span: 0.56, ...FALCON, le: [0.09, 0.13, 0.14, 0.08, -0.02, -0.15], te: [-0.12, -0.11, -0.1, -0.11, -0.13, -0.16], top: u => mixC('#b4623a', '#2a2523', sstep(0.46, 0.56, u)), under: (u, v) => mixC('#f0e4cf', '#6b5a4c', 0.55 * sstep(0.1, 0.6, Math.sin(v * 9 + u * 4)) + 0.3 * sstep(0.8, 1, u)), dabs: (f, r, add) => { for (let i = 0; i < 18; i++) add(f, 0.06 + r() * 0.36, (r() - 0.5) * 1.5, 0.018, 0.1, '#1f1815', 0.002); } }
  },
  hobby: {
    len: 0.39, r: 0.096, tilt: 52, cy: 0.255, hr: 0.068, head: [0.035, 0.072], flyHead: [0.08, 0.004], nr: 0.74, eye: { r: 0.0145, iris: '#22150d', ring: '#e8c030', at: 1.38 },
    paint(q) { const slate = '#38424d'; let c = mixC(slate, '#f1eadb', sstep(1.3, 1.65, q.s)); c = mixC(c, '#a8482a', sstep(1.35, 1.7, q.s) * (1 - sstep(0.9, 1.5, q.k))); const on = sstep(0.2, 0.7, q.n), white = Math.max(spotAt(q, -0.02, -0.5, 0.8, 0.62), spotAt(q, 0.6, -0.85, 0.5, 0.4), sstep(1.7, 2.1, q.s) * (1 - sstep(0.2, 0.6, q.h))); c = mixC(c, mixC('#2b333d', '#fbf7ee', white), on); return mixC(c, '#20262d', spotAt(q, 0.42, -0.42, 0.17, 0.52)); },
    dabs({ pt, r, add }) { for (let i = 0; i < 74; i++) add(pt, 1.6 + r() * 2.5, Math.PI + (r() - 0.5) * 2.5, 0.16, 0.042, '#2f2a28'); },
    bill: { len: 0.034, r: 0.015, hook: 0.72, curve: 0.12, base: '#e8c030', c: '#3c434b', baseK: 1.75 }, leg: { ...PERCH, lw: 0.0105, toe: 0.05, claw: 0.018, c: '#e8b92f', thigh: '#a8482a', tw: 0.85, th: 1.3 },
    wing: { end: 1.12, tipN: 0.2, paint: (u, v) => mixC(mixC('#3a444f', '#5b6671', edges(u, v) * 0.45), '#1f242a', sstep(0.5, 0.7, u)) },
    tail: { len: 0.25, w0: 0.035, w1: 0.048, fork: 0, fan: 1.5, paint: u => mixC('#4a5561', '#333c46', 0.5 + 0.5 * Math.sin(u * 40)) },
    spread: { span: 0.66, le: [0.08, 0.14, 0.16, 0.07, -0.08, -0.27], te: [-0.1, -0.08, -0.05, -0.1, -0.18, -0.28], top: u => mixC('#414c58', '#20252b', sstep(0.45, 0.8, u)), under: (u, v) => mixC('#8f8577', '#33302f', 0.35 + 0.5 * sstep(0, 0.6, Math.sin(v * 10 + u * 9))) }
  },
  oriole: {
    len: 0.4, r: 0.098, tilt: 38, cy: 0.235, hr: 0.066, head: [0.05, 0.06], flyHead: [0.08, 0.01], nr: 0.74, eye: { r: 0.0125, iris: '#7a2a1a', at: 1.4 },
    paint(q) { const c = mixC('#eec11c', '#fbd526', sstep(0.8, 2, q.s)); return mixC(c, '#15120d', q.h > -0.9 ? band(q.hy, 0.0 - 0.12 * Math.min(0, q.hz), 0.52 - 0.1 * Math.min(0, q.hz), 0.07) * (1 - sstep(0.95, 1.1, q.hz)) : 0); },
    bill: { len: 0.1, r: 0.0185, curve: 0.12, c: '#e88a80', tip: '#d8766c' }, leg: { ...PERCH, c: '#4d5862', thigh: '#f4c820' },
    wing: { end: 0.66, paint: (u, v) => mixC('#f0c41e', mixC('#171410', '#f2d548', edges(u, v, 8) * 0.6 * (1 - sstep(0.7, 0.88, u))), sstep(0.3, 0.4, u - v * 0.16)) },
    tail: { len: 0.25, w0: 0.035, w1: 0.05, fork: -0.05, fan: 1.9, paint: (u, v) => mixC('#1a1712', '#f4c820', sstep(0.84, 0.9, u + Math.abs(v) * 0.16)) },
    spread: { span: 0.47, ...ROUND, top: (u, v) => mixC('#f0c41e', mixC('#1a1712', '#d9bd3c', 0.55 * band(u, 0.48, 0.54, 0.03)), Math.max(sstep(0.42, 0.52, u), sstep(0.05, 0.3, -v))), under: (u, v) => mixC('#f4d548', '#5c5846', Math.max(sstep(0.55, 0.7, u), sstep(0.2, 0.5, -v))) }
  },
  shrike: { // 臺灣過境常見的灰頭型
    len: 0.33, r: 0.082, tilt: 44, cy: 0.215, hr: 0.066, head: [0.035, 0.065], nr: 0.78, eye: { r: 0.012, iris: '#1e130c', at: 1.4 },
    paint(q) { let c = mixC('#8f775c', '#f3dfbb', sstep(1.3, 1.75, q.s)); c = mixC(c, '#f8f1e2', sstep(2.4, 2.9, q.s) * 0.6); const on = sstep(0.2, 0.75, q.n); c = mixC(c, mixC('#fbf7ee', mixC('#8b8a87', '#dcd9d1', sstep(0.1, 0.85, q.hz)), sstep(0.42, 0.56, q.hy + 0.25 * Math.max(0, -q.hz))), on); return mixC(c, '#14110e', q.h > -0.6 ? band(q.hy, -0.1, 0.32, 0.07) * band(q.hz, -0.85, 1.1, 0.12) : 0); },
    bill: { len: 0.046, r: 0.0165, hook: 0.7, curve: 0.1, c: '#3a3d42', base: '#7d848a', baseK: 1.1 }, leg: { ...PERCH, c: '#45494d', thigh: '#f3dfbb' },
    wing: { end: 0.56, paint: (u, v) => mixC(mixC('#7d654d', '#c8ab85', edges(u, v, 8) * 0.8), '#4a382b', sstep(0.45, 0.62, u) * 0.8) },
    tail: { len: 0.27, w0: 0.028, w1: 0.042, fork: -0.1, paint: u => mixC('#a8643c', '#8c4f30', u) }
  },
  pratincole: {
    len: 0.4, r: 0.098, tilt: 26, cy: 0.285, hr: 0.064, head: [0.06, 0.09], neck: [[0.035, 0.035, 0.057]], flyHead: [0.085, 0.01], nr: 0.72, eye: { r: 0.0145, iris: '#1d120c', ring: '#efe6d4', at: 1.3 },
    paint(q) { let c = mixC('#8e7a62', '#c79f74', sstep(1.3, 1.8, q.s)); c = mixC(c, '#faf7ef', sstep(1.7, 2.2, q.s) * (1 - sstep(2.1, 2.9, q.k))); c = mixC(c, '#faf7ef', (1 - sstep(0.5, 0.9, q.k)) * 0.9); c = mixC(c, '#877158', sstep(0.3, 0.9, q.n) * (1 - sstep(1.9, 2.4, q.s))); const e = Math.hypot((q.hz - 0.38) / 0.8, (q.hy + 1.0) / 1.0); if (q.n > 0) { c = mixC(c, '#16120f', 1 - sstep(1.16, 1.3, e)); c = mixC(c, '#f0d59d', 1 - sstep(0.9, 1.0, e)); } return mixC(c, '#16120f', spotAt(q, 0.82, 0.02, 0.2, 0.18)); },
    bill: { len: 0.045, r: 0.0165, curve: 0.45, base: '#cf3a26', c: '#1e1a18', baseK: 1.2 }, leg: { ...PERCH, lw: 0.0085, c: '#2e2a28', thigh: '#faf7ef', ankle: 0.115 },
    wing: { end: 1.05, tipN: 0.42, paint: (u, v) => mixC(mixC('#8a7660', '#a8947a', edges(u, v, 7) * 0.5), '#191614', sstep(0.48, 0.6, u - v * 0.06)) },
    tail: { len: 0.24, w0: 0.035, w1: 0.06, fork: 0.42, ang: -14, fan: 1.4, paint: u => mixC('#fbf9f2', '#191614', sstep(0.42, 0.55, u)) },
    spread: { span: 0.6, le: [0.08, 0.13, 0.14, 0.06, -0.06, -0.22], te: [-0.11, -0.1, -0.08, -0.1, -0.15, -0.23], top: u => mixC('#8e7a62', '#191614', sstep(0.42, 0.55, u)), under: (u, v) => mixC('#3b322c', '#9c4a2a', band(u, 0.05, 0.62, 0.08) * sstep(-0.35, 0, v)) }
  },
  babbler: {
    len: 0.35, r: 0.092, tilt: 24, cy: 0.245, hr: 0.064, head: [0.06, 0.062], nr: 0.78, eye: { r: 0.0125, iris: '#efe6bd', at: 1.38 },
    paint(q) { let c = mixC('#6d5841', '#8d5232', sstep(1.1, 1.7, q.s)); c = mixC(c, '#f7f4ec', sstep(1.9, 2.3, q.s) * sstep(1.9, 2.7, q.k)); const on = sstep(0.25, 0.75, q.n); c = mixC(c, '#8c4020', band(q.k, 3.35, 4.85, 0.25) * (1 - sstep(1.5, 1.9, q.s))); const hd = mixC('#faf8f2', '#3f4145', sstep(0.6, 0.72, q.hy)); c = mixC(c, hd, on * sstep(-1.05, -0.75, q.hz)); return mixC(c, '#14110f', q.n > 0.3 ? band(q.hy, -0.12, 0.3, 0.06) * band(q.hz, -1.05, 1.1, 0.1) : 0); },
    dabs({ pt, r, add }) { for (let i = 0; i < 34; i++) add(pt, 2.5 + r() * 1.7, Math.PI + (r() - 0.5) * 1.7, 0.13, 0.055, '#1d1815'); },
    bill: { len: 0.105, r: 0.0155, curve: 0.42, c: '#3f4144', low: '#d9c58e', tipK: 9 }, leg: { ...PERCH, lw: 0.01, toe: 0.06, c: '#7f8a90', thigh: '#8d5232' },
    wing: { end: 0.44, tipN: 0.25, paint: (u, v) => mixC(mixC('#6a543d', '#86694a', edges(u, v, 8) * 0.6), '#47382a', sstep(0.6, 0.9, u) * 0.7) },
    tail: { len: 0.3, w0: 0.032, w1: 0.05, fork: -0.25, paint: u => mixC('#4f3f30', '#33281f', 0.4 + 0.4 * Math.sin(u * 46)) }
  },
  snipe: { // 雌鳥：比雄鳥鮮豔
    len: 0.4, r: 0.115, tilt: 12, cy: 0.335, hr: 0.058, head: [0.09, 0.12], neck: [[0.04, 0.05, 0.062]], nr: 0.74, eye: { r: 0.0145, iris: '#1b100a', at: 1.25, a: 1.2 },
    paint(q) { const fine = 0.5 + 0.5 * Math.sin(q.k * 26 + q.a * 3); let c = mixC(mixC('#4c5240', '#6f745a', fine), '#faf7ef', sstep(1.6, 1.85, q.s)); const front = q.k - 3.5 - 0.2 * sstep(1.2, 2.8, q.s); c = mixC(c, '#faf7ef', band(front, -0.42, 0.1, 0.06) * sstep(0.7, 1, q.s)); c = mixC(c, '#1d1512', sstep(0.06, 0.16, front)); c = mixC(c, '#7d3221', sstep(0.5, 0.95, front)); c = mixC(c, '#5d2a1c', sstep(0.5, 0.9, q.hy) * sstep(0.5, 1, q.n)); c = mixC(c, '#e3b878', band(q.s, -1, 0.14, 0.07) * sstep(0.5, 1, q.n)); return mixC(c, '#fdfaf2', Math.max(spotAt(q, 0.28, 0.2, 0.42, 0.34), spotAt(q, -0.28, 0.18, 0.5, 0.17))); },
    bill: { len: 0.17, r: 0.0145, curve: 0.13, c: '#d99a72', tip: '#b8643e' }, leg: { ...PERCH, lw: 0.0105, toe: 0.085, c: '#8f9a66', thigh: '#faf7ef', ankle: 0.15 },
    wing: { end: 0.52, tipN: 0.3, paint: (u, v) => mixC(mixC(mixC('#4f5a44', '#7d8466', 0.5 + 0.5 * Math.sin(u * 60 + v * 4)), '#34382c', edges(u, v, 7) * 0.5), '#e9c46a', band(v, 0.68, 0.95, 0.08) * band(u, 0.08, 0.86)), dabs: (f, r, add) => { for (let i = 0; i < 12; i++) add(f, 0.55 + r() * 0.35, (r() - 0.6) * 1.1, 0.014, 0.1, '#d9b46a'); } },
    tail: { len: 0.1, w0: 0.045, w1: 0.05, fork: -0.3, paint: u => mixC('#6f745a', '#c9a869', 0.5 + 0.5 * Math.sin(u * 30)) }
  },
  stilt: {
    len: 0.4, r: 0.092, tilt: 10, cy: 0.83, hr: 0.047, head: [0.078, 0.2], neck: [[0.045, 0.06, 0.045], [0.052, 0.14, 0.033]], nr: 0.68, trail: 0.52, eye: { r: 0.0115, iris: '#b3261c', at: 1.3 },
    paint(q) { let c = mixC('#16191d', '#fdfdfb', Math.max(sstep(1.15, 1.45, q.s), sstep(3.5, 4, q.k), 1 - sstep(0.7, 1.1, q.k))); return mixC(c, '#8f9498', 0.55 * (1 - sstep(0.5, 1.2, q.s)) * sstep(0.45, 0.9, q.n) * (1 - sstep(1.2, 1.9, q.h))); },
    bill: { len: 0.185, r: 0.0075, c: '#17181a' }, leg: { ...PERCH, lw: 0.0095, toe: 0.085, claw: 0.01, noHind: true, c: '#e0586c', thigh: '#fdfdfb', tw: 0.55, th: 0.9, ankle: 0.43, back: 0.03 },
    wing: { end: 0.86, tipN: 0.35, paint: (u, v) => mixC('#14171b', '#343b42', edges(u, v, 8) * 0.5) },
    tail: { len: 0.12, w0: 0.035, w1: 0.045, fork: -0.1, paint: () => '#d5d8da' }
  },
  egret: {
    len: 0.5, r: 0.112, tilt: 30, cy: 0.7, hr: 0.047, head: [0.075, 0.41], neck: [[0.055, 0.075, 0.056], [0.06, 0.17, 0.038], [0.01, 0.27, 0.031], [0.008, 0.36, 0.031]], flyNeck: [[0.07, -0.03, 0.06]], flyHead: [0.13, 0.05], nr: 0.7, trail: 0.42, flock: true, eye: { r: 0.0105, iris: '#ecd552', at: 1.5 },
    paint(q) { return mixC(mixC('#fdfefe', '#e6ecef', 0.35 * sstep(2, 3, q.s)), '#b9b878', q.h > 1 ? spotAt(q, 0.85, 0, 0.3, 0.3) : 0); },
    bill: { len: 0.19, r: 0.0125, c: '#1b1b1d' }, leg: { ...PERCH, lw: 0.0115, toe: 0.095, claw: 0.014, c: '#1d1e20', foot: '#e6c52f', thigh: '#fbfcfc', tw: 0.55, th: 1.2, ankle: 0.34, back: 0.04 },
    wing: { end: 0.6, tipN: 0.3, low: 0.75, paint: (u, v) => mixC('#ffffff', '#d3dbe0', edges(u, v, 7) * 0.55) },
    tail: { len: 0.11, w0: 0.045, w1: 0.05, fork: -0.1, paint: () => '#f6f8f9' },
    spread: { span: 0.72, le: [0.12, 0.17, 0.18, 0.13, 0.03], te: [-0.19, -0.18, -0.16, -0.13, -0.05], top: (u, v) => mixC('#ffffff', '#e3e9ec', sstep(0.2, 0.9, -v) * 0.8), glow: true, under: (u, v) => mixC('#dfe6ea', '#c3ccd2', sstep(0.2, 0.9, -v)) }
  },
  moorhen: {
    len: 0.44, r: 0.122, tilt: 8, cy: 0.33, hr: 0.06, head: [0.105, 0.125], neck: [[0.055, 0.045, 0.062]], nr: 0.72, shield: '#d92b1e', eye: { r: 0.0115, iris: '#8a2417', at: 1.2 },
    paint(q) { let c = mixC('#4a3a2c', '#39424a', sstep(1, 1.5, q.s)); c = mixC(c, '#20262b', sstep(0, 0.7, q.n)); return mixC(c, '#fbfbf8', (1 - sstep(0.75, 1.15, q.k)) * sstep(1, 1.3, q.s) * (1 - sstep(2.5, 2.8, q.s))); },
    bill: { len: 0.055, r: 0.019, curve: 0.15, c: '#d92b1e', tip: '#edc92e', tipK: 2 }, leg: { ...PERCH, lw: 0.0125, toe: 0.15, claw: 0.02, hind: 0.45, c: '#aab04a', tibia: '#d0502c', thigh: '#39424a', ankle: 0.15 },
    wing: { end: 0.52, tipN: 0.4, low: 0.55, paint: (u, v) => mixC(mixC('#54412f', '#6b5540', edges(u, v, 7) * 0.5), '#fbfbf8', (1 - sstep(-0.86, -0.7, v)) * band(u, 0.12, 0.8)) },
    tail: { len: 0.13, w0: 0.05, w1: 0.055, fork: -0.2, ang: -32, paint: () => '#2c2721', under: (u, v) => mixC('#1d1b19', '#fbfbf8', sstep(0.3, 0.45, Math.abs(v))) }
  }
};
const CUSTOM = { jacana, owl: grassOwl }, cache = new Map(), FAR = 38;
const make = (kind, fly, mesh, q) => { detail = q; try { const mk = parts => mesh(parts.filter(Boolean)); return CUSTOM[kind] ? CUSTOM[kind](mk) : build(SPEC[kind], fly, mk); } finally { detail = 1; } };
/** 取得一隻鳥；同種同姿態共用幾何，只複製節點。距離超過 FAR 時自動換成簡化版 */
export function sculpted(kind, flying, mesh) {
  const fly = flying && !!SPEC[kind]?.spread, id = kind + fly; let m = cache.get(id);
  if (!m) {
    m = make(kind, fly, mesh, 1); const u = m.userData; u.wings?.forEach((w, i) => (w.name = i ? 'wingR' : 'wingL')); if (u.head) u.head.name = 'head'; m.userData = {};
    const near = [], far = []; m.traverse(o => o.isMesh && near.push(o)); make(kind, fly, mesh, 0.36).traverse(o => o.isMesh && far.push(o));
    near.forEach((o, i) => { const l = new THREE.LOD(), at = o.parent; at.remove(o); l.addLevel(o, 0); l.addLevel(far[i], FAR); at.add(l); }); cache.set(id, m);
  }
  const g = m.clone(), l = g.getObjectByName('wingL'), h = g.getObjectByName('head'); if (l) g.userData.wings = [l, g.getObjectByName('wingR')]; if (h) g.userData.head = h; return g;
}
