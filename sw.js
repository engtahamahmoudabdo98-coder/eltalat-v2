const CACHE = 'eltalatv2-20261228-13';
const ASSETS = [
  './', './index.html', './styles.css?v=20261228-13', './app.js?v=20261228-13', './manifest.webmanifest',
  './assets/fonts/cairo-arabic.woff2', './assets/fonts/cairo-latin.woff2',
  './assets/icon-192.png', './assets/icon-512.png'
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).catch(() => {}));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then((clients) => clients.forEach((c) => c.postMessage({ type: 'eltalat-updated' })))
      .catch(() => {})
  );
});

function put(req, res) {
  if (!res || res.status !== 200) return;
  const copy = res.clone();
  caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
}

/* كل حاجة من الشبكة الأول عشان أي تحديث يوصل فورًا، والكاش للطوارئ بس (من غير نت) */
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== location.origin) return;

  e.respondWith(
    fetch(req, req.mode === 'navigate' ? { cache: 'no-store' } : undefined)
      .then((res) => { put(req, res.clone()); return res; })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('./index.html')))
  );
});
