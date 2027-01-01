/**
 * wildlife.js — 名錄重點物種：保育類鳥類、臺灣特有種與夜間蝙蝠的模型、棲地標記與行為
 * 點擊生物時 obj.userData.react 會被設為正值，各物種據此做出專屬動作。
 */
import * as THREE from 'three';
import { riverX, ground, height, place, PONDS, clamp } from './terrain.js';
import { part, cyl, ball } from './flora.js';
import { bird, bat, lizard, dragonfly, rod } from './fauna.js';

const pond = id => PONDS.find(p => p.id === id), V = (x, y, z) => new THREE.Vector3(x, y, z);
/** 圖鑑縮圖用的模型 */
export const MODEL_OF = { blackkite: () => bird('blackkite'), oriole: () => bird('oriole'), kestrel: () => bird('kestrel'), hobby: () => bird('hobby'), shrike: () => bird('shrike'), pratincole: () => bird('pratincole'), babbler: () => bird('babbler'), agama: () => lizard('agama'), grasslizard: () => lizard('grass'), dragonfly: () => { const d = dragonfly(); d.rotation.x = 0.5; return d; }, batM: () => bat('batM'), batR: () => bat('batR'), batL: () => bat('batL') };
const flap = (b, a) => { const [l, r] = b.userData.wings; l.rotation.z = -a; r.rotation.z = a; };
const face = (o, dx, dz) => { if (dx * dx + dz * dz > 1e-9) o.rotation.y = Math.atan2(dx, dz); };

export class Wildlife {
  constructor(W) { this.W = W; this.day = []; this.anim = []; this.raptors(); this.perchers(); this.ground(); this.bats(); }
  /** 靜置或會動的個體；stage 決定年代，day=true 的日行性動物夜晚會隱藏 */
  add(obj, id, r, { dy = 0.4, stage = 'wet', night = false } = {}) { this.W.scene.add(obj); obj.traverse(o => { o.castShadow = o.isMesh && !night; }); this.W.pick(obj, r, 'species', id, dy); this.day.push({ obj, stage, night }); return obj; }
  react(o, dt) { const u = o.userData; if (u.react > 0) u.react -= dt; return Math.max(0, u.react ?? 0); }

  raptors() {
    const { W } = this;
    // 黑鳶：乘著熱氣流大圈盤旋，尾羽不時扭轉
    const bk = this.add(bird('blackkite', true), 'blackkite', 2.6); bk.scale.setScalar(2.9); let ba = 0; this.anim.push((t, dt) => { const r = this.react(bk, dt); ba += dt * (r ? 0.5 : 0.2); const R = r ? 13 : 24, z = -262 + Math.sin(ba) * R, x = riverX(-262) + 64 + Math.cos(ba) * R; bk.userData.R = (bk.userData.R ?? 24) + (R - (bk.userData.R ?? 24)) * dt; const q = bk.userData.R; bk.position.set(riverX(-262) + 64 + Math.cos(ba) * q, ground(z) + 21 + Math.sin(t * 0.3) * 2 - r * 1.5, -262 + Math.sin(ba) * q); bk.rotation.set(0, -ba, -0.32, 'YXZ'); flap(bk, r ? Math.sin(t * 7) * 0.45 : 0.12 + Math.sin(t * 0.8) * 0.06); });
    // 第二座猛禽棲架與紅隼：停棲 → 起飛 → 迎風定點振翅
    const s0 = 44, z0 = -344, g = W.site(s0, z0, { y: height(s0, z0), stage: 'wet' }); W.solid([rod([0, 0, 0], [0, 7.6, 0], 0.1, '#8c6a45'), rod([-1, 7.6, 0], [1, 7.6, 0], 0.07, '#8c6a45'), rod([-0.8, 0, 0.5], [0, 2.4, 0], 0.05, '#8c6a45'), rod([0.8, 0, 0.5], [0, 2.4, 0], 0.05, '#8c6a45')], g);
    const root = new THREE.Group(), sit = bird('kestrel'), fly = bird('kestrel', true); sit.scale.setScalar(2.4); fly.scale.setScalar(2.4); root.add(sit, fly); this.add(root, 'kestrel', 1.8, { dy: 0.5 }); const P = V(riverX(z0) + s0 + 0.4, height(s0, z0) + 7.66, z0); let kt = 0; this.anim.push((t, dt) => { if (this.react(root, dt) > 2.3) kt = 7; kt = (kt + dt) % 20; const up = clamp((kt - 7) / 2) * (1 - clamp((kt - 17) / 2)), e = up * up * (3 - 2 * up); sit.visible = e < 0.02; fly.visible = !sit.visible; root.position.set(P.x + e * 5, P.y + e * 6 + (e > 0.98 ? Math.sin(t * 1.7) * 0.25 : 0), P.z + e * 7); root.rotation.y = e > 0.02 ? 2.4 : -1.9; fly.rotation.x = -0.3 * e; flap(fly, 0.1 + Math.sin(t * 19) * 0.55); });
    // 燕隼：高速掠過水面上空追捕蜻蜓
    const hb = this.add(bird('hobby', true), 'hobby', 2.4); hb.scale.setScalar(2.4); const prey = dragonfly(); prey.scale.setScalar(1.6); W.scene.add(prey); this.day.push({ obj: prey, stage: 'wet' }); let hu = 0; const at = u => { const z = -214 + Math.sin(u * 2) * 20; return V(riverX(-214) + 86 + Math.cos(u) * 44, pond('hf').level + 9 + Math.sin(u * 3) * 4, z); }; this.anim.push((t, dt) => { const r = this.react(hb, dt); hu += dt * (r ? 0.85 : 0.36); const p = at(hu), n = at(hu + 0.03); hb.position.copy(p); hb.lookAt(n); hb.rotateZ(Math.sin(hu * 2) * 0.7); flap(hb, Math.sin(t * 13) * (Math.sin(t * 0.9) > 0 || r ? 0.5 : 0.08)); prey.position.copy(at(hu + 0.16)); prey.lookAt(at(hu + 0.2)); flap(prey, Math.sin(t * 60) * 0.3); });
  }

  perchers() {
    const { W } = this, F = W.flora;
    // 黃鸝：在兩棵樹的枝頭之間來回
    const trees = [[25, -224], [28, -209]], tips = trees.map(([s, z]) => { const p = place(s, z); const m = new THREE.Mesh(F.geos.broad, F.plain); m.position.copy(p); m.castShadow = true; W.scene.add(m); const tip = [p.x - 3.6, p.y + 4.1, p.z - 0.6]; W.solid([rod([p.x - 0.2, p.y + 3.2, p.z], tip, 0.06, '#6d5a45', 5)]); return V(tip[0] + 0.25, tip[1] + 0.02, tip[2]); });
    const or = new THREE.Group(), os = bird('oriole'), of = bird('oriole', true); or.add(os, of); or.scale.setScalar(2.1); this.add(or, 'oriole', 1.5, { dy: 0.5 }); let ot = 0; this.anim.push((t, dt) => { if (this.react(or, dt) > 2.3 && ot % 9 < 7) ot = Math.floor(ot / 9) * 9 + 7; ot += dt; const k = Math.floor(ot / 9) % 2, u = clamp((ot % 9 - 7) / 2), e = u * u * (3 - 2 * u), a = tips[k], b = tips[1 - k]; os.visible = !u; of.visible = !!u; or.position.lerpVectors(a, b, e); or.position.y += Math.sin(u * Math.PI) * 1.6; if (u) { face(or, b.x - a.x, b.z - a.z); flap(of, Math.sin(t * 15) * 0.7); } else { or.rotation.y = -2.1 + Math.sin(t * 0.7) * 0.5; os.rotation.x = Math.max(0, Math.sin(t * 1.3)) * 0.12; } });
    // 紅尾伯勞：停在白茅復育區圍籬上，尾羽上下擺動，不時撲向地面
    const e = 26 / 40 * 6.283, ps = 130 + Math.cos(e) * 25.5, pz = -314 + Math.sin(e) * 35.5, fp = place(ps, pz, 0.92), sh = this.add(bird('shrike'), 'shrike', 1.4); sh.scale.setScalar(2.2); sh.rotation.order = 'YXZ'; let st = 0; this.anim.push((t, dt) => { const r = this.react(sh, dt); st = r ? st + dt : 0; const j = r ? Math.sin(clamp(1 - (r - 0.4) / 2.1) * Math.PI) : 0; sh.position.set(fp.x - j * 2.2, fp.y - j * 0.8 + Math.sin(j * Math.PI) * 0.5, fp.z - j * 1.4); sh.rotation.set(Math.sin(t * 5) * 0.07 * (Math.sin(t * 0.8) > 0 ? 1 : 0.2), -2.2 + Math.sin(t * 0.35) * 0.5, 0); flap(sh, j > 0.05 ? Math.sin(t * 20) * 0.8 + 0.6 : 0); });
    // 小彎嘴：在灌叢間跳躍，用彎嘴翻找落葉
    const spots = [[33, -374], [35.2, -371.4], [31.6, -370.2]], bl = spots.map(([s, z]) => { const m = new THREE.Mesh(F.geos.bush, F.plain); m.position.copy(place(s + 1.4, z + 0.9)); m.scale.setScalar(1.15); m.castShadow = true; W.scene.add(m); return place(s, z, 0.02); }); for (const o of [0, 1]) { const b = this.add(bird('babbler'), 'babbler', 1.3); b.scale.setScalar(2); b.rotation.order = 'YXZ'; this.anim.push((t, dt) => { const r = this.react(b, dt), q = t * (r ? 1.3 : 0.3) + o * 1.4, i = Math.floor(q) % 3, u = clamp((q % 1 - 0.75) / 0.25), a = bl[i], c = bl[(i + 1) % 3]; b.position.lerpVectors(a, c, u); b.position.x += o * 0.7; b.position.y += Math.abs(Math.sin(u * Math.PI * 3)) * 0.35; if (u) face(b, c.x - a.x, c.z - a.z); b.rotation.x = u ? 0 : Math.max(0, Math.sin(t * 6 + o)) * 0.5; flap(b, r ? Math.sin(t * 18) * 0.5 + 0.3 : 0); }); }
  }

  ground() {
    const { W } = this, hf = pond('hf');
    // 燕鴴：在開闊旱田快跑、停頓，受驚時展翅低飛
    for (let i = 0; i < 4; i++) { const g = new THREE.Group(), a = bird('pratincole'), b = bird('pratincole', true), s0 = -42 + (i % 2) * 5, z0 = -226 + i * 4; g.add(a, b); g.scale.setScalar(2.1); this.add(g, 'pratincole', 1.4); let u = i * 2, px = 0, pz = 0; this.anim.push((t, dt) => { const r = this.react(g, dt); u += dt * (r ? 1.6 : Math.sin(t * 1.1 + i * 2) > 0.25 ? 0.75 : 0); const R = r ? 5 : 2.6, s = s0 + Math.cos(u * 0.8 + i) * R, z = z0 + Math.sin(u * 0.8 + i) * R, p = place(s, z), h = clamp(r, 0, 1); a.visible = h < 0.05; b.visible = !a.visible; g.position.set(p.x, p.y + h * 2.4, z); face(g, p.x - px, z - pz); px = p.x; pz = z; flap(b, Math.sin(t * 16) * 0.65); }); }
    // 斯文豪氏攀蜥：在樹幹上做「伏地挺身」
    const tz = -388, ts = 36, tp = place(ts, tz); W.solid([part(cyl(0.42, 0.62, 5.6, 14), '#7b6750', { p: [tp.x, tp.y + 2.6, tp.z] }), part(cyl(0.1, 0.22, 2.4, 8), '#7b6750', { p: [tp.x - 0.9, tp.y + 5, tp.z], r: [0, 0, 0.8] })]); const crown = new THREE.Mesh(W.flora.geos.broad, W.flora.plain); crown.position.copy(tp).y += 1.6; crown.castShadow = true; W.scene.add(crown);
    const ag = new THREE.Group(), al = lizard('agama'); ag.add(al); al.traverse(o => { if (!o.isMesh) return; o.geometry = o.geometry.clone(); const q = o.geometry.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) - q.getX(i) ** 2 / 0.296); }); /* 四肢順著樹幹弧度環抱 */ ag.scale.setScalar(2.7); ag.position.set(tp.x - 0.327, tp.y + 3, tp.z - 0.374); ag.rotation.y = -2.42; al.rotation.set(Math.PI / 2 - 0.079, Math.PI, 0); this.add(ag, 'agama', 1.3, { dy: 0.1 }); this.anim.push((t, dt) => { const r = this.react(ag, dt), k = r ? Math.abs(Math.sin(t * 9)) : Math.max(0, Math.sin(t * 3.2)) * (Math.sin(t * 0.5) > 0.5 ? 1 : 0); al.scale.y = 1 + k * 0.35; al.position.z = k * 0.032; al.position.y = Math.sin(t * 0.2) * 0.12; });
    // 臺灣草蜥：倒木上曬太陽，受驚沿木頭快跑
    const lp = place(40, -286, 0.34), log = [part(cyl(0.34, 0.4, 4.6, 12), '#77604a', { p: [lp.x, lp.y, lp.z], r: [0, 0, Math.PI / 2] }), part(cyl(0.3, 0.3, 0.05, 12), '#c9ab7d', { p: [lp.x - 2.32, lp.y, lp.z], r: [0, 0, Math.PI / 2] })]; W.solid(log); const gl = this.add(lizard('grass'), 'grasslizard', 1.2, { dy: 0.1 }); gl.scale.setScalar(2.2); let lx = 0, ld = 1; this.anim.push((t, dt) => { const r = this.react(gl, dt); if (r || Math.sin(t * 0.6) > 0.86) { lx += ld * dt * (r ? 2.4 : 0.8); if (Math.abs(lx) > 1.4) { lx = Math.sign(lx) * 1.4; ld = -ld; } } gl.position.set(lp.x + lx, lp.y + 0.37, lp.z); gl.rotation.set(0, ld * Math.PI / 2, 0); gl.children[0].rotation.y = Math.sin(t * (r ? 22 : 2)) * 0.07; });
    // 善變蜻蜓：停在枯枝上，起飛繞一圈再回到同一點
    const h2 = pond('hj2'); for (let i = 0; i < 4; i++) { const s = 51 + i * 1.7, z = -372 + (i % 2) * 2.6, x = riverX(z) + s, y = h2.level + 1.3 + (i % 3) * 0.25; W.solid([rod([x, h2.level - 1.5, z], [x + 0.1, y, z], 0.03, '#7a6a48', 5)]); const d = this.add(dragonfly(), 'dragonfly', 0.9, { dy: 0 }); d.scale.setScalar(1.9); let u = i * 2.4; this.anim.push((t, dt) => { const r = this.react(d, dt); if (r > 2.3 && u < 6) u = 6; u += dt; if (u > 9) u = 0; const f = clamp((u - 6) / 3), a = f * 6.283; d.position.set(x + 0.1 + Math.sin(a) * 2.6, y + 0.08 + Math.sin(f * Math.PI) * 1.3, z + (1 - Math.cos(a)) * 1.8); d.rotation.y = f ? a + 1.57 : 1 + i; flap(d, f ? Math.sin(t * 60) * 0.35 : 0.12 + Math.sin(t * 1.5) * 0.08); }); }
    // 水雉的浮葉巢：水芙蓉上的四顆蛋與孵蛋的爸爸
    const nx = 52, nz = -221, g = W.site(nx, nz, { y: hf.level, stage: 'wet' }); for (let i = 0; i < 11; i++) { const m = new THREE.Mesh(W.flora.geos.pistia, W.flora.plain), a = i * 2.4, R = Math.sqrt(i) * 0.62; m.position.set(Math.cos(a) * R, 0.02, Math.sin(a) * R); m.scale.set(1.7, i < 5 ? 0.35 : 1.7, 1.7); g.add(m); } const eggs = []; for (const [x, z] of [[-0.12, 0], [0.12, 0], [0, 0.14], [0, -0.14]]) eggs.push(part(ball(0.12, 10, 8), '#8a5a30', { p: [x, 0.26, z], s: [0.8, 0.8, 1.1] })); W.solid(eggs, g); const dad = bird('jacana'); dad.scale.setScalar(2.3); g.add(dad); W.pick(g, 1.7, 'species', 'jacana', 0.8); this.anim.push((t, dt) => { const r = this.react(g, dt), up = r ? 1 : Math.max(0, Math.sin(t * 0.35) - 0.75) * 4; dad.userData.y = (dad.userData.y ?? 0) + (up - (dad.userData.y ?? 0)) * Math.min(1, dt * 3); const q = dad.userData.y; dad.position.set(q * 0.75, -0.72 + q * 0.8, 0); dad.rotation.y = -1.8 + Math.sin(t * 0.5) * 0.3; flap(dad, r ? Math.abs(Math.sin(t * 8)) * 0.7 : 0.05); });
  }

  /* 夜間：蝙蝠與回聲定位視覺化 */
  bats() {
    const { W } = this, hf = pond('hf'), rg = new THREE.RingGeometry(0.86, 1, 40), c = new THREE.Color(); this.sonar = [];
    const path = {
      batM: u => { const z = -232 + Math.sin(u) * 9; return [riverX(-232) + 31 + Math.sin(u * 2) * 5, ground(z) + 5.2 + Math.sin(u * 3) * 1.4, z]; }, // 樹冠間
      batR: u => { const z = -246 + Math.sin(u * 2) * 4; return [riverX(-246) + 47 + Math.cos(u) * 9, ground(z) + 2.8 + Math.sin(u * 2.3) * 0.6, z]; }, // 低飛繞灌叢
      batL: u => { const z = -214 + Math.sin(u) * 14; return [riverX(-214) + 72 + Math.cos(u) * 17, hf.level + 1.5 + Math.sin(u * 4) * 0.5, z]; } // 貼近水面
    };
    ['batM', 'batR', 'batL'].forEach((id, k) => {
      const b = this.add(bat(id), id, 2, { night: true, dy: 0 }); b.scale.setScalar(3.1); let u = k * 2; const cf = id === 'batR', n = cf ? 9 : 7, rings = []; for (let i = 0; i < n; i++) { const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false })); m.renderOrder = 6; W.scene.add(m); rings.push(m); } const nxt = V(0, 0, 0), dir = V(0, 0, 0);
      this.anim.push((t, dt) => { const r = this.react(b, dt), v = b.visible; u += dt * (r ? 0.62 : 0.34); b.position.set(...path[id](u)); nxt.set(...path[id](u + 0.03)); b.lookAt(nxt); flap(b, Math.sin(t * 17 + k) * 0.85); dir.copy(nxt).sub(b.position).normalize(); const f = W.state.night;
        rings.forEach((m, i) => { m.visible = v && f > 0.3; if (!m.visible) return; const rate = r ? 1.5 : 0.75, q = (t * rate + i / n) % 1; m.position.copy(b.position).addScaledVector(dir, 1 + q * 8); m.quaternion.copy(b.quaternion); m.scale.setScalar(0.25 + q * 2.4); m.material.opacity = (1 - q) * f * (r ? 0.95 : 0.6); m.material.color.copy(cf ? c.set('#5fd8ff') : c.setHSL(0.78 - q * 0.68, 0.9, 0.6)); }); }); // CF：單一顏色＝單一頻率；FM：顏色由紫到橙＝頻率由高往低掃
    });
  }
  update(t, dt) {
    const { stage: st, state: S } = this.W; for (const d of this.day) d.obj.visible = st[d.stage] > 0.4 && (d.night ? S.night > 0.35 : S.night < 0.5) && S.storm < (d.night ? 0.3 : 0.6);
    for (const f of this.anim) f(t, dt);
  }
}
