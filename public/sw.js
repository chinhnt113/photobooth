// Offline support, written by hand: this app is one HTML page and a few hashed files, so a build plugin would be more machinery than the job.
//
// Two rules. Files under assets/ have their content hash in their name and never change, so the cache answers first and the network is only asked for a file the cache does not have. The HTML page is the opposite: the network answers first, so a new deploy shows up on the next online load, and the cached copy is only for when there is no connection.
//
// The cache name is repeated in src/main.tsx, which fills it on a first visit.
const CACHE = 'photobooth-v1'
// The page lives at the root of this worker's scope, whatever query string or file name it was opened with.
const PAGE = self.registration.scope
// A server may answer with "Vary: Origin", and a script tag with `crossorigin` sends an Origin header where a plain fetch sends none. The files are the same either way, so a lookup must not care, or the cached copy is never found when it is needed.
const ANY_HEADERS = { ignoreVary: true }

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

async function asset(request) {
  const cache = await caches.open(CACHE)
  const hit = await cache.match(request, ANY_HEADERS)
  if (hit) return hit
  const response = await fetch(request)
  if (response.ok) cache.put(request, response.clone())
  return response
}

async function page(request) {
  const cache = await caches.open(CACHE)
  try {
    const response = await fetch(request)
    if (response.ok) {
      cache.put(PAGE, response.clone())
      // A new deploy names new files. The old ones are dropped here, or the cache would grow with every release.
      const html = await response.clone().text()
      for (const key of await cache.keys()) {
        const { pathname } = new URL(key.url)
        if (pathname.includes('/assets/') && !html.includes(pathname)) cache.delete(key)
      }
    }
    return response
  } catch {
    return (await cache.match(PAGE, ANY_HEADERS)) ?? Response.error()
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin) return
  if (url.pathname.includes('/assets/')) event.respondWith(asset(request))
  else if (request.mode === 'navigate') event.respondWith(page(request))
})
