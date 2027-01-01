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

/** 四格貼圖集：0 闊葉叢、1 水社柳枝葉、2 草葉、3 白茅花穗 */
function atlas() {
  const N = 1024, H = 512, cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'), r = rng(21);
  const leaf = (px, py, l, w, a, sh) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = `rgb(${sh},${sh},${sh})`; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(w, l * 0.45, 0, l); x.quadraticCurveTo(-w, l * 0.45, 0, 0); x.fill(); x.restore(); };
  for (let i = 0; i < 330; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 195; leaf(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, 34 + r() * 26, 11 + r() * 8, r() * 6.28, 130 + r() * 125 | 0); }
  // 水社柳的枝條：互生、長橢圓形葉（長寬約 3:1），中肋較淡
  const broadleaf = (px, py, l, w, a, sh) => { leaf(px, py, l, w, a, sh); x.save(); x.translate(px, py); x.rotate(a); x.strokeStyle = `rgb(${sh + 45},${sh + 45},${sh + 45})`; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, l * 0.92); x.stroke(); x.restore(); };
  for (let i = 0; i < 7; i++) { const a0 = (i - 3) * 0.44 + (r() - 0.5) * 0.15, L = 230 + r() * 110, bx = H + 256, by = 420; x.strokeStyle = '#6a6a6a'; x.lineWidth = 5; x.beginPath(); x.moveTo(bx, by + 60); x.quadraticCurveTo(bx + Math.sin(a0) * L * 0.4, by - Math.cos(a0) * L * 0.4, bx + Math.sin(a0) * L * 0.9, by - Math.cos(a0) * L * 0.9); x.stroke(); for (let k = 0; k < 8; k++) { const t = 0.14 + k / 8 * 0.84, px = bx + Math.sin(a0) * L * t, py = by - Math.cos(a0) * L * t, l = Math.min(104 + r() * 34, 238 - Math.abs(px - bx), py - 22); if (l > 36) broadleaf(px, py, l, l * 0.34, Math.PI + a0 + (k % 2 ? 1 : -1) * (0.75 + r() * 0.35) * (1 - t * 0.35), 120 + r() * 85 | 0); } }
  const blade = (ox, oy, bx, h, w, lean, sh) => { x.fillStyle = `rgb(${sh},${sh},${sh})`; x.beginPath(); x.moveTo(ox + bx - w, oy + 508); x.quadraticCurveTo(ox + bx + lean * 0.3, oy + 508 - h * 0.6, ox + bx + lean, oy + 508 - h); x.quadraticCurveTo(ox + bx + lean * 0.3 + w, oy + 508 - h * 0.6, ox + bx + w, oy + 508); x.fill(); };
  for (let i = 0; i < 46; i++) blade(0, H, 80 + r() * 352, 200 + r() * 270, 5 + r() * 5, (r() - 0.5) * 140, 120 + r() * 125 | 0);
  for (let i = 0; i < 30; i++) blade(H, H, 90 + r() * 332, 170 + r() * 160, 4 + r() * 4, (r() - 0.5) * 120, 95 + r() * 60 | 0);
  for (let i = 0; i < 17; i++) { const bx = 110 + r() * 292, lean = (r() - 0.5) * 90, h = 340 + r() * 140; x.strokeStyle = '#a8a48c'; x.lineWidth = 3; x.beginPath(); x.moveTo(H + bx, N - 4); x.quadraticCurveTo(H + bx, N - h * 0.6, H + bx + lean, N - h); x.stroke(); for (let k = 0; k < 26; k++) { const t = k / 26; leaf(H + bx + lean - lean * 0.25 * t, N - h + t * 92, 20, 7, (r() - 0.5) * 2.4 + 3.14, 235 + r() * 20 | 0); } }
  x.fillStyle = '#fff'; x.fillRect(0, 0, 14, 14);
  const im = x.getImageData(0, 0, N, N), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 30) d[i] = d[i + 1] = d[i + 2] = 170;
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), N, N); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const CELL = [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]];
/** 一張葉片卡：以 origin 為中心，或以底部為基準 */
function card(cell, w, h, pos, rot, color, { bottom = false, normal = null, col2 = null } = {}) {
  const g = new THREE.PlaneGeometry(w, h); if (bottom) g.translate(0, h / 2, 0);
  const [cu, cv] = CELL[cell], uv = g.attributes.uv; const uvs = []; for (let i = 0; i < uv.count; i++) uvs.push(cu + 0.03 + uv.getX(i) * 0.44, cv + 0.035 + (1 - uv.getY(i)) * 0.46);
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
  cogon() { return merge([0, 1, 2].map(i => card(3, 1.9, 1.9, [0, -0.1, 0], [0, i * 1.05, 0], '#7f9a48', { bottom: true, normal: [0, 1, 0], col2: '#fbf6e4' }))); },
  pistia() { const p = []; for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + k * 0.5, g = new THREE.CircleGeometry(0.24 - k * 0.05, 6); g.scale(0.72, 1.15, 1); g.translate(0, 0.2, 0); g.rotateX(-Math.PI / 2 + 0.35 + k * 0.5); g.rotateY(a); p.push(part(g, k ? '#a9cf6a' : '#7db04b', { p: [0, 0.05 + k * 0.03, 0] })); } return merge(p); },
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
