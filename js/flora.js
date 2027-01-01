/**
 * flora.js — 植栽：葉叢貼圖集、樹木／水生植物幾何、GPU 實例化與隨風搖曳
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three';
import { rng, lerp, clamp, riverX } from './terrain.js';

const col = c => new THREE.Color(c);
/** 上色並轉成可合併的非索引幾何；uv 指向貼圖集中的純白區塊 */
export function part(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...(Array.isArray(s) ? s : [s, s, s])));
  g.applyMatrix4(m); const n = g.attributes.position.count, c = col(color), a = new Float32Array(n * 3), uv = new Float32Array(n * 2).fill(0.004);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
export const merge = parts => mergeGeometries(parts, false);
export const cyl = (r0, r1, h, n = 7) => new THREE.CylinderGeometry(r0, r1, h, n);
export const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
export const ball = (r, a = 10, b = 7) => new THREE.SphereGeometry(r, a, b);

/** 六格貼圖集（2 欄 3 列）：0 闊葉叢、1 水社柳枝葉、2 草葉、3 白茅（彩色）、4 水芙蓉葉（彩色）、5 水芙蓉鬚根（彩色） */
function atlas() {
  const N = 1024, H = 512, NH = N * 1.5, cv = document.createElement('canvas'); cv.width = N; cv.height = NH; const x = cv.getContext('2d'), r = rng(21);
  const leaf = (px, py, l, w, a, sh) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = `rgb(${sh},${sh},${sh})`; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(w, l * 0.45, 0, l); x.quadraticCurveTo(-w, l * 0.45, 0, 0); x.fill(); x.restore(); };
  for (let i = 0; i < 330; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 195; leaf(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, 34 + r() * 26, 11 + r() * 8, r() * 6.28, 130 + r() * 125 | 0); }
  // 水社柳的枝條：互生、長橢圓形葉（長寬約 3:1），中肋較淡
  const broadleaf = (px, py, l, w, a, sh) => { leaf(px, py, l, w, a, sh); x.save(); x.translate(px, py); x.rotate(a); x.strokeStyle = `rgb(${sh + 45},${sh + 45},${sh + 45})`; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, l * 0.92); x.stroke(); x.restore(); };
  for (let i = 0; i < 7; i++) { const a0 = (i - 3) * 0.44 + (r() - 0.5) * 0.15, L = 230 + r() * 110, bx = H + 256, by = 420; x.strokeStyle = '#6a6a6a'; x.lineWidth = 5; x.beginPath(); x.moveTo(bx, by + 60); x.quadraticCurveTo(bx + Math.sin(a0) * L * 0.4, by - Math.cos(a0) * L * 0.4, bx + Math.sin(a0) * L * 0.9, by - Math.cos(a0) * L * 0.9); x.stroke(); for (let k = 0; k < 8; k++) { const t = 0.14 + k / 8 * 0.84, px = bx + Math.sin(a0) * L * t, py = by - Math.cos(a0) * L * t, l = Math.min(104 + r() * 34, 238 - Math.abs(px - bx), py - 22); if (l > 36) broadleaf(px, py, l, l * 0.34, Math.PI + a0 + (k % 2 ? 1 : -1) * (0.75 + r() * 0.35) * (1 - t * 0.35), 120 + r() * 85 | 0); } }
  const blade = (ox, oy, bx, h, w, lean, sh) => { x.fillStyle = `rgb(${sh},${sh},${sh})`; x.beginPath(); x.moveTo(ox + bx - w, oy + 508); x.quadraticCurveTo(ox + bx + lean * 0.3, oy + 508 - h * 0.6, ox + bx + lean, oy + 508 - h); x.quadraticCurveTo(ox + bx + lean * 0.3 + w, oy + 508 - h * 0.6, ox + bx + w, oy + 508); x.fill(); };
  for (let i = 0; i < 46; i++) blade(0, H, 80 + r() * 352, 200 + r() * 270, 5 + r() * 5, (r() - 0.5) * 140, 120 + r() * 125 | 0);
  // 白茅：細長直立的葉片，葉尖漸尖、略帶枯黃；花穗為細長圓柱狀，密生銀白絲毛，頂端微彎
  const mix = (a, b, t) => '#' + col(a).lerp(col(b), t).getHexString();
  for (let i = 0; i < 74; i++) { const bx = H + 120 + r() * 272, h = 190 + r() * 190, lean = (bx - H - 256) * 0.35 + (r() - 0.5) * 130, w = 3.6 + r() * 3, g = x.createLinearGradient(0, 1020, 0, 1020 - h), c = mix('#5c8a34', '#93b94c', r()); g.addColorStop(0, '#8a8750'); g.addColorStop(0.2, c); g.addColorStop(0.8, c); g.addColorStop(1, r() < 0.3 ? '#c7ae6c' : '#a9c563'); x.fillStyle = g; const tx = clamp(bx + lean, H + 40, H + 472), ty = 1020 - h; x.beginPath(); x.moveTo(bx - w, 1024); x.quadraticCurveTo(bx - w + lean * 0.15, 1020 - h * 0.62, tx, ty); x.quadraticCurveTo(bx + w + lean * 0.15, 1020 - h * 0.62, bx + w, 1024); x.fill(); }
  for (let i = 0; i < 7; i++) {
    const bx = H + 118 + i * 38 + (r() - 0.5) * 26, h = 320 + r() * 130, lean = 10 + r() * 70, px = t => bx + lean * t * t, py = t => 1024 - h * (1 - Math.pow(1 - t, 1.25) * 0.02) * t + 26 * Math.pow(t, 6); x.strokeStyle = '#a7a765'; x.lineWidth = 3.4; x.beginPath(); x.moveTo(bx, 1024); for (let t = 0; t <= 1; t += 0.05) x.lineTo(px(t), py(t)); x.stroke();
    const t0 = 0.66 + r() * 0.05; for (const [n, wd, lo] of [[110, 8, 0], [110, 6, 1]]) for (let k = 0; k < n; k++) { const t = t0 + (1 - t0) * k / n, e = Math.pow(Math.sin(Math.PI * clamp(0.1 + 0.86 * (k / n))), 0.6), sd = r() < 0.5 ? -1 : 1; x.strokeStyle = lo ? mix('#ddd4c4', '#fbf8f0', r()) : mix('#a89a84', '#cfc4b0', r()); x.lineWidth = 2.6; x.beginPath(); x.moveTo(px(t), py(t)); x.lineTo(px(t) + sd * wd * e * (0.4 + r() * 0.75), py(t) - 7 - r() * 9); x.stroke(); }
    for (let k = 0; k < 9; k++) { const t = t0 + (1 - t0) * (0.1 + r() * 0.8); x.fillStyle = '#b08a62'; x.fillRect(px(t) + (r() - 0.5) * 9, py(t), 2, 4); } // 花藥乾後的褐點
  }
  // 水芙蓉葉：倒卵形、末端平截微凹，葉脈 9 條由基部呈扇形平行展開，基部近白
  { const cx = 256, y0 = N + 500, y1 = N + 24, W = t => 52 + 176 * Math.pow(Math.sin(Math.min(1, t * 1.06) * Math.PI / 2), 1.5), g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#dfe8bd'); g.addColorStop(0.25, '#a8cc70'); g.addColorStop(0.7, '#84b64e'); g.addColorStop(1, '#a3cb62');
    const Y = t => y0 + (y1 - y0) * t, top = u => Y(1) + 78 * Math.pow(Math.abs(u), 3.2) + 15 * Math.exp(-u * u * 60) + 5 * Math.sin(u * 15); x.fillStyle = g; x.beginPath(); x.moveTo(cx - W(0), Y(0)); for (let t = 0; t <= 0.84; t += 0.04) x.lineTo(cx - W(t), Y(t)); for (let u = -0.99; u <= 1; u += 0.03) x.lineTo(cx + u * 228, top(u)); for (let t = 0.84; t >= 0; t -= 0.04) x.lineTo(cx + W(t), Y(t)); x.fill();
    x.save(); x.clip(); for (let v = -3; v <= 3; v++) { const u = v / 3.7, line = (o, c, w) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); for (let t = 0; t <= 0.96; t += 0.06) x.lineTo(cx + o + u * W(t) * 0.97, Y(t)); x.stroke(); }; line(11, 'rgba(200,224,140,.38)', 18); line(0, 'rgba(78,122,46,.5)', 7); } x.strokeStyle = 'rgba(205,226,140,.8)'; x.lineWidth = 7; x.beginPath(); for (let u = -0.99; u <= 1; u += 0.03) x.lineTo(cx + u * 228, top(u) + 3); x.stroke(); x.restore(); }
  // 水芙蓉鬚根：許多長鬚根，兩側密生羽毛狀細根
  for (let i = 0; i < 15; i++) { const bx = H + 196 + i * 8.5, lean = (i - 7) * 15 + (r() - 0.5) * 30, L = 260 + r() * 200, c = mix('#6e6249', '#b3a583', r()), px = t => bx + lean * t, py = t => N + 20 + L * t; x.strokeStyle = c; x.lineWidth = 5; x.beginPath(); x.moveTo(px(0), py(0)); x.lineTo(px(1), py(1)); x.stroke(); x.lineWidth = 2.4; for (let k = 0; k < 60; k++) { const t = 0.08 + k / 60 * 0.92, sd = k % 2 ? 1 : -1, l = (8 + r() * 11) * (1.15 - t * 0.6); x.beginPath(); x.moveTo(px(t), py(t)); x.lineTo(px(t) + sd * l, py(t) + 5); x.stroke(); } }
  x.fillStyle = '#fff'; x.fillRect(0, 0, 14, 14);
  const im = x.getImageData(0, 0, N, NH), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 30) { const p = i / 4, X = p % N, Y = p / N | 0, c = Y >= N ? (X < H ? [140, 184, 88] : [145, 132, 104]) : Y >= H && X >= H ? [158, 172, 112] : [170, 170, 170]; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), N, NH); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const ROW = 2 / 3, CELL = [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5], [0, 1], [0.5, 1]], cellUV = (c, u, v) => [CELL[c][0] + 0.03 + u * 0.44, (CELL[c][1] + 0.035 + (1 - v) * 0.46) * ROW];
/** 一張葉片卡：以 origin 為中心，或以底部為基準 */
function card(cell, w, h, pos, rot, color, { bottom = false, normal = null, col2 = null } = {}) {
  const g = new THREE.PlaneGeometry(w, h); if (bottom) g.translate(0, h / 2, 0);
  const uv = g.attributes.uv; const uvs = []; for (let i = 0; i < uv.count; i++) uvs.push(...cellUV(cell, uv.getX(i), uv.getY(i)));
  const ys = []; for (let i = 0; i < uv.count; i++) ys.push(uv.getY(i));
  const o = part(g, color, { p: pos, r: rot }); const order = [0, 2, 1, 2, 3, 1], u2 = []; order.forEach(k => u2.push(uvs[k * 2], uvs[k * 2 + 1])); o.setAttribute('uv', new THREE.Float32BufferAttribute(u2, 2));
  if (normal) { const n = o.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, ...normal); }
  if (col2) { const c = o.attributes.color, a = col(color), b = col(col2); order.forEach((k, i) => { const m = a.clone().lerp(b, ys[k]); c.setXYZ(i, m.r, m.g, m.b); }); }
  return o;
}
function crown(parts, r, n, cx, cy, cz, rx, ry, rz, size, colors, cell = 0) {
  for (let i = 0; i < n; i++) {
    const u = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - u * u), d = 0.62 + r() * 0.4, v = [q * Math.cos(a), u, q * Math.sin(a)];
    const up = v[1] * 0.5 + 0.5, c = col(colors[0]).lerp(col(colors[1]), clamp(up * 0.8 + (r() - 0.3) * 0.4)); const nn = new THREE.Vector3(v[0], v[1] * 0.8 + 0.55, v[2]).normalize();
    parts.push(card(cell, size, size, [cx + v[0] * rx * d, cy + v[1] * ry * d, cz + v[2] * rz * d], [(r() - 0.5) * 1.4, r() * 6.28, (r() - 0.5) * 1.4], c, { normal: nn.toArray() }));
  }
}

export const MODELS = {
  broad(r) { const p = [part(cyl(0.16, 0.3, 3.4), '#6d5a45', { p: [0, 1.7, 0] }), part(cyl(0.07, 0.14, 2), '#6d5a45', { p: [0.5, 3.6, 0.1], r: [0.1, 0, -0.6] }), part(cyl(0.07, 0.14, 2), '#6d5a45', { p: [-0.5, 3.5, -0.1], r: [0, 0, 0.6] })]; p.push(part(new THREE.IcosahedronGeometry(1.5, 1), '#2c4a22', { p: [0, 4.9, 0], s: [1.2, 0.85, 1.2] })); crown(p, r, 46, 0, 5, 0, 2.6, 1.9, 2.6, 2.1, ['#33571f', '#7da23e']); return merge(p); },
  round(r) { const p = [part(cyl(0.14, 0.24, 2.6), '#7b6a55', { p: [0, 1.3, 0] }), part(new THREE.IcosahedronGeometry(1.15, 1), '#2f5426', { p: [0, 3.9, 0], s: [1, 1.15, 1] })]; crown(p, r, 34, 0, 3.9, 0, 1.75, 1.9, 1.75, 1.7, ['#3a6628', '#93b54a']); return merge(p); },
  flame(r) { const p = [part(cyl(0.15, 0.27, 3), '#77634f', { p: [0, 1.5, 0] }), part(new THREE.IcosahedronGeometry(1.3, 1), '#3c5a26', { p: [0, 4, 0], s: [1.5, 0.6, 1.5] })]; crown(p, r, 26, 0, 4.1, 0, 2.7, 1.1, 2.7, 1.9, ['#456b2a', '#8aa945']); crown(p, r, 16, 0, 4.6, 0, 2.6, 0.9, 2.6, 1.3, ['#d2562c', '#f08a3c']); return merge(p); },
  palm(r) { const p = []; for (let i = 0; i < 6; i++) p.push(part(cyl(0.15 - i * 0.008, 0.17 - i * 0.008, 1.25), i % 2 ? '#a39a86' : '#928975', { p: [Math.sin(i * 0.3) * 0.12, 0.6 + i * 1.2, 0] })); p.push(part(cyl(0.12, 0.2, 1), '#7c9a45', { p: [0.1, 7.5, 0] })); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283 + r() * 0.3; for (let k = 0; k < 4; k++) { const t = k / 4, d = 0.45 + t * 2.3, y = 8.05 + Math.sin(t * 2.6) * 0.55 - t * t * 1.5; const g = new THREE.PlaneGeometry(0.72, 0.6 - t * 0.28); g.rotateX(-Math.PI / 2); g.rotateZ(0.45 - t * 1.25); g.rotateY(-a); p.push(part(g, k % 2 ? '#5d8a36' : '#6f9c40', { p: [Math.cos(a) * d, y, Math.sin(a) * d] })); } } return merge(p); },
  // 水社柳：多幹開展的小喬木，樹冠由數團枝葉組成，不下垂；嫩枝紫褐，早春開黃綠色葇荑花序
  willow(r) {
    const p = [], bark = '#5f5142', twig = '#5a3a38', limb = (a, b, r0, r1, c) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = cyl(r1, r0, d.length(), 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); p.push(part(g, c, { p: A.add(B).multiplyScalar(0.5).toArray() })); };
    const stems = [[0.1, 1.5, 4.2], [1.5, 1.75, 3.5], [2.7, 1.3, 4.5], [3.9, 1.85, 3.4], [5.1, 1.5, 3.9]];
    stems.forEach(([a, d, h], i) => { const c = Math.cos(a), s = Math.sin(a), k = [c * d * 0.35, h * 0.42, s * d * 0.35], t = [c * d, h, s * d]; limb([c * 0.1, -0.15, s * 0.1], k, 0.17, 0.12, bark); limb(k, t, 0.12, 0.05, bark);
      for (const q of [-0.8, 0.7]) limb([(k[0] + t[0]) / 2, (k[1] + t[1]) / 2, (k[2] + t[2]) / 2], [Math.cos(a + q) * d * 1.25, h * 0.88, Math.sin(a + q) * d * 1.25], 0.055, 0.02, twig);
      p.push(part(new THREE.IcosahedronGeometry(0.5, 1), '#3f5f2b', { p: [t[0] * 0.92, h - 0.05, t[2] * 0.92], s: [1.15, 0.8, 1.15] })); crown(p, r, 22, t[0], h + 0.05, t[2], 1.2, 0.9, 1.2, 1.5, ['#4f7a32', '#a9c862'], 1);
      for (let j = 0; j < 4; j++) { const u = r() * 6.28, e = 0.8 + r() * 0.35; p.push(part(new THREE.CylinderGeometry(0.022, 0.034, 0.24, 5), '#d3dc78', { p: [t[0] + Math.cos(u) * e, h + 0.45 + r() * 0.4, t[2] + Math.sin(u) * e], r: [Math.sin(u) * 0.7, 0, -Math.cos(u) * 0.7] })); } });
    crown(p, r, 26, 0, 4.1, 0, 1.6, 1.05, 1.6, 1.6, ['#527d34', '#b2cf6a'], 1); return merge(p);
  },
  bush(r) { const p = [part(new THREE.IcosahedronGeometry(0.55, 1), '#36592a', { p: [0, 0.4, 0], s: [1.2, 0.8, 1.2] })]; crown(p, r, 14, 0, 0.55, 0, 0.85, 0.55, 0.85, 1, ['#416b2c', '#8db04b']); return merge(p); },
  flower(r) { const p = []; crown(p, r, 8, 0, 0.35, 0, 0.5, 0.3, 0.5, 0.75, ['#4d7a33', '#7fa446']); for (let i = 0; i < 9; i++) p.push(part(ball(0.09, 5, 4), ['#f2d25a', '#ec7a8a', '#ffffff'][i % 3], { p: [(r() - 0.5) * 1.1, 0.6 + r() * 0.2, (r() - 0.5) * 1.1] })); return merge(p); },
  tuft() { return merge([0, 1].map(i => card(2, 1, 0.55, [0, 0, 0], [0, i * 1.57, 0], '#5b7f35', { bottom: true, normal: [0, 1, 0], col2: '#a7bf5b' }))); },
  reed() { const p = [0, 1, 2].map(i => card(2, 1.5, 2.3, [0, -0.2, 0], [0, i * 1.05, 0], '#4a6b2c', { bottom: true, normal: [0, 1, 0], col2: '#a5b85a' })); [[0.2, 0.1, 2.1], [-0.25, 0.2, 1.85], [0.05, -0.25, 2.3]].forEach(([x, z, h]) => { p.push(part(cyl(0.015, 0.02, h, 4), '#7b8a45', { p: [x, h / 2, z] }), part(cyl(0.06, 0.06, 0.42, 6), '#6e4526', { p: [x, h, z] })); }); return merge(p); },
  // 白茅：中央直立三片，外圍兩片稍外傾，花穗高出葉叢
  cogon() { return merge([[0, 0, 0, 1], [1.05, 0, 0, 0.95], [2.1, 0, 0, 1.04], [0.5, 0.22, 0.2, 0.86], [3.7, 0.2, 0.2, 0.9]].map(([a, t, d, h]) => card(3, 1.7, 2 * h, [Math.sin(a) * d, -0.08, Math.cos(a) * d], [t * Math.cos(a), a, -t * Math.sin(a)], '#ffffff', { bottom: true, normal: [0, 1, 0], col2: '#ffffff' }))); },
  // 水芙蓉：三輪扇形葉排成蓮座，內輪較直立；水下有羽毛狀鬚根，走莖連著一株小苗
  pistia() {
    const p = [], leaf = (x, z, a, len, tilt, c, y = 0.02) => {
      const g = new THREE.PlaneGeometry(1, 1, 4, 2), q = g.attributes.position, uv = g.attributes.uv, U = [], e = new THREE.Euler(0, a, 0), v = new THREE.Vector3();
      for (let i = 0; i < q.count; i++) { const u = uv.getX(i) * 2 - 1, t = uv.getY(i), up = tilt * (1.1 - 0.35 * t), d = len * t; v.set(u * len * 0.37, y + Math.sin(up) * d + u * u * len * 0.17 * t, 0.018 + Math.cos(up) * d).applyEuler(e); q.setXYZ(i, v.x + x, v.y, v.z + z); U.push(cellUV(4, uv.getX(i), t)); }
      const ix = [...g.index.array]; g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { v.fromBufferAttribute(n, i); if (v.y < 0) v.negate(); v.y += 0.7; v.normalize(); n.setXYZ(i, v.x, v.y, v.z); }
      const o = part(g, c); o.setAttribute('uv', new THREE.Float32BufferAttribute(ix.flatMap(i => U[i]), 2)); return o; };
    for (const [n, len, tilt, c, off, y] of [[6, 0.44, 0.3, '#a9c39a', 0, 0.01], [5, 0.38, 0.72, '#d6e6c0', 0.5, 0.03], [3, 0.25, 1.12, '#ffffff', 0.2, 0.05]]) for (let i = 0; i < n; i++) p.push(leaf(0, 0, off + i / n * 6.283 + 0.12 * Math.sin(i * 5), len * (1 + 0.08 * Math.sin(i * 7)), tilt + 0.07 * Math.sin(i * 3), c, y));
    for (let i = 0; i < 4; i++) p.push(leaf(0.5, 0.2, i * 1.57 + 0.4, 0.17, 0.6, '#e6f0d4'));
    p.push(part(cyl(0.01, 0.01, 0.5, 3), '#b9cf8a', { p: [0.27, 0.012, 0.11], r: [0, -0.38, Math.PI / 2] }));
    for (const a of [0.3, 1.87]) { const o = card(5, 0.5, 0.5, [0, -0.24, 0], [0, a, 0], '#ffffff', { normal: [0, 1, 0] }); p.push(o); }
    return merge(p);
  },
  lily(r) { const p = []; for (let i = 0; i < 5; i++) { const a = i * 1.35, d = i ? 0.75 + r() * 0.3 : 0, g = new THREE.CircleGeometry(0.42 + r() * 0.16, 11, 0.2, 5.9); g.rotateX(-Math.PI / 2); g.rotateY(r() * 6); p.push(part(g, i % 2 ? '#5f9148' : '#79a653', { p: [Math.cos(a) * d, 0.05 + i * 0.006, Math.sin(a) * d] })); } for (let i = 0; i < 7; i++) p.push(part(new THREE.ConeGeometry(0.05, 0.24, 4), '#f6e6ee', { p: [Math.cos(i * 0.9) * 0.08 + 0.45, 0.2, Math.sin(i * 0.9) * 0.08 + 0.2], r: [Math.sin(i * 0.9) * 0.5, 0, -Math.cos(i * 0.9) * 0.5] })); return merge(p); },
  rock() { const g = new THREE.IcosahedronGeometry(0.5, 1), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), n = 1 + 0.17 * Math.sin(x * 9 + y * 5) * Math.cos(z * 8 + y * 3); q.setXYZ(i, x * n, y * n * 0.68, z * n * 0.88); } g.computeVertexNormals(); return merge([part(g, '#ffffff')]); }
};

export class Flora {
  constructor(U) {
    this.U = U; this.group = new THREE.Group(); this.tex = atlas(); this.grow = {}; this.geos = {}; this.items = [];
    for (const k of Object.keys(MODELS)) this.geos[k] = MODELS[k](rng(k.length * 31 + 7));
    this.plain = this.material('always', 0);
  }
  growth(name) { return (this.grow[name] ??= { value: 1 }); }
  /** 植栽材質：葉片去背、搖曳、依時間軸生長與轉色 */
  material(stage, sway, base = 1) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: this.tex, alphaTest: 0.42, side: THREE.DoubleSide }), U = this.U, g = this.growth(stage);
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { uTime: U.uTime, uEra: U.uEra, uStorm: U.uStorm, uGrow: g, uSway: { value: sway } });
      sh.vertexShader = 'uniform float uTime,uGrow,uSway,uStorm;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed*=uGrow;
        #ifdef USE_INSTANCING
          vec2 wp=vec2(instanceMatrix[3][0],instanceMatrix[3][2]);
          float k=max(position.y,0.); float w=sin(uTime*1.4+wp.x*.16+wp.y*.11)+.45*sin(uTime*3.3+wp.x*.7+position.y);
          transformed.x+=w*k*uSway*(1.+uStorm*2.5); transformed.z+=w*.5*k*uSway*(1.+uStorm*2.5);
        #endif`);
      sh.fragmentShader = 'uniform float uEra;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        { float l=dot(diffuseColor.rgb,vec3(.3,.59,.11)); diffuseColor.rgb=mix(l*vec3(1.2,1.,.62),diffuseColor.rgb,mix(1.,.4+.6*uEra,${base.toFixed(1)})); }`)
        .replace('#include <map_fragment>', 'if(vMapUv.x>.012){ diffuseColor*=texture2D(map,vMapUv); }')
        .replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;');
    };
    m.customProgramCacheKey = () => 'flora' + base; return m;
  }
  /** list: {p:Vector3, r?:旋轉, s:縮放, c?:色彩倍率} */
  add(model, list, { stage = 'always', sway = 0.012, shadow = true, tilt = 0 } = {}) {
    if (!list.length) return null;
    const q = new THREE.Quaternion(), e = new THREE.Euler(), m = new THREE.Matrix4(), sc = new THREE.Vector3(), chunks = new Map(), out = [];
    // 依沿溪方向分塊，讓視錐剔除有效降低繪圖量
    list.forEach(o => { const k = Math.floor(o.p.z / 150); (chunks.get(k) ?? chunks.set(k, []).get(k)).push(o); });
    const mat = this.material(stage, sway);
    for (const arr of chunks.values()) {
      const im = new THREE.InstancedMesh(this.geos[model], mat, arr.length);
      arr.forEach((o, i) => { const y = o.r ?? (Math.sin(i * 91.7) * 3.14); e.set(tilt * Math.sin(i * 3.1), y, tilt * Math.cos(i * 5.3)); q.setFromEuler(e); Array.isArray(o.s) ? sc.set(...o.s) : sc.setScalar(o.s ?? 1); im.setMatrixAt(i, m.compose(o.p, q, sc)); im.setColorAt(i, o.c ? col(o.c) : new THREE.Color().setScalar(0.86 + (Math.sin(i * 12.9) * 0.5 + 0.5) * 0.24)); });
      im.castShadow = shadow; im.receiveShadow = !shadow || model === 'rock'; im.computeBoundingSphere(); im.userData.stage = stage; this.group.add(im); this.items.push(im); out.push(im);
    }
    return out;
  }
  setStage(name, v) { this.growth(name).value = v; for (const i of this.items) if (i.userData.stage === name) i.visible = v > 0.02; }
}
