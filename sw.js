/**
 * sw.js — 離線快取
 * 安裝時預先快取全部檔案；之後先用快取回應，同時在背景更新。
 * 修改網站內容後，請把 VERSION 加一，使用者就會取得新版本。
 */
const VERSION = 'v7';
const CACHE = 'wannian-river-' + VERSION;
const FILES = [
  './', './index.html', './manifest.json', './css/style.css',
  './js/main.js', './js/data.js', './js/terrain.js', './js/water.js', './js/flora.js', './js/fauna.js', './js/birds.js', './js/critters.js', './js/sculpt.js', './js/world.js', './js/tour.js', './js/narration.js', './js/audio.js', './js/ui.js', './js/zones.js', './js/wildlife.js', './js/hydro.js', './js/charts.js',
  './vendor/three.bundle.min.js', './vendor/gsap.min.js', './vendor/Tone.js',
  './assets/icons/icon.svg', './assets/icons/icon-192.png', './assets/icons/icon-512.png', './assets/icons/maskable-512.png', './assets/icons/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('wannian-river-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(request, { ignoreSearch: true });
    const update = fetch(request).then(r => { if (r.ok) cache.put(request.url.split('?')[0], r.clone()); return r; });
    if (hit) { e.waitUntil(update.catch(() => {})); return hit; }
    try { return await update; } catch (err) { if (request.mode === 'navigate') return (await cache.match('./index.html')) ?? Response.error(); return Response.error(); }
  })());
});
