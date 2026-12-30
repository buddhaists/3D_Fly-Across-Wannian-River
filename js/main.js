/**
 * main.js — 程式進入點：啟動 3D、串接導覽、語音、音效與介面
 */
import * as THREE from 'three';
import { World } from './world.js';
import { Tour } from './tour.js';
import { Narrator } from './narration.js';
import { Ambience } from './audio.js';
import { UI, store, isSmall } from './ui.js';
import { STATIONS, ZONES, VIEWS, POIS, SPECIES, PLANTS, PEOPLE, stationOf } from './data.js';
import { riverX, ground, riverLevel, clamp } from './terrain.js';
import { bird, owl } from './fauna.js';
import { MODEL_OF } from './wildlife.js';
import { RAINS, STORE_MAX, MODEL, simulate, at, rainShape } from './hydro.js';

const $ = s => document.querySelector(s), gsap = window.gsap, params = new URLSearchParams(location.search);
const FALLS = [[68, -443], [76, -400], [70, -349], [80, -256], [9, -170], [-49, 28], [-49, 46], [-8, 77], [0, 217], [92, 290], [80, 238], [84, 308], [28, 371], [14, 377], [52, 470]].map(([s, z]) => new THREE.Vector3(riverX(z) + s, ground(z), z));

class App {
  constructor() {
    this.labelsOn = store.get('labels', true); this.t = 4; this.night = false; this.xray = { gw: false, lid: false }; this.test = null; this.damUp = true; this.pr = 1;
    this.audio = new Ambience(); this.audio.vol = store.get('vol', 0.7);
    this.voice = new Narrator({ change: (s, t) => { this.ui?.voice(s, t); this.audio.setDuck(s === 'playing' ? 0.42 : 1); }, sentence: t => this.cue(t) }); this.voice.rate = store.get('rate', 1); this.voice.enabled = store.get('voiceOn', true); this.voice.prefer = store.get('voice', ''); this.voice.reload();
    this.ui = new UI(this); this.ui.station(0); this.ui.rate(this.voice.rate); this.ui.era(4); this.ui.sound(true); this.ui.refresh(); this.boot();
  }
  async boot() {
    const bar = $('#load-bar'), txt = $('#load-text'), step = () => new Promise(r => setTimeout(r, 16));
    try {
      const q = store.get('quality', 'auto'), touch = matchMedia('(pointer: coarse)').matches, low = q === 'low' || (q === 'auto' && touch && (Math.min(screen.width, screen.height) < 700 || (navigator.hardwareConcurrency ?? 8) <= 4));
      this.renderer = new THREE.WebGLRenderer({ canvas: $('#scene'), antialias: true, powerPreference: 'high-performance' }); const R = this.renderer; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.02; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false;
      this.maxPR = Math.min(devicePixelRatio || 1, low ? 1.4 : 2); this.pr = this.maxPR; this.camera = new THREE.PerspectiveCamera(50, 1, 0.5, 4200);
      this.world = new World(R, low ? 'low' : 'high'); for (const [t, p] of this.world.build()) { txt.textContent = t + '…'; bar.style.width = p * 100 + '%'; await step(); }
      this.tour = new Tour(this.camera, R.domElement, { depart: (i, du) => this.depart(i, du), arrive: (i, a) => this.arrive(i, a), mode: () => this.ui.mode(this.tour?.auto), free: was => was && this.ui.toast('<b>已切換為自由探索</b><span>拖曳旋轉、滾輪或雙指縮放。按「自動飛越」可以繼續旅程。</span>', 5000) });
      this.makeLabels(); this.thumbs(); this.resize(); addEventListener('resize', () => this.resize()); new ResizeObserver(() => this.ui.measure()).observe($('#strip')); this.input(); bar.style.width = '100%'; this.frame(0.016);
    } catch (e) { console.error(e); $('#load').innerHTML = '<p class="warn">這台裝置無法啟動 3D 畫面。請更新瀏覽器，或確認已開啟硬體加速（WebGL 2）。</p>'; return; }
    $('#load').hidden = true; $('#go').hidden = false; $('#start-auto').focus({ preventScroll: true }); $('#start-auto').onclick = () => this.begin(true); $('#start-free').onclick = () => this.begin(false); this.clock = performance.now(); this.renderer.setAnimationLoop(t => this.loop(t));
  }
  begin(auto) { document.body.classList.remove('intro'); this.started = true; this.audio.start(); this.ui.measure(); this.tour.idle = 0.01; gsap.to(this.tour, { idle: 1, duration: 3 }); if (auto) { this.setTime(0, true, 0.6); this.opening = true; this.tour.auto = true; this.ui.mode(true); this.arrive(0, true); } else { this.ui.toast('<b>自由探索</b><span>拖曳旋轉、滾輪或雙指縮放；點選下方航點可以直接飛過去，也可以點場景裡的人物和動物。</span>', 8000); } }
  /* 導覽流程 */
  cue(t) { if (!this.opening) return; if (t.includes('萬年臭')) { this.setTime(1, true, 3); this.opening = true; } else if (t.includes('救回來')) { this.opening = false; this.setTime(4, true, 6); } }
  depart(i, du) { this.endTalk(); if (i !== 0 || du > 0.1) { this.voice.stop(); if (this.opening) { this.opening = false; this.setTime(4, true); } } this.ui.station(i); }
  arrive(i, auto) { this.ui.station(i); this.tell(i, auto); }
  tell(i, auto) { this.voice.play(STATIONS[i].voice, () => { if (!this.tour.auto || !auto) return; this.wait = setTimeout(() => { if (!this.tour.auto) return; if (i < STATIONS.length - 1) this.tour.goTo(i + 1, { auto: true }); else { this.tour.auto = false; this.ui.mode(false); this.audio.ding(); this.ui.openLearn('act'); } }, 1100); }); }
  jump(i) { clearTimeout(this.wait); this.tour.goTo(i, { auto: this.tour.auto }); if (isSmall()) document.body.classList.remove('dash-open'); }
  toggleAuto() {
    clearTimeout(this.wait); const T = this.tour; this.endTalk(); this.audio.start();
    if (T.auto) { T.auto = false; T.tween?.pause(); this.voice.pause(); this.held = T.tween && T.tween.progress() < 1; this.ui.mode(false); return; }
    if (T.mode === 'path' && this.held && T.tween) { T.auto = true; this.held = false; T.tween.play(); this.ui.mode(true); return; }
    this.held = false; if (T.mode === 'path' && this.voice.state === 'paused' && Math.abs(T.u - T.station) < 0.02) { T.auto = true; const i = T.station; this.voice.done = null; this.voice.done = this.follow(i); this.voice.resume(); this.ui.mode(true); return; }
    let n = T.mode === 'free' ? Math.round(T.guessU()) : Math.abs(T.u - Math.round(T.u)) < 0.02 && this.voice.state === 'done' ? Math.round(T.u) + 1 : Math.round(T.u); if (n >= STATIONS.length) n = 0; T.goTo(n, { auto: true });
  }
  follow(i) { return () => { if (this.tour.auto) this.wait = setTimeout(() => this.tour.auto && (i < STATIONS.length - 1 ? this.tour.goTo(i + 1, { auto: true }) : (this.tour.auto = false, this.ui.mode(false), this.ui.openLearn('act'))), 1100); }; }
  scrub(u) { this.scrubbing = true; clearTimeout(this.wait); this.voice.stop(); this.endTalk(); this.held = false; this.tour.scrub(u); this.ui.station(Math.round(u)); }
  scrubEnd(u) { this.scrubbing = false; this.tour.goTo(Math.round(u), { auto: false }); }
  /* 語音 */
  voiceToggle() { const v = this.voice; if (v.state === 'playing') { v.pause(); } else if (v.state === 'paused') { v.resume(); } else { this.tell(this.ui.st, this.tour.auto); } }
  voiceReplay() { if (this.voice.state === 'done' || this.voice.state === 'idle') this.tell(this.ui.st, this.tour.auto); else this.voice.replay(); }
  setRate(r) { this.voice.rate = r; store.set('rate', r); this.ui.rate(r); this.voice.refresh(); }
  setVoiceOn(v) { this.voice.enabled = v; store.set('voiceOn', v); this.voice.refresh(); }
  setVoice(uri) { this.voice.voice = this.voice.voices.find(v => v.voiceURI === uri) ?? this.voice.voice; this.voice.prefer = uri; store.set('voice', uri); this.voice.refresh(); }
  setVolume(v) { this.audio.vol = v; store.set('vol', v); this.audio.apply(); }
  toggleSound() { this.audio.start(); this.audio.on = !this.audio.on; this.audio.apply(); this.ui.sound(this.audio.on); }
  setLabels(v) { this.labelsOn = v; store.set('labels', v); $('#labels').hidden = !v; }
  /* 環境 */
  /** 時間軸：0 清溪 → 1 污染 → 2 整治 → 3 濕地 → 4 現在 → 5 願景 */
  setTime(v, tween = false, d = 2.6) { this.opening = false; gsap.killTweensOf(this, 't'); const upd = () => { this.ui.era(this.t); if (this.world) { this.world.state.t = this.t; this.world.apply(); } }; if (tween) gsap.to(this, { t: v, duration: d, ease: 'power1.inOut', onUpdate: upd, onComplete: () => this.ui.refresh() }); else { this.t = v; upd(); } }
  toggleNight(v = !this.night) { this.night = v; const S = this.world.state; gsap.killTweensOf(S, 'night'); gsap.to(S, { night: v ? 1 : 0, duration: 3, onUpdate: () => this.world.apply() }); this.ui.refresh(); if (v) this.ui.toast(this.t < 2.5 ? '<b>夜間生態模式</b><span>濕地在這個年代還沒完成。把時間軸拉到「現在」，就能找到蝙蝠。</span>' : '<b>夜間生態模式</b><span>到海豐濕地找找三種臺灣特有的蝙蝠。彩色圓圈是牠們的超音波。</span>', 6500); }
  /** 升起或收回透視剖面 */
  toggleXray(k) { const v = (this.xray[k] = !this.xray[k]); if (v && k === 'gw' && this.t < 2.9) this.setTime(4, true); gsap.to(this.world.xray, { [k]: v ? 1 : 0, duration: 2.2, ease: 'power2.inOut' }); if (v) { clearTimeout(this.wait); if (this.tour.auto) this.voice.pause(); this.tour.view(VIEWS[k]); this.ui.station(stationOf(k === 'gw' ? 'huangjin' : 'yongxin')); this.ui.toast(k === 'gw' ? '<b>地下水補注剖面</b><span>藍色水滴慢慢穿過砂礫，補充地下含水層。黃色箭頭是流向萬年溪的水，綠色箭頭流向農田。</span>' : '<b>低衝擊開發（LID）透視</b><span>比較四塊地面：哪些留住雨水，哪一塊讓水全部流走？再按「暴雨測試」看差別。</span>', 9000); } else this.ui.toast('<b>剖面已收回</b>', 1800); this.ui.refresh(); }
  /* 暴雨壓力測試：由 hydro.js 的模型驅動雨勢、水位、橡皮壩與滯洪量 */
  toggleStorm() { if (this.test) { this.endStorm(); return; } if (this.t < 3.9) this.setTime(4, true); this.audio.start(); this.ui.dashTab('sponge'); this.startStorm(); const pane = $('#hydro').closest('[data-p]'); requestAnimationFrame(() => { let n = pane; while (n && n.scrollHeight <= n.clientHeight + 2) n = n.id === 'dash' ? null : n.parentElement; n?.scrollTo({ top: n.scrollHeight, behavior: 'smooth' }); }); const id = STATIONS[this.ui.st].id; if (!this.tour.auto && !this.xray.lid && !['yongxin', 'dam', 'pond', 'cascade', 'county'].includes(id)) this.tour.goTo(stationOf('dam')); }
  startStorm() { const r = RAINS[this.ui.rain]; this.test = { h: 0, r, sponge: this.ui.sponge, sim: simulate(r.mm, this.ui.sponge), said: false }; gsap.killTweensOf(this.world.state, 'dam'); this.ui.refresh(); }
  restartStorm() { if (this.test) this.startStorm(); }
  endStorm(done = false) { const T = this.test; this.test = null; this.damUp = true; this.ui.hy.h = null; this.ui.hy.cursor(null); this.ui.refresh(); if (done) { const s = T.sim; this.ui.toast(`<b>${T.r.name}測試結果：${s.over > 0.1 ? '超過安全流量' : '安全通過'}</b><span>${T.sponge ? `海綿設施開啟，洪峰 ${s.peak.toFixed(0)} m³/s，最多蓄水 ${Math.round(s.maxStore / 1000) * 1000 ? (Math.round(s.maxStore / 1000) * 1000).toLocaleString('en-US') : 0} m³。${s.full ? '蓄水空間已經滿載，工程有極限，避難準備一樣重要。' : ''}` : `海綿設施關閉，洪峰 ${s.peak.toFixed(0)} m³/s。打開海綿設施再測一次，比較看看。`}</span>`, 11000); } }
  stepStorm(dt) {
    const S = this.world.state, T = this.test; let storm = 0, q = 0, fill = 0, dam = this.damUp ? 1 : 0;
    if (T) { T.h += dt * 0.42; storm = Math.min(1, Math.sqrt(rainShape(T.h)) * 1.15) * T.r.k; q = at(T.sim.q, T.h); fill = at(T.sim.v, T.h) / STORE_MAX; dam = q > 5 ? 0 : 1; if (!dam && !T.said) { T.said = true; this.ui.toast('<b>水位上升，橡皮壩自動倒伏</b><span>讓洪水快速通過；滯洪空間同時開始蓄水。真的下大雨時，請遠離溪邊。</span>', 7000); } this.ui.hy.h = T.h; if (this.ui.hy.tip.hidden) this.ui.hy.cursor(T.h); if (T.h >= MODEL.hours) { this.endStorm(true); } }
    const flood = clamp((q - 6) / (MODEL.safe * 1.15)), near = (a, b, k) => { const n = a + (b - a) * Math.min(1, dt * k); return Math.abs(n - b) < 0.002 ? b : n; }, n = { storm: near(S.storm, storm, 1.3), flood: near(S.flood, flood, 1.2), fill: near(S.fill, fill, 1.5), q: near(S.q, q, 1.5) }; const touched = T || n.storm !== S.storm || n.flood !== S.flood; if (T || this.wasT) n.dam = near(S.dam, dam, 0.9); this.wasT = T || (this.wasT && S.dam !== dam); Object.assign(S, n); if (touched || this.wasT) this.world.apply();
  }
  /** 帶使用者飛到指定生物旁邊 */
  visit(id) {
    const sp = SPECIES.find(s => s.id === id); clearTimeout(this.wait); this.endTalk(); this.voice.stop(); this.opening = false; if (!!sp.night !== this.night && !PLANTS.includes(id)) this.toggleNight(!!sp.night); if (this.test) this.endStorm(); if (this.t < 3.9) this.setTime(4, true, 1.2); this.ui.station(sp.station); if (isSmall()) this.ui.collapse(true);
    const c = this.world.picks.filter(p => p.id === id), p = c.find(p => p.obj.userData.wings === undefined) ?? c[0], w = p.obj.getWorldPosition(new THREE.Vector3()); w.y += p.dy * ({ stilt: 1.5, egret: 1.4 }[id] ?? 0.6); const a = { oriole: -2.2, kite: -1.9, shrike: -2.4, agama: -2.5, owl: -1.7, jacana: -2, kestrel: -2, babbler: -1.2, dragonfly: 1.2, snipe: 0.3, batL: -0.6 }[id] ?? -2.3, d = sp.view * (this.camera.aspect < 0.8 ? 1.35 : 1); this.tour.look(w.clone().add(new THREE.Vector3(Math.sin(a) * d, d * 0.32, Math.cos(a) * d)), w, p.obj); setTimeout(() => { p.obj.userData.react = 2.5; if (this.ui.discover(id)) this.audio.ding(); this.audio.call(id, 0.4); }, 2500);
  }
  toggleDam() { const S = this.world.state; if (this.t < 3.9) this.setTime(4, true); this.damUp = !this.damUp; gsap.to(S, { dam: this.damUp ? 1 : 0, duration: 3.5, onUpdate: () => this.world.apply() }); this.ui.refresh(); const n = stationOf('dam'); if (!this.tour.auto && Math.abs(this.tour.u - n) > 0.6) this.tour.goTo(n); }
  /* 點選人物與生物 */
  endTalk() { this.ui.closeTalk?.(); }
  hit(kind, id, obj) {
    this.audio.start(); if (kind === 'species') { obj.userData.react = 2.5; const isNew = this.ui.discover(id); if (isNew) this.audio.ding(); this.audio.call(id, isNew ? 0.5 : 0); return; }
    clearTimeout(this.wait); const T = this.tour; if (T.auto) { T.auto = false; T.tween?.pause(); this.ui.mode(false); } this.endTalk(); const wave = obj.userData.wheels ? obj : obj.userData.legs ? obj : obj.children[0]; const hold = setInterval(() => (wave.userData.wave = 1.2), 500); wave.userData.wave = 2.5; this.audio.ding(); if (isSmall()) document.body.classList.remove('dash-open');
    this.ui.talk(id, t => this.voice.play(t), () => { clearInterval(hold); wave.userData.wave = 0.6; this.voice.stop(); });
  }
  pickAt(x, y) {
    const r = this.renderer.domElement.getBoundingClientRect(), ray = (this._ray ??= new THREE.Raycaster()); ray.setFromCamera(new THREE.Vector2((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1), this.camera); let best = null, bd = 1e9; const c = new THREE.Vector3(), o = ray.ray;
    for (const p of this.world.picks) { let vis = true; for (let n = p.obj; n; n = n.parent) if (!n.visible) { vis = false; break; } if (!vis) continue; p.obj.getWorldPosition(c); c.y += p.dy; const d = c.distanceTo(o.origin); if (d > 210) continue; if (PLANTS.includes(p.id) && this.world.stage.wet < 0.5) continue; const rad = Math.max(p.r, d * (p.kind === 'person' ? 0.022 : 0.018)); if (o.distanceSqToPoint(c) < rad * rad) { const score = d + (PLANTS.includes(p.id) ? 60 : 0); if (score < bd) { bd = score; best = p; } } } return best;
  }
  input() {
    const el = this.renderer.domElement; let dn = null, multi = false; el.addEventListener('pointerdown', e => { multi = !e.isPrimary; if (e.isPrimary) dn = [e.clientX, e.clientY, performance.now()]; }); el.addEventListener('pointerup', e => { if (!dn || multi || Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) > 7 || performance.now() - dn[2] > 600) return; const p = this.pickAt(e.clientX, e.clientY); if (p) this.hit(p.kind, p.id, p.obj); });
    let last = 0; el.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || e.buttons || performance.now() - last < 60) return; last = performance.now(); el.style.cursor = this.pickAt(e.clientX, e.clientY) ? 'pointer' : 'grab'; });
    addEventListener('keydown', e => { if (!this.started || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return; const tag = e.target.tagName, k = e.key.toLowerCase(); if (['SELECT', 'TEXTAREA'].includes(tag) || (tag === 'INPUT' && e.target.type !== 'range')) return; if (k === 'escape') this.endTalk(); if (/^[0-5]$/.test(k)) this.jump(STATIONS.findIndex(s => s.zone === +k)); if (k === 'n') this.toggleNight(); if (k === ' ' && tag !== 'BUTTON') { e.preventDefault(); this.toggleAuto(); } if ('wasdqe'.includes(k)) { if (this.tour.mode === 'path') this.tour.takeOver(); this.tour.keys.add(k); } }); addEventListener('keyup', e => this.tour.keys.delete(e.key.toLowerCase())); addEventListener('blur', () => this.tour.keys.clear());
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.voice.state === 'playing') { this.voice.pause(); this.autoPaused = true; } } else { this.clock = performance.now(); if (this.autoPaused) { this.autoPaused = false; this.voice.resume(); } } });
  }
  /* 場景標籤 */
  makeLabels() {
    const box = $('#labels'); box.hidden = !this.labelsOn; this.labels = POIS.map(p => { const e = document.createElement('span'); e.className = 'poi'; e.textContent = p.t; box.append(e); return { e, p: new THREE.Vector3(riverX(p.z) + p.s, ground(p.z) + p.h, p.z), max: 105, from: p.from, to: p.to }; });
    STATIONS.forEach((s, i) => { if (!i || STATIONS[i - 1].zone === s.zone) return; const e = document.createElement('button'); e.className = 'stn'; e.innerHTML = `<i>${s.zone}</i>${ZONES[s.zone - 1].name}`; e.onclick = () => this.jump(i); box.append(e); const t = s.target; this.labels.push({ e, p: new THREE.Vector3(riverX(t.z) + t.s * 0.8, ground(t.z) + 12, t.z), min: 150, max: 900 }); });
    this.world.picks.filter(p => p.kind === 'person').forEach(p => { const e = document.createElement('button'); e.className = 'say'; e.innerHTML = '<svg><use href="#i-chat"/></svg>'; e.setAttribute('aria-label', `和${PEOPLE[p.id].name}（${PEOPLE[p.id].role}）說話`); e.title = `${PEOPLE[p.id].role} ${PEOPLE[p.id].name}`; e.onclick = () => this.hit('person', p.id, p.obj); box.append(e); this.labels.push({ e, obj: p.obj, max: 95, dy: 3 }); });
  }
  placeLabels() {
    const w = innerWidth, h = innerHeight, v = (this._v ??= new THREE.Vector3()), used = [], sm = isSmall(), top = sm ? 112 : 84, bot = h - (sm ? 200 : 150);
    const arr = this.labels.map(l => { if (l.obj) { l.obj.getWorldPosition(v); v.y += l.dy; } else v.copy(l.p); const d = v.distanceTo(this.camera.position); let vis = d < l.max && d > (l.min ?? 0) && (!l.obj || (l.obj.visible && l.obj.parent.visible)) && (!l.min || this.camera.position.y > 60); v.project(this.camera); vis = vis && v.z < 1; return { l, d, vis, x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h }; }).sort((a, b) => (b.l.obj ? 1 : 0) - (a.l.obj ? 1 : 0) || a.d - b.d); let n = 0;
    for (const { l, d, vis, x, y } of arr) { const W = (l.w ??= l.e.offsetWidth || 90), ph = l.obj && d > 0; let ok = vis && x > 20 && x < w - 20 && y > top && y < bot && (l.obj || l.min || (!this.xray.gw && !this.xray.lid && this.t > (l.from ?? 2.6) && this.t < (l.to ?? 9))); if (ok && !sm && document.body.classList.contains('intro') === false && ((x + W / 2 > w - 290 && y < 610) || (x - W / 2 < 350 && y < 470))) ok = false; if (ok) for (const u of used) if (Math.abs(u.x - x) < (u.w + W) / 2 + 6 && Math.abs(u.y - y) < 32) { ok = false; break; } if (ok && !ph && ++n > (sm ? 4 : 9)) ok = false; if (ok) { used.push({ x, y, w: W }); l.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; } if (l.on !== ok) { l.on = ok; l.e.classList.toggle('on', ok); if (l.e.tagName === 'BUTTON') l.e.tabIndex = ok ? 0 : -1; } }
  }
  /** 以 3D 模型即時產生圖鑑縮圖 */
  thumbs() {
    const N = 220, rt = new THREE.WebGLRenderTarget(N, N, { samples: 4 }), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.05, 60); const sun = new THREE.DirectionalLight(0xfff4e0, 3); sun.position.set(2, 3, 3); sc.add(new THREE.HemisphereLight(0xffffff, 0xa9b08a, 2.1), sun); const F = this.world.flora, buf = new Uint8Array(N * N * 4), R = this.renderer, clr = R.getClearAlpha(), tm = R.toneMapping; R.setClearAlpha(0); R.toneMapping = THREE.NoToneMapping;
    for (const s of SPECIES) { let o; if (MODEL_OF[s.id]) o = MODEL_OF[s.id](); else if (s.id === 'owl') o = owl(); else if (PLANTS.includes(s.id)) o = new THREE.Mesh(F.geos[s.id], F.plain); else o = bird(s.id); if (!['willow', 'cogon'].includes(s.id)) o.rotation.y = s.id === 'owl' ? 0.35 : s.night ? 0.5 : 1.05; if (s.night) o.rotation.x = 0.45; sc.add(o); const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2; cam.position.set(c.x, c.y + r * (s.id === 'pistia' ? 2.6 : ['agama', 'grasslizard', 'dragonfly'].includes(s.id) ? 1.9 : 0.5), c.z + r * 3.7); cam.lookAt(c); cam.updateMatrixWorld(); R.setRenderTarget(rt); R.clear(); R.render(sc, cam); R.readRenderTargetPixels(rt, 0, 0, N, N, buf); sc.remove(o); const cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'), im = x.createImageData(N, N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = ((N - 1 - j) * N + i) * 4, d = (j * N + i) * 4, al = buf[a + 3] / 255; for (let k = 0; k < 3; k++) im.data[d + k] = al ? Math.pow(Math.min(1, buf[a + k] / 255 / al), 1 / 2.2) * 255 : 0; im.data[d + 3] = buf[a + 3]; } x.putImageData(im, 0, 0); this.ui.thumbs[s.id] = cv.toDataURL(); }
    R.setRenderTarget(null); R.setClearAlpha(clr); R.toneMapping = tm; rt.dispose();
  }
  resize() {
    const w = innerWidth, h = innerHeight, c = this.camera; c.aspect = w / h; c.fov = c.aspect < 0.8 ? 60 : c.aspect < 1.2 ? 54 : 48; const sm = isSmall(); if (sm && w < h) c.setViewOffset(w, h, 0, h * 0.045, w, h); else if (!sm) c.setViewOffset(w, h, -20, h * 0.03, w, h); else c.clearViewOffset(); c.updateProjectionMatrix(); this.renderer.setPixelRatio(this.pr); this.renderer.setSize(w, h, false); this.world.U.uPx.value = h * this.pr / (2 * Math.tan(c.fov * Math.PI / 360)); this.ui.measure(); this.labels?.forEach(l => (l.w = undefined));
  }
  /** 依實際幀率自動調整解析度 */
  adapt(dt) { this.fa = (this.fa ?? 0) + dt; this.fn = (this.fn ?? 0) + 1; if (this.fa < 2.5) return; const fps = this.fn / this.fa; this.fa = this.fn = 0; const o = this.pr; if (fps < 27 && this.pr > 0.75) this.pr = Math.max(0.75, this.pr * 0.84); else if (fps > 54 && this.pr < this.maxPR) this.pr = Math.min(this.maxPR, this.pr * 1.08); if (Math.abs(o - this.pr) > 0.02) this.resize(); }
  frame(dt) {
    this.stepStorm(dt); this.tour.update(dt); const c = this.camera.position, W = this.world; W.update(dt, this.camera, this.tour.focus); const alt = c.y - ground(c.z); this.ui.flight(this.tour.u, alt); this.ui.dash(this.tour.u, W.state, dt);
    const rv = Math.hypot(c.x - riverX(c.z), c.y - riverLevel(c.z)); let fd = 1e9; for (const f of FALLS) fd = Math.min(fd, f.distanceTo(c)); try { this.audio.update(dt, { river: rv, fall: fd, high: alt, era: W.state.clean, storm: W.state.storm, night: W.state.night, wet: this.tour.focus.z < -170 }); } catch { /* 音效排程偶爾撞在同一時刻，略過這次即可 */ } if (this.labelsOn) this.placeLabels(); this.nf = (this.nf ?? 0) + 1; this.renderer.shadowMap.needsUpdate = this.nf % 2 === 1; // 陰影隔幀更新，減輕內顯負擔
    this.renderer.render(W.scene, this.camera);
  }
  loop(t) { const dt = Math.min(0.1, Math.max(0.001, (t - this.clock) / 1000)); this.clock = t; this.adapt(dt); this.frame(Math.min(dt, 0.05)); }
}
window.wannian = new App();
if ('serviceWorker' in navigator && !params.has('nosw')) addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(e => console.warn('離線功能未啟用：', e)));
