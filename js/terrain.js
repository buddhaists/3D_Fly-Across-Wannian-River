/**
 * terrain.js — 流域地形的數學模型與地形網格
 * 所有物件都用 (s, z) 座標擺放：s 為離溪流中心線的距離，z 為沿溪方向（負=北=上游）。
 */
import * as THREE from 'three';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** 可重現的亂數，讓每次載入的場景一致 */
export function rng(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v);
}

/** 溪流中心線 x 座標 */
export const riverX = z => { z = clamp(z, -520, 640); return 18 * Math.sin(z * 0.011) + 10 * Math.sin(z * 0.023 + 1); };
/** 河岸地面高度：由北向南緩降（為了教學，坡度比實際誇張） */
export const ground = z => 11 - 0.022 * clamp(z, -480, 640);
export const riverLevel = z => ground(z) - 2.4;
export const DAM_Z = 215, DAM_RISE = 1.3;
export const damWeight = z => (z <= DAM_Z ? smooth(130, DAM_Z, z) : 0);
export const inCity = z => smooth(-155, -135, z) * (1 - smooth(148, 168, z));

/** 池塘：超橢圓 (s,z,a,b)、水位、水質潔淨度、暴雨蓄水係數 */
export const PONDS = [
  { id: 'hj1', s: 74, z: -424, a: 28, b: 19, clean: 0.55 },
  { id: 'hj2', s: 76, z: -379, a: 29, b: 18, clean: 0.65 },
  { id: 'zl', s: 72, z: -314, a: 27, b: 27, clean: 0.76 },
  { id: 'hf', s: 86, z: -216, a: 43, b: 31, clean: 0.95 },
  { id: 'wn', s: -49, z: 44, a: 20, b: 15, clean: 0.92 },
  { id: 'fx', s: 86, z: 266, a: 46, b: 36, clean: 0.88, storm: 0.55, level: 5.0 },
  { id: 'lp', s: 62, z: 508, a: 17, b: 12, clean: 0.9, storm: 0.4 }
];
PONDS.forEach(p => { p.level ??= ground(p.z + p.b) - 0.35; p.storm ??= 0.12; });
const L = Object.fromEntries(PONDS.map(p => [p.id, p.level]));

/** 小島 (s,z,半徑) */
export const ISLANDS = [
  { s: 78, z: -226, r: 6, p: 'hf' }, { s: 104, z: -206, r: 7, p: 'hf' }, { s: 62, z: -205, r: 4.5, p: 'hf' },
  { s: 104, z: 262, r: 7.5, p: 'fx', stone: true }, { s: 86, z: 252, r: 4.5, p: 'fx', stone: true }, { s: 112, z: 281, r: 4, p: 'fx', stone: true }
];

/** 舊紙漿廠地坑（世界座標 x 偏移、z、半寬、半深、深度） */
export const PIT = { s: 108, z: 470, a: 16, b: 11, d: 5 };
PIT.x = riverX(PIT.z) + PIT.s;

const G = (s, z, d) => [s, z, ground(z) - d];
/** 渠道：折線 [s, z, 水位]；gravel 為礫間水道 */
export const CHANNELS = [
  { id: 'canal', w: 5, clean: 0.45, pts: [[62, -900, 22.2], [62, -480, 21.4], [66, -450, L.hj1 + 1.1], [68, -445.5, L.hj1 + 1.05], [68, -442.5, L.hj1]] },
  { id: 'hj', w: 7, clean: 0.6, pts: [[76, -407, L.hj1], [76, -401.5, L.hj1 - 0.05], [76, -399.5, L.hj2], [76, -395, L.hj2]] },
  { id: 'c2', w: 5, clean: 0.7, pts: [[74, -363, L.hj2], [70, -351, L.hj2 - 0.05], [70, -348.5, L.zl + 0.02], [71, -339, L.zl]] },
  { id: 'c3', w: 5, clean: 0.85, pts: [[74, -289, L.zl], [80, -258, L.zl - 0.1], [80, -255, L.hf + 0.02], [81, -244, L.hf]] },
  { id: 'out', w: 5, clean: 0.98, pts: [[60, -190, L.hf], [40, -176, L.hf - 0.05], [16, -172, L.hf - 0.15], [10.5, -171, L.hf - 0.3], [7, -170, riverLevel(-170) + 0.02], [3, -169, riverLevel(-170)]] },
  { id: 'wnout', w: 3.6, clean: 0.96, gravel: true, pts: [[-46, 57, L.wn], [-40, 66, L.wn - 0.05], [-26, 73, L.wn - 0.2], [-13, 76, L.wn - 0.3], [-9.5, 76.5, L.wn - 0.45], [-7, 77, riverLevel(77) + 0.02], [-3, 77.5, riverLevel(77)]] },
  { id: 'inlet', w: 7, clean: 0.75, dam: 0, pts: [[4, 203, 5.32], [14, 205, 5.28], [30, 210, 5.2], [48, 222, 5.1], [58, 238, 5.0]] },
  { id: 'gravel', w: 7, clean: 0.95, gravel: true, pts: [[84, 299, 5.0], [84, 306, 4.98], [83, 309, 4.35], [78, 326, 4.25], [56, 330, 4.1], [52, 341, 4.0], [74, 350, 3.85], [72, 361, 3.7], [44, 364, 3.45], [38, 366, 3.4]] },
  { id: 'steps', w: 10, clean: 1, stone: true, pts: [[40, 366, 3.4], [35, 368, 3.38], [34, 368.4, 2.72], [29, 370.4, 2.7], [28, 370.8, 2.04], [23, 372.8, 2.02], [22, 373.2, 1.36], [16.5, 375.4, 1.34], [15.5, 375.8, 0.72], [10.5, 377.8, 0.68], [9, 378.4, riverLevel(379) + 0.02], [3, 380, riverLevel(380)]] },
  { id: 'yx', w: 5, clean: 0.86, storm: 0.45, pts: [G(-62, -900, 1.1), G(-62, -160, 1.1), G(-58, -130, 1.05), G(-51, -106, 1), G(-59, -80, 1), G(-51, -52, 1), G(-58, -24, 1), G(-56, -5, 1)] },
  { id: 'shashe', w: 10, clean: 0.8, storm: 0.6, pts: [G(700, 566, 1.9), G(300, 552, 1.9), G(200, 545, 1.9), G(150, 538, 1.9), G(120, 545, 1.9), G(80, 562, 1.95), G(40, 577, 2.05), G(14, 584, 2.25), G(9, 585, 2.38), G(3, 586, 2.4)] }
];
CHANNELS.forEach(c => { c.zmin = Math.min(...c.pts.map(p => p[1])) - 14; c.zmax = Math.max(...c.pts.map(p => p[1])) + 14; });

export function pondDist(p, s, z) {
  const u = Math.abs(s - p.s) / p.a, v = Math.abs(z - p.z) / p.b;
  if (u > 2 || v > 2) return 99;
  return (Math.cbrt(u * u * u + v * v * v) - 1) * Math.min(p.a, p.b) + (noise(s * 0.13 + 9, z * 0.13) - 0.5) * 3.2;
}
function channelInfo(c, s, z) {
  let best = 1e9, lev = 0;
  for (let i = 0; i < c.pts.length - 1; i++) {
    const [ax, az, al] = c.pts[i], [bx, bz, bl] = c.pts[i + 1], dx = bx - ax, dz = bz - az;
    const t = clamp(((s - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    const d = Math.hypot(s - ax - dx * t, z - az - dz * t);
    if (d < best) { best = d; lev = al + (bl - al) * t; }
  }
  return [best, lev];
}
/** 最近池塘距離（供植栽避開或靠近水邊） */
export function nearestPond(s, z) { let d = 99, q = null; for (const p of PONDS) { const e = pondDist(p, s, z); if (e < d) { d = e; q = p; } } return [d, q]; }
export function nearestChannel(s, z) { let d = 99, q = null; for (const c of CHANNELS) { if (z < c.zmin || z > c.zmax) continue; const [e] = channelInfo(c, s, z); if (e < d) { d = e; q = c; } } return [d, q]; }

/** 地形高度 */
export function height(s, z) {
  const a = Math.abs(s), city = inCity(z), g = ground(z);
  let h = g + smooth(38, 80, a) * (noise(s * 0.03 + 40, z * 0.03) - 0.5) * 1.3 * (1 - city);
  let inPond = 99;
  for (const p of PONDS) {
    const d = pondDist(p, s, z); if (d > 14) continue; inPond = Math.min(inPond, d);
    let t;
    if (d < 0) t = p.level - 1.9 * smooth(0, -7, d);
    else t = p.level + Math.min(0.75, d * 0.3);
    if (d < 0) for (const i of ISLANDS) if (i.p === p.id) { const e = Math.hypot(s - i.s, z - i.z); t = Math.max(t, p.level - 1.9 + 2.9 * smooth(i.r + 2.5, i.r * 0.45, e + (noise(s * 0.4, z * 0.4) - 0.5) * 1.5)); }
    h = lerp(t, h, smooth(4, 12, d));
  }
  for (const c of CHANNELS) {
    if (z < c.zmin || z > c.zmax) continue;
    const [d, lv] = channelInfo(c, s, z); const hw = c.w / 2; if (d > hw + 9) continue;
    if (inPond > 2) h = lerp(Math.max(h, lv + 0.35), h, smooth(hw + 2.5, hw + 8, d));
    const cut = lv - (c.gravel || c.stone ? 0.32 : 0.8) + (d < hw - 0.6 ? 0 : (d - hw + 0.6) * 0.85);
    h = Math.min(h, cut);
  }
  if (Math.abs(z - PIT.z) < PIT.b && Math.abs(riverX(z) + s - PIT.x) < PIT.a) h = ground(PIT.z) - PIT.d;
  // 河道：市區為較陡的護岸，郊區為緩坡草岸
  const top = lerp(11.6, 9.2, city), bed = lerp(4, 6.6, city);
  if (a < top) h = Math.min(h, lerp(g - 4, g, Math.pow(clamp((a - bed) / (top - bed)), 0.85)));
  return h;
}

/** 由 (s,z) 取得世界座標；h 為離地高度，base 可指定 'ground' 使用平整地面 */
export function place(s, z, h = 0, flat = false) { return new THREE.Vector3(riverX(z) + s, (flat ? ground(z) : height(s, z)) + h, z); }

const C = c => new THREE.Color(c);
export function buildTerrain(quality, uniforms) {
  const sCols = [], zRows = [], hi = quality !== 'low';
  const fine = hi ? 1 : 1.35, mid = hi ? 2 : 3, zs = hi ? 2 : 3;
  for (let s = 0; s < 14; s += fine) sCols.push(s);
  for (let s = 14; s < 138; s += mid) sCols.push(s);
  for (let s = 138; s < 330; s += hi ? 4 : 6) sCols.push(s);
  for (let s = 330, d = 8; s < 1500; s += d, d = Math.min(d * 1.2, 80)) sCols.push(s);
  const S = [...sCols.slice(1).reverse().map(v => -v), ...sCols];
  for (let z = -470; z <= 600; z += zs) zRows.push(z);
  for (let z = 600 + zs, d = 5; z < 2600; z += d, d = Math.min(d * 1.2, 90)) zRows.push(z);
  for (let z = -470 - zs, d = 5; z > -2600; z -= d, d = Math.min(d * 1.2, 90)) zRows.unshift(z);
  const nx = S.length, nz = zRows.length, pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2);
  const g1 = C('#6d8747'), g2 = C('#a3a862'), g3 = C('#4c6b3b'), mud = C('#6b5b3e'), bed = C('#4c4a38'), stone = C('#8f8d80'), pave = C('#b9b2a2'), pave2 = C('#aea798'), sand = C('#b7a57c'), island = C('#7d8f52');
  const fields = ['#8fb04a', '#6f9a3f', '#a9b85a', '#c5b263', '#557f38', '#94794f', '#7fa653'].map(C), c = new THREE.Color();
  let k = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) {
    const s = S[i], z = zRows[j], h = height(s, z), x = riverX(z) + s, a = Math.abs(s);
    pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z; uv[k * 2] = x / 9; uv[k * 2 + 1] = z / 9;
    const n = noise(s * 0.09, z * 0.09), n2 = noise(s * 0.5 + 7, z * 0.5), city = inCity(z);
    c.copy(g1).lerp(g2, clamp(n * 0.75 + (noise(s * 0.022 + 3, z * 0.022) - 0.4) * 0.8)).lerp(g3, n2 * 0.4);
    const [pd] = nearestPond(s, z), [cd, ch] = nearestChannel(s, z);
    // 農田拼布
    const farm = Math.max(smooth(-32, -44, s), smooth(150, 165, s)) * (1 - city * (1 - smooth(200, 235, a)));
    if (farm > 0) {
      const u = Math.floor(s / 26 + noise(0, Math.floor(z / 40)) * 3), v = Math.floor(z / 40), e = Math.min(Math.abs(((z / 40) % 1 + 1) % 1), 1) < 0.06;
      c.lerp(e ? g3 : fields[Math.floor(hash(u, v) * fields.length)], farm * 0.85);
    }
    // 市區鋪面（保留西岸公園綠帶）
    const built = city * Math.max(smooth(19, 23, s), smooth(-82, -88, s)) * (1 - smooth(200, 235, a + n * 30));
    if (built > 0) c.lerp(n2 > 0.5 ? pave : pave2, built);
    if (pd < 2.5) c.lerp(mud, smooth(2.5, 0, pd) * 0.75);
    if (pd < 0) { const lv = nearestPond(s, z)[1].level; if (h > lv + 0.15) c.copy(island).lerp(g3, n2 * 0.5); else c.lerp(bed, smooth(0, -5, pd)); }
    if (ch && cd < ch.w / 2 + 2.2) c.lerp(ch.gravel || ch.stone ? stone : mud, smooth(ch.w / 2 + 2.2, ch.w / 2, cd) * 0.85);
    if (a < 12) {
      const g = ground(z); if (h < g - 0.15) c.lerp(city > 0.4 ? stone : mud, smooth(0.1, 1.6, g - h) * lerp(0.6, 0.95, city));
      if (h < g - 2.6) c.lerp(bed, 0.8);
    }
    if (a > 12 && a < 19 && !built) c.lerp(sand, 0.12);
    const v = 0.9 + n2 * 0.2; col[k * 3] = c.r * v; col[k * 3 + 1] = c.g * v; col[k * 3 + 2] = c.b * v;
  }
  const idx = new Uint32Array((nx - 1) * (nz - 1) * 6); let q = 0;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const p = j * nx + i; idx[q++] = p; idx[q++] = p + nx; idx[q++] = p + 1; idx[q++] = p + 1; idx[q++] = p + nx; idx[q++] = p + nx + 1; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeVertexNormals();
  // 細節紋理：灰階草地顆粒
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'); x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, 256, 256);
  const r = rng(5); for (let i = 0; i < 9000; i++) { const l = 150 + r() * 105 | 0; x.strokeStyle = `rgba(${l},${l},${l},.5)`; const px = r() * 256, py = r() * 256; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 5, py - r() * 6); x.stroke(); }
  const map = new THREE.CanvasTexture(cv); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map });
  mat.onBeforeCompile = sh => { sh.uniforms.uEra = uniforms.uEra; sh.fragmentShader = 'uniform float uEra;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    float eraL = dot(diffuseColor.rgb, vec3(.3,.59,.11)); diffuseColor.rgb = mix(eraL*vec3(1.12,.98,.72), diffuseColor.rgb, .35+.65*uEra);`); };
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.name = 'terrain'; m.matrixAutoUpdate = false; return m;
}

/** 沿曲線鋪設的帶狀面（道路、步道） */
export function ribbon(points, width, color, { flat = true, lift = 0.08, dash = false } = {}) {
  const p = [], cAttr = [], idx = [], c = C(color), edge = C(color).multiplyScalar(0.72); let n = 0;
  points.forEach(([s, z, y], i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
    const A = new THREE.Vector2(riverX(a[1]) + a[0], a[1]), B = new THREE.Vector2(riverX(b[1]) + b[0], b[1]), d = B.sub(A).normalize(), nx = d.y, nz = -d.x;
    const X = riverX(z) + s; const yy = y ?? ((flat ? ground(z) : height(s, z)) + lift);
    const prof = [[-0.5, -0.45, edge], [-0.5, 0, edge], [-0.44, 0, c], [0.44, 0, c], [0.5, 0, edge], [0.5, -0.45, edge]];
    prof.forEach(([u, dy, cc]) => { let Y = yy + dy; if (!flat && y === undefined && dy === 0) Y = Math.max(yy, yy); p.push(X + nx * u * width, Y, z + nz * u * width); cAttr.push(cc.r, cc.g, cc.b); });
    if (i) { const o = (i - 1) * 6, q = i * 6; for (let k = 0; k < 5; k++) idx.push(o + k, q + k, o + k + 1, o + k + 1, q + k, q + k + 1); } n++;
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cAttr, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
export const alongRiver = (s, z0, z1, step = 4) => { const a = []; for (let z = z0; z <= z1; z += step) a.push([s, z]); return a; };
