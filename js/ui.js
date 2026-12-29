/**
 * ui.js — 儀表板、時間軸、飛行剖面、圖鑑、對話、學習任務與設定
 */
import { STATIONS, ERAS, WATER, SPECIES, PEOPLE, QUIZ, BELIEFS, ACTIONS, HISTORY } from './data.js';
import { clamp, lerp, smooth } from './terrain.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const icon = n => `<svg><use href="#i-${n}"/></svg>`;
export const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('wannian:' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('wannian:' + k, JSON.stringify(v)); } catch { /* 無痕模式 */ } } };
export const isSmall = () => matchMedia('(max-width: 820px), (max-height: 520px)').matches;

export class UI {
  constructor(app) {
    this.app = app; this.found = new Set(store.get('found', [])); this.tab = 'know'; this.st = 0; this.shown = {}; this.thumbs = {};
    this.buildEra(); this.buildStrip(); this.buildInfo(); this.buildDash(); this.buildDialogs();
    $('#d-total').textContent = SPECIES.length; this.count(); if (isSmall()) this.collapse(true);
    $('#b-sound').onclick = () => app.toggleSound(); $('#b-learn').onclick = () => this.openLearn(); $('#b-codex').onclick = $('#d-count').onclick = () => this.openCodex(); $('#b-set').onclick = () => this.openSettings(); $('#b-dash').onclick = () => document.body.classList.toggle('dash-open'); $('#brand').onclick = $('#b-home').onclick = () => app.jump(0); $('#b-auto').onclick = () => app.toggleAuto();
  }
  /* 時間軸 */
  buildEra() {
    const box = $('#era-stops'); ERAS.forEach(e => { const b = document.createElement('button'); b.style.left = e.v * 100 + '%'; b.innerHTML = `<b>${e.year}</b><span>${e.title}</span>`; b.onclick = () => this.app.setEra(e.v, true); box.append(b); });
    $('#era-range').addEventListener('input', e => this.app.setEra(+e.target.value));
  }
  era(v) { $('#era-range').value = v; $('#era').style.setProperty('--v', v); let n = 0; ERAS.forEach((e, i) => { if (Math.abs(v - e.v) < Math.abs(v - ERAS[n].v)) n = i; }); $$('#era-stops button').forEach((b, i) => b.classList.toggle('on', i === n)); if (n !== this.eraN) { this.eraN = n; if (this.eraReady) this.toast(`<b>${ERAS[n].year}：${ERAS[n].title}</b><span>${ERAS[n].text}</span>`, 5000); } this.eraReady = true; document.body.classList.toggle('polluted', v < 0.3); }
  /* 飛行剖面：河道縱剖面 + 航點 */
  buildStrip() {
    const n = STATIONS.length - 1; let top = '', riv = ''; for (let i = 0; i <= 100; i++) { const x = i * 10, y = 30 + i * 0.2 + (i < 12 ? 0 : Math.sin(i * 0.9) * 0.5); top += `${x},${y} `; const dam = i > 66 && i < 76 ? -2.4 * (i - 66) / 10 : 0; riv += `${x},${y + 8 + dam} `; }
    $('#profile').innerHTML = `<polygon class="p-land" points="0,60 ${top}1000,60"/><polygon class="p-water" points="0,60 ${riv}1000,60"/><polyline class="p-done" id="p-done" points="" vector-effect="non-scaling-stroke"/>`;
    const box = $('#stops'); STATIONS.forEach((s, i) => { const b = document.createElement('button'); b.style.left = (i / n) * 100 + '%'; b.innerHTML = `<i>${i || '◎'}</i><span>${s.short}</span>`; b.title = s.name; b.setAttribute('aria-label', `飛往${s.name}`); b.onclick = () => this.app.jump(i); box.append(b); });
    const r = $('#scrub'); r.addEventListener('input', () => this.app.scrub(+r.value)); r.addEventListener('change', () => this.app.scrubEnd(+r.value)); this.trace = [];
  }
  flight(u, alt) {
    const n = STATIONS.length - 1, x = u / n; if (document.activeElement !== $('#scrub') || !this.app.scrubbing) $('#scrub').value = u; const h = clamp(alt / 60), y = lerp(27, 4, Math.sqrt(h)); $('#plane').style.transform = `translate(${x * this.stripW}px, ${y}px)`;
    const a = Math.round(alt); if (a !== this.shown.alt) { this.shown.alt = a; $('#alt').textContent = a; } const p = Math.round(x * 100) + '%'; if (p !== this.shown.p) { this.shown.p = p; $('#prog').textContent = '航程 ' + p; $('#scrub').setAttribute('aria-valuetext', `航程 ${p}`); const m = 20 + x * 0; $('#p-done').setAttribute('points', `0,${m + 11} ${x * 1000},${m + 11 + x * 20}`); }
    const k = Math.round(u); if (k !== this.shown.k) { this.shown.k = k; $$('#stops button').forEach((b, i) => { b.classList.toggle('on', i === k); b.classList.toggle('past', i < k); }); if (isSmall()) { const b = $$('#stops button')[k]; b.parentElement.scrollTo({ left: b.offsetLeft - b.parentElement.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' }); } }
  }
  measure() { this.stripW = $('#strip').clientWidth; document.documentElement.style.setProperty('--fh', $('#flight').offsetHeight + 'px'); }
  /* 解說卡 */
  buildInfo() {
    $$('#info-tabs button').forEach(b => (b.onclick = () => { this.tab = b.dataset.k; this.station(this.st); })); $('#info-head').onclick = () => this.collapse(!$('#info').classList.contains('fold'));
    $('#v-play').onclick = () => this.app.voiceToggle(); $('#v-replay').onclick = () => this.app.voiceReplay(); $('#v-rate').onchange = e => this.app.setRate(+e.target.value);
  }
  collapse(v) { $('#info').classList.toggle('fold', v); $('#info-head').setAttribute('aria-expanded', String(!v)); }
  station(i) { this.st = i; const s = STATIONS[i]; $('#info-zone').textContent = i ? `${s.zone}　第 ${i} 站` : '流域'; $('#info-name').textContent = s.name; $('#info-text').textContent = s[this.tab]; $$('#info-tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.k === this.tab))); }
  voice(state, text) {
    const p = state === 'playing', b = $('#v-play'); b.innerHTML = icon(p ? 'pause' : 'play') + `<span>${p ? '暫停' : state === 'paused' ? '繼續' : '聽解說'}</span>`; const s = $('#subtitle'); s.hidden = !(p || state === 'paused') || !text; s.textContent = text; s.classList.toggle('dim', state === 'paused');
  }
  mode(auto) { $('#b-auto').innerHTML = icon(auto ? 'pause' : 'play') + `<span>${auto ? '暫停飛越' : '自動飛越'}</span>`; document.body.classList.toggle('flying', auto); }
  sound(on) { $('#b-sound').innerHTML = icon(on ? 'sound' : 'mute'); $('#b-sound').setAttribute('aria-pressed', String(on)); }
  /* 儀表板 */
  buildDash() { $('#b-storm').onclick = () => this.app.toggleStorm(); $('#b-dam').onclick = () => this.app.toggleDam(); $('#d-dots').innerHTML = SPECIES.map(s => `<i data-id="${s.id}" title="${s.name}"></i>`).join(''); }
  dash(u, { era, storm, dam }) {
    const key = [u.toFixed(2), era.toFixed(2), storm.toFixed(2), dam.toFixed(2)].join(); if (key === this.shown.dash) return; this.shown.dash = key;
    const i = clamp(Math.floor(u), 0, WATER.length - 2), f = clamp(u - i), e = smooth(0.05, 0.95, era), g = k => { const a = WATER[i], b = WATER[i + 1]; return lerp(lerp(a.past[k], b.past[k], f), lerp(a[k], b[k], f), e); };
    const DO = g('do') - storm * 0.6 * e, tu = g('turb') + storm * 95, near = WATER[Math.round(u)]; $('#d-do').textContent = Math.max(0.2, DO).toFixed(1); $('#d-tu').textContent = Math.round(tu); $('#d-where').textContent = near.label;
    const st = DO >= 6.5 ? ['good', '溶氧充足，魚蝦和水鳥都喜歡'] : DO >= 4.6 ? ['ok', '溶氧尚可，多數魚類能生活'] : DO >= 2 ? ['warn', '溶氧偏低，只有耐污染的魚能活'] : ['bad', '嚴重缺氧，魚兒幾乎無法生存']; $('#d-state').className = 'state ' + st[0]; $('#d-state').textContent = storm > 0.5 ? '豪雨沖刷，溪水暫時變混濁' : st[1];
    const none = era < 0.3, B = none ? near.past : near.before, A = none ? near.past : near.after, rows = $$('#d-cmp .cmp-row'), set = (el, v, max, d) => { el.children[0].style.width = clamp(v / max) * 100 + '%'; el.children[1].textContent = v.toFixed(d); }; const mx = none ? 150 : 60; set(rows[0].querySelector('.b0'), B.do, 8, 1); set(rows[0].querySelector('.b1'), A.do, 8, 1); set(rows[1].querySelector('.b0'), B.turb, mx, 0); set(rows[1].querySelector('.b1'), A.turb, mx, 0); const seg = [4, 6].includes(Math.round(u)); $('#k-a').textContent = seg ? '上段' : '淨化前'; $('#k-b').textContent = seg ? '下段' : '淨化後'; $('#d-note').textContent = none ? '（還沒有淨化設施）' : '';
    const lv = Math.round(35 + storm * 52 + (dam - 1) * 8 * (1 - storm)); $('#f-fill').style.height = lv + '%'; $('#f-num').textContent = lv; $('#f-state').textContent = lv > 75 ? '滯洪中' : lv < 32 ? '偏低' : '正常'; $('.flood').classList.toggle('high', lv > 75); $('#f-dam').textContent = era < 0.7 ? '尚未興建' : dam > 0.95 ? '升起，引水入園' : dam < 0.05 ? '倒伏，讓水通過' : '動作中…';
  }
  storm(on) { $('#b-storm').setAttribute('aria-pressed', String(on)); $('#b-storm span').textContent = on ? '雨停了' : '模擬豪雨'; }
  damBtn(up, lock) { $('#b-dam span').textContent = up ? '放倒橡皮壩' : '升起橡皮壩'; $('#b-dam').disabled = lock; }
  count() { $('#d-found').textContent = this.found.size; $$('#d-dots i').forEach(d => d.classList.toggle('on', this.found.has(d.dataset.id))); }
  discover(id) { const s = SPECIES.find(x => x.id === id), isNew = !this.found.has(id); if (isNew) { this.found.add(id); store.set('found', [...this.found]); this.count(); } const all = isNew && this.found.size === SPECIES.length; this.toast(`${this.thumbs[id] ? `<img src="${this.thumbs[id]}" alt="">` : ''}<div><small>${isNew ? '新發現！收進圖鑑' : '圖鑑已收錄'}　${s.tag}</small><b>${s.name}</b><span>${s.text}${all ? '<br><strong>恭喜，十種生物全部找到了！</strong>' : ''}</span></div>`, 8000, true); return isNew; }
  toast(html, ms = 5000, rich = false) { const t = $('#toast'); t.innerHTML = html; t.classList.toggle('rich', rich); t.hidden = false; t.style.animation = 'none'; void t.offsetWidth; t.style.animation = ''; clearTimeout(this.tt); this.tt = setTimeout(() => (t.hidden = true), ms); t.onclick = () => (t.hidden = true); }
  /* 對話 */
  talk(id, say, close) {
    const p = PEOPLE[id], t = $('#talk'); this.closeTalk = () => { t.hidden = true; document.body.classList.remove('talking'); this.closeTalk = null; close(); };
    t.innerHTML = `<button class="ic x" aria-label="結束對話">${icon('close')}</button><p class="who"><b>${p.name}</b><span>${p.role}</span></p><p class="line"></p><div class="qs"></div>`; const line = t.querySelector('.line'), qs = t.querySelector('.qs'); line.textContent = p.hello; say(p.hello);
    p.qa.forEach(([q, a]) => { const b = document.createElement('button'); b.className = 'chip'; b.textContent = q; b.onclick = () => { b.classList.add('asked'); line.textContent = a; say(a); }; qs.append(b); }); t.querySelector('.x').onclick = () => this.closeTalk?.(); t.hidden = false; document.body.classList.add('talking'); t.querySelector('.chip').focus({ preventScroll: true });
  }
  /* 對話框 */
  buildDialogs() { $$('dialog').forEach(d => { d.addEventListener('click', e => { if (e.target === d) d.close(); }); }); }
  open(id, title, body) { const d = $(id), box = d.firstElementChild; box.innerHTML = `<header><h2>${title}</h2><button class="ic x" aria-label="關閉">${icon('close')}</button></header><div class="body">${body}</div>`; box.querySelector('.x').onclick = () => d.close(); if (!d.open) d.showModal(); return box; }
  openCodex() {
    const box = this.open('#codex', `生態圖鑑 <small>${this.found.size} / ${SPECIES.length}</small>`, `<p class="tip">在 3D 場景裡點選動物和植物，就能把牠們收進圖鑑。為了方便觀察，動物的體型有放大。</p><div class="cards">${SPECIES.map(s => { const f = this.found.has(s.id); return `<article class="${f ? 'got' : ''}"><div class="pic">${this.thumbs[s.id] ? `<img src="${this.thumbs[s.id]}" alt="${f ? s.name : '尚未發現的剪影'}">` : ''}</div><div><h3>${f ? s.name : '？？？'}</h3>${f ? `<p class="sci">${s.sci}</p><p class="tg">${s.tag}</p><p>${s.text}</p>` : `<p>線索：${s.tag}，在「${STATIONS[s.station].name}」附近找找看。</p>`}<button class="chip" data-go="${s.station}">飛去${STATIONS[s.station].short}</button></div></article>`; }).join('')}</div>`);
    box.querySelectorAll('[data-go]').forEach(b => (b.onclick = () => { $('#codex').close(); this.app.jump(+b.dataset.go); }));
  }
  openSettings() {
    const a = this.app, v = a.voice, box = this.open('#settings', '設定', `<label class="row"><span>語音解說</span><input type="checkbox" id="s-voice" ${v.enabled ? 'checked' : ''}></label><label class="row"><span>語音</span><select id="s-vo">${v.voices.length ? v.voices.map(x => `<option value="${x.voiceURI}" ${x === v.voice ? 'selected' : ''}>${x.name}（${x.lang}）</option>`).join('') : '<option>這台裝置沒有中文語音，改用字幕</option>'}</select></label><label class="row"><span>語速 <b id="s-rv">${v.rate.toFixed(2)}</b></span><input type="range" id="s-rate" min="0.6" max="1.6" step="0.05" value="${v.rate}"></label><label class="row"><span>環境音量</span><input type="range" id="s-vol" min="0" max="1" step="0.05" value="${a.audio.vol}"></label><label class="row"><span>顯示場景標籤</span><input type="checkbox" id="s-lab" ${a.labelsOn ? 'checked' : ''}></label><label class="row"><span>畫質</span><select id="s-q"><option value="auto">自動</option><option value="high">精緻</option><option value="low">省電流暢</option></select></label><p class="tip">切換畫質會重新載入頁面。</p><button class="btn small" id="s-full">${icon('full')}全螢幕</button><h3>操作方式</h3><p class="tip">電腦：拖曳旋轉、滾輪縮放、右鍵拖曳平移；W A S D 移動、Q E 升降；空白鍵暫停或繼續；數字 0–8 跳到航點。<br>手機平板：單指旋轉、雙指縮放與平移。</p><button class="btn small" id="s-reset">清除圖鑑與任務紀錄</button>`), q = s => box.querySelector(s);
    q('#s-q').value = store.get('quality', 'auto'); q('#s-voice').onchange = e => a.setVoiceOn(e.target.checked); q('#s-vo').onchange = e => a.setVoice(e.target.value); q('#s-rate').oninput = e => (q('#s-rv').textContent = (+e.target.value).toFixed(2)); q('#s-rate').onchange = e => a.setRate(+e.target.value); q('#s-vol').oninput = e => a.setVolume(+e.target.value); q('#s-lab').onchange = e => a.setLabels(e.target.checked); q('#s-q').onchange = e => { store.set('quality', e.target.value); location.reload(); };
    q('#s-full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()); q('#s-reset').onclick = () => { ['found', 'acts', 'beliefs', 'quiz'].forEach(k => store.set(k, k === 'quiz' ? {} : [])); this.found.clear(); this.count(); $('#settings').close(); this.toast('<b>紀錄已清除，重新出發！</b>', 3000); };
  }
  rate(r) { const s = $('#v-rate'); s.value = [...s.options].reduce((a, o) => (Math.abs(+o.value - r) < Math.abs(+a - r) ? o.value : a), '1'); }
  /* 學習任務：認知 → 信念 → 行動 */
  openLearn(tab = this.lt ?? 'know') {
    this.lt = tab; const T = [['know', '認知', '流域歷史與整治'], ['believe', '信念', '水資源與棲地共好'], ['act', '行動', '愛護家鄉河川']]; let body = `<div class="steps">${T.map(([k, a, b]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}"><b>${a}</b><span>${b}</span></button>`).join('')}</div>`;
    const quiz = store.get('quiz', {}), bel = store.get('beliefs', []), acts = store.get('acts', []);
    if (tab === 'know') body += `<ol class="tl">${HISTORY.map(([a, b]) => `<li><b>${a}</b><p>${b}</p></li>`).join('')}</ol><h3>小測驗 <small id="score"></small></h3>${QUIZ.map((x, i) => `<fieldset data-q="${i}"><legend>${i + 1}. ${x.q}</legend>${x.a.map((o, j) => `<button data-a="${j}">${o}</button>`).join('')}<p class="why" hidden></p></fieldset>`).join('')}`;
    if (tab === 'believe') body += `<p>飛完整條溪，下面哪些想法最能打動你？可以選不只一個。</p><div class="bel">${BELIEFS.map((b, i) => `<button data-b="${i}" aria-pressed="${bel.includes(i)}">${b}</button>`).join('')}</div><h3>和同學討論</h3><ul class="ask"><li>如果當年萬年溪被加蓋成馬路，今天的屏東市會少了什麼？</li><li>一塊空地可以蓋停車場，也可以做成濕地。你會怎麼選？你考慮了誰的需要？</li><li>上游的人和下游的人，對同一條溪各有什麼責任？</li></ul>`;
    if (tab === 'act') body += `<p>選出你這星期就能做到的事，至少三件。</p><div class="acts">${ACTIONS.map((b, i) => `<label><input type="checkbox" data-c="${i}" ${acts.includes(i) ? 'checked' : ''}><span>${b}</span></label>`).join('')}</div><div class="pledge"><label>名字或班級座號 <input id="p-name" maxlength="14" placeholder="只會印在卡片上，不會上傳" value=""></label><button class="btn main" id="p-make">下載護溪承諾卡</button></div><canvas id="p-card" width="1200" height="800" hidden></canvas>`;
    const box = this.open('#learn', '學習任務', body); box.querySelectorAll('[data-t]').forEach(b => (b.onclick = () => this.openLearn(b.dataset.t)));
    if (tab === 'know') { const paint = () => { let ok = 0; box.querySelectorAll('fieldset').forEach(f => { const i = +f.dataset.q, a = quiz[i]; if (a === undefined) return; if (a === QUIZ[i].ok) ok++; f.querySelectorAll('button').forEach((b, j) => (b.className = j === a ? (a === QUIZ[i].ok ? 'yes' : 'no') : '')); const w = f.querySelector('.why'); w.hidden = false; w.textContent = a === QUIZ[i].ok ? '答對了！' + QUIZ[i].why : '再想想看，可以重新選一次。'; }); box.querySelector('#score').textContent = `答對 ${ok} / ${QUIZ.length}`; }; paint(); box.querySelectorAll('fieldset button').forEach(b => (b.onclick = () => { const i = +b.parentElement.dataset.q; quiz[i] = +b.dataset.a; store.set('quiz', quiz); this.app.audio.ding(quiz[i] === QUIZ[i].ok); paint(); })); }
    if (tab === 'believe') box.querySelectorAll('[data-b]').forEach(b => (b.onclick = () => { const i = +b.dataset.b, k = bel.indexOf(i); k < 0 ? bel.push(i) : bel.splice(k, 1); store.set('beliefs', bel); b.setAttribute('aria-pressed', String(k < 0)); }));
    if (tab === 'act') { const go = box.querySelector('#p-make'), chk = () => { go.disabled = acts.length < 3; go.textContent = acts.length < 3 ? `再選 ${3 - acts.length} 件就能製作承諾卡` : '下載護溪承諾卡'; }; chk(); box.querySelectorAll('[data-c]').forEach(c => (c.onchange = () => { const i = +c.dataset.c, k = acts.indexOf(i); k < 0 ? acts.push(i) : acts.splice(k, 1); store.set('acts', acts); chk(); })); go.onclick = () => this.card(box.querySelector('#p-card'), box.querySelector('#p-name').value.trim(), acts, bel); }
  }
  card(cv, name, acts, bel) {
    const x = cv.getContext('2d'), F = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; x.fillStyle = '#f7f2e2'; x.fillRect(0, 0, 1200, 800); x.fillStyle = '#12463f'; x.fillRect(0, 0, 1200, 190); x.strokeStyle = '#2f9a92'; x.lineWidth = 26; for (let k = 0; k < 3; k++) { x.globalAlpha = 0.5 - k * 0.13; x.beginPath(); for (let i = 0; i <= 1200; i += 8) x.lineTo(i, 198 + k * 24 + Math.sin(i * 0.008 + k) * 14); x.stroke(); } x.globalAlpha = 1;
    x.fillStyle = '#fff'; x.font = `900 66px ${F}`; x.fillText('我的護溪承諾', 70, 118); x.font = `500 28px ${F}`; x.fillStyle = '#f0cc62'; x.fillText('屏東母親之河．萬年溪', 520, 114); x.fillStyle = '#12332f'; x.font = `700 38px ${F}`; x.fillText(`${name || '萬年溪小小守護員'}，我會做到：`, 70, 322);
    const show = acts.slice(0, 6); x.font = `500 31px ${F}`; show.forEach((a, i) => { const y = 382 + i * 50; x.fillStyle = '#1d7a74'; x.beginPath(); x.arc(86, y - 11, 13, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.moveTo(80, y - 11); x.lineTo(85, y - 5); x.lineTo(93, y - 17); x.stroke(); x.fillStyle = '#12332f'; x.fillText(ACTIONS[a], 116, y); });
    x.fillStyle = '#a9441f'; x.font = `700 28px ${F}`; x.fillText(bel.length ? '我相信：' + BELIEFS[bel[0]] : '乾淨的溪，從我開始。', 70, 718); x.fillStyle = '#5b6b62'; x.font = `400 23px ${F}`; x.fillText(new Date().toLocaleDateString('zh-TW', { year: 'numeric', month: 'long', day: 'numeric' }), 70, 760); if (this.thumbs.jacana) { const im = new Image(); im.onload = () => { x.drawImage(im, 900, 470, 260, 260); this.save(cv); }; im.src = this.thumbs.jacana; } else this.save(cv); cv.hidden = false;
  }
  save(cv) { cv.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = '萬年溪護溪承諾卡.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }); }
}
