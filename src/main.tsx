import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/baloo-2/500.css' // a letra do app (3 grossuras)
import '@fontsource/baloo-2/700.css'
import '@fontsource/baloo-2/800.css'
import './index.css'
import './lib/instalar' // começa a escutar o "dá pra instalar" do navegador
import App from './App.tsx'

// Liga o app: coloca o <App /> dentro da <div id="root"> do index.html
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Registra o "porteiro" (service worker) só na versão publicada, pra virar app instalável
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js'))
}
