/**
 * tour.js — 飛行路徑、航點停靠與「自動導覽／自由探索」切換
 * u 為航程參數：整數 0~10 剛好對應 STATIONS 的航點，小數為飛行途中。
 */
import * as THREE from 'three';
import { OrbitControls } from 'three';
import { STATIONS } from './data.js';
import { riverX, ground, height, clamp, lerp, smooth } from './terrain.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const world = o => ('x' in o ? new THREE.Vector3(o.x, o.y, o.z) : new THREE.Vector3(riverX(o.z) + o.s, ground(o.z) + o.h, o.z));

export class Tour {
  constructor(camera, dom, hooks) {
    this.camera = camera; this.hooks = hooks; this.last = STATIONS.length - 1; this.u = 0; this.mode = 'path'; this.auto = false; this.blend = 1; this.idle = 0; this.t = 0; this.station = 0;
    this.focus = new THREE.Vector3(); this.fromP = new THREE.Vector3(); this.fromT = new THREE.Vector3(); this.p = new THREE.Vector3(); this.q = new THREE.Vector3(); this.buildPath();
    const c = (this.controls = new OrbitControls(camera, dom)); c.enableDamping = true; c.dampingFactor = 0.08; c.minDistance = 6; c.maxDistance = 620; c.maxPolarAngle = 1.5; c.screenSpacePanning = false; c.zoomSpeed = 0.9; c.rotateSpeed = 0.65;
    c.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }; this.keys = new Set();
    let down = null; dom.addEventListener('pointerdown', e => (down = [e.clientX, e.clientY]), true); addEventListener('pointerup', () => (down = null)); addEventListener('pointercancel', () => (down = null));
    dom.addEventListener('pointermove', e => { if (down && this.mode === 'free' && this.tween) { this.tween.kill(); this.tween = null; } if (down && this.mode === 'path' && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) this.takeOver(); }, true);
    dom.addEventListener('wheel', () => this.mode === 'path' && this.takeOver(), { capture: true, passive: true });
  }
  buildPath() {
    const P = [], T = [], N = 4; this.sub = N;
    for (let i = 0; i < STATIONS.length; i++) {
      const a = STATIONS[i], pa = world(a.cam), ta = world(a.target); P.push(pa); T.push(ta); if (i === STATIONS.length - 1) break;
      const b = STATIONS[i + 1], pb = world(b.cam), tb = world(b.target);
      for (let k = 1; k < N; k++) {
        const t = k / N, z = lerp(pa.z, pb.z, t), w = i === 0 ? 0 : Math.sin(t * Math.PI) * 0.8, p = pa.clone().lerp(pb, t), q = ta.clone().lerp(tb, t);
        const rv = new THREE.Vector3(riverX(z), ground(z) + 17, z), ah = new THREE.Vector3(riverX(z + 48), ground(z + 48) + 1, z + 48); if (i === 0) p.y = lerp(pa.y, pb.y, smooth(0, 1, t)); p.lerp(rv, w); q.lerp(ah, w * 0.85); P.push(p); T.push(q);
      }
    }
    this.cp = new THREE.CatmullRomCurve3(P, false, 'centripetal'); this.ct = new THREE.CatmullRomCurve3(T, false, 'centripetal');
  }
  pose(u, p, q) {
    const t = clamp(u / this.last); this.cp.getPoint(t, p); this.ct.getPoint(t, q); const asp = this.camera.aspect, k = asp < 1 ? lerp(1.42, 1.06, clamp((asp - 0.45) / 0.55)) : 1; if (k !== 1) p.sub(q).multiplyScalar(k).add(q);
    if (this.idle > 0) { const a = Math.sin(this.t * 0.13) * 0.2 * this.idle * (u < 0.5 ? 1.6 : 1), dx = p.x - q.x, dz = p.z - q.z, c = Math.cos(a), s = Math.sin(a); p.x = q.x + dx * c - dz * s; p.z = q.z + dx * s + dz * c; p.y += Math.sin(this.t * 0.21) * 0.8 * this.idle; }
  }
  /** 飛往航點 */
  goTo(i, { auto = this.auto, duration } = {}) {
    i = clamp(i, 0, this.last); this.kill(); this.auto = auto;
    if (this.mode === 'free') { this.fromP.copy(this.camera.position); this.fromT.copy(this.controls.target); this.blend = 0; this.mode = 'path'; this.u = this.guessU(); gsap.to(this, { blend: 1, duration: reduced ? 0.01 : 2, ease: 'power2.inOut' }); }
    const du = Math.abs(i - this.u), d = reduced ? 0.01 : duration ?? (du < 0.02 ? 0.05 : auto ? clamp(du * 9, 3, 12) : clamp(1.8 + du * 1.5, 2.2, 7)); this.dest = i; this.hooks.depart?.(i, du);
    gsap.to(this, { idle: 0, duration: Math.min(0.8, d), overwrite: false });
    this.tween = gsap.to(this, { u: i, duration: d, ease: du > 1.5 ? 'power2.inOut' : 'sine.inOut', onComplete: () => { this.station = i; this.dest = null; gsap.to(this, { idle: 1, duration: 4 }); this.hooks.arrive?.(i, this.auto); } });
    this.hooks.mode?.();
  }
  /** 飛到指定視角或生物旁，抵達後是自由探索；follow 會跟著移動中的生物 */
  look(p, t, follow = null) {
    this.kill(); this.dest = null; this.auto = false; this.idle = 0; if (this.mode === 'path') this.controls.target.copy(this.focus); this.mode = 'free'; this.follow = null; const c = this.controls, a = this.camera.position.clone(), b = c.target.clone(), k = { v: 0 }, off = follow ? p.clone().sub(t) : null, w = new THREE.Vector3(), up = follow ? t.y - follow.getWorldPosition(w).y : 0; this.hooks.mode?.();
    this.tween = gsap.to(k, { v: 1, duration: reduced ? 0.01 : 2.4, ease: 'power2.inOut', onUpdate: () => { if (follow) { follow.getWorldPosition(w); w.y += up; t.copy(w); p.copy(w).add(off); } this.camera.position.lerpVectors(a, p, k.v); this.camera.position.y += Math.sin(k.v * Math.PI) * Math.min(24, a.distanceTo(p) * 0.12); c.target.lerpVectors(b, t, k.v); }, onComplete: () => { this.tween = null; this.follow = follow; this.fp = follow ? follow.getWorldPosition(new THREE.Vector3()) : null; } });
  }
  view(v) { const p = world(v.cam), t = world(v.target), a = this.camera.aspect; if (a < 1.1) p.sub(t).multiplyScalar(Math.min(1.7, 1.15 / a)).add(t); this.look(p, t); } // 直式畫面退遠一點，才看得到整塊剖面
  scrub(u) { this.kill(); this.auto = false; this.mode = 'path'; this.blend = 1; this.idle = 0; this.u = clamp(u, 0, this.last); this.dest = null; this.station = Math.round(this.u); this.hooks.mode?.(); }
  kill() { this.follow = null; this.tween?.kill(); this.tween = null; gsap.killTweensOf(this); this.blend = this.mode === 'free' ? this.blend : 1; }
  takeOver() { this.kill(); this.dest = null; this.controls.target.copy(this.focus); this.mode = 'free'; const was = this.auto; this.auto = false; this.idle = 0; this.controls.update(); this.hooks.free?.(was); this.hooks.mode?.(); }
  guessU() { const z = this.controls.target.z; for (let i = 1; i < this.last; i++) { const a = STATIONS[i].z, b = STATIONS[i + 1].z; if (z < a) return clamp(1 - (a - z) / 120, 0.3, 1); if (z <= b) return i + (z - a) / (b - a); } return this.last; }
  update(dt) {
    this.t += dt; const cam = this.camera;
    if (this.mode === 'path') {
      this.pose(this.u, this.p, this.q); if (this.blend < 1) { const far = this.fromP.distanceTo(this.p); this.p.lerpVectors(this.fromP, this.p.clone(), this.blend); this.p.y += Math.sin(this.blend * Math.PI) * Math.min(24, far * 0.12); this.q.lerpVectors(this.fromT, this.q.clone(), this.blend); }
      const z = this.p.z, g = height(this.p.x - riverX(z), z) + 3; if (this.p.y < g) this.p.y = g; cam.position.copy(this.p); this.focus.copy(this.q); cam.lookAt(this.q);
    } else {
      const k = this.keys, c = this.controls; if (this.follow) { const w = this.follow.getWorldPosition(new THREE.Vector3()), d = w.clone().sub(this.fp); this.fp.copy(w); cam.position.add(d); c.target.add(d); } if (k.size) { this.follow = null; const f = new THREE.Vector3(); cam.getWorldDirection(f); f.y = 0; f.normalize(); const r = new THREE.Vector3(-f.z, 0, f.x), v = new THREE.Vector3(), sp = clamp(cam.position.distanceTo(c.target) * 0.7, 14, 120) * dt; if (k.has('w')) v.add(f); if (k.has('s')) v.sub(f); if (k.has('d')) v.add(r); if (k.has('a')) v.sub(r); if (k.has('e')) v.y += 0.7; if (k.has('q')) v.y -= 0.7; v.multiplyScalar(sp); cam.position.add(v); c.target.add(v); }
      const T = c.target; T.z = clamp(T.z, -500, 600); T.x = clamp(T.x, -330, 380); T.y = clamp(T.y, ground(T.z) - 3, ground(T.z) + 90); c.update(); const g = height(cam.position.x - riverX(cam.position.z), cam.position.z) + 1.6; if (cam.position.y < g) { cam.position.y = g; cam.lookAt(T); } this.focus.copy(T); this.u = this.guessU();
    }
  }
}
