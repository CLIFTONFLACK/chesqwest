/* chesQwest service worker: caches the game files so it opens offline. Bump V when files change. */
const V = 'cq-v34';
const FILES = ['./', 'index.html', 'style.css', 'data.js', 'engine.js', 'music.js', 'motion.js', 'story.js', 'demo.js', 'brief.js', 'journey.js', 'ui.js', 'pieces3d.js', 'lib/three.min.js', 'img/map/act01.webp', 'img/map/act02.webp', 'img/map/act03.webp', 'img/map/act04.webp', 'img/map/act05.webp', 'img/map/act06.webp', 'img/map/act07.webp', 'img/map/act08.webp', 'img/map/act09.webp', 'img/map/act10.webp', 'img/map/act11.webp', 'img/map/act12.webp', 'img/map/act13.webp', 'img/map/act14.webp', 'img/map/act15.webp', 'audio/cq-a.mp3', 'audio/cq-b.mp3', 'audio/cq-c.mp3', 'manifest.webmanifest', 'icon-192.png?v=2', 'icon-512.png?v=2'];
FILES.push('img/ui/home-key-art.webp', 'img/ui/logo.svg', 'img/ui/logo.webp', 'img/ui/menu-icons.webp');
/* the announcer: the two countries, the words between them, and the other armies */
['me', 'foe'].forEach(w => ['us', 'gb', 'fr', 'de', 'cn', 'ru', 'in', 'jp', 'il', 'ir'].forEach(c => FILES.push('audio/voice/' + w + '-' + c + '.mp3')));
['will-face', 'other-ally', 'other-joins', 'other-rival', 'other-rivals'].forEach(n => FILES.push('audio/voice/' + n + '.mp3'));
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  /* the music and the announcer clips never change under the same name in one version: cache first, so they load at once and offline */
  if (new URL(e.request.url).pathname.indexOf('/audio/') >= 0) { e.respondWith(caches.match(e.request).then(m => m || fetch(e.request).then(r => { if (r.ok && r.status === 200) { const copy = r.clone(); caches.open(V).then(c => c.put(e.request, copy)).catch(() => {}); } return r; }))); return; }
  /* network first so updates arrive, cache as the offline fallback */
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(V).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request).then(m => m || caches.match('index.html'))));
});
