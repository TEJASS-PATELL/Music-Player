import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'remixicon/fonts/remixicon.css'
import './index.css'
import App from './App.jsx'

if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js')
      await navigator.serviceWorker.ready
      const cacheableResources = performance.getEntriesByType('resource')
        .map(({ name }) => new URL(name))
        .filter(({ origin, pathname }) => origin === window.location.origin
          && (pathname.startsWith('/assets/') || /\/music\/[^/]+-cover\.svg$/.test(pathname)))
        .map(({ href }) => href)
      registration.active?.postMessage({ type: 'CACHE_URLS', urls: cacheableResources })
    } catch (error) {
      console.error('Offline support could not be enabled:', error)
    }
  })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
