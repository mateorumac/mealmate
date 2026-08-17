import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'

// Registering a service worker (even a no-op one) is what makes Chrome/Edge consider the app
// installable and fire `beforeinstallprompt` — see usePwaInstall. Skipped in dev so Vite's own
// module reloads never fight a stale worker.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Installability is a progressive enhancement; a failed registration just means the
      // "Install app" button falls back to manual instructions instead of a native prompt.
    });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
