// Makes the app open without a connection. The model files are cached by transformers.js itself.
const V = 'wardrobe-6', SHELL = ['./', 'index.html', 'app.css', 'app.js', 'db.js', 'ai.js', 'ai-worker.js', 'engine.js', 'photo.js', 'split.js', 'split-worker.js', 'labels.js', 'labels.json', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('wardrobe-') && x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  const keep = r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(V).then(k => k.put(e.request, c))); } return r; };
  if (u.origin === location.origin) e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(keep).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
  else if (['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'].includes(u.hostname)) e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(keep))); });
