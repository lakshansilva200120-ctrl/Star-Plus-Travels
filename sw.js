/**
 * Star Plus Travel & Tourism LLC — Production Service Worker (/sw.js)
 * Safely caches static UI assets while strictly bypassing:
 *   - All /api/* serverless endpoints & non-GET requests
 *   - All video/audio streams (.mp4, .webm, etc.), Range requests, and HTTP 206 Partial Content
 *     (prevents ERR_CACHE_OPERATION_NOT_SUPPORTED in Cache API)
 */

const CACHE_NAME = 'starplus-static-v2.3.2';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // 1. Never intercept non-GET requests (e.g. POST /api/dinu-chat)
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch (_) {
    return;
  }

  // Only handle same-origin requests
  if (url.origin !== self.location.origin) return;

  // 2. Never intercept serverless API routes
  if (url.pathname.startsWith('/api/')) return;

  // 3. Skip Range requests and video/audio files (.mp4, etc.) completely so browser
  //    byte-range streaming works natively without ERR_CACHE_OPERATION_NOT_SUPPORTED
  const isMediaFile = /\.(mp4|webm|ogg|mov|m4v|mp3|wav)(\?|$)/i.test(url.pathname);
  if (
    isMediaFile ||
    request.headers.has('range') ||
    request.destination === 'video' ||
    request.destination === 'audio'
  ) {
    return;
  }

  // 4. HTML & JS: Network-first so code updates deploy immediately without stale cache
  const isHtmlOrJs =
    request.mode === 'navigate' ||
    request.destination === 'document' ||
    request.destination === 'script' ||
    /\.(html|js)(\?|$)/i.test(url.pathname) ||
    url.pathname === '/';

  if (isHtmlOrJs) {
    event.respondWith(
      fetch(request).catch(() => caches.match(request))
    );
    return;
  }

  // 5. Static images, CSS & fonts: Stale-while-revalidate, strictly skipping status 206
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      const networkFetch = fetch(request)
        .then((response) => {
          if (
            response &&
            response.ok &&
            response.status === 200 &&
            response.status !== 206 &&
            response.type === 'basic' &&
            !request.headers.has('range')
          ) {
            cache.put(request, response.clone()).catch(() => {});
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
