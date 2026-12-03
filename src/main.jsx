import React, { lazy, Suspense } from 'react'
import ReactDOM from 'react-dom/client'
import { parseMovementRoute } from './movimento/movement-route.js'
import './index.css'

const App = lazy(() => import('./App.jsx'))
const MovementSite = lazy(() => import('./movimento/MovementSite.jsx'))
const HomeNova = lazy(() => import('./novo/Home.jsx'))

const movementRoute = parseMovementRoute(window.location.pathname)
// A regra de quem abre a home nova mora no index.html (script data-rota-home),
// porque o fundo e o preload dependem dela antes do JS. Sem o sinal, site clássico.
const homeNova = !movementRoute && window.__bentoHomeNova === true

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Suspense fallback={null}>
      {movementRoute ? <MovementSite {...movementRoute} /> : homeNova ? <HomeNova /> : <App />}
    </Suspense>
  </React.StrictMode>,
)

// registra o service worker do app instalável (public/sw.js — passthrough, sem cache)
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}
