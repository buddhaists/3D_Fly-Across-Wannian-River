/**
 * world.js — 組裝整個流域場景：地形、水體、植栽、橋梁、公園設施、動物與人物
 */
import * as THREE from 'three';
import { place, riverX, ground, riverLevel, height, buildTerrain, ribbon, alongRiver, nearestPond, nearestChannel, pondDist, PONDS, ISLANDS, CHANNELS, DAM_Z, PIT, inCity, rng, noise, clamp, lerp, smooth } from './terrain.js';
import { Water, buildSky } from './water.js';
import { Flora, part, merge, cyl, box, ball } from './flora.js';
import { bird, owl, fish, person, cyclist, walkPose, idlePose, pedal, rod, skinMat } from './fauna.js';
import { STATIONS, VIEWS } from './data.js';
import { yongxin, countyPark, oldDays, sections } from './zones.js';
import { Wildlife } from './wildlife.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pond = id => PONDS.find(p => p.id === id);

export class World {
  constructor(renderer, quality) {
    this.renderer = renderer; this.quality = quality; this.low = quality === 'low';
    this.scene = new THREE.Scene(); this.picks = []; this.ticks = []; this.sites = []; this.flags = []; this.folk = []; this.state = { t: 4, era: 1, clean: 1, old: 0, dam: 1, storm: 0, flood: 0, night: 0, fill: 0, q: 0 };
    this.U = {
      uTime: { value: 0 }, uEra: { value: 1 }, uDam: { value: 1 }, uStorm: { value: 0 }, uNight: { value: 0 }, uFlood: { value: 0 }, uPx: { value: 800 }, uFog: { value: new THREE.Vector2(220, 1500) },
      uSunDir: { value: V(-0.55, 0.62, 0.42).normalize() }, uSunCol: { value: new THREE.Color(1, 0.93, 0.78) }, uSkyTop: { value: new THREE.Color() }, uSkyHor: { value: new THREE.Color() }, uFogCol: { value: new THREE.Color() }
    };
    this.scene.fog = new THREE.Fog(0xffffff, 220, 1500);
  }
  /** 分段建構，讓載入畫面能更新進度 */
  *build() {
    yield ['塑造屏東平原地形', 0.05]; this.lights(); this.scene.add(buildSky(this.U)); this.scene.add(buildTerrain(this.quality, this.U)); this.mountains();
    yield ['引入武洛溪的水', 0.3]; this.water = new Water(this.U); this.scene.add(this.water.group); this.rain = this.water.rain(this.low ? 700 : 1800); this.scene.add(this.rain);
    yield ['種下水社柳與白茅', 0.42]; this.flora = new Flora(this.U); this.scene.add(this.flora.group); this.plants();
    yield ['搭建橋梁與街道', 0.6]; this.roads(); this.city(); this.landscapeBridge(); this.boardwalk();
    yield ['啟動濕地與公園水環境', 0.74]; this.wetlands(); this.wannianPark(); this.fuxingPark(); this.past(); oldDays(this); sections(this);
    yield ['打造永新公園與縣民公園', 0.8]; yongxin(this); countyPark(this); this.glows();
    yield ['邀請水鳥與鄰居', 0.86]; this.animals(); this.people(); this.wild = new Wildlife(this);
    this.apply(); yield ['準備起飛', 0.96];
  }

  /* ---------- 基礎 ---------- */
  lights() {
    this.sun = new THREE.DirectionalLight(0xfff0d2, 3); this.hemi = new THREE.HemisphereLight(0xcfe6f2, 0x6f7d4a, 1.6); this.scene.add(this.sun, this.sun.target, this.hemi);
    this.sun.castShadow = true; const n = this.low ? 1024 : 2048; this.sun.shadow.mapSize.set(n, n); const c = this.sun.shadow.camera; c.near = 10; c.far = 420; c.left = c.bottom = -85; c.right = c.top = 85; this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.25;
  }
  mountains() { // 東側的大武山系剪影
    const add = (x0, hMax, seed, shade) => {
      const p = [], c = [], id = [], n = 130; for (let i = 0; i <= n; i++) { const z = -2300 + i / n * 4600, e = Math.exp(-Math.pow((z + 250) / 950, 2)); let h = hMax * (0.42 + 0.58 * e) * (0.62 + 0.5 * noise(i * 0.13 + seed, 1) + 0.16 * noise(i * 0.55 + seed, 4)); p.push(x0 + 160 * noise(i * 0.1, seed), -10, z, x0 + 260, h, z); c.push(shade + 0.13, 0, 0, shade, 0, 0); if (i < n) { const o = i * 2; id.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(id);
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.U, side: THREE.DoubleSide, vertexShader: 'attribute vec3 aS; varying float s; varying vec3 w; void main(){ s=aS.x; w=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform vec3 uFogCol; uniform float uStorm,uNight; varying float s; varying vec3 w; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
          void main(){ float r=n(vec2(w.z*.016+w.y*.012,w.y*.007))*.6+n(vec2(w.z*.05-w.y*.03,w.y*.02))*.4; vec3 c=mix(vec3(.10,.22,.27),vec3(.24,.38,.40),r); c*=1.-.75*uNight; c=mix(c,uFogCol,clamp(s+uStorm*.3+(1.-smoothstep(0.,130.,w.y))*.35,0.,1.)); gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          }` })); m.frustumCulled = false; this.scene.add(m);
    };
    add(1750, 560, 3, 0.62); add(1450, 330, 9, 0.46); add(1250, 170, 17, 0.3);
  }
  /** 建立場景物件群組；stage 決定它在時間軸哪一階段出現 */
  site(s, z, { y, stage = 'always', rot = 0 } = {}) { const g = new THREE.Group(); g.position.set(riverX(z) + s, y ?? ground(z), z); g.rotation.y = rot; this.scene.add(g); this.sites.push({ g, stage }); return g; }
  /** 使用世界座標的群組；所屬年代才顯示 */
  flagged(stage) { const g = new THREE.Group(); this.scene.add(g); this.flags.push({ g, stage }); return g; }
  solid(parts, parent = this.scene, shadow = true) { const m = new THREE.Mesh(merge(parts), skinMat); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m; }
  pick(obj, r, kind, id, dy = 0) { this.picks.push({ obj, r, kind, id, dy }); }

  /* ---------- 植栽 ---------- */
  sight(s, z, r = 9) { // 避免樹木擋住各航點的鏡頭
    for (const st of [...STATIONS, ...Object.values(VIEWS)]) { if (st.id === 'overview') continue; const { cam: a, target: b } = st, dx = b.s - a.s, dz = b.z - a.z, t = clamp(((s - a.s) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), -0.12, 1); if (Math.hypot(s - a.s - dx * t, z - a.z - dz * t) < r + 9 * Math.max(0, t)) return true; } return false;
  }
  blocked(s, z, m = 3) {
    if ((s < -25 && s > -84 && z > -126 && z < -2) || (s > 30 && s < 168 && z > 428 && z < 536)) return true; // 永新公園、縣民公園另行配置
    const c = inCity(z), a = Math.abs(s); if (nearestPond(s, z)[0] < m) return true; const [d, q] = nearestChannel(s, z); if (q && d < q.w / 2 + m * 0.7) return true;
    if (a < 11 || (a > 12.4 && a < 17.2)) return true; if (s > 21 && s < 31 && z > -158) return true; if (s < -85 && s > -96 && c > 0.1) return true; if (c > 0.2 && (s > 31 || s < -84)) return true; if (Math.abs(Math.abs(z) - 130) < 6) return true; return false;
  }
  plants() {
    const F = this.flora, r = rng(77), q = this.low ? 0.5 : 1, at = (s, z, k, c, dy = 0) => ({ p: place(s, z, dy), s: k, c, r: r() * 6.28 });
    const L = { broad: [], round: [], flame: [], palm: [], bush: [], flower: [] };
    for (let z = -640; z < 760; z += 8.5) for (const side of [-1, 1]) { const s = side * (19 + r() * 1.6), Z = z + r() * 4; if (this.blocked(s, Z) || this.sight(s, Z)) continue; const k = r(); (inCity(Z) > 0.5 ? (k < 0.35 ? L.flame : k < 0.75 ? L.broad : L.round) : (k < 0.45 ? L.broad : k < 0.75 ? L.round : L.palm)).push(at(s, Z, 0.8 + r() * 0.45)); }
    for (let i = 0; i < 1500 * q; i++) { const s = (r() - 0.5) * 760, z = -480 + r() * 980; if (Math.abs(s) < 22 || noise(s * 0.02 + 5, z * 0.02) < 0.44 || this.blocked(s, z, 7) || this.sight(s, z, 14)) continue; if (s > 100 && s < 156 && z > -350 && z < -278) continue; const k = r(); (k < 0.38 ? L.broad : k < 0.62 ? L.round : L.palm).push(at(s, z, 0.85 + r() * 0.6)); }
    for (let i = 0; i < 420 * q; i++) { const s = (r() < 0.5 ? -1 : 1) * (380 + r() * 420), z = -700 + r() * 1400; L.broad.push(at(s, z, 1.3 + r() * 1.4)); }
    for (let i = 0; i < 620 * q; i++) { const z = -470 + r() * 940, s = (r() < 0.5 ? -1 : 1) * (10.8 + r() * 10); if (this.blocked(s, z, 1) || this.sight(s, z, 3)) continue; (r() < 0.45 ? L.flower : L.bush).push(at(s, z, 0.55 + r() * 0.6)); }
    // 市區街角與公園綠帶
    for (let i = 0; i < 150 * q; i++) { const s = -24 - r() * 58, z = -130 + r() * 255; if (this.blocked(s, z, 6) || this.sight(s, z, 11) || (z > 8 && z < 92 && s > -40)) continue; const k = r(); (k < 0.4 ? L.broad : k < 0.7 ? L.flame : k < 0.85 ? L.palm : L.round).push(at(s, z, 0.85 + r() * 0.4)); }
    for (let i = 0; i < 150 * q; i++) { const s = 34 + r() * 125, z = 172 + r() * 250; if (this.blocked(s, z, 10) || this.sight(s, z, 12)) continue; const k = r(); (k < 0.4 ? L.broad : k < 0.65 ? L.round : k < 0.85 ? L.flame : L.bush).push(at(s, z, 0.85 + r() * 0.4)); }
    for (const [k, a] of Object.entries(L)) F.add(k, a, { sway: k === 'palm' ? 0.01 : 0.007, shadow: k !== 'flower' });
    // 草叢
    const t = []; for (let i = 0; i < (this.low ? 3000 : 9500); i++) { const z = -475 + r() * 940, s = (r() < 0.5 ? -1 : 1) * (8.6 + Math.pow(r(), 1.4) * 34); if ((inCity(z) > 0.3 && (Math.abs(s) < 10.5 || s > 20)) || (Math.abs(s) > 12.6 && Math.abs(s) < 17) || nearestPond(s, z)[0] < 0.3 || (s > 21.5 && s < 30.5 && z > -152)) continue; const [cd, cq] = nearestChannel(s, z); if (cq && cd < cq.w / 2 + 0.8) continue; t.push(at(s, z, 0.7 + r() * 0.9, undefined, -0.04)); }
    F.add('tuft', t, { sway: 0.1, shadow: false });
    // 濕地植物
    const W = { reed: [], pistia: [], lily: [], cogon: [], willow: [] }, P = { reed: [], lily: [], pistia: [], round: [], flower: [], bush: [] };
    for (const p of PONDS) {
      const park = ['fx', 'wn', 'lp'].includes(p.id), T = park ? P : W, n = p.a * p.b * (park ? 1.1 : 1.5) * q;
      for (let i = 0; i < n; i++) {
        const s = p.s + (r() * 2 - 1) * p.a * 1.1, z = p.z + (r() * 2 - 1) * p.b * 1.1, d = pondDist(p, s, z), h = height(s, z) - p.level; const [cd, cq] = nearestChannel(s, z); if (cq && cd < cq.w / 2 + 1) continue;
        if (d > -3.2 && d < 0.5 && h > -1.2 && h < 0.35 && noise(s * 0.2, z * 0.2) > (park ? 0.5 : 0.34)) T.reed.push(at(s, z, 0.7 + r() * 0.5));
        else if (h < -0.9 && r() < 0.6) { const f = { p: V(riverX(z) + s, p.level, z), s: 0.9 + r() * 0.6, r: r() * 6.28 }, m = noise(s * 0.12 + 3, z * 0.12); if ((p.id === 'hj1' || p.id === 'hj2') && m > 0.5) W.pistia.push(f); else if ((p.id === 'hf' || p.id === 'zl') && m > 0.52) W.lily.push(f); else if ((p.id === 'fx' && m > 0.72 && s > 96) || (p.id === 'lp' && m > 0.42)) P.lily.push(f); else if (p.id === 'wn' && m > 0.6 && s < -56) P.pistia.push(f); }
        else if (h > 0.25 && d < -3 && r() < 0.35) (park ? P.bush : W.reed).push(at(s, z, 0.7 + r() * 0.4));
      }
    }
    for (let i = 0; i < 1500 * q; i++) { const s = 106 + r() * 48, z = -348 + r() * 68, e = Math.hypot((s - 130) / 24, (z + 314) / 34); if (e < 0.92 + noise(s * 0.2, z * 0.2) * 0.15) W.cogon.push(at(s, z, 0.85 + r() * 0.55)); }
    const hf = pond('hf'); for (let i = 0; i < 17; i++) { const a = i / 17 * 6.283 + 0.2, s = hf.s + Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.67) * (hf.a + 4), z = hf.z + Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.67) * (hf.b + 4); if (this.sight(s, z, 7) || (nearestChannel(s, z)[0] < 6)) continue; W.willow.push(at(s, z, 0.95 + r() * 0.35)); } this.willow = W.willow;
    ISLANDS.filter(i => i.p === 'hf').forEach(i => W.willow.push(at(i.s, i.z, 0.75)));
    for (const [k, a] of Object.entries(W)) F.add(k, a, { stage: 'wet', sway: k === 'willow' ? 0.012 : k === 'cogon' ? 0.09 : k === 'reed' ? 0.03 : 0, shadow: k === 'willow' || k === 'reed' });
    ISLANDS.filter(i => i.stone).forEach(i => { P.round.push(at(i.s, i.z, 0.7)); for (let k = 0; k < 5; k++) P.flower.push(at(i.s + (r() - 0.5) * i.r, i.z + (r() - 0.5) * i.r, 0.8)); });
    for (const [k, a] of Object.entries(P)) F.add(k, a, { stage: 'park', sway: k === 'reed' ? 0.03 : 0.005, shadow: k !== 'flower' && k !== 'lily' });
    // 石頭：礫間水道、生態島砌石、溪床
    const R = [], RR = []; const gray = ['#a7a396', '#8f8d84', '#bdb7a6', '#7d7f7a', '#c9bfa9'];
    for (const c of CHANNELS.filter(c => c.gravel || c.stone)) for (let k = 0; k < c.pts.length - 1; k++) { const [as, az, al] = c.pts[k], [bs, bz, bl] = c.pts[k + 1], len = Math.hypot(bs - as, bz - az); for (let i = 0; i < len * (c.stone ? 2 : 7) * q; i++) { const u = r(), w = (r() - 0.5) * (c.w + 1.6), s = lerp(as, bs, u) + (bz - az) / len * w, z = lerp(az, bz, u) - (bs - as) / len * w; if (Math.abs(s) < 9) continue; const edge = Math.abs(w) > c.w / 2 - 0.5; if (c.stone && !edge) continue; RR.push({ p: V(riverX(z) + s, lerp(al, bl, u) - (edge ? 0 : 0.24), z), s: edge ? 0.7 + r() * 0.9 : 0.35 + r() * 0.55, c: gray[r() * 5 | 0], r: r() * 6 }); } }
    ISLANDS.filter(i => i.stone).forEach(i => { for (let k = 0; k < i.r * 7; k++) { const a = r() * 6.283, d = i.r + 0.5 + (r() - 0.5) * 1.6, s = i.s + Math.cos(a) * d, z = i.z + Math.sin(a) * d; RR.push({ p: V(riverX(z) + s, 5.0 - 0.1 + r() * 0.25, z), s: 1 + r() * 1.1, c: gray[r() * 5 | 0] }); } });
    for (let i = 0; i < 420 * q; i++) { const z = -470 + r() * 940; if (inCity(z) > 0.6) continue; const s = (r() < 0.5 ? -1 : 1) * (6.6 + r() * 2.6); R.push({ p: V(riverX(z) + s, riverLevel(z) - 0.12, z), s: 0.5 + r() * 1.1, c: gray[r() * 5 | 0] }); }
    F.add('rock', R, { sway: 0, tilt: 0.3 }); F.add('rock', RR, { sway: 0, stage: 'park', tilt: 0.3 });
  }

  /* ---------- 道路與市區 ---------- */
  roads() {
    const g = [], hump = z => 1.5 * Math.exp(-Math.pow((z - 208.7) / 8, 2)); this.roadHump = hump;
    const add = geo => g.push(geo);
    add(ribbon(alongRiver(26, -156, 900, 2).map(([s, z]) => [s, z, ground(z) + 0.1 + hump(z)]), 7.4, '#5f6365')); add(ribbon(alongRiver(26, -156, 900, 2).map(([s, z]) => [s, z, ground(z) + 0.125 + hump(z)]), 0.22, '#e7dfb8'));
    add(ribbon(alongRiver(-90, -156, 170, 4), 7.4, '#5f6365', { flat: false, lift: 0.16 }));
    const bk = []; bk.push(ribbon(alongRiver(-15, -800, 900, 2), 3, '#b5674a'), ribbon(alongRiver(14.7, -156, 900, 2), 3, '#b5674a')); // 自行車道在 1970 年以前不出現
    bk.push(ribbon(alongRiver(-15, -800, 900, 2).map(([s, z]) => [s, z, ground(z) + 0.1]), 0.1, '#f3ead0'), ribbon(alongRiver(14.7, -156, 900, 2).map(([s, z]) => [s, z, ground(z) + 0.1]), 0.1, '#f3ead0'));
    for (const z of [-130, 130]) { const pts = []; for (let s = -420; s <= 420; s += 6) pts.push([s, z, Math.max(ground(z), Math.abs(s) > 20 ? height(s, z) : 0) + 0.14]); add(ribbon(pts, 8, '#64686a')); }
    // 池畔步道
    this.loops = {}; for (const [id, off, c] of [['hf', 7.5, '#c9b48c'], ['fx', 7, '#d3c4a2'], ['zl', 7, '#c9b48c']]) { const p = pond(id), pts = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * 6.2832, s = p.s + Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.67) * (p.a + off), z = p.z + Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.67) * (p.b + off); pts.push([s, z, Math.max(height(s, z), p.level + 0.55) + 0.16]); } for (let k = 0; k < 4; k++) { const y = pts.map(q => q[2]); pts.forEach((q, i) => (q[2] = Math.max(q[2], (y[(i + 89) % 90] + y[i % 90] + y[(i + 1) % 90]) / 3))); } pts[90][2] = pts[0][2]; this.loops[id] = pts; add(ribbon(pts, 2.6, c)); }
    const m = new THREE.Mesh(merge(g), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.receiveShadow = true; this.scene.add(m); const bm = new THREE.Mesh(merge(bk), m.material); bm.receiveShadow = true; this.flagged('modern').add(bm);
    this.railing(alongRiver(-9.8, -135, 128, 3), undefined, this.flagged('modern')); this.railing(alongRiver(10.4, 140, 196, 3)); for (const z of [-134, -126, 126, 134]) this.railing([-14, -9, -4, 1, 6, 11, 14].map(s => [s, z, ground(z) + 0.14]), '#e9e6da');
  }
  railing(pts, color = '#5f7f78', parent) {
    const p = []; pts.forEach(([s, z, y], i) => { const Y = y ?? ground(z); const a = [riverX(z) + s, Y, z]; p.push(rod(a, [a[0], Y + 1.05, z], 0.045, color, 5)); if (i) { const [ps, pz, py] = pts[i - 1], PY = py ?? ground(pz); for (const h of [0.55, 1.05]) p.push(rod([riverX(pz) + ps, PY + h, pz], [a[0], Y + h, z], 0.032, color, 4)); } }); return this.solid(p, parent);
  }
  city() {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const x = cv.getContext('2d'); x.fillStyle = '#f2f0ea'; x.fillRect(0, 0, 128, 256); const wr = rng(4);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const X = i * 64, Y = j * 128; x.fillStyle = '#d9d5ca'; x.fillRect(X, Y + 118, 64, 10); x.fillStyle = wr() < 0.5 ? '#5d7f8c' : '#46616d'; x.fillRect(X + 12, Y + 28, 40, 56); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(X + 14, Y + 30, 12, 52); x.fillStyle = '#eceae3'; x.fillRect(X + 31, Y + 28, 3, 56); if (wr() < 0.6) { x.fillStyle = '#c4c4bd'; x.fillRect(X + 20, Y + 90, 24, 15); x.fillStyle = '#8b8f8d'; x.fillRect(X + 23, Y + 93, 12, 9); } else { x.strokeStyle = '#9a9f9b'; x.lineWidth = 2; for (let k = 0; k < 6; k++) { x.beginPath(); x.moveTo(X + 10 + k * 9, Y + 62); x.lineTo(X + 10 + k * 9, Y + 86); x.stroke(); } } }
    const ev = document.createElement('canvas'); ev.width = 128; ev.height = 256; const ex = ev.getContext('2d'); ex.fillStyle = '#000'; ex.fillRect(0, 0, 128, 256); [[0, 0, '#ffd98a'], [1, 1, '#ffe9bd']].forEach(([i, j, c]) => { ex.fillStyle = c; ex.fillRect(i * 64 + 12, j * 128 + 28, 40, 56); }); const etex = new THREE.CanvasTexture(ev); etex.wrapS = etex.wrapT = THREE.RepeatWrapping; etex.colorSpace = THREE.SRGBColorSpace;
    const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const r = rng(9), low = [], high = [], lowX = [], highX = [], tint = ['#f1e6d2', '#e8d6bd', '#dfe3de', '#f3efe6', '#e6c9b1', '#cfd9d6', '#ead9c9', '#d8c7a7'];
    const build = (s, z, w, d, fl) => {
      const walls = fl > 3 || z > 430 ? high : low, extra = fl > 3 || z > 430 ? highX : lowX;
      const X = riverX(z) + s, y = height(s, z) - 0.6, h = fl * 3.3 + 0.8, g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < uv.count; i++) { if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, 0.02, 0.02); else uv.setXY(i, uv.getX(i) * Math.round((Math.abs(n.getX(i)) > 0.5 ? d : w) / 3.2) / 2, uv.getY(i) * fl / 2); }
      const u2 = g.toNonIndexed().attributes.uv.clone(), o = part(g, tint[r() * tint.length | 0], { p: [X, y + h / 2, z] }); o.setAttribute('uv', u2); walls.push(o); const top = y + h;
      const k = r(); if (k < 0.45) { extra.push(part(box(w * 0.62, 0.15, d * 0.7), ['#4f8a6c', '#b0503c', '#7d8f97', '#3f6f8c'][r() * 4 | 0], { p: [X, top + 2, z], r: [0, 0, 0.07] }), part(box(w * 0.55, 2, d * 0.6), '#d8d4c8', { p: [X, top + 1, z] })); } else extra.push(part(box(w, 0.6, 0.2), '#e6e2d6', { p: [X, top + 0.3, z + d / 2 - 0.1] }), part(box(w, 0.6, 0.2), '#e6e2d6', { p: [X, top + 0.3, z - d / 2 + 0.1] }));
      if (r() < 0.8) extra.push(part(cyl(0.65, 0.65, 1.5, 10), '#c9d0d3', { p: [X + w * 0.28, top + 1.1, z + d * 0.26] }));
      if (fl < 6 && r() < 0.55) extra.push(part(box(w * 0.9, 0.7, 0.25), ['#c8502e', '#2d7f86', '#d9a02a', '#5d6fa3', '#4d8a54'][r() * 5 | 0], { p: [X, y + 4.2, z + d / 2 + 0.12] }));
    };
    for (const side of [1, -1]) for (let row = 0; row < (this.low ? 5 : 8); row++) for (let z = -122; z < 160; z += 11 + r() * 5) { const s = side > 0 ? 38 + row * 19 + r() * 3 : -103 - row * 19 - r() * 3; if (Math.abs(z - 130) < 11 || (row && row % 3 === 0 && r() < 0.8) || r() < 0.1) continue; build(s, z, 8 + r() * 4, 8 + r() * 3, r() < 0.12 ? 7 + r() * 5 | 0 : 2 + r() * 3.6 | 0); }
    for (let i = 0; i < 70; i++) { const s = -70 - r() * 190, z = 175 + r() * 270; if (this.sight(s, z, 20)) continue; build(s, z, 7 + r() * 4, 7 + r() * 4, 1 + r() * 3 | 0); }
    for (let i = 0; i < (this.low ? 45 : 95); i++) { const s = 168 + r() * 200, z = 172 + r() * 300; build(s, z, 8 + r() * 4, 8 + r() * 4, 1 + r() * 4 | 0); }
    for (let i = 0; i < 34; i++) { const s = (r() < 0.6 ? -1 : 1), z = -440 + r() * 270; build(s < 0 ? -75 - r() * 190 : 185 + r() * 160, z, 8 + r() * 5, 8 + r() * 4, 1 + r() * 2 | 0); }
    this.wallMat = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, emissive: '#ffffff', emissiveMap: etex, emissiveIntensity: 0 });
    for (const [w, x, stage] of [[low, lowX, 'always'], [high, highX, 'modern']]) { const g = this.flagged(stage), m = new THREE.Mesh(merge(w), this.wallMat); m.castShadow = m.receiveShadow = true; g.add(m); this.solid(x, g); } // 高樓在 1970 年以前不出現
    const lamps = []; this.lamps = []; for (let z = -120; z < 470; z += 24) for (const s of [-17.6, 17.4]) { const c = place(s, z, 0, true).toArray(); this.lamps.push([c[0], c[1] + 4.4, c[2], 0]); lamps.push(rod(c, [c[0], c[1] + 4.4, c[2]], 0.055, '#46544f', 6), part(cyl(0.3, 0.1, 0.26, 10), '#f7edc9', { p: [c[0], c[1] + 4.45, c[2]] })); } this.solid(lamps, this.flagged('modern'));
  }
  landscapeBridge() {
    const g = this.site(0, -60, { stage: 'modern' }), p = [], W = 17, deck = x => 0.25 + 2.1 * (1 - (x / W) ** 2), col = '#f7f5ef';
    for (let i = 0; i < 34; i++) { const a = -W + i, b = a + 1, y = (deck(a) + deck(b)) / 2, an = Math.atan2(deck(b) - deck(a), 1); p.push(part(box(1.06, 0.28, 4.6), '#e9e2d2', { p: [a + 0.5, y, 0], r: [0, 0, an] }), part(box(1.06, 0.05, 3.7), i % 2 ? '#c08a5a' : '#b67f50', { p: [a + 0.5, y + 0.17, 0], r: [0, 0, an] })); }
    // 傾斜的雙拱與放射狀吊索
    for (const sd of [-1, 1]) {
      const arch = u => V(-W + 2 * W * u, 0.2 + Math.sin(u * Math.PI) * 11.5, sd * (2.6 + Math.sin(u * Math.PI) * 2.6)), pts = []; for (let i = 0; i <= 40; i++) { pts.push(arch(i / 40)); if (i % 2 === 0) { const q = arch(i / 40); (this.archPts ??= []).push([g.position.x + q.x, g.position.y + q.y, g.position.z + q.z, 1 + i / 40 + (sd > 0 ? 1 : 0)]); } }
      p.push(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 70, 0.34, 10), sd < 0 ? '#e2687a' : col));
      for (let i = 3; i <= 27; i++) { const u = i / 30, a = arch(u), x = -W + 2 * W * u; p.push(rod(a.toArray(), [x * 0.94, deck(x * 0.94) + 0.1, sd * 2.25], 0.032, '#dfe6e6', 4)); }
      for (let i = 0; i <= 17; i++) { const x = -W + i * 2; p.push(rod([x, deck(x), sd * 2.2], [x, deck(x) + 1.15, sd * 2.2], 0.04, col, 5)); if (i) for (const h of [0.6, 1.15]) p.push(rod([x - 2, deck(x - 2) + h, sd * 2.2], [x, deck(x) + h, sd * 2.2], 0.03, col, 4)); }
      p.push(part(box(2.6, 2.2, 7.4), '#b9b4a5', { p: [sd * (W + 0.3), -0.7, 0] }));
    }
    this.solid(p, g); this.bridgeDeck = deck;
  }
  boardwalk() { // 懸臂棧道：由護岸挑出、懸在水面上方
    const p = [], out = [], y = z => ground(z) - 0.15; for (let z = -46; z < 100; z += 0.62) p.push(part(box(3, 0.09, 0.54), (z * 10 | 0) % 3 ? '#a9784c' : '#9a6b42', { p: [riverX(z) + 7.9, y(z), z] }));
    for (let z = -45; z < 100; z += 5) { const x = riverX(z), Y = y(z); p.push(rod([x + 9.6, Y - 0.12, z], [x + 6.4, Y - 0.12, z], 0.09, '#50605c'), rod([x + 9.1, Y - 1.5, z], [x + 6.8, Y - 0.14, z], 0.08, '#50605c')); out.push([6.45, z, Y]); } const g = this.flagged('modern'); this.solid(p, g); this.railing(out, '#4f6f69', g);
  }
  pavilion(g, w = 5, col = '#8f4a34') { const p = [part(box(w, 0.25, w), '#cbbd9d', { p: [0, 0.12, 0] }), part(new THREE.ConeGeometry(w * 0.86, 1.7, 4), col, { p: [0, 4, 0], r: [0, Math.PI / 4, 0] })]; for (const a of [-1, 1]) for (const b of [-1, 1]) p.push(part(cyl(0.12, 0.12, 3.1), '#7b5a3d', { p: [a * w * 0.4, 1.7, b * w * 0.4] })); for (const a of [-1, 1]) p.push(part(box(0.5, 0.12, w * 0.6), '#a77b4d', { p: [a * w * 0.32, 0.65, 0] })); return this.solid(p, g); }
  board(g, x, z, rot, color = '#2f6b63') { this.solid([part(box(1.9, 1.15, 0.09), color, { p: [x, 1.45, z], r: [0, rot, 0] }), part(box(1.65, 0.9, 0.11), '#f4eedb', { p: [x, 1.45, z], r: [0, rot, 0] }), rod([x - 0.7 * Math.cos(rot), 0, z + 0.7 * Math.sin(rot)], [x - 0.7 * Math.cos(rot), 1.4, z + 0.7 * Math.sin(rot)], 0.05, '#6b5136'), rod([x + 0.7 * Math.cos(rot), 0, z - 0.7 * Math.sin(rot)], [x + 0.7 * Math.cos(rot), 1.4, z - 0.7 * Math.sin(rot)], 0.05, '#6b5136')], g); }

  /* ---------- 上游濕地 ---------- */
  wetlands() {
    // 進水閘門與跌水水霧
    for (const [s, z, y, w] of [[68, -444, pond('hj1').level + 1.05, 5], [76, -400.5, pond('hj1').level, 7], [70, -349.7, pond('hj2').level, 5], [80, -256.4, pond('zl').level - 0.1, 5]]) {
      const g = this.site(s, z, { y, stage: 'wet' }), drop = 1.05; this.solid([part(box(1, 1.5, 1.2), '#a9a597', { p: [-w / 2 - 0.8, -0.1, 0] }), part(box(1, 1.5, 1.2), '#a9a597', { p: [w / 2 + 0.8, -0.1, 0] }), part(box(w, 1.3, 0.5), '#8d897c', { p: [0, -0.72, -0.35] })], g);
      const f = this.water.fall(w, drop, 0.5); f.position.set(0, 0.03, -0.05); g.add(f); const m = this.water.mist(w, 40, 0.35); m.position.set(0, -drop + 0.1, 0.7); g.add(m);
    }
    // 猛禽棲架
    const k = this.site(104, -290, { y: height(104, -290), stage: 'wet' }); this.solid([rod([0, 0, 0], [0, 9, 0], 0.11, '#8c6a45'), rod([-1.2, 9, 0], [1.2, 9, 0], 0.08, '#8c6a45'), rod([-0.8, 7.9, 0], [0.8, 7.9, 0], 0.06, '#8c6a45'), rod([-1, 0, 0.6], [0, 3, 0], 0.06, '#8c6a45'), rod([1, 0, 0.6], [0, 3, 0], 0.06, '#8c6a45')], k); this.perch = k;
    const sp = [[140, -232], [33, -300]]; for (const [s, z] of sp) { const g = this.site(s, z, { y: height(s, z), stage: 'wet' }); this.pavilion(g, 4.6, '#7a6142'); }
    const b = this.site(38, -392, { y: height(38, -392), stage: 'wet' }); this.board(b, 0, 0, -1.2); const b2 = this.site(100, -340, { y: height(100, -340), stage: 'wet' }); this.board(b2, 0, 0, 0.6, '#6b5a2c');
    // 白茅復育區木圍籬
    const fence = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283; fence.push([130 + Math.cos(a) * 25.5, -314 + Math.sin(a) * 35.5]); } const fp = []; fence.forEach(([s, z], i) => { const c = place(s, z).toArray(); fp.push(rod(c, [c[0], c[1] + 0.9, c[2]], 0.06, '#93734c', 5)); if (i) { const d = place(...fence[i - 1]).toArray(); fp.push(rod([c[0], c[1] + 0.7, c[2]], [d[0], d[1] + 0.7, d[2]], 0.025, '#b79a6d', 4)); } }); this.solid(fp);
    // 海豐賞鳥平台
    const h = this.site(38, -214, { y: pond('hf').level + 0.75, stage: 'wet' }), d = []; for (let i = 0; i < 24; i++) d.push(part(box(0.5, 0.1, 3), i % 2 ? '#a9784c' : '#99693f', { p: [i * 0.55, 0, 0] })); for (let i = 0; i < 5; i++) for (const q of [-1.3, 1.3]) d.push(rod([i * 3, -2.2, q], [i * 3, 1, q], 0.07, '#76563a')); for (const q of [-1.3, 1.3]) d.push(rod([0, 1, q], [12.6, 1, q], 0.045, '#76563a')); this.solid(d, h);
  }

  /* ---------- 中游萬年公園 ---------- */
  wannianPark() {
    const w = pond('wn'), g = this.site(-49, 25.5, { y: w.level, stage: 'park' }), p = [], r = rng(8);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 17; i++) p.push(part(box(0.98 + r() * 0.1, 0.58, 1.6 + r() * 0.35), ['#a49c89', '#8e8778', '#b8ae97', '#7d7a6e'][r() * 4 | 0], { p: [-8 + i + (j % 2) * 0.5, -0.4 + j * 0.6, 0] })); p.push(part(box(18, 0.3, 2.4), '#c9bea4', { p: [0.2, 4.35, -0.1] })); this.solid(p, g);
    for (const [x, ww] of [[-5, 3], [0, 4.6], [5.4, 3]]) { const f = this.water.fall(ww, 4.4, 1.3); f.position.set(x, 4.5, 0.95); g.add(f); const m = this.water.mist(ww, 50, 0.6); m.position.set(x, 0.1, 2.3); g.add(m); }
    // 景觀噴泉
    const f = this.site(-49, 46, { y: w.level, stage: 'park' }); this.solid([part(new THREE.TorusGeometry(4.2, 0.12, 6, 40), '#6d7a78', { r: [Math.PI / 2, 0, 0], p: [0, 0.05, 0] }), part(cyl(0.3, 0.5, 0.5), '#6d7a78', { p: [0, 0, 0] })], f);
    f.add(this.water.spray(this.low ? 700 : 1500, (i, q) => { if (i % 5 < 2) { const a = q() * 6.28; return { o: [0, 0.2, 0], v: [Math.cos(a) * 0.5 * q(), 11.4 + q() * 0.7, Math.sin(a) * 0.5 * q()], life: 2.4, size: 0.24 }; } const a = (i % 20) / 20 * 6.283; return { o: [Math.cos(a) * 4.2, 0.1, Math.sin(a) * 4.2], v: [-Math.cos(a) * 1.7 + (q() - 0.5) * 0.2, 7 + q() * 0.4, -Math.sin(a) * 1.7 + (q() - 0.5) * 0.2], life: 1.45, size: 0.17 }; }, { gravity: 9.6, opacity: 0.85 }));
    // 太陽能抽水
    const s = this.site(-74, 26, { y: height(-74, 26), stage: 'park' }), q = []; for (let i = 0; i < 4; i++) { q.push(part(box(3, 0.1, 2.1), '#1d3557', { p: [0, 1.7, i * 2.6], r: [0, 0, 0.42] }), part(box(3.1, 0.06, 0.06), '#dfe5e8', { p: [0, 1.76, i * 2.6], r: [0, 0, 0.42] }), rod([0, 0, i * 2.6], [0, 1.7, i * 2.6], 0.08, '#8d979b')); } this.solid(q, s);
    // 步道廣場、涼亭
    this.solid([part(ribbon([[-20, 30], [-27, 27], [-34, 20], [-46, 15], [-62, 16], [-75, 36], [-74, 56], [-62, 68], [-44, 74], [-30, 80], [-20, 84]].map(([a, b]) => [a, b, Math.max(height(a, b), ground(b)) + 0.13]), 2.6, '#d5c5a0'), '#d5c5a0')]);
    const pv = this.site(-70, 70, { y: height(-70, 70) }); this.pavilion(pv, 5.4, '#2f6f68'); const bd = this.site(-28, 34, { y: height(-28, 34), stage: 'park' }); this.board(bd, 0, 0, 0.9);
  }

  /* ---------- 下游復興公園 ---------- */
  fuxingPark() {
    // 橡皮壩
    const d = this.site(0, DAM_Z, { y: riverLevel(DAM_Z), stage: 'park' }), bag = new THREE.Group(); bag.position.y = -1.1; d.add(bag); this.dam = bag;
    const cg = new THREE.CylinderGeometry(1.35, 1.35, 19.6, 28, 24); cg.rotateZ(Math.PI / 2); const cp = cg.attributes.position; for (let i = 0; i < cp.count; i++) { cp.setY(i, Math.max(0, cp.getY(i) + 0.9) * 1.06); } cg.computeVertexNormals(); const bm = new THREE.Mesh(cg, new THREE.MeshPhongMaterial({ color: '#30383c', shininess: 70, specular: '#8fa0a6' })); bm.castShadow = bm.receiveShadow = true; bag.add(bm);
    const seams = []; for (let x = -8; x <= 8; x += 4) seams.push(part(new THREE.TorusGeometry(1.36, 0.035, 5, 24, Math.PI), '#e0b73a', { p: [x, 0.95, 0], r: [0, Math.PI / 2, 0], s: [1, 1.04, 1] })); this.solid(seams, bag);
    this.solid([part(box(22, 0.8, 5), '#9a968a', { p: [0, -1.5, 0.6] }), part(box(2.2, 4.6, 5), '#aaa698', { p: [-10.9, 0.5, 0] }), part(box(2.2, 4.6, 5), '#aaa698', { p: [10.9, 0.5, 0] })], d);
    this.damFall = new THREE.Group(); for (const x of [-7.1, -2.4, 2.4, 7.1]) { const f = this.water.fall(3.7, 2.0, 1.1); f.position.x = x; this.damFall.add(f); } this.damFall.position.set(0, 1.42, 0.75); d.add(this.damFall); this.damMist = this.water.mist(17, this.low ? 80 : 170, 0.7); this.damMist.position.set(0, -0.3, 2.5); d.add(this.damMist);
    const h = this.site(-22, 207, { y: height(-22, 207), stage: 'park' }); this.solid([part(box(4, 3, 4.4), '#efe9da', { p: [0, 1.5, 0] }), part(box(4.8, 0.3, 5.2), '#2f6f68', { p: [0, 3.15, 0] }), part(box(0.06, 1, 1.6), '#4a6a78', { p: [2.02, 1.8, 0.4] }), rod([1.2, 3, -1.6], [1.2, 6, -1.6], 0.05, '#9aa3a5'), part(ball(0.18), '#d9402c', { p: [1.2, 6.1, -1.6] })], h);
    // 引水拱橋（道路下方）
    const a = this.site(26, 208.7), hump = z => 1.5 * Math.exp(-Math.pow(z / 8, 2));
    const s2 = new THREE.Shape(); s2.moveTo(-13, -1.5); for (let z = -13; z <= 13; z += 1) s2.lineTo(z, hump(z) + 0.02); s2.lineTo(13, -1.5); s2.lineTo(4, -1.5); for (let i = 0; i <= 20; i++) { const t = i / 20 * Math.PI; s2.lineTo(Math.cos(t) * 4, -1.5 + Math.sin(t) * 2.6); } s2.lineTo(-13, -1.5);
    const eg = new THREE.ExtrudeGeometry(s2, { depth: 8.4, bevelEnabled: false }); eg.translate(0, 0, -4.2); eg.rotateY(-Math.PI / 2); const ap = [part(eg, '#b7ad97')];
    for (const sd of [-1, 1]) for (let z = -12; z < 12; z += 1) ap.push(part(box(0.35, 0.95, 1.02), '#d7cdb4', { p: [sd * 4.1, hump(z + 0.5) + 0.5, z + 0.5] })); this.solid(ap, a);
    // 吊橋
    const y0 = pond('fx').level, g = this.site(66, 266, { y: y0, stage: 'park' }), p = [], H = 39, dy = z => 2.1 + 0.9 * (z / H) ** 2 * 0.2 - 0.5 * Math.cos(z / H * 1.57), cb = z => Math.abs(z) > 27 ? lerp(9.4, 1.7, (Math.abs(z) - 27) / 13) : 3.4 + 6 * (z / 27) ** 2; this.suspY = z => y0 + dy(z) + 0.08;
    for (let z = -H; z < H; z += 0.6) p.push(part(box(2.4, 0.1, 0.52), (z * 5 | 0) % 2 ? '#a9764a' : '#b98656', { p: [0, dy(z), z] }));
    for (const s of [-1.35, 1.35]) { for (const z of [-27, 27]) p.push(part(cyl(0.22, 0.3, 11.6, 10), '#c94f35', { p: [s, 3.9, z] })); for (let z = -40; z < 40; z += 2) { p.push(rod([s, cb(z), z], [s, cb(z + 2), z + 2], 0.08, '#e9e3d3', 6)); if (Math.abs(z) < H) p.push(rod([s, cb(z), z], [s, dy(z), z], 0.024, '#dcd7c9', 4)); } for (let z = -H; z < H - 1; z += 2) p.push(rod([s, dy(z) + 1.05, z], [s, dy(z + 2) + 1.05, z + 2], 0.035, '#e9e3d3', 4)); }
    for (const z of [-27, 27]) for (const y of [9, 5.6]) p.push(part(box(3, 0.28, 0.28), '#c94f35', { p: [0, y, z] })); for (const z of [-40.5, 40.5]) p.push(part(box(3.8, 2.4, 3), '#aaa390', { p: [0, 0.8, z] })); this.solid(p, g);
    // 曝氣噴泉
    for (const [s, z, k] of [[92, 290, 1], [118, 250, 0.8], [80, 238, 0.7]]) { const f = this.site(s, z, { y: y0, stage: 'park' }); this.solid([part(cyl(0.8, 0.9, 0.28, 14), '#4f5b5d', { p: [0, 0.03, 0] })], f); f.add(this.water.spray(this.low ? 260 : 560, (i, q) => { const an = q() * 6.28, v = 1.2 + q() * 1.8; return { o: [0, 0.2, 0], v: [Math.cos(an) * v, (6.2 + q() * 1.6) * k, Math.sin(an) * v], life: 1.45 * k, size: 0.24 }; }, { gravity: 9.6, opacity: 0.8 })); f.add(this.water.mist(4, 40, 0.5)); this.ticks.push(() => (f.position.y = y0 + this.state.storm * 0.55)); }
    // 疊水落瀑
    const rot = Math.atan2(-5, 2); for (const [s, z, y, dr] of [[34.7, 368.1, 3.4, 0.68], [28.7, 370.5, 2.72, 0.68], [22.7, 372.9, 2.04, 0.68], [16.2, 375.5, 1.36, 0.64], [10.2, 377.9, 0.7, 0.95]]) { const f = this.site(s, z, { y, stage: 'park', rot }); this.solid([part(box(10.6, 0.7, 0.7), '#a39b88', { p: [0, -0.4, -0.35] })], f); const w = this.water.fall(9.6, dr, 0.55); w.position.set(0, 0.05, 0); f.add(w); const m = this.water.mist(9, 45, 0.42); m.position.set(0, -dr + 0.1, 0.7); f.add(m); }
    const pv = this.site(60, 312, { y: height(60, 312), stage: 'park' }); this.pavilion(pv, 5, '#8f4a34'); const b = this.site(20, 344, { y: height(20, 344), stage: 'park' }); this.board(b, 0, 0, -0.7); const b2 = this.site(36, 230, { y: height(36, 230), stage: 'park' }); this.board(b2, 0, 0, 0.9);
    this.railing([356, 360, 364, 368, 372, 376, 380, 384, 388, 392].map(z => [16.4, z]), '#5f7f78'); this.railing([194, 198, 202, 206, 210, 214, 218].map(z => [16.4, z]), '#5f7f78');
  }

  /** 夜間燈光：路燈光暈、地面光斑與景觀橋彩燈 */
  glows() {
    const all = [...this.lamps, ...this.archPts], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(all.flatMap(p => p.slice(0, 3)), 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(all.map(p => p[3]), 1));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute float aK; uniform float uNight,uPx,uTime; varying vec3 vC; void main(){ vec3 rb=.55+.45*cos(6.28*(aK*.8+uTime*.05+vec3(0.,.33,.67))); vC=mix(vec3(1.,.78,.45),rb,step(.5,aK))*uNight; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(mix(3.4,1.7,step(.5,aK))*uPx/-m.z,140.); }`, fragmentShader: `varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-d),2.6)+.9*smoothstep(.2,.05,d); gl_FragColor=vec4(vC*a,1.); }` })); pts.frustumCulled = false; pts.renderOrder = 7;
    const im = new THREE.InstancedMesh(new THREE.CircleGeometry(5.5, 20).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: this.U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, vertexShader: 'varying vec2 v; void main(){ v=position.xz/5.5; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'uniform float uNight; varying vec2 v; void main(){ float a=pow(max(0.,1.-length(v)),1.6); gl_FragColor=vec4(vec3(.42,.28,.12)*a*uNight,1.); }' }), this.lamps.length); this.lamps.forEach((p, i) => im.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p[0], p[1] - 4.18, p[2]))); im.frustumCulled = false; im.renderOrder = 3;
    const G = this.flagged('modern'); G.add(pts, im); this.ticks.push(() => (pts.visible = im.visible = this.state.night > 0.02));
  }

  /* ---------- 過去的污染樣貌 ---------- */
  past() {
    const r = rng(15); for (const [s, z] of [[-9, -118], [9, -92], [-9, -36], [9, 18], [-9, 60], [9, 104], [-9, 118]]) { const g = this.site(s, z, { y: ground(z) - 1.1, stage: 'bad', rot: s < 0 ? Math.PI / 2 : -Math.PI / 2 }); this.solid([part(new THREE.CylinderGeometry(0.75, 0.75, 2.6, 16, 1, true), '#8a877d', { r: [Math.PI / 2, 0, 0], p: [0, 0, 0] }), part(new THREE.CircleGeometry(0.72, 16), '#14110d', { p: [0, 0, 0.9] })], g); const f = this.water.fall(1.05, 1.4, 1); f.position.set(0, -0.25, 1.2); g.add(f); }
    for (const [s, z] of [[-36, -330], [-36, -296], [-36, -262]]) { const g = this.site(s, z, { y: height(s, z), stage: 'bad' }); this.solid([part(box(10, 2.6, 20), '#b0a48c', { p: [0, 1.3, 0] }), part(box(6.4, 0.2, 21), '#7b5a4a', { p: [-2.7, 3.4, 0], r: [0, 0, 0.42] }), part(box(6.4, 0.2, 21), '#6d4f42', { p: [2.7, 3.4, 0], r: [0, 0, -0.42] })], g); }
    const parts = { bottle: merge([part(cyl(0.09, 0.09, 0.34, 7), '#cfe0dd', { r: [0, 0, 1.57] }), part(cyl(0.035, 0.05, 0.12, 6), '#2f7fc1', { r: [0, 0, 1.57], p: [-0.22, 0, 0] })]), bag: merge([part(ball(0.26, 7, 5), '#e4ddcf', { s: [1.2, 0.35, 0.9] })]), can: merge([part(cyl(0.1, 0.1, 0.26, 8), '#c4452f', { r: [0, 0, 1.57] })]), dead: merge([part(ball(0.5, 8, 6), '#cbc8b6', { s: [0.2, 0.14, 0.72] }), part(new THREE.ConeGeometry(0.15, 0.22, 4), '#a9a591', { p: [0, 0, -0.42], r: [1.57, 0, 0], s: [1, 1, 0.3] })]) };
    this.trash = []; const n = this.low ? 40 : 75; for (const [k, geo] of Object.entries(parts)) { const m = new THREE.InstancedMesh(geo, skinMat, n); m.frustumCulled = false; this.scene.add(m); this.trash.push({ m, list: Array.from({ length: n }, () => ({ s: (r() - 0.5) * 14, z: -460 + r() * 900, a: r() * 6, v: 0.7 + r() * 0.5, k: 1.3 + r() * 0.9 })) }); }
  }

  /* ---------- 動物 ---------- */
  animals() {
    const r = rng(31), hf = pond('hf'), K = 2.3; this.fauna = [];
    const stand = (kind, id, s, z, y, opt = {}) => { const g = this.site(s, z, { y, stage: opt.stage ?? 'wet', rot: opt.rot ?? r() * 6.28 }), b = kind === 'owl' ? owl() : bird(kind); b.scale.setScalar(opt.k ?? K); g.add(b); this.pick(g, 1.6, 'species', id, 1); const o = { g, b, t: r() * 9, x0: g.position.x, z0: g.position.z, a: g.rotation.y, walk: opt.walk ?? 0, swim: opt.swim, y, stage: opt.stage }; this.fauna.push(o); return o; };
    for (const [s, z] of [[60, -231], [70, -216], [88, -231], [76, -206], [96, -222]]) stand('jacana', 'jacana', s, z, hf.level + 0.08, { walk: 1.3 });
    const h1 = pond('hj1'), h2 = pond('hj2'); for (const [s, z] of [[52, -415], [56, -410], [97, -414], [60, -436]]) stand('stilt', 'stilt', s, z, h1.level - 0.35, { walk: 1.6 }); for (const [s, z] of [[50.5, -386], [53, -389.5]]) stand('snipe', 'snipe', s, z, Math.max(height(s, z), h2.level - 0.1) + 0.02, { walk: 0.5 });
    const ow = stand('owl', 'owl', 104.5, -318, height(104.5, -318), { k: 2.2, rot: -1.7 }); this.owl = ow; stand('owl', 'owl', 106.6, -321, height(106.6, -321), { k: 1.7, rot: -1.5 });
    const kt = bird('kite'); kt.scale.setScalar(2.1); kt.position.set(0.3, 9.06, 0); kt.rotation.y = -1.9; this.perch.add(kt); this.pick(kt, 1.6, 'species', 'kite', 0.6);
    for (const [s, z] of [[-6.6, -72], [7, -110], [-7, 26], [-6, 236], [6.5, 392]]) stand('egret', 'egret', s, z, riverLevel(z) - 0.25, { stage: 'good', walk: 0.6 });
    const fx = pond('fx'); for (const [s, z] of [[96, 276], [74, 262], [112, 270], [100, 244]]) stand('moorhen', 'moorhen', s, z, fx.level - 0.48, { stage: 'park', walk: 4, swim: true });
    // 飛行鳥群
    this.flock = []; for (let i = 0; i < 13; i++) { const b = bird('egret', true); b.scale.setScalar(1.9); this.scene.add(b); this.flock.push({ b, u: r(), off: [(r() - 0.5) * 14, r() * 5, (r() - 0.5) * 16], ph: r() * 6, g: i < 8 ? 0 : 1 }); this.pick(b, 1.5, 'species', 'egret'); }
    const hk = bird('kite', true); hk.scale.setScalar(2.3); this.scene.add(hk); this.hover = hk; this.pick(hk, 1.8, 'species', 'kite');
    // 植物也可點擊收集
    const pl = (s, z, y, id, rr) => { const o = new THREE.Object3D(); o.position.set(riverX(z) + s, y, z); this.scene.add(o); this.pick(o, rr, 'species', id); }; this.willow.slice(0, 14).forEach(w => { const o = new THREE.Object3D(); o.position.copy(w.p); o.position.y += 3; this.scene.add(o); this.pick(o, 2.6, 'species', 'willow'); });
    for (const [s, z] of [[118, -300], [128, -322], [138, -308], [122, -335], [114, -312]]) pl(s, z, height(s, z) + 1, 'cogon', 4.5); let c = 0; for (let i = 0; i < 400 && c < 14; i++) { const p = i % 2 ? h1 : h2, s = p.s + (r() - 0.5) * p.a * 1.5, z = p.z + (r() - 0.5) * p.b * 1.5; if (noise(s * 0.12 + 3, z * 0.12) > 0.55) { pl(s, z, p.level, 'pistia', 2); c++; } }
    // 躍出水面的魚
    this.fish = []; for (const [s, z, y] of [[2, -90, 0], [-2, 96, 0], [3, 300, 0], [70, 256, 5], [98, 268, 5], [78, -216, hf.level]]) { const f = fish(); f.scale.setScalar(1.6); this.scene.add(f); this.fish.push({ f, x: riverX(z) + s, z, y: y || riverLevel(z), t: r() * 6 }); }
  }

  /* ---------- 人物 ---------- */
  people() {
    this.walkers = []; this.riders = [];
    const talk = (id, s, z, y, rot, o, stage = 'always') => { const g = this.site(s, z, { y: y ?? height(s, z), stage, rot }), p = person(o); p.scale.multiplyScalar(1.25); g.add(p); this.pick(g, 1.7, 'person', id, 1.2); this.folk.push({ id, g, p, a: rot }); return p; };
    talk('guide', 40, -404, undefined, -2.2, { top: '#e7e0c8', vest: '#3e7d4f', hat: 'straw', bottom: '#6a5b43', long: true }, 'wet'); talk('ranger', 99.5, -326, undefined, -1.4, { top: '#7d8a55', vest: '#5c6638', bottom: '#4c4635', hat: 'cap', hatC: '#5c6638', item: 'board' }, 'wet');
    talk('birder', 43, -214, pond('hf').level + 0.82, 1.57, { top: '#8e9b84', bottom: '#4a4f47', hat: 'cap', hatC: '#c8b27a', item: 'binocular' }, 'wet'); talk('granny', -19.5, -79, undefined, -2.6, { top: '#b9657d', bottom: '#5b4a5e', gray: true, item: 'cane' });
    talk('student', -31, 38, undefined, 1.9, { top: '#ffffff', bottom: '#2f5d9b', bag: '#e0913a', hat: 'cap', kid: true, long: true, item: 'net' }); talk('engineer', 12, 224, undefined, -0.85, { top: '#dfe5e8', vest: '#ee8a2c', bottom: '#3c4654', hat: 'helmet', hatC: '#f6d23f', item: 'board' }, 'park');
    talk('volunteer', 12, 358, undefined, -0.71, { top: '#2f8f86', vest: '#f0c93c', bottom: '#4a5560', hat: 'cap', hatC: '#2f8f86', item: 'net' });
    talk('planner', -33.5, -98, undefined, 1.1, { top: '#dfe5e8', vest: '#d9e04a', bottom: '#3c4654', hat: 'helmet', hatC: '#ffffff', long: true, item: 'board' }, 'yx'); talk('miller', 84, 452, undefined, -2.4, { top: '#8b8f78', bottom: '#4a4a44', gray: true, hat: 'cap', hatC: '#5b6f8a' }, 'park'); talk('batter', 42.5, -243, undefined, -2.2, { top: '#3f5566', bottom: '#2f353c', hat: 'helmet', hatC: '#e8a13a', item: 'board', long: true }, 'night');
    const kids = [[-33.5, 40, 2.2, '#f4f4f4', '#e0563a'], [-32, 42.2, 2.6, '#ffffff', '#3f8f6d'], [42, -400, -1.9, '#ffffff', '#4177b8'], [43, -406.5, -2.4, '#fff7e0', '#d3683a'], [42.4, -409, -2.7, '#ffffff', '#8a5bb0']]; for (const [s, z, rot, top, bag] of kids) { const g = this.site(s, z, { y: height(s, z), rot }), p = person({ top, bag, bottom: '#35507e', kid: true, hat: 'cap', hatC: '#f0cf4e' }); p.scale.multiplyScalar(1.25); g.add(p); this.folk.push({ g, p, a: rot }); }
    const W = (fn, o, v, id) => { const p = person(o); p.scale.multiplyScalar(1.25); this.scene.add(p); this.walkers.push({ p, fn, v, t: Math.random() * 400 }); if (id) this.pick(p, 1.6, 'person', id, 1.2); };
    const line = (s, a, b, yf) => t => { const L = b - a, u = ((t % (2 * L)) + 2 * L) % (2 * L), f = u < L, z = f ? a + u : b - (u - L), S = s + (f ? 0.6 : -0.6); return [V(riverX(z) + S, yf ? yf(z) : ground(z) + 0.1, z), f ? 0 : Math.PI]; };
    const loop = (id, dir) => { const q = this.loops[id].map(([s, z, y]) => V(riverX(z) + s, y, z)), c = new THREE.CatmullRomCurve3(q), L = c.getLength(); return t => { const u = (((dir * t / L) % 1) + 1) % 1, a = c.getPointAt(u), b = c.getTangentAt(u); return [a, Math.atan2(b.x * dir, b.z * dir)]; }; };
    W(loop('fx', 1), { top: '#7a9a6b', bottom: '#5c5648', gray: true, hat: 'cap', hatC: '#e9e2cf' }, 1.1, 'walker'); W(loop('fx', -1), { top: '#d98a94', bottom: '#404a5c', long: true }, 1.4); W(loop('hf', 1), { top: '#5f84a8', bottom: '#40464a', bag: '#8d6a45' }, 1.2); W(line(7.9, -44, 96, z => ground(z) - 0.08), { top: '#e4b04a', bottom: '#4b5a72', long: true }, 1.3); W(line(7.9, -44, 96, z => ground(z) - 0.08), { top: '#5b8f8a', bottom: '#33383f' }, 1.2);
    W(line(66, 230, 302, z => this.suspY(z - 266)), { top: '#c65f45', bottom: '#3e4b5a', long: true }, 1); W(line(66, 230, 302, z => this.suspY(z - 266)), { top: '#f2f2ee', bag: '#3f8f9d', bottom: '#3d5c94', kid: true, hat: 'cap', hatC: '#f0cf4e' }, 1.25);
    { const p = person({ top: '#8b78b0', bottom: '#42424d', long: true }); p.scale.multiplyScalar(1.25); this.scene.add(p); this.walkers.push({ p, v: 1.1, t: 5, fn: t => { const u = t % 60, f = u < 30, x = f ? -15 + u : 45 - u; return [V(riverX(-60) + x, ground(-60) + this.bridgeDeck(x) + 0.2, -60 + (f ? 0.8 : -0.8)), f ? 1.57 : -1.57]; } }); }
    const R = (s, a, b, o, v, id) => { const c = cyclist(o); c.scale.setScalar(1.25); this.scene.add(c); this.riders.push({ c, fn: line(s, a, b), v, t: Math.random() * 500 }); if (id) this.pick(c, 1.8, 'person', id, 1); };
    R(-15, -110, -10, { top: '#e0523a', frame: '#2f8f86' }, 4.4, 'cyclist'); R(-15, -300, 60, { top: '#3a78b5', frame: '#e8b93a' }, 5.6); R(14.7, -120, 190, { top: '#f0d04a', frame: '#d2502f', long: true }, 4.6); R(14.7, 150, 440, { top: '#6fa86a', frame: '#e9e9e4' }, 5); R(-15, 120, 450, { top: '#d47fa1', frame: '#3b4b8f', long: true }, 4.8);
  }

  /* ---------- 時間軸、天候、水閘 ---------- */
  apply() {
    const S = this.state, { t, dam, storm, night } = S, U = this.U;
    // t：0 清溪、1 萬年臭、2 開始整治、3 濕地成形、4 現在、5 永新公園完工願景
    const K = [0, 0, 0.38, 0.68, 1, 1], i = Math.min(4, Math.floor(t)), era = (S.era = lerp(K[i], K[i + 1], t - i)), old = (S.old = 1 - smooth(0.1, 0.7, t)), clean = (S.clean = Math.max(era, t < 1 ? 0.96 * (1 - smooth(0.05, 1, t)) : 0));
    U.uEra.value = clean; U.uNight.value = night; U.uFlood.value = S.flood; U.uDam.value = dam * smooth(0.7, 0.95, era); U.uStorm.value = storm;
    const st = { always: 1, wet: smooth(0.22, 0.6, era), park: smooth(0.7, 0.95, era), good: Math.max(smooth(0.4, 0.75, era), old), bad: (1 - smooth(0.12, 0.5, era)) * (1 - old), old, modern: 1 - old, night: night > 0.4 ? 1 : 0, mill: smooth(0.4, 0.8, t) * (1 - smooth(1.3, 1.7, t)), ruin: smooth(1.4, 1.9, t), yx: smooth(3.2, 3.7, t), yxA: smooth(3.2, 3.7, t) * (1 - smooth(4.15, 4.5, t)), yxB: smooth(4.4, 4.95, t), yxOld: Math.min(1 - old, 1 - smooth(4.4, 4.95, t)) }; this.stage = st;
    for (const { g, stage } of this.sites) { const v = st[stage]; g.visible = v > 0.02; g.scale.setScalar(Math.max(v, 0.001)); } this.flora.setStage('wet', st.wet); this.flora.setStage('park', st.park); this.flora.setStage('yxB', st.yxB); for (const { g, stage } of this.flags) g.visible = st[stage] > 0.5;
    const d = U.uDam.value; this.dam.scale.set(1, 0.1 + 0.9 * dam, 1 + (1 - dam) * 0.35); this.damFall.scale.y = Math.max(0.05, d); this.damFall.visible = d > 0.12; this.damMist.material.uniforms.uOn.value = d; this.damFall.position.y = -0.55 + 1.97 * dam; this.rain.visible = storm > 0.02;
    const past = 1 - clean, mix = (a, b, c, t) => a.set(b).lerp(new THREE.Color(c), t); mix(U.uSkyTop.value, '#1c63b0', '#8b8f83', past * 0.75).lerp(new THREE.Color('#5d6a72'), storm * 0.85); mix(U.uSkyHor.value, '#c2d7df', '#cfc29a', past * 0.85).lerp(new THREE.Color('#8d999c'), storm * 0.85); const dk = night * (1 - storm * 0.25); U.uSkyTop.value.lerp(new THREE.Color('#081228'), dk * 0.97); U.uSkyHor.value.lerp(new THREE.Color('#1f3150'), dk * 0.95); U.uSunCol.value.setRGB(1, 0.93, 0.78).lerp(new THREE.Color(0.2, 0.24, 0.32), night); this.wallMat.emissiveIntensity = night * 0.9; U.uFogCol.value.copy(U.uSkyHor.value);
    this.scene.fog.color.copy(U.uFogCol.value); const near = lerp(lerp(240, 60, past), 40, storm), far = lerp(lerp(1350, 850, past), 520, storm); this.fogNear = near; this.fogFar = far;
    this.sun.intensity = lerp(lerp(3.1, 2.1, past), 0.7, storm); this.sun.color.set('#fff0d2').lerp(new THREE.Color('#ffd9a0'), past * 0.6); this.hemi.intensity = lerp(1.65, 1.3, Math.max(past * 0.5, storm)); this.sun.color.lerp(new THREE.Color('#9fbdf0'), night); this.sun.intensity = lerp(this.sun.intensity, 0.85, night); this.hemi.color.set('#cfe6f2').lerp(new THREE.Color('#5f7fb4'), night); this.hemi.intensity *= 1 - night * 0.52;
  }
  update(dt, camera, focus) {
    const up = 1 + clamp((camera.position.y - 60) / 260) * 0.9; this.scene.fog.far = this.fogFar * up; this.scene.fog.near = this.fogNear * up; this.U.uFog.value.set(this.scene.fog.near, this.scene.fog.far);
    const t = (this.U.uTime.value += dt), U = this.U, storm = this.state.storm, st = this.stage;
    // 陰影跟隨鏡頭焦點
    const f = focus, sd = U.uSunDir.value, snap = 170 / this.sun.shadow.mapSize.x; const fx = Math.round(f.x / snap) * snap, fz = Math.round(f.z / snap) * snap; this.sun.target.position.set(fx, f.y, fz); this.sun.position.set(fx + sd.x * 200, f.y + sd.y * 200, fz + sd.z * 200);
    const near = o => o.distanceToSquared(camera.position) < 170 * 170;
    for (const o of this.fauna) { if (!o.g.visible || !near(o.g.position)) continue; o.t += dt; if (o.walk) { const r = o.walk, w = o.swim ? 0.18 : 0.25; const x = o.x0 + Math.sin(o.t * w) * r * 2.2, z = o.z0 + Math.sin(o.t * w * 1.7) * r, dx = x - o.g.position.x, dz = z - o.g.position.z; o.g.position.x = x; o.g.position.z = z; if (dx * dx + dz * dz > 1e-8) { const a = Math.atan2(dx, dz); let d = a - o.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); o.g.rotation.y += d * Math.min(1, dt * 4); } o.g.position.y = o.y + (o.swim ? storm * 0.55 + Math.sin(o.t * 2) * 0.02 : 0); } o.b.rotation.x = o.swim ? Math.sin(o.t * 4) * 0.03 : Math.max(0, Math.sin(o.t * 0.9) - 0.72) * 1.6; const u = o.g.userData, w = o.b.userData.wings; if (u.react > 0) { u.react -= dt; o.b.position.y = Math.abs(Math.sin(u.react * 6)) * 0.5 * clamp(u.react); if (w) { const a = Math.abs(Math.sin(t * 16)) * 0.9 * clamp(u.react); w[0].rotation.z = -a; w[1].rotation.z = a; } } }
    for (const g of this.waders ??= this.fauna.filter(o => o.stage === 'good').map(o => o.b)) g.visible = this.state.flood < 0.25; // 漲水時，溪裡的白鷺先離開
    if (this.owl.g.visible) this.owl.b.userData.head.rotation.y = Math.sin(t * 0.5) * 0.9;
    const fv = st.good * (1 - storm) * (1 - this.state.night); for (const o of this.flock) { o.b.visible = fv > 0.05; if (!o.b.visible) continue; o.u = (o.u + dt * 0.0125) % 1; const base = (t * 0.0125 + o.g * 0.5) % 1, a = base * 6.283, z = (o.g ? 250 : -40) + Math.cos(a) * 95, zz = (o.g ? 250 : -40) + Math.cos(a + 0.03) * 95, s = Math.sin(a) * 30, s2 = Math.sin(a + 0.03) * 30; o.b.position.set(riverX(z) + s + o.off[0], ground(z) + 11 + o.off[1] + Math.sin(t * 0.7 + o.ph), z + o.off[2]); o.b.rotation.set(0, Math.atan2(riverX(zz) + s2 - riverX(z) - s, zz - z), 0); const w = Math.sin(t * 6.2 + o.ph) * 0.62 * (0.55 + 0.45 * Math.sin(t * 0.5 + o.ph)); o.b.userData.wings[0].rotation.z = -w; o.b.userData.wings[1].rotation.z = w; }
    { const h = this.hover; h.visible = st.wet > 0.4 && storm < 0.5 && this.state.night < 0.5; if (h.userData.react > 0) h.userData.react -= dt; const a = t * 0.16, z = -318 + Math.sin(a) * 16, s = 128 + Math.cos(a) * 15; h.position.set(riverX(z) + s, ground(z) + 16 + Math.sin(t * 0.6) * 1.5 - Math.sin(clamp((h.userData.react ?? 0) / 2.5) * Math.PI) * 9, z); h.rotation.set(-0.15, -a, 0); const w = Math.sin(t * 11) * 0.5; h.userData.wings[0].rotation.z = -w - 0.15; h.userData.wings[1].rotation.z = w + 0.15; }
    for (const o of this.fish) { o.f.visible = st.good > 0.6; const k = (t + o.t * 2) % 7, q = k / 1.1; if (q > 1) { o.f.visible = false; continue; } o.f.position.set(o.x, o.y + Math.sin(q * Math.PI) * 1.4 - 0.15, o.z + (q - 0.5) * 2.4); o.f.rotation.x = -(0.5 - q) * -2.4; }
    for (const o of this.folk) { if (o.still || !o.g.visible || !near(o.g.position)) continue; if (o.p.userData.wave > 0) o.p.userData.wave -= dt; idlePose(o.p, t + o.a); o.p.rotation.y = Math.sin(t * 0.4 + o.a * 5) * 0.18; }
    for (const o of this.walkers) { o.p.visible = st.modern > 0.5; if (!o.p.visible) continue; if (o.p.userData.wave > 0) { o.p.userData.wave -= dt; walkPose(o.p, 0, 0); idlePose(o.p, t); continue; } o.t += dt * o.v; const [p, a] = o.fn(o.t); o.p.position.copy(p); o.p.rotation.y = a; if (near(p)) walkPose(o.p, o.t * 3.6, 0.5); }
    for (const o of this.riders) { o.c.visible = st.modern > 0.5; if (!o.c.visible) continue; if (o.c.userData.wave > 0) { o.c.userData.wave -= dt; continue; } o.t += dt * o.v; const [p, a] = o.fn(o.t); o.c.position.copy(p); o.c.rotation.y = a; if (near(p)) pedal(o.c, o.t); }
    // 漂流垃圾與翻肚的魚（過去）
    const M = this._m ??= new THREE.Matrix4(), Q = this._q ??= new THREE.Quaternion(), E = this._e ??= new THREE.Euler(), P = this._p ??= new THREE.Vector3(), S = this._s ??= new THREE.Vector3(); for (const { m, list } of this.trash) { m.visible = st.bad > 0.03; if (!m.visible) continue; list.forEach((o, i) => { o.z += o.v * dt * 1.2; if (o.z > 440) o.z = -460; P.set(riverX(o.z) + o.s * 0.9, riverLevel(o.z) + 0.04 + Math.sin(t * 1.6 + o.a) * 0.03, o.z); m.setMatrixAt(i, M.compose(P, Q.setFromEuler(E.set(0.1 * Math.sin(t + o.a), o.a + t * 0.05, 0)), S.setScalar(o.k * st.bad))); }); m.instanceMatrix.needsUpdate = true; }
    this.wild.update(t, dt); this.ticks.forEach(f => f(t, dt));
  }
}
