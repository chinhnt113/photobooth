import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Offline: public/sw.js answers from its cache when there is no connection. Production builds only, so the dev server's files are never cached.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', async () => {
    const base = import.meta.env.BASE_URL
    try {
      await navigator.serviceWorker.register(`${base}sw.js`, { scope: base })
      // On a first visit this page loaded before the worker could see its requests. So the page itself and the files it used are put in the worker's cache here, and the very next load works without a connection.
      const cache = await caches.open('photobooth-v1')
      const used = performance.getEntriesByType('resource').map((entry) => entry.name).filter((url) => url.startsWith(`${location.origin}${base}assets/`))
      await Promise.all([base, ...used].map(async (url) => (await cache.match(url, { ignoreVary: true })) ?? cache.add(url)))
    } catch {
      // No service worker here, or no connection for the first fill: the site still works online.
    }
  })
}
