/**
 * audio.js — Tone.js 即時合成的環境音：溪流、瀑布、風、雨、鳥鳴、蛙鳴與淡淡的配樂
 */
import { clamp } from './terrain.js';

export class Ambience {
  constructor() { this.ready = false; this.vol = 0.7; this.on = true; this.duck = 1; this.tb = 0; this.tf = 0; this.tm = 0; }
  load() { return (this._p ??= window.Tone ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = './vendor/Tone.js'; s.onload = ok; s.onerror = no; document.head.append(s); })); }
  async start() {
    if (this.ready || this.starting) return; this.starting = true;
    try {
      await this.load(); const T = window.Tone; await T.start(); this.T = T; const M = (this.master = new T.Gain(0).toDestination()), rev = new T.Reverb({ decay: 3.2, wet: 0.35 }).connect(M);
      const layer = (type, f, kind, q = 0.7) => { const g = new T.Gain(0).connect(M), fl = new T.Filter({ frequency: f, type: kind, Q: q }).connect(g), n = new T.Noise(type).connect(fl); n.start(); return { g, fl }; };
      this.stream = layer('brown', 900, 'lowpass'); this.ripple = layer('pink', 1500, 'bandpass', 1.6); this.falls = layer('white', 2600, 'lowpass', 0.3); this.wind = layer('pink', 420, 'bandpass', 0.9); this.rain = layer('white', 5200, 'highpass', 0.4);
      new T.LFO(0.23, 900, 2100).connect(this.ripple.fl.frequency).start(); new T.LFO(0.07, 260, 620).connect(this.wind.fl.frequency).start();
      const bg = new T.Gain(0.16).connect(rev); this.birds = Array.from({ length: 3 }, () => new T.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.012, decay: 0.05, sustain: 0.3, release: 0.07 } }).connect(new T.Panner(Math.random() * 1.6 - 0.8).connect(bg)));
      const fg = new T.Gain(0.07).connect(rev); this.frog = new T.FMSynth({ harmonicity: 1.4, modulationIndex: 7, envelope: { attack: 0.01, decay: 0.08, sustain: 0, release: 0.05 }, modulationEnvelope: { attack: 0.01, decay: 0.06, sustain: 0, release: 0.05 } }).connect(fg);
      const pg = (this.padGain = new T.Gain(0.05).connect(rev)); this.pad = new T.PolySynth(T.Synth, { oscillator: { type: 'triangle' }, envelope: { attack: 2.2, decay: 1, sustain: 0.5, release: 4 } }).connect(pg);
      this.bell = new T.Synth({ oscillator: { type: 'triangle' }, envelope: { attack: 0.005, decay: 0.35, sustain: 0, release: 0.3 } }).connect(new T.Gain(0.16).connect(rev)); this.ready = true; this.apply();
    } catch (e) { console.warn('環境音效無法啟動：', e); } finally { this.starting = false; }
  }
  apply() { if (this.ready) this.master.gain.rampTo(this.on ? this.vol * this.duck : 0, 0.4); }
  setDuck(v) { if (v !== this.duck) { this.duck = v; this.apply(); } }
  chirp(kind) { // 三種不同節奏的鳥鳴
    const s = this.birds[(Math.random() * 3) | 0], t = this.T.now() + 0.03; if (s.busy > t) return; const b = 2100 + Math.random() * 1900; let q = t;
    const n = kind === 0 ? 2 : kind === 1 ? 5 : 3; for (let i = 0; i < n; i++) { const d = kind === 1 ? 0.05 : 0.11, f = kind === 2 ? b * (1 - i * 0.12) : b * (1 + (i % 2) * 0.16); s.triggerAttackRelease(f, d, q, 0.35 + Math.random() * 0.4); s.frequency.setValueAtTime(f, q); s.frequency.linearRampToValueAtTime(f * (kind ? 1.22 : 0.84), q + d); q += d + (kind === 1 ? 0.045 : 0.1); } s.busy = q + 0.1;
  }
  ding(ok = true) { if (!this.ready || !this.on) return; const t = this.T.now() + 0.02; (ok ? [784, 988, 1175] : [330, 294]).forEach((f, i) => this.bell.triggerAttackRelease(f, 0.12, t + i * 0.09, 0.6)); }
  /** env: 鏡頭與水源的距離、時間軸、豪雨、所在區域 */
  update(dt, { river, fall, high, era, storm, wet }) {
    if (!this.ready || !this.on) return; this.acc = (this.acc ?? 0) + dt; if (this.acc < 0.2) return; const d = this.acc; this.acc = 0; const near = Math.exp(-river / 38);
    this.stream.g.gain.rampTo(0.5 * near + 0.05 + storm * 0.35, 0.5); this.ripple.g.gain.rampTo((0.13 * near + 0.015) * (0.4 + 0.6 * era), 0.5); this.falls.g.gain.rampTo(0.17 * Math.exp(-fall / 24) * (0.25 + 0.75 * era) + 0.008, 0.5); this.wind.g.gain.rampTo(0.05 + clamp(high / 150) * 0.22 + storm * 0.12, 0.6); this.rain.g.gain.rampTo(storm * 0.13, 0.6);
    this.tb -= d; if (this.tb <= 0) { if (storm < 0.3 && Math.random() < 0.12 + 0.88 * era) this.chirp((Math.random() * 3) | 0); this.tb = (0.7 + Math.random() * 3) / (0.25 + era * (wet ? 1.4 : 0.9)); }
    this.tf -= d; if (this.tf <= 0) { if (era > 0.4 && (wet || storm > 0.4)) { const t = this.T.now() + 0.03, f = 170 + Math.random() * 70, n = 2 + ((Math.random() * 3) | 0); for (let i = 0; i < n; i++) this.frog.triggerAttackRelease(f, 0.07, t + i * 0.15); } this.tf = 2.5 + Math.random() * 5; }
    this.tm -= d; if (this.tm <= 0) { const good = [['C3', 'G3', 'D4', 'E4'], ['A2', 'E3', 'C4', 'G4'], ['F2', 'C3', 'A3', 'E4'], ['G2', 'D3', 'B3', 'D4']], bad = [['A2', 'E3', 'C4'], ['F2', 'C3', 'Ab3']], S = era > 0.5 ? good : bad; this.k = ((this.k ?? -1) + 1) % S.length; this.pad.triggerAttackRelease(S[this.k], 6, undefined, 0.5); this.tm = 8.5; }
  }
}
