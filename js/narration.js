/**
 * narration.js — 中文語音導覽（Web Speech API，預設 zh-TW）
 * 逐句朗讀：可暫停、續播、重播與調速；裝置沒有中文語音時改以字幕計時播放。
 */
export class Narrator {
  constructor(hooks) {
    this.hooks = hooks; this.synth = window.speechSynthesis; this.rate = 1; this.enabled = true; this.voice = null; this.voices = []; this.parts = []; this.i = 0; this.state = 'idle'; this.token = 0;
    const load = () => { this.voices = (this.synth?.getVoices() ?? []).filter(v => /^(zh|cmn)/i.test(v.lang)); this.voices.sort((a, b) => this.score(b) - this.score(a)); if (!this.voice || !this.voices.includes(this.voice)) this.voice = this.voices.find(v => v.voiceURI === this.prefer) ?? this.voices[0] ?? null; this.hooks.voices?.(this.voices, this.voice); };
    this.reload = load; load(); this.synth?.addEventListener?.('voiceschanged', load);
  }
  score(v) { const l = v.lang.replace('_', '-').toLowerCase(); return (l.includes('tw') || l.includes('hant') ? 100 : l.includes('hk') ? 5 : 20) + (/natural|online|neural/i.test(v.name) ? 12 : 0) + (/曉臻|hsiaochen|google|mei-?jia|美佳/i.test(v.name) ? 6 : 0) + (v.localService && !navigator.onLine ? 40 : 0); }
  play(text, done) { this.stop(); this.parts = text.split(/(?<=[。！？])/).map(s => s.trim()).filter(Boolean); this.i = 0; this.done = done; this.state = 'playing'; this.speak(); }
  replay() { if (!this.parts.length) return; this.cancel(); this.i = 0; this.state = 'playing'; this.speak(); }
  pause() { if (this.state !== 'playing') return; this.state = 'paused'; this.cancel(); this.emit(); }
  resume() { if (this.state !== 'paused') return; this.state = 'playing'; this.speak(); }
  stop() { this.cancel(); this.state = 'idle'; this.parts = []; this.done = null; this.emit(); }
  cancel() { this.token++; clearTimeout(this.timer); this.synth?.cancel(); }
  /** 調速或切換語音後，從目前這一句重新開始 */
  refresh() { if (this.state === 'playing') { this.cancel(); this.speak(); } }
  emit() { this.hooks.change?.(this.state, this.parts[this.i] ?? '', this.i, this.parts.length); }
  speak() {
    if (this.i >= this.parts.length) { const d = this.done; this.state = 'done'; this.emit(); this.done = null; d?.(); return; }
    const token = ++this.token, text = this.parts[this.i], next = () => { if (token !== this.token) return; clearTimeout(this.timer); this.i++; this.timer = setTimeout(() => token === this.token && this.speak(), 180); };
    this.emit(); this.hooks.sentence?.(text, this.i); const est = (text.length / (4.3 * this.rate)) * 1000 + 500;
    if (!this.enabled || !this.synth || !this.voice) { this.timer = setTimeout(next, est); return; }
    const u = new SpeechSynthesisUtterance(text); u.voice = this.voice; u.lang = this.voice.lang.replace('_', '-') || 'zh-TW'; u.rate = this.rate; u.pitch = 1.02; const t0 = performance.now();
    // 有些瀏覽器沒有真正發聲就立刻回報結束，此時改用字幕計時
    u.onend = () => { const spent = performance.now() - t0; if (token !== this.token) return; if (spent < est * 0.25) { clearTimeout(this.timer); this.timer = setTimeout(next, est - spent); } else next(); };
    u.onerror = e => { if (token !== this.token || e.error === 'canceled' || e.error === 'interrupted') return; clearTimeout(this.timer); this.timer = setTimeout(next, est); };
    this._keep = u; // 避免部分瀏覽器提前回收而收不到 onend
    setTimeout(() => token === this.token && this.synth.speak(u), 40); this.timer = setTimeout(next, est * 2.2 + 5000); // 保險：onend 未觸發時仍會前進
  }
}
