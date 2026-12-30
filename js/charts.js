/**
 * charts.js — 儀表板圖表：即時曲線、洪峰歷線、生物多樣性長條圖與雷達圖
 * 配色已檢查色盲辨識度：藍 #1478a8 = 有海綿設施／水，磚紅 #b8481f = 沒有海綿設施。
 */
import { clamp } from './terrain.js';
import { MODEL, at, rainShape } from './hydro.js';

export const BLUE = '#1478a8', RED = '#b8481f';

/** 最近一分鐘的即時曲線；滑過可看當時數值 */
export class Spark {
  constructor(cv, { min, max, unit, digits = 1, color = BLUE, marks = [] }) { Object.assign(this, { cv, min, max, unit, digits, color, marks }); this.d = []; this.hover = null; cv.addEventListener('pointermove', e => { this.hover = (e.offsetX / cv.clientWidth) * (this.n - 1); this.draw(); }); cv.addEventListener('pointerleave', () => { this.hover = null; this.draw(); }); }
  n = 60;
  push(v) { this.d.push(v); if (this.d.length > this.n) this.d.shift(); this.draw(); }
  draw() {
    const { cv, d, n } = this, w = cv.clientWidth, h = cv.clientHeight; if (!w || !d.length) return; const k = Math.min(devicePixelRatio || 1, 2); if (cv.width !== Math.round(w * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); } const x = cv.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h);
    const Y = v => h - 5 - clamp((v - this.min) / (this.max - this.min)) * (h - 10), X = i => (i + n - d.length) / (n - 1) * (w - 10) + 2; x.font = '600 10.5px "Noto Sans TC",sans-serif'; x.textBaseline = 'bottom'; for (const [v, t] of this.marks) { x.strokeStyle = '#cfc7ad'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, Y(v)); x.lineTo(w, Y(v)); x.stroke(); x.fillStyle = '#4a625b'; x.fillText(t, 1, Y(v) - 1); }
    x.strokeStyle = this.color; x.lineWidth = 2; x.lineJoin = 'round'; x.beginPath(); d.forEach((v, i) => x.lineTo(X(i), Y(v))); x.stroke(); let i = d.length - 1; if (this.hover !== null) i = clamp(Math.round(this.hover - (n - d.length)), 0, d.length - 1); x.fillStyle = this.color; x.beginPath(); x.arc(X(i), Y(d[i]), 4, 0, 7); x.fill(); x.strokeStyle = '#f8f4e6'; x.stroke();
    if (this.hover !== null) { const t = `${d[i].toFixed(this.digits)} ${this.unit}`, tw = x.measureText(t).width + 10, tx = clamp(X(i) - tw / 2, 0, w - tw); x.fillStyle = '#12332f'; x.fillRect(tx, 0, tw, 17); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText(t, tx + 5, 9); }
  }
}

/** 洪峰歷線：兩種情境的流量，加上安全流量線與雨勢 */
export class Hydrograph {
  constructor(box) {
    this.box = box; box.innerHTML = `<svg viewBox="0 0 260 142" role="img" aria-label="暴雨期間溪流流量曲線"></svg><div class="tipbox" hidden></div>`; this.svg = box.firstChild; this.tip = box.lastChild; this.h = null;
    this.svg.addEventListener('pointermove', e => { const r = this.svg.getBoundingClientRect(); this.show(clamp(((e.clientX - r.left) / r.width * 260 - 24) / 230) * MODEL.hours); }); this.svg.addEventListener('pointerleave', () => { this.tip.hidden = true; this.cursor(this.h); });
  }
  set(hard, soft) {
    this.a = hard; this.b = soft; this.max = Math.max(40, Math.ceil(hard.peak / 10) * 10 + 5); const Y = (this.Y = q => 118 - q / this.max * 92), X = h => 24 + h / MODEL.hours * 230, line = s => s.t.map((h, i) => (i % 3 ? '' : `${X(h).toFixed(1)},${Y(s.q[i]).toFixed(1)}`)).filter(Boolean).join(' '); let rain = ''; for (let i = 0; i < 24; i++) { const k = rainShape((i + 0.5) / 4); rain += `<rect x="${X(i / 4) + 0.5}" y="2" width="3.8" height="${(k * 18).toFixed(1)}" fill="#8fa3ad"/>`; }
    this.svg.innerHTML = `${rain}<text x="146" y="12">雨勢</text><line x1="24" x2="254" y1="118" y2="118" class="ax"/><line x1="24" x2="254" y1="${Y(MODEL.safe)}" y2="${Y(MODEL.safe)}" class="safe"/><text x="254" y="${Y(MODEL.safe) - 3}" text-anchor="end">安全流量 ${MODEL.safe}</text>${[0, 20, 40, 60].filter(v => v < this.max).map(v => `<text x="20" y="${Y(v) + 3.5}" text-anchor="end">${v}</text>`).join('')}${[0, 3, 6, 9, 12].map(v => `<text x="${v === 12 ? 259 : X(v)}" y="131" text-anchor="${v === 12 ? 'end' : 'middle'}">${v}${v === 12 ? ' 時' : ''}</text>`).join('')}<polyline points="${line(hard)}" fill="none" stroke="${RED}" stroke-width="2"/><polyline points="${line(soft)}" fill="none" stroke="${BLUE}" stroke-width="2"/><g id="cur"></g>`; this.cursor(this.h);
  }
  cursor(h) { const g = this.svg.querySelector('#cur'); if (!g) return; if (h === null) { g.innerHTML = ''; return; } const x = 24 + h / MODEL.hours * 230; g.innerHTML = `<line x1="${x}" x2="${x}" y1="22" y2="118" class="cur"/><circle cx="${x}" cy="${this.Y(at(this.a.q, h))}" r="4" fill="${RED}" class="dot"/><circle cx="${x}" cy="${this.Y(at(this.b.q, h))}" r="4" fill="${BLUE}" class="dot"/>`; }
  show(h) { this.cursor(h); this.tip.hidden = false; this.tip.style.left = clamp((24 + h / MODEL.hours * 230) / 260, 0.24, 0.76) * 100 + '%'; this.tip.innerHTML = `<b>第 ${h.toFixed(1)} 小時</b><br>沒有設施 ${at(this.a.q, h).toFixed(0)} m³/s<br>有海綿設施 ${at(this.b.q, h).toFixed(0)} m³/s`; }
}

const label = t => `${t.name}：${t.fam ? `${t.fam} 科 ` : ''}${t.sp} 種`;
/** 長條圖：動物共用同一比例；植物種數多很多，另外以數字呈現，避免壓扁其他長條 */
export function taxaBars(taxa, compact = false) {
  const an = taxa.filter(t => t.id !== 'plant').sort((a, b) => b.sp - a.sp), mx = Math.max(...an.map(t => t.sp)), pl = taxa.find(t => t.id === 'plant');
  return `<div class="bars${compact ? ' mini' : ''}">${an.map(t => `<div class="bar-r" title="${label(t)}"><span>${t.name}</span><i style="width:${t.sp / mx * 100}%"></i><b>${t.sp}</b>${compact ? '' : `<small>${t.fam} 科</small>`}</div>`).join('')}</div><p class="plant"><b>${pl.sp}</b> 種植物<small>（數量級不同，另外列出）</small></p>`;
}
/** 雷達圖：半徑採對數刻度，讓 2 種與 319 種能放在同一張圖 */
export function taxaRadar(taxa) {
  const R = 118, cx = 210, cy = 158, f = v => Math.log10(v + 1) / Math.log10(401) * R, n = taxa.length, P = (i, r) => { const a = i / n * 6.2832 - 1.5708; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }, pt = p => p.map(v => v.toFixed(1)).join(',');
  return `<svg class="radar" viewBox="-34 0 488 316" role="img" aria-label="10 大類群種數雷達圖，對數刻度">${[1, 10, 100, 400].map(v => `<polygon points="${taxa.map((_, i) => pt(P(i, f(v)))).join(' ')}" class="web"/>`).join('')}${taxa.map((_, i) => `<line x1="${cx}" y1="${cy}" x2="${P(i, R)[0]}" y2="${P(i, R)[1]}" class="web"/>`).join('')}<polygon points="${taxa.map((t, i) => pt(P(i, f(t.sp)))).join(' ')}" fill="${BLUE}" fill-opacity=".2" stroke="${BLUE}" stroke-width="2"/>${taxa.map((t, i) => { const [x, y] = P(i, f(t.sp)), [a, b] = P(i, R + 14), an = Math.abs(a - cx) < 12 ? 'middle' : a > cx ? 'start' : 'end'; return `<circle cx="${x}" cy="${y}" r="4.5" fill="${BLUE}" stroke="#f8f4e6" stroke-width="2"><title>${label(t)}</title></circle><text x="${a}" y="${b + 4}" text-anchor="${an}">${t.name} <tspan font-weight="800">${t.sp}</tspan></text>`; }).join('')}${[10, 100].map(v => `<text x="${cx + 4}" y="${cy - f(v) - 2}" class="tick">${v}</text>`).join('')}</svg><p class="tip">半徑採對數刻度：每往外一圈，種數約多十倍。要比較多寡，請看長條圖。</p>`;
}
export const taxaTable = taxa => `<details><summary>看數字表格</summary><table><thead><tr><th>類群</th><th>科</th><th>種</th></tr></thead><tbody>${taxa.map(t => `<tr><td>${t.name}</td><td>${t.fam ?? '未載明'}</td><td>${t.sp}</td></tr>`).join('')}</tbody></table></details>`;

/** 超音波示意聲譜圖：cf 定頻、fm 調頻、fm2 更寬更短的調頻 */
export function sonogram(kind) { let s = ''; for (let i = 0; i < 5; i++) { const x = 34 + i * 34; s += kind === 'cf' ? `<path d="M${x} 34 l3 -14 h17 l3 14"/>` : kind === 'fm2' ? `<path d="M${x} 7 q2 26 9 38"/>` : `<path d="M${x} 13 q3 20 14 28"/>`; } return `<figure class="sono"><svg viewBox="0 0 210 58" role="img" aria-label="${kind === 'cf' ? '定頻型' : '調頻型'}超音波示意"><line x1="26" x2="206" y1="50" y2="50"/><line x1="26" x2="26" y1="4" y2="50"/><text x="22" y="12" text-anchor="end">高</text><text x="22" y="48" text-anchor="end">低</text><g>${s}</g></svg><figcaption>${kind === 'cf' ? '定頻型：聲音維持在同一個高頻' : '調頻型：由高頻快速掃到低頻'}（示意）</figcaption></figure>`; }
