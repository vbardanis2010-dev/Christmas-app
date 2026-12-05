const CACHE_NAME = 'christmas-countdown-pwa-v3';
const APP_FILES = [
  './',
  './index.html',
  './index.htm.html',
  './manifest.webmanifest',
  './icons/christmas.svg',
  './assets/audio/we-wish-you-a-merry-christmas.ogg',
  './assets/audio/jingle-bells.ogg',
  './assets/audio/angels-we-have-heard-on-high.ogg',
  './assets/audio/silent-night.ogg',
  './assets/audio/oh-holy-night.ogg',
  './assets/audio/o-little-town-of-bethlehem.ogg'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then(response => {
        if (response.ok && response.status === 200 && !request.headers.has('range')) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(new Request(request.url));
        const range = request.headers.get('range');
        if (cached && range) {
          const bytes = await cached.arrayBuffer();
          const match = /^bytes=(\d*)-(\d*)$/.exec(range);
          if (!match) return new Response(null, { status: 416 });
          const start = match[1] ? Number(match[1]) : Math.max(0, bytes.byteLength - Number(match[2]));
          const end = match[2] ? Math.min(Number(match[2]), bytes.byteLength - 1) : bytes.byteLength - 1;
          if (start > end || start >= bytes.byteLength) return new Response(null, { status: 416 });
          const body = bytes.slice(start, end + 1);
          return new Response(body, { status: 206, headers: {
            'Accept-Ranges': 'bytes',
            'Content-Range': 'bytes ' + start + '-' + end + '/' + bytes.byteLength,
            'Content-Length': String(body.byteLength),
            'Content-Type': cached.headers.get('Content-Type') || 'audio/ogg'
          }});
        }
        if (cached) return cached;
        if (request.mode === 'navigate') return caches.match('./index.html');
        return Response.error();
      })
  );
});
