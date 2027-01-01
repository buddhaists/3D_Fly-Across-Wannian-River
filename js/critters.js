/**
 * critters.js — 蜥蜴、蜻蜓與蝙蝠造型（朝向 +z），工具見 sculpt.js
 */
import * as THREE from 'three';
import { part, ball as sphere } from './flora.js';
import { rng } from './terrain.js';
import { TAU, C, mixC, sstep, loft, sheet, limb, eye, mirror, band, dab, detail, lod, mesh as join } from './sculpt.js';

const FAR = 20, ball = (r, a, b) => (detail < 1 ? sphere(r, 5, 4) : sphere(r, a, b)), mesh = (p, shadow) => join(p.filter(Boolean), shadow);
const steps = (...A) => { const o = []; A.forEach(([a, b, n]) => { for (let i = 0; i < n; i++) o.push(a + (b - a) * i / n); }); o.push(A.at(-1)[1]); return o; };
const fold = a => Math.PI - Math.abs(Math.PI - a); // 0 背 → π 腹
/** 讓長尾在水平面彎曲 */
const sway = (g, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + f(p.getZ(i))); return g; };

/* ---------- 蜥蜴 ---------- */
/** 一條腿與五趾。pts 為肩（髖）、肘（膝）、腕（踝） */
function paw(pts, r, color, toe, dir, s) {
  const o = limb(mirror(pts, s), r, color, 7), w = pts.at(-1); pts.slice(1, -1).forEach((q, i) => o.push(part(ball(r[i + 1] * 1.05, 7, 5), color, { p: [q[0] * s, q[1], q[2]] })));
  if (detail < 1) return o; [-0.9, -0.45, -0.05, 0.4, 1].forEach((a, i) => { const l = toe * [0.6, 0.85, 1, 0.95, 0.62][i], q = (m, y) => [w[0] + Math.sin(dir + a) * m, y, w[2] + Math.cos(dir + a) * m]; o.push(...limb(mirror([w, q(l * 0.5, 0.011), q(l, 0.004), q(l * 1.22, 0.002)], s), [r.at(-1) * 0.62, r.at(-1) * 0.48, r.at(-1) * 0.34, 0.0006], [color, color, '#2a2119'], 4)); }); return o;
}
function agama() {
  const dark = '#4a3a29', mid = '#7c6747', p = [], bend = z => (z < -0.13 ? 0.055 * Math.sin((-0.13 - z) * 6) * Math.min(1, (-0.13 - z) * 4) : 0);
  // 鍵值 0–3 為尾（約占全長三分之二），4–8 軀幹，9–12 頭
  const body = loft([[-0.95, 0.01, 0.002, 0.002, 0.002], [-0.68, 0.013, 0.008, 0.008, 0.008], [-0.4, 0.02, 0.0145, 0.0145, 0.0145], [-0.2, 0.046, 0.026, 0.026, 0.025], [-0.12, 0.066, 0.04, 0.036, 0.032], [-0.03, 0.078, 0.064, 0.052, 0.046], [0.06, 0.084, 0.06, 0.052, 0.046], [0.135, 0.092, 0.043, 0.043, 0.039], [0.18, 0.1, 0.039, 0.039, 0.036], [0.225, 0.108, 0.054, 0.042, 0.035], [0.27, 0.108, 0.039, 0.032, 0.029], [0.322, 0.097, 0.0165, 0.015, 0.015], [0.335, 0.094, 0.001, 0.001, 0.001]], (k, a) => {
    const s = fold(a); if (k < 4) return mixC(mid, dark, 0.15 + 0.75 * sstep(-0.1, 0.5, Math.sin(k * 15))); // 尾部暗斑
    const zig = Math.sin(k * 7.5 + 1.1 * Math.cos(s * 2)); let c = mixC(mid, dark, 0.2 + 0.7 * sstep(0, 0.55, zig));
    c = mixC(c, '#cdbb92', sstep(1.9, 2.4, s)); const w = 0.17 + 0.05 * Math.sin(k * 13); c = mixC(c, '#e6d14a', band(s, 1.18 - w, 1.18 + w, 0.07) * band(k, 4.4, 8.1, 0.3)); // 兩側黃色縱帶
    if (k > 8.3) { c = mixC(c, '#5d4c36', 0.6 * sstep(8.3, 8.8, k) * (1 - sstep(1.6, 2, s))); c = mixC(c, '#33271b', 0.8 * band(k, 9.05, 9.6, 0.1) * band(s, 1.15, 1.5, 0.08)); c = mixC(c, '#d9cba6', sstep(1.75, 2, s) * sstep(8.8, 9.3, k)); }
    return c;
  }, { ks: steps([0, 4, 40], [4, 8, 30], [8, 12, 26]), seg: 24 }); p.push(sway(body.geo, bend));
  // 鬣鱗貼著背中線，頸部最高，往尾部漸小
  for (let i = 0; i < 30; i += detail < 1 ? 3 : 1) { const k = 8.9 - i * 0.18, h = (i < 9 ? 0.03 - i * 0.0014 : 0.016 - (i - 9) * 0.0005), q = body.point(k, 0); p.push(part(new THREE.ConeGeometry(0.0072, h, 4), i % 2 ? '#3b2e20' : '#54432e', { p: [q[0], q[1] + h * 0.3, q[2] - 0.002], r: [-0.45, 0, 0], s: [0.5, 1, 1.2] })); }
  p.push(part(ball(0.5, 12, 9), '#f2ecda', { p: [0, 0.082, 0.222], s: [0.052, 0.054, 0.11], r: [-0.12, 0, 0] })); // 喉部白斑與喉垂
  const r = rng(9); for (let i = 0; i < 40; i++) p.push(dab((k, a, l) => body.point(k, a, l), 4.3 + r() * 4, (r() - 0.5) * 2.6 + (r() > 0.5 ? 0 : TAU), 0.05, 0.1, i % 3 ? '#3b2e20' : '#a08a62', 0.0015));
  for (const s of [-1, 1]) { p.push(...eye(s * 0.0375, 0.119, 0.262, 0.0115, '#a9763a', [s, 0.15, 0.2]), part(ball(0.0135, 8, 6), '#6b573c', { p: [s * 0.0335, 0.1245, 0.26], s: [1, 0.72, 1.2] }), ...paw([[0.035, 0.078, 0.125], [0.105, 0.085, 0.1], [0.135, 0.014, 0.155]], [0.02, 0.0135, 0.0095], '#6b573c', 0.05, 0.35, s), ...paw([[0.032, 0.062, -0.105], [0.125, 0.085, -0.055], [0.13, 0.014, -0.145]], [0.025, 0.0165, 0.0105], '#6b573c', 0.068, 0.5, s)); }
  const g = new THREE.Group(); g.add(mesh(p)); return g;
}
function grassLizard() {
  const back = '#6f5638', edge = '#3e2e1f', line = '#f1e9cf', p = [], bend = z => (z < -0.08 ? 0.05 * Math.sin((-0.08 - z) * 8.5) * Math.min(1, (-0.08 - z) * 5) : 0.006 * Math.sin(z * 18));
  const body = loft([[-0.82, 0.008, 0.0012, 0.0012, 0.0012], [-0.56, 0.011, 0.006, 0.006, 0.006], [-0.3, 0.017, 0.0115, 0.0115, 0.0115], [-0.13, 0.034, 0.019, 0.019, 0.018], [-0.075, 0.046, 0.027, 0.025, 0.023], [0.01, 0.052, 0.0335, 0.029, 0.027], [0.08, 0.056, 0.029, 0.027, 0.025], [0.125, 0.063, 0.0235, 0.0225, 0.021], [0.16, 0.069, 0.027, 0.0225, 0.019], [0.195, 0.067, 0.019, 0.0165, 0.015], [0.232, 0.06, 0.0075, 0.007, 0.007], [0.238, 0.059, 0.001, 0.001, 0.001]], (k, a) => {
    const s = fold(a); const tail = mixC(mixC('#806341', '#6a5033', 0.5 + 0.5 * Math.sin(k * 60)), '#c9b488', sstep(1.9, 2.4, s));
    let c = mixC(back, '#5b4530', 0.5 + 0.5 * Math.sin(a * 14)); // 背部稜鱗形成的細縱紋
    c = mixC(c, edge, sstep(0.72, 0.9, s)); c = mixC(c, line, band(s, 1.1, 1.3, 0.05)); // 上側白線，上緣鑲深褐
    c = mixC(c, '#8d7048', band(s, 1.38, 1.75, 0.07)); c = mixC(c, line, sstep(1.78, 1.92, s)); // 下側白線接乳白腹面
    return mixC(tail, mixC(c, '#e9dfb8', sstep(2.2, 2.7, s)), sstep(2.3, 3.7, k));
  }, { ks: steps([0, 3.4, 60], [3.4, 8, 30], [8, 11, 20]), seg: 30 }); p.push(sway(body.geo, bend));
  for (const s of [-1, 1]) p.push(...eye(s * 0.0205, 0.0745, 0.187, 0.0066, '#b98a45', [s, 0.1, 0.2]), part(ball(0.0042, 6, 5), '#4a3826', { p: [s * 0.0262, 0.0655, 0.148], s: [0.5, 1.2, 0.9] }), ...paw([[0.02, 0.05, 0.085], [0.062, 0.05, 0.065], [0.078, 0.008, 0.105]], [0.0095, 0.0068, 0.0048], '#80633f', 0.03, 0.4, s), ...paw([[0.018, 0.043, -0.065], [0.072, 0.05, -0.035], [0.078, 0.008, -0.09]], [0.012, 0.008, 0.0054], '#80633f', 0.045, 0.45, s));
  const g = new THREE.Group(); g.add(mesh(p)); return g;
}
/** 蜥蜴：agama 斯文豪氏攀蜥、grass 臺灣草蜥 */
export const lizard = kind => lod(kind, kind === 'agama' ? agama : grassLizard, FAR);

/* ---------- 善變蜻蜓（雄蟲） ---------- */
const wingMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true });
const lerpA = (A, u) => { const m = A.length - 1, i = Math.min(m - 1, Math.floor(u * m)), t = u * m - i; return A[i] + (A[i + 1] - A[i]) * (t * t * (3 - 2 * t) * 0.5 + t * 0.5); };
/** 一片翅：紅褐底、深色翅脈、紅色翅痣，只有翅端透明 */
function dragonWing(s, z, len, le, te, rot, y) {
  const c = Math.cos(rot), d = Math.sin(rot), g = sheet((u, v) => { const a = lerpA(le, u), b = lerpA(te, u), x = 0.02 + u * len, w = (a + b) / 2 + v * (a - b) / 2; return [s * (x * c - w * d), y + 0.01 * Math.sin(u * 2.5), z + x * d + w * c]; }, (u, v) => { let q = mixC('#7a181b', '#430d10', 0.75 * Math.max(Math.pow(Math.abs(Math.sin(v * 9 + u * 3)), 10), 0.7 * Math.pow(Math.abs(Math.sin(u * 40)), 8))); q = mixC(q, '#a32822', sstep(0.86, 0.97, v)); q = mixC(q, '#e9dccb', sstep(0.9, 0.95, u - 0.02 * v)); return mixC(q, '#d23a28', band(u, 0.8, 0.88, 0.015) * sstep(0.74, 0.84, v)); }, 30, 12);
  const n = g.attributes.color.count, rgba = new Float32Array(n * 4), P = g.attributes.position; for (let i = 0; i < n; i++) { const k = i * 3, x = Math.hypot(P.getX(i), 0) / (len * c + 0.02); rgba.set([g.attributes.color.array[k], g.attributes.color.array[k + 1], g.attributes.color.array[k + 2], 0.95 - 0.7 * sstep(0.9, 0.97, x)], i * 4); } g.setAttribute('color', new THREE.BufferAttribute(rgba, 4)); return g;
}
export const dragonfly = () => lod('dragonfly', dragonModel, FAR);
function dragonModel() {
  const g = new THREE.Group(), red = '#8c2018', dark = '#2a1210', p = [];
  p.push(loft([[-0.045, 0.012, 0.012, 0.012, 0.014], [-0.02, 0.012, 0.03, 0.03, 0.034], [0.035, 0.008, 0.038, 0.038, 0.044], [0.085, 0.002, 0.03, 0.03, 0.036], [0.112, 0.002, 0.01, 0.01, 0.01]], (k, a) => mixC(mixC('#74291c', '#4a1a14', 0.6 * Math.pow(Math.abs(Math.sin(a * 2 + k)), 4)), '#6b3a24', sstep(2.2, 2.9, fold(a))), { rings: 18, seg: 18 }).geo);
  p.push(loft([[-0.35, 0.014, 0.006, 0.005, 0.005], [-0.335, 0.014, 0.0125, 0.0105, 0.0105], [-0.25, 0.013, 0.0135, 0.0125, 0.0125], [-0.15, 0.011, 0.0155, 0.014, 0.0145], [-0.08, 0.011, 0.019, 0.0165, 0.0175], [-0.035, 0.012, 0.0165, 0.0165, 0.017]], (k, a) => { const s = fold(a), seg = (k / 5 * 9) % 1; let c = mixC(red, '#a83020', 0.5 * (1 - s / 3.14)); c = mixC(c, dark, 0.85 * (1 - sstep(0.06, 0.14, seg))); c = mixC(c, dark, (1 - sstep(0.18, 0.4, s)) * band(k, 0.9, 4, 0.3)); return mixC(c, dark, 1 - sstep(0.75, 1.1, k)); }, { rings: 46, seg: 14 }).geo);
  for (const s of [-1, 1]) { p.push(...limb([[s * 0.004, 0.015, -0.348], [s * 0.008, 0.016, -0.375]], [0.003, 0.001], '#b8402a', 4)); // 尾端攫握器
    p.push(part(ball(0.5, 14, 10), '#6e1a14', { p: [s * 0.0215, 0.012, 0.132], s: [0.05, 0.056, 0.054] }), part(ball(0.0045, 5, 4), '#f3cfc0', { p: [s * 0.033, 0.033, 0.147] }));
    [[0.075, 0.05, 0.05], [0.055, 0.066, 0.015], [0.03, 0.06, -0.035]].forEach(([z, x, dz]) => p.push(...limb([[s * 0.014, -0.026, z], [s * x, -0.012, z + dz * 0.6], [s * x * 0.72, -0.05, z + dz]], [0.0042, 0.003, 0.0015], dark, 4))); }
  p.push(part(ball(0.5, 10, 8), '#a84a2c', { p: [0, -0.002, 0.15], s: [0.036, 0.034, 0.024] })); g.add(mesh(p, false)); const wings = [];
  for (const s of [-1, 1]) { const w = new THREE.Group(); // 前翅狹長、後翅基部寬大
    for (const q of [dragonWing(s, 0.062, 0.37, [0.016, 0.022, 0.024, 0.022, 0.004], [-0.022, -0.052, -0.066, -0.06, -0.012], 0.1, 0.045), dragonWing(s, -0.004, 0.345, [0.018, 0.022, 0.023, 0.018, -0.002], [-0.088, -0.118, -0.105, -0.08, -0.022], -0.1, 0.038)]) { const m = new THREE.Mesh(q, wingMat); m.castShadow = true; w.add(m); } g.add(w); wings.push(w); }
  g.userData.wings = wings; return g;
}

/* ---------- 蝙蝠 ---------- */
const BATS = {
  // 臺灣管鼻蝠：金褐長毛、圓耳、管狀鼻孔向兩側突出，翼寬短，尾膜多毛
  batM: { fur: '#83603e', tip: '#ab875a', belly: '#c9b894', skin: '#55403a', bone: '#a97468', ear: '#9a7263', size: 1, span: 0.92, chord: 1.08, earH: 0.1, earW: 0.042, round: true, tragus: 0.55, furTail: 0.75 },
  // 臺灣小蹄鼻蝠：耳大而尖、沒有耳屏，馬蹄形鼻葉，翼寬圓
  batR: { fur: '#573a2b', tip: '#7d5238', belly: '#8f7058', skin: '#3d322e', bone: '#5c4a43', ear: '#6b5148', size: 0.95, span: 0.88, chord: 1.14, earH: 0.125, earW: 0.055, tragus: 0, furTail: 0 },
  // 長趾鼠耳蝠：深褐近黑帶霜白、耳較長而窄、耳屏細，翼較狹長
  batL: { fur: '#3b3330', tip: '#9c948c', belly: '#8d8478', skin: '#2b2624', bone: '#40373a', ear: '#393130', size: 0.9, span: 1.02, chord: 0.92, earH: 0.108, earW: 0.034, tragus: 0.36, furTail: 0.1 }
};
export const bat = kind => lod(kind, () => batModel(kind), FAR);
function batModel(kind) {
  const B = BATS[kind], g = new THREE.Group(), p = [], r = rng(kind.charCodeAt(3)), hz = 0.19, hy = 0.03;
  const coat = (k, a) => { const s = fold(a), f = 0.5 + 0.5 * Math.sin(k * 9 + 2 * Math.sin(a * 5)) * Math.sin(a * 7); return mixC(mixC(B.fur, B.tip, 0.15 + f * 0.25), B.belly, sstep(1.7, 2.3, s)); };
  const body = loft([[-0.16, -0.005, 0.02, 0.02, 0.02], [-0.11, 0, 0.055, 0.05, 0.05], [0, 0.002, 0.078, 0.07, 0.072], [0.08, 0.008, 0.08, 0.074, 0.074], [0.135, 0.02, 0.056, 0.056, 0.056], [0.175, 0.028, 0.06, 0.06, 0.054], [0.215, 0.026, 0.05, 0.046, 0.042], [0.25, 0.014, 0.026, 0.024, 0.024], [0.272, 0.01, 0.016, 0.015, 0.016], [0.28, 0.009, 0.001, 0.001, 0.001]], (k, a) => mixC(coat(k, a), kind === 'batL' ? '#2a2322' : kind === 'batM' ? '#8a5c50' : '#8d6a58', sstep(6.3, 7, k)), { rings: 46, seg: 24 }); p.push(body.geo);
  for (let i = 0; i < 150; i++) p.push(dab((k, a, l) => body.point(k, a, l), 0.9 + r() * 5, r() * TAU, 0.11, 0.03, r() > 0.45 ? B.tip : B.fur, 0.004)); // 蓬鬆毛尖
  for (const s of [-1, 1]) {
    // 耳：杯狀薄片，內側較淡
    const ear = (h, w, x, y, z, tilt, pt, col, inner) => sheet((u, v) => { const e = pt ? Math.pow(Math.sin(Math.PI * (0.28 + 0.72 * u)), 1.15) : Math.pow(Math.sin(Math.PI * (0.17 + 0.8 * u)), 0.5), q = v * w * e, up = u * h; return [s * (x + up * Math.sin(tilt) + q * Math.cos(tilt)), y + up * Math.cos(tilt) - q * Math.sin(tilt) * 0.6, z - 0.03 * (1 - v * v) * e + up * 0.06 + v * 0.008]; }, (u, v) => mixC(inner, col, Math.max(sstep(0.55, 0.95, Math.abs(v)), sstep(0.8, 1, u))), 14, 10);
    p.push(ear(B.earH, B.earW, 0.036, hy + 0.036, hz - 0.002, B.round ? 0.5 : 0.36, !B.round && kind === 'batR', B.ear, mixC(B.ear, '#d9a595', kind === 'batL' ? 0.12 : 0.45)));
    if (B.tragus) p.push(...limb([[s * 0.036, hy + 0.038, hz + 0.004], [s * (0.042 + 0.012 * B.tragus), hy + 0.038 + B.earH * B.tragus * 0.6, hz + 0.008], [s * (0.046 + 0.02 * B.tragus), hy + 0.038 + B.earH * B.tragus, hz + 0.002]], [0.0065, 0.005, 0.0008], mixC(B.ear, '#e0b8a8', 0.3), 5));
    const er = kind === 'batR' ? 0.0062 : 0.008; p.push(part(ball(er, 8, 6), '#0c0908', { p: [s * 0.031, hy + 0.018, hz + 0.046] }), part(ball(er * 0.25, 5, 4), '#ffffff', { p: [s * 0.034, hy + 0.022, hz + 0.052] }));
    if (kind === 'batM') p.push(...limb([[s * 0.006, 0.014, 0.272], [s * 0.015, 0.016, 0.287], [s * 0.029, 0.018, 0.293]], [0.0085, 0.0075, 0.007], '#b9847a', 8), part(ball(0.0048, 6, 5), '#2b1513', { p: [s * 0.0295, 0.018, 0.2935] })); // 管狀鼻孔
    // 後腿、距與五趾
    const kn = [s * 0.075, -0.012, -0.175], an = [s * 0.06, -0.012, -0.235]; p.push(...limb([[s * 0.03, -0.01, -0.12], kn, an], [0.0095, 0.007, 0.0055], B.bone, 6)); if (detail === 1) for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.24; p.push(...limb([an, [an[0] + Math.sin(a) * 0.02, -0.014, an[2] - Math.cos(a) * 0.022], [an[0] + Math.sin(a) * 0.027, -0.022, an[2] - Math.cos(a) * 0.033]], [0.0028, 0.0024, 0.0006], B.bone, 4)); }
  }
  // 尾膜：張在兩腿之間，中央有尾椎
  p.push(sheet((u, v) => [v * (0.028 + 0.047 * sstep(0, 0.55, u) - 0.02 * sstep(0.6, 1, u)), -0.01 - 0.012 * (1 - v * v) * u, -0.12 - u * (0.1 + (kind === 'batR' ? 0.005 : 0.055) * (1 - Math.abs(v)))], (u, v) => mixC(B.skin, B.tip, B.furTail * (1 - u * 0.7) * (0.6 + 0.4 * Math.sin(v * 20))), 12, 10), ...limb([[0, -0.008, -0.13], [0, -0.02, kind === 'batR' ? -0.22 : -0.27]], [0.005, 0.0015], B.bone, 5));
  if (kind === 'batR') { const n = '#c99c8e'; p.push(part(new THREE.TorusGeometry(0.0235, 0.0068, 7, 22, 4.9), n, { p: [0, 0.013, 0.281], r: [0, 0, -0.88] }), part(ball(0.5, 12, 8), '#b58577', { p: [0, 0.014, 0.276], s: [0.04, 0.042, 0.012] }), ...limb([[0, 0.016, 0.28], [0, 0.026, 0.3]], [0.0075, 0.0045], n, 6), sheet((u, v) => [v * 0.0165 * Math.pow(1 - u, 0.7), 0.03 + u * 0.042, 0.276 - u * 0.012 + 0.004 * v * v], u => mixC(n, '#a87768', u), 8, 4), ...[-1, 1].map(s => part(ball(0.0036, 6, 5), '#3a1a17', { p: [s * 0.0075, 0.009, 0.2835] }))); } // 蹄鼻葉：下方馬蹄、中央鞍狀葉、上方尖葉
  g.add(mesh(p, false)); const wings = [];
  for (const s of [-1, 1]) {
    // 關節：肘、腕，以及第三、四、五指尖；膜緣在指間內凹
    const w = new THREE.Group(), X = B.span, Z = B.chord, E = [0.15 * X, -0.035 * Z], W = [0.27 * X, 0.13 * Z], T = [[0.63 * X, 0.0], [0.49 * X, -0.15 * Z], [0.3 * X, -0.215 * Z]], H = [0.01, -0.19 * Z]; w.position.set(s * 0.055, 0.02, 0.045);
    const rim = [H, T[2], T[1], T[0]], edge = u => { const m = Math.min(2, Math.floor(u * 3)), t = u * 3 - m, a = rim[m], b = rim[m + 1], k = Math.sin(t * Math.PI) * 0.2, cx = 0.24 * X, cz = 0.02; const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; return [x + (cx - x) * k, z + (cz - z) * k]; }, lead = u => { const Q = [[0, 0.055], [E[0] * 0.9, 0.085 * Z], W, T[0]], q = [0, 0.18, 0.45, 1], i = u < q[1] ? 0 : u < q[2] ? 1 : 2, t = (u - q[i]) / (q[i + 1] - q[i]); return [Q[i][0] + (Q[i + 1][0] - Q[i][0]) * t, Q[i][1] + (Q[i + 1][1] - Q[i][1]) * t]; };
    const mem = sheet((u, v) => { const a = lead(u), b = edge(u), t = (1 - v) / 2; return [s * (a[0] + (b[0] - a[0]) * t), -0.018 * Math.sin(t * Math.PI) * (1 - u * 0.5), a[1] + (b[1] - a[1]) * t]; }, (u, v) => mixC(mixC(B.skin, B.bone, 0.12 * (1 + v)), B.fur, 0.55 * (1 - sstep(0.02, 0.14, u))), 36, 10);
    const q = [mem], at = (P, y = 0.003) => [s * P[0], y, P[1]], J = (A, M, r) => q.push(...limb([at(A), at(M, 0.006), at([...M].map((m, i) => m))].slice(0, 2), r, B.bone, 6));
    J([0, 0.02], E, [0.013, 0.0095]); J(E, W, [0.0095, 0.0075]); q.push(part(ball(0.009, 7, 5), B.bone, { p: at(W, 0.004) })); T.forEach((t, i) => { const m = [W[0] + (t[0] - W[0]) * 0.5 + (i === 0 ? 0 : 0.012), W[1] + (t[1] - W[1]) * 0.5 + (i === 0 ? 0.022 : 0.004)]; q.push(...limb([at(W, 0.004), at(m, 0.002), at(t, 0)], [0.0058, 0.004, 0.0015], B.bone, 5)); });
    q.push(...limb([at(W, 0.005), [s * (W[0] - 0.004), 0.012, W[1] + 0.03], [s * (W[0] + 0.006), 0.004, W[1] + 0.045]], [0.0055, 0.004, 0.0006], B.bone, 5)); // 拇指與爪
    w.add(mesh(q, false)); g.add(w); wings.push(w);
  }
  g.children.forEach(o => { o.scale.setScalar(B.size); o.position.multiplyScalar(B.size); }); g.userData.wings = wings; return g;
}
