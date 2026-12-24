import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { preloadRoute } from './pageRoutes'
import { startHeadSync } from './lib/headSync'
import './index.css'

startHeadSync()

// Render only once this route's chunk and the font have loaded, so the HTML
// skeleton or prerendered page stays until React can draw the real page.
// Capped at 3s. A signed-in visitor on / is redirected to /dashboard.
let hasToken = false
try { hasToken = !!localStorage.getItem('ts_token') } catch { /* storage blocked */ }
const path = window.location.pathname === '/' && hasToken ? '/dashboard' : window.location.pathname
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
// Capped at 500ms so a slow first visit is not held back by the font.
const fontReady = 'fonts' in document
  ? Promise.race([document.fonts.load('1em "Schibsted Grotesk"').catch(() => {}), wait(500)])
  : Promise.resolve()
const routeReady = Promise.race([
  Promise.all([preloadRoute(path).catch(() => {}), fontReady]),
  wait(3000),
])

routeReady.then(() => {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )

  // Release the pre-paint script's hold on a snapshot of another route.
  requestAnimationFrame(() => document.documentElement.classList.remove('ts-hold'))
})
