/**
 * hydro.js — 暴雨壓力測試的簡化水文模型（純計算，沒有畫面）
 *
 * ★ 這是教學模型，不是工程模擬。集水面積、逕流係數、河道安全流量都是假設值；
 *   只有 86,000 m³（濕地群蓄水量）與 35,000 噸／日（淨化量）來自國家公園署頁面。
 *   假設：雨在 6 小時內下完，前 3 小時漸強、後 3 小時漸弱。
 */
export const STORE_MAX = 86000, DAILY = 35000;
export const MODEL = { area: 2e6, safe: 30, hours: 12, rainHours: 6, hard: { c: 0.85, k: 0.7 }, sponge: { c: 0.6, k: 1.1 } };

/** 中央氣象署 24 小時累積雨量分級的下限 */
export const RAINS = [
  { id: 'heavy', name: '大雨', mm: 80, k: 0.45 }, { id: 'extreme', name: '豪雨', mm: 200, k: 0.7 },
  { id: 'torrential', name: '大豪雨', mm: 350, k: 0.88 }, { id: 'super', name: '超大豪雨', mm: 500, k: 1 }
];
/** 某時刻的雨勢（0~1，三角形雨型） */
export const rainShape = h => Math.max(0, h <= 0 || h >= MODEL.rainHours ? 0 : 1 - Math.abs(h / (MODEL.rainHours / 2) - 1));

/** 回傳逐時流量 q (m³/s)、滯洪蓄水量 v (m³) 與摘要 */
export function simulate(mm, sponge) {
  const { area, safe, hours, rainHours } = MODEL, P = sponge ? MODEL.sponge : MODEL.hard, dt = 1 / 12, t = [], q = [], v = [];
  const peakRain = mm / 1000 / (rainHours / 2); // 三角形雨型的尖峰雨強（m/h）
  let flow = 0, store = 0, peak = 0, over = 0, maxStore = 0;
  for (let h = 0; h <= hours + 1e-9; h += dt) {
    const run = rainShape(h) * peakRain * area * P.c / 3600; flow += (run - flow) * Math.min(1, dt / P.k); let out = flow;
    if (sponge) { // 超過安全流量六成的部分先引入濕地與滯洪池；水退後再慢慢放回
      const gate = safe * 0.6, sec = dt * 3600; if (flow > gate) { const take = Math.min(flow - gate, (STORE_MAX - store) / sec); store += take * sec; out -= take; } else if (store > 0) { const give = Math.min(2.5, store / sec, gate - flow); store -= give * sec; out += give; }
    }
    t.push(h); q.push(out); v.push(store); peak = Math.max(peak, out); maxStore = Math.max(maxStore, store); if (out > safe) over += dt;
  }
  return { t, q, v, peak, over, maxStore, safe, full: maxStore > STORE_MAX * 0.995 };
}
export const at = (arr, h) => { const x = Math.min(arr.length - 1.001, Math.max(0, h * 12)), i = x | 0; return arr[i] + (arr[i + 1] - arr[i]) * (x - i); };
